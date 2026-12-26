"""Auswahl „Wärmequelle“: mit einem Tipp zwischen Holz, Gas & Co. umschalten.

ARES merkt sich das Gelernte je Wärmequelle getrennt – beim Zurückschalten sind die alten Werte wieder da.
"""
from __future__ import annotations

from homeassistant.components.select import SelectEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .brain import AresBrain
from .const import DOMAIN, NAME, OPT_ERZEUGER, SIGNAL_UPDATE, VERSION

# Schlüssel: waermeerzeuger[:brennstoff]
QUELLEN = {
    "holz": ("Holzvergaser", "Wood boiler"),
    "kessel:gas": ("Gasheizung", "Gas boiler"),
    "kessel:oel": ("Ölheizung", "Oil boiler"),
    "kessel:pellets": ("Pelletkessel", "Pellet boiler"),
    "waermepumpe": ("Wärmepumpe", "Heat pump"),
    "puffer": ("Pufferspeicher", "Buffer tank"),
    "fernwaerme": ("Fernwärme", "District heating"),
    "keiner": ("Keine / nur Thermostate", "None / thermostats only"),
}


def quelle_von(opt: dict) -> str:
    e = str(opt.get(OPT_ERZEUGER) or "holz")
    b = opt.get("brennstoff")
    return f"{e}:{b}" if e == "kessel" and b else ("kessel:gas" if e == "kessel" else e)


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, add: AddEntitiesCallback) -> None:
    add([AresWaermequelle(hass.data[DOMAIN][entry.entry_id])])


class AresWaermequelle(SelectEntity):
    _attr_should_poll = False
    _attr_has_entity_name = True
    _attr_translation_key = "waermequelle"
    _attr_icon = "mdi:fire-circle"

    def __init__(self, brain: AresBrain) -> None:
        self.brain = brain
        self._attr_unique_id = f"{brain.entry.entry_id}_waermequelle"
        self.entity_id = "select.ares_smart_home_waermequelle"
        self._attr_device_info = DeviceInfo(identifiers={(DOMAIN, brain.entry.entry_id)}, name=NAME,
                                            manufacturer="ARES Smart Home", model="Lern-Zentrale", sw_version=VERSION)

    def _label(self, k: str) -> str:
        de, en = QUELLEN.get(k, (k, k))
        return en if self.brain.en else de

    @property
    def options(self) -> list[str]:
        akt = quelle_von(self.brain.opt)
        wahl = [k for k in (self.brain.opt.get("waermequellen_auswahl") or []) if k in QUELLEN] or list(QUELLEN)
        keys = wahl if akt in wahl else [akt, *wahl]  # Option „waermequellen_auswahl“: nur die eigenen Quellen zeigen
        return [self._label(k) for k in keys]

    @property
    def current_option(self) -> str | None:
        return self._label(quelle_von(self.brain.opt))

    @property
    def extra_state_attributes(self) -> dict:
        return {"schluessel": quelle_von(self.brain.opt)}

    async def async_select_option(self, option: str) -> None:
        k = next((k for k in QUELLEN if option in QUELLEN[k]), option)
        e, _, b = k.partition(":")
        neu = dict(self.brain.entry.options)
        neu[OPT_ERZEUGER] = e
        if b:
            neu["brennstoff"] = b
        else:
            neu.pop("brennstoff", None)
        if neu != dict(self.brain.entry.options):
            self.hass.config_entries.async_update_entry(self.brain.entry, options=neu)  # ARES lädt neu, tauscht das Gelernte

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(async_dispatcher_connect(
            self.hass, f"{SIGNAL_UPDATE}_{self.brain.entry.entry_id}", self._upd))

    @callback
    def _upd(self) -> None:
        self.async_write_ha_state()
