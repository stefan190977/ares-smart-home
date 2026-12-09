"""ARES Smart Home – lernt dein Zuhause kennen: Heizung, Komfort, Holzkessel, Licht und Anwesenheit."""
from __future__ import annotations

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, ServiceCall
import homeassistant.helpers.config_validation as cv

from .brain import AresBrain
from .const import DOMAIN

PLATFORMS = [Platform.SENSOR]

SCHEMA_FREIGABE = vol.Schema({vol.Required("id"): cv.string, vol.Required("ok"): cv.boolean})
SCHEMA_REGEL = vol.Schema({vol.Required("art"): vol.In(["ankunft", "zeit"]), vol.Required("schluessel"): cv.string})


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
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


async def _reload(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)
