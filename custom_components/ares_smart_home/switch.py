"""Pause-Schalter: ARES darf selbst schalten (an) oder nur beobachten und vorschlagen (aus)."""
from __future__ import annotations

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect, async_dispatcher_send
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .brain import AresBrain
from .const import DOMAIN, NAME, SIGNAL_UPDATE, VERSION


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, add: AddEntitiesCallback) -> None:
    brain = hass.data[DOMAIN][entry.entry_id]
    add([AresAutomatik(brain), AresFerien(brain)])


class AresAutomatik(SwitchEntity):
    _attr_should_poll = False
    _attr_has_entity_name = True
    _attr_translation_key = "automatik"
    _attr_icon = "mdi:robot"

    def __init__(self, brain: AresBrain) -> None:
        self.brain = brain
        self._attr_unique_id = f"{brain.entry.entry_id}_automatik"
        self.entity_id = "switch.ares_smart_home_automatik"
        self._attr_device_info = DeviceInfo(identifiers={(DOMAIN, brain.entry.entry_id)}, name=NAME,
                                            manufacturer="ARES Smart Home", model="Lern-Zentrale", sw_version=VERSION)

    @property
    def is_on(self) -> bool:
        return self.brain.aktiv

    async def async_turn_on(self, **kwargs: Any) -> None:
        await self.brain.async_aktiv_setzen(True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self.brain.async_aktiv_setzen(False)

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(async_dispatcher_connect(
            self.hass, f"{SIGNAL_UPDATE}_{self.brain.entry.entry_id}", self._upd))

    @callback
    def _upd(self) -> None:
        self.async_write_ha_state()


class AresFerien(SwitchEntity):
    """Ferien: Wochenprogramme mit „werktags“ ruhen, es gilt „Ferien“ bzw. „frei“."""

    _attr_should_poll = False
    _attr_has_entity_name = True
    _attr_translation_key = "ferien"
    _attr_icon = "mdi:beach"

    def __init__(self, brain: AresBrain) -> None:
        self.brain = brain
        self._attr_unique_id = f"{brain.entry.entry_id}_ferien"
        self.entity_id = "switch.ares_smart_home_ferien"
        self._attr_device_info = DeviceInfo(identifiers={(DOMAIN, brain.entry.entry_id)}, name=NAME,
                                            manufacturer="ARES Smart Home", model="Lern-Zentrale", sw_version=VERSION)

    @property
    def is_on(self) -> bool:
        return bool(self.brain.data.get("ferien"))

    async def _setzen(self, an: bool) -> None:
        self.brain.data["ferien"] = an
        self.brain._dirty()
        self.async_write_ha_state()
        async_dispatcher_send(self.hass, f"{SIGNAL_UPDATE}_{self.brain.entry.entry_id}")

    async def async_turn_on(self, **kwargs: Any) -> None:
        await self._setzen(True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self._setzen(False)
