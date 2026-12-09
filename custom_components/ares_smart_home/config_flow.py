"""Einrichtung von ARES Smart Home per Klick (ohne YAML)."""
from __future__ import annotations

import re
from typing import Any

import voluptuous as vol

from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.data_entry_flow import FlowResult
from homeassistant.helpers import selector as sel

from .const import (
    CONF_BOILER, CONF_CLIMATE, CONF_FLOW, CONF_LIGHTS, CONF_OUTDOOR, CONF_PERSONS, CONF_ROOM_ID,
    CONF_ROOM_NAME, CONF_ROOMS, CONF_TEMP, CONF_VALVE, CONF_WINDOW, CONF_WORKDAY, DOMAIN, NAME,
)

TEMP_SENSOR = sel.EntitySelector(sel.EntitySelectorConfig(domain="sensor", device_class="temperature"))
OPT_TEMP = sel.EntitySelector(sel.EntitySelectorConfig(domain="sensor", device_class="temperature"))


def _slug(name: str) -> str:
    s = name.lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        s = s.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "_", s).strip("_") or "raum"


def _clean(d: dict) -> dict:
    return {k: v for k, v in d.items() if v not in (None, "", [])}


class AresConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        if user_input is not None:
            return self.async_create_entry(title=NAME, data={}, options={**_clean(user_input), CONF_ROOMS: []})
        return self.async_show_form(step_id="user", data_schema=vol.Schema({
            vol.Optional(CONF_OUTDOOR): TEMP_SENSOR,
            vol.Optional(CONF_WORKDAY): sel.EntitySelector(sel.EntitySelectorConfig(domain="binary_sensor")),
        }))

    @staticmethod
    @callback
    def async_get_options_flow(entry: config_entries.ConfigEntry) -> "AresOptionsFlow":
        return AresOptionsFlow(entry)


class AresOptionsFlow(config_entries.OptionsFlow):
    def __init__(self, entry: config_entries.ConfigEntry) -> None:
        self._entry = entry
        self.opts = dict(entry.options)
        self.opts.setdefault(CONF_ROOMS, [])

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        menu = ["raum_neu", "allgemein", "holz", "licht"]
        if self.opts[CONF_ROOMS]:
            menu.insert(1, "raum_weg")
        menu.append("fertig")
        return self.async_show_menu(step_id="init", menu_options=menu)

    async def async_step_raum_neu(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        errors = {}
        if user_input is not None:
            rid = _slug(user_input[CONF_ROOM_NAME])
            if any(r[CONF_ROOM_ID] == rid for r in self.opts[CONF_ROOMS]):
                errors["base"] = "raum_doppelt"
            else:
                self.opts[CONF_ROOMS] = [*self.opts[CONF_ROOMS], {CONF_ROOM_ID: rid, **_clean(user_input)}]
                return await self.async_step_init()
        return self.async_show_form(step_id="raum_neu", errors=errors, data_schema=vol.Schema({
            vol.Required(CONF_ROOM_NAME): sel.TextSelector(),
            vol.Required(CONF_CLIMATE): sel.EntitySelector(sel.EntitySelectorConfig(domain="climate")),
            vol.Optional(CONF_TEMP): OPT_TEMP,
            vol.Optional(CONF_VALVE): sel.EntitySelector(sel.EntitySelectorConfig(domain=["sensor", "number"])),
            vol.Optional(CONF_WINDOW): sel.EntitySelector(sel.EntitySelectorConfig(domain="binary_sensor")),
        }))

    async def async_step_raum_weg(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        if user_input is not None:
            weg = set(user_input.get("raeume", []))
            self.opts[CONF_ROOMS] = [r for r in self.opts[CONF_ROOMS] if r[CONF_ROOM_ID] not in weg]
            return await self.async_step_init()
        opts = [sel.SelectOptionDict(value=r[CONF_ROOM_ID], label=r.get(CONF_ROOM_NAME, r[CONF_ROOM_ID]))
                for r in self.opts[CONF_ROOMS]]
        return self.async_show_form(step_id="raum_weg", data_schema=vol.Schema({
            vol.Required("raeume"): sel.SelectSelector(sel.SelectSelectorConfig(options=opts, multiple=True)),
        }))

    def _merge(self, user_input: dict, keys: list[str]) -> None:
        for k in keys:
            if user_input.get(k) in (None, "", []):
                self.opts.pop(k, None)
            else:
                self.opts[k] = user_input[k]

    async def async_step_allgemein(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        keys = [CONF_OUTDOOR, CONF_WORKDAY]
        if user_input is not None:
            self._merge(user_input, keys)
            return await self.async_step_init()
        return self.async_show_form(step_id="allgemein", data_schema=self.add_suggested_values_to_schema(
            vol.Schema({vol.Optional(CONF_OUTDOOR): TEMP_SENSOR,
                        vol.Optional(CONF_WORKDAY): sel.EntitySelector(sel.EntitySelectorConfig(domain="binary_sensor"))}),
            self.opts))

    async def async_step_holz(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        keys = [CONF_BOILER, CONF_FLOW]
        if user_input is not None:
            self._merge(user_input, keys)
            return await self.async_step_init()
        return self.async_show_form(step_id="holz", data_schema=self.add_suggested_values_to_schema(
            vol.Schema({vol.Optional(CONF_BOILER): TEMP_SENSOR, vol.Optional(CONF_FLOW): TEMP_SENSOR}), self.opts))

    async def async_step_licht(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        keys = [CONF_PERSONS, CONF_LIGHTS]
        if user_input is not None:
            self._merge(user_input, keys)
            return await self.async_step_init()
        return self.async_show_form(step_id="licht", data_schema=self.add_suggested_values_to_schema(
            vol.Schema({
                vol.Optional(CONF_PERSONS): sel.EntitySelector(sel.EntitySelectorConfig(domain="person", multiple=True)),
                vol.Optional(CONF_LIGHTS): sel.EntitySelector(sel.EntitySelectorConfig(domain="light", multiple=True)),
            }), self.opts))

    async def async_step_fertig(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        return self.async_create_entry(title="", data=self.opts)
