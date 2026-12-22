"""ARES Smart Home – lernt dein Zuhause kennen: Heizung, Komfort, Holzkessel, Licht und Anwesenheit."""
from __future__ import annotations

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, ServiceCall
import homeassistant.helpers.config_validation as cv

from .brain import AresBrain
from .const import DOMAIN, VERSION

CARD_BASIS = "/ares_smart_home"
KARTEN = ("ares-card.js", "ares-energy-card.js", "ares-heizplan-card.js")

PLATFORMS = [Platform.SENSOR, Platform.SWITCH, Platform.CLIMATE]

SCHEMA_FREIGABE = vol.Schema({vol.Required("id"): cv.string, vol.Required("ok"): cv.boolean})
SCHEMA_REGEL = vol.Schema({vol.Required("art"): vol.In(["ankunft", "zeit", "vorheizen"]), vol.Required("schluessel"): cv.string})


async def _karte_registrieren(hass: HomeAssistant) -> None:
    """Die ARES-Karte mitliefern – niemand muss sie extra installieren."""
    if hass.data.get(f"{DOMAIN}_karte"):
        return
    hass.data[f"{DOMAIN}_karte"] = True
    try:
        from pathlib import Path

        from homeassistant.components.frontend import add_extra_js_url
        from homeassistant.components.http import StaticPathConfig

        pfad = Path(__file__).parent / "www"
        await hass.http.async_register_static_paths([StaticPathConfig(CARD_BASIS, str(pfad), False)])
        for datei in KARTEN:
            add_extra_js_url(hass, f"{CARD_BASIS}/{datei}?v={VERSION}")
    except Exception as err:  # noqa: BLE001 - Karte ist optional
        import logging

        logging.getLogger(__name__).warning("ARES-Karte konnte nicht registriert werden: %s", err)


PANEL_PFAD = "ares"


async def _panel_registrieren(hass: HomeAssistant) -> None:
    """Eigener Eintrag „ARES“ in der Seitenleiste – wie die HM-Gerätekonfiguration."""
    if hass.data.get(f"{DOMAIN}_panel"):
        return
    try:
        from homeassistant.components import panel_custom

        await panel_custom.async_register_panel(
            hass,
            webcomponent_name="ares-panel",
            frontend_url_path=PANEL_PFAD,
            sidebar_title="ARES",
            sidebar_icon="mdi:home-thermometer-outline",
            module_url=f"{CARD_BASIS}/ares-panel.js?v={VERSION}",
            require_admin=False,
            config={},
        )
        hass.data[f"{DOMAIN}_panel"] = True
    except Exception as err:  # noqa: BLE001 - Panel ist optional
        import logging

        logging.getLogger(__name__).warning("ARES-Seitenleiste konnte nicht registriert werden: %s", err)


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    if hass.http is not None:
        await _karte_registrieren(hass)
        await _panel_registrieren(hass)
    from .websocket import async_registrieren

    async_registrieren(hass)
    brain = AresBrain(hass, entry)
    await brain.async_start()
    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = brain
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(entry.add_update_listener(_reload))

    if not hass.services.has_service(DOMAIN, "freigabe"):
        async def _freigabe(call: ServiceCall) -> None:
            for b in hass.data.get(DOMAIN, {}).values():
                await b.async_freigabe(call.data["id"], call.data["ok"])

        async def _regel_entfernen(call: ServiceCall) -> None:
            for b in hass.data.get(DOMAIN, {}).values():
                await b.async_regel_entfernen(call.data["art"], call.data["schluessel"])

        async def _holz_grenzen(call: ServiceCall) -> None:
            for b in hass.data.get(DOMAIN, {}).values():
                await b.async_holz_grenzen(call.data["manuell"], call.data.get("kessel"), call.data.get("vorlauf"),
                                           call.data.get("kessel_voll"), call.data.get("als_gelernt", False),
                                           call.data.get("brenndauer_h"))

        hass.services.async_register(DOMAIN, "holz_grenzen", _holz_grenzen, schema=vol.Schema({
            vol.Required("manuell"): cv.boolean, vol.Optional("kessel"): vol.Coerce(float),
            vol.Optional("vorlauf"): vol.Coerce(float), vol.Optional("kessel_voll"): vol.Coerce(float),
            vol.Optional("als_gelernt", default=False): cv.boolean, vol.Optional("brenndauer_h"): vol.Coerce(float)}))
        hass.services.async_register(DOMAIN, "freigabe", _freigabe, schema=SCHEMA_FREIGABE)
        hass.services.async_register(DOMAIN, "regel_entfernen", _regel_entfernen, schema=SCHEMA_REGEL)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    brain: AresBrain = hass.data[DOMAIN].pop(entry.entry_id)
    await brain.async_stop()
    if not hass.data[DOMAIN]:
        hass.services.async_remove(DOMAIN, "freigabe")
        hass.services.async_remove(DOMAIN, "regel_entfernen")
    return ok


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Integration gelöscht → ARES aus der Seitenleiste nehmen (beim Neuladen bleibt sie stehen)."""
    if hass.data.pop(f"{DOMAIN}_panel", None):
        from homeassistant.components.frontend import async_remove_panel

        async_remove_panel(hass, PANEL_PFAD)


async def _reload(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)
