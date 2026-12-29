"""ARES Smart Home – lernt dein Zuhause kennen: Heizung, Komfort, Holzkessel, Licht und Anwesenheit."""
from __future__ import annotations

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, ServiceCall
import homeassistant.helpers.config_validation as cv

from .brain import AresBrain
import logging

from .const import DOMAIN, SIGNAL_UPDATE, VERSION

_LOGGER = logging.getLogger(__name__)

CARD_BASIS = "/ares_smart_home"
KARTEN = ("ares-heizplan-card.js", "ares-raum-card.js")

PLATFORMS = [Platform.SENSOR, Platform.SWITCH, Platform.CLIMATE, Platform.SELECT]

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
    from .haus import AresHaus
    brain.haus = AresHaus(hass, brain)
    await brain.haus.async_start()
    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = brain
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    hass.data.setdefault(DOMAIN + "_optionen", {})[entry.entry_id] = dict(entry.options)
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
        async def _einstellung(call: ServiceCall) -> None:
            werte = {k: v for k, v in call.data["werte"].items() if _live(k)}
            if not werte:
                return
            for b in hass.data.get(DOMAIN, {}).values():
                if all(b.entry.options.get(k) == v for k, v in werte.items()):
                    continue
                hass.config_entries.async_update_entry(b.entry, options={**b.entry.options, **werte})

        async def _prognose_probieren(call: ServiceCall):
            for b in hass.data.get(DOMAIN, {}).values():
                if getattr(b, "haus", None):
                    return await b.haus.async_probieren(call.data.get("k"), call.data.get("gewichte"))
            return {}

        async def _komfort_setzen(call: ServiceCall) -> None:
            for b in hass.data.get(DOMAIN, {}).values():
                await b.async_komfort_setzen(call.data["raum"], call.data["frei"], call.data["von"], call.data["bis"],
                                             call.data["zuschlag"])

        hass.services.async_register(DOMAIN, "komfort_setzen", _komfort_setzen, schema=vol.Schema({
            vol.Required("raum"): cv.string, vol.Required("frei"): cv.boolean, vol.Required("von"): vol.All(int, vol.Range(0, 23)),
            vol.Required("bis"): vol.All(int, vol.Range(1, 24)), vol.Required("zuschlag"): vol.Coerce(float)}))

        from homeassistant.core import SupportsResponse
        hass.services.async_register(DOMAIN, "prognose_probieren", _prognose_probieren,
                                     schema=vol.Schema({vol.Optional("k"): dict, vol.Optional("gewichte"): dict}),
                                     supports_response=SupportsResponse.ONLY)
        hass.services.async_register(DOMAIN, "einstellung", _einstellung,
                                     schema=vol.Schema({vol.Required("werte"): dict}))
        hass.services.async_register(DOMAIN, "freigabe", _freigabe, schema=SCHEMA_FREIGABE)
        hass.services.async_register(DOMAIN, "regel_entfernen", _regel_entfernen, schema=SCHEMA_REGEL)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    brain: AresBrain = hass.data[DOMAIN].pop(entry.entry_id)
    if getattr(brain, "haus", None):
        brain.haus.stop()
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


# Einstellungen, die ARES bei jedem Durchlauf frisch liest – dafür muss nichts neu geladen werden
LIVE_PREFIX = ("reg_",)
LIVE_KEYS = {"kesselschutz_fuehler", "einstellungen_seiten", "puffer_min", "puffer_voll", "puffer_liter", "holz_kessel_voll", "testmodus",
             "strom_plus", "strom_minus", "batterie_warnung_ab", "benachrichtigung", "prognose_k", "prognose_gewichte",
             "strompreis", "netz_ab_watt", "akku_min_soc", "akku_kapazitaet", "akku_max_watt",
             "holz_vorschlag_ab_k", "holz_vorschlag_ab_h", "ruhe_von", "ruhe_bis",
             "abgas_mangel", "abgas_mangel_min", "ladepumpe_ab", "ladepumpe_hysterese", "zeige_licht_pv_strom"}


def _live(key: str) -> bool:
    return key in LIVE_KEYS or key.startswith(LIVE_PREFIX)


# Raum-Einstellungen, die ein laufender Regler sofort übernimmt (kein Neuladen nötig)
WEICHE_RAUM_KEYS = {"fuehler_mischung", "schaltabstand_oben", "schaltabstand_unten", "vorrang", "lernen"}


# Wärmequelle (Holz ↔ Gas …): im laufenden Betrieb umschalten statt neu laden
QUELLE_KEYS = {"waermeerzeuger", "brennstoff"}


def _quelle_live(alt: dict, neu: dict) -> bool:
    return not alt.get("erzeuger_laeuft") and not neu.get("erzeuger_laeuft") and "puffer" not in (
        alt.get("waermeerzeuger"), neu.get("waermeerzeuger"))


def _raeume_weich(alt, neu) -> bool:
    """True, wenn sich bei den Räumen nur Regel-Feinheiten geändert haben (gleiche Räume, gleiche Geräte)."""
    if not isinstance(alt, list) or not isinstance(neu, list) or len(alt) != len(neu):
        return False
    for a, n in zip(alt, neu):
        if not isinstance(a, dict) or not isinstance(n, dict):
            return False
        for k in set(a) | set(n):
            if a.get(k) != n.get(k) and k not in WEICHE_RAUM_KEYS:
                return False
    return True


def _raum_diff(alt, neu) -> str:
    alt, neu = alt or [], neu or []
    if len(alt) != len(neu):
        return f"{len(alt)} → {len(neu)} Räume"
    teile = []
    for a, n in zip(alt, neu):
        ks = sorted(k for k in set(a) | set(n) if a.get(k) != n.get(k))
        if ks:
            teile.append(f"{n.get('id')}: {', '.join(ks)}")
    return "; ".join(teile)[:300]


async def _reload(hass: HomeAssistant, entry: ConfigEntry) -> None:
    alt = hass.data.setdefault(DOMAIN + "_optionen", {}).get(entry.entry_id)
    neu = dict(entry.options)
    hass.data[DOMAIN + "_optionen"][entry.entry_id] = neu
    if alt is not None:
        geaendert = {k for k in set(alt) | set(neu) if alt.get(k) != neu.get(k)}
        if not geaendert:
            return
        if "rooms" in geaendert and _raeume_weich(alt.get("rooms"), neu.get("rooms")):
            geaendert.discard("rooms")
            if not geaendert or all(_live(k) for k in geaendert):
                from homeassistant.helpers.dispatcher import async_dispatcher_send
                async_dispatcher_send(hass, f"{SIGNAL_UPDATE}_{entry.entry_id}")
                return
        brain = hass.data.get(DOMAIN, {}).get(entry.entry_id)
        if (brain is not None and geaendert & QUELLE_KEYS and _quelle_live(alt, neu)
                and all(_live(k) or k in QUELLE_KEYS for k in geaendert)):
            await brain.async_quelle_gewechselt()
            return
        if not all(_live(k) for k in geaendert):
            _LOGGER.warning("ARES lädt neu – geändert: %s", ", ".join(sorted(geaendert))
                            + ("" if "rooms" not in geaendert else " (" + _raum_diff(alt.get("rooms"), neu.get("rooms")) + ")"))
        if geaendert and all(_live(k) for k in geaendert):
            from homeassistant.helpers.dispatcher import async_dispatcher_send
            async_dispatcher_send(hass, f"{SIGNAL_UPDATE}_{entry.entry_id}")
            return
    await hass.config_entries.async_reload(entry.entry_id)
