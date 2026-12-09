"""Einrichtung und Einstellungen von ARES Smart Home – alles per Klick, ohne YAML."""
from __future__ import annotations

import re
from typing import Any

import voluptuous as vol

from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.data_entry_flow import FlowResult
from homeassistant.helpers import selector as sel

from .const import (
    CONF_BOILER, CONF_CLIMATE, CONF_FLOW, CONF_LIGHTS, CONF_OUTDOOR, CONF_PERSONS, CONF_ROOM_ID, CONF_ROOM_NAME,
    CONF_ROOMS, CONF_TEMP, CONF_VALVE, CONF_WINDOW, CONF_WORKDAY, DEFAULTS, DOMAIN, NAME, OPT_ANSAGE_HOLZ,
    OPT_ANSAGE_VORSCHLAG, OPT_DUNKEL, OPT_HOLZ_VOLL, OPT_KOMFORT_AN, OPT_KOMFORT_BLOCK, OPT_KOMFORT_MAX,
    OPT_KOMFORT_TAGE, OPT_LICHT_AN, OPT_LICHT_FENSTER, OPT_LICHT_TREFFER, OPT_NUR_JEMAND, OPT_PLAYER,
    OPT_ROOM_LEARN, OPT_ROOM_PRIORITY, OPT_RUHE_BIS, OPT_RUHE_VON, OPT_TTS, OPT_ZEIT_AN, OPT_ZEIT_TAGE, OPT_ZEIT_TOL,
)

TEMP = sel.EntitySelector(sel.EntitySelectorConfig(domain="sensor", device_class="temperature"))
BIN = sel.EntitySelector(sel.EntitySelectorConfig(domain="binary_sensor"))
BOOL = sel.BooleanSelector()


def _num(lo: float, hi: float, step: float, unit: str | None = None) -> sel.NumberSelector:
    return sel.NumberSelector(sel.NumberSelectorConfig(min=lo, max=hi, step=step, unit_of_measurement=unit,
                                                       mode=sel.NumberSelectorMode.SLIDER))


def _slug(name: str) -> str:
    s = name.lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        s = s.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "_", s).strip("_") or "raum"


def _clean(d: dict) -> dict:
    return {k: v for k, v in d.items() if v not in (None, "", [])}


def _raum_schema() -> vol.Schema:
    return vol.Schema({
        vol.Required(CONF_ROOM_NAME): sel.TextSelector(),
        vol.Required(CONF_CLIMATE): sel.EntitySelector(sel.EntitySelectorConfig(domain="climate")),
        vol.Optional(CONF_TEMP): TEMP,
        vol.Optional(CONF_VALVE): sel.EntitySelector(sel.EntitySelectorConfig(domain=["sensor", "number"])),
        vol.Optional(CONF_WINDOW): BIN,
        vol.Optional(OPT_ROOM_PRIORITY, default=False): BOOL,
        vol.Optional(OPT_ROOM_LEARN, default=True): BOOL,
    })


class AresConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        if user_input is not None:
            return self.async_create_entry(title=NAME, data={}, options={**_clean(user_input), CONF_ROOMS: []})
        return self.async_show_form(step_id="user", data_schema=vol.Schema({
            vol.Optional(CONF_OUTDOOR): TEMP,
            vol.Optional(CONF_WORKDAY): BIN,
        }))

    @staticmethod
    @callback
    def async_get_options_flow(entry: config_entries.ConfigEntry) -> "AresOptionsFlow":
        return AresOptionsFlow(entry)


class AresOptionsFlow(config_entries.OptionsFlow):
    """Menü wie bei ARES Thermostat: Räume, Heizung, Holz, Licht, Ansagen, Regeln, Wissen."""

    def __init__(self, entry: config_entries.ConfigEntry) -> None:
        self._entry = entry
        self.opts = dict(entry.options)
        self.opts.setdefault(CONF_ROOMS, [])
        self._raum: str | None = None

    # ----------------------------------------------------------------- Hilfen
    def _brain(self):
        return self.hass.data.get(DOMAIN, {}).get(self._entry.entry_id)

    def _form(self, step: str, schema: vol.Schema, values: dict | None = None, **kw) -> FlowResult:
        vals = {k: v for k, v in DEFAULTS.items()}
        vals.update(values if values is not None else self.opts)
        return self.async_show_form(step_id=step, data_schema=self.add_suggested_values_to_schema(schema, vals), **kw)

    def _merge(self, user_input: dict, keys: list[str]) -> None:
        for k in keys:
            if user_input.get(k) in (None, "", []):
                self.opts.pop(k, None)
            else:
                self.opts[k] = user_input[k]

    # ----------------------------------------------------------------- Hauptmenü
    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        return self.async_show_menu(step_id="init", menu_options=[
            "raeume", "heizung", "holz", "licht", "ansagen", "regeln", "wissen", "fertig"])

    async def async_step_fertig(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        return self.async_create_entry(title="", data=self.opts)

    # ----------------------------------------------------------------- Räume
    async def async_step_raeume(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        menu = ["raum_neu"]
        if self.opts[CONF_ROOMS]:
            menu += ["raum_waehlen", "raum_weg"]
        return self.async_show_menu(step_id="raeume", menu_options=[*menu, "init"])

    def _raum_optionen(self) -> list[sel.SelectOptionDict]:
        return [sel.SelectOptionDict(value=r[CONF_ROOM_ID], label=r.get(CONF_ROOM_NAME, r[CONF_ROOM_ID]))
                for r in self.opts[CONF_ROOMS]]

    async def async_step_raum_neu(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        errors = {}
        if user_input is not None:
            rid = _slug(user_input[CONF_ROOM_NAME])
            if any(r[CONF_ROOM_ID] == rid for r in self.opts[CONF_ROOMS]):
                errors["base"] = "raum_doppelt"
            else:
                self.opts[CONF_ROOMS] = [*self.opts[CONF_ROOMS], {CONF_ROOM_ID: rid, **_clean(user_input)}]
                return await self.async_step_raeume()
        return self.async_show_form(step_id="raum_neu", data_schema=_raum_schema(), errors=errors)

    async def async_step_raum_waehlen(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        if user_input is not None:
            self._raum = user_input["raum"]
            return await self.async_step_raum_bearbeiten()
        return self.async_show_form(step_id="raum_waehlen", data_schema=vol.Schema({
            vol.Required("raum"): sel.SelectSelector(sel.SelectSelectorConfig(options=self._raum_optionen()))}))

    async def async_step_raum_bearbeiten(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        raum = next(r for r in self.opts[CONF_ROOMS] if r[CONF_ROOM_ID] == self._raum)
        if user_input is not None:
            neu = {CONF_ROOM_ID: raum[CONF_ROOM_ID], **_clean(user_input)}
            neu[OPT_ROOM_PRIORITY] = user_input.get(OPT_ROOM_PRIORITY, False)
            neu[OPT_ROOM_LEARN] = user_input.get(OPT_ROOM_LEARN, True)
            self.opts[CONF_ROOMS] = [neu if r[CONF_ROOM_ID] == self._raum else r for r in self.opts[CONF_ROOMS]]
            return await self.async_step_raeume()
        return self._form("raum_bearbeiten", _raum_schema(), {OPT_ROOM_LEARN: True, **raum},
                          description_placeholders={"raum": raum.get(CONF_ROOM_NAME, "")})

    async def async_step_raum_weg(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        if user_input is not None:
            weg = set(user_input.get("raeume", []))
            self.opts[CONF_ROOMS] = [r for r in self.opts[CONF_ROOMS] if r[CONF_ROOM_ID] not in weg]
            return await self.async_step_raeume()
        return self.async_show_form(step_id="raum_weg", data_schema=vol.Schema({
            vol.Required("raeume"): sel.SelectSelector(sel.SelectSelectorConfig(options=self._raum_optionen(), multiple=True))}))

    # ----------------------------------------------------------------- Heizung & Komfort
    async def async_step_heizung(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        keys = [CONF_OUTDOOR, CONF_WORKDAY, OPT_KOMFORT_AN, OPT_KOMFORT_TAGE, OPT_KOMFORT_MAX, OPT_KOMFORT_BLOCK]
        if user_input is not None:
            self._merge(user_input, keys)
            return await self.async_step_init()
        return self._form("heizung", vol.Schema({
            vol.Optional(CONF_OUTDOOR): TEMP,
            vol.Optional(CONF_WORKDAY): BIN,
            vol.Optional(OPT_KOMFORT_AN): BOOL,
            vol.Optional(OPT_KOMFORT_TAGE): _num(2, 7, 1, "Tage"),
            vol.Optional(OPT_KOMFORT_MAX): _num(0.5, 4, 0.5, "°C"),
            vol.Optional(OPT_KOMFORT_BLOCK): sel.SelectSelector(sel.SelectSelectorConfig(options=[
                sel.SelectOptionDict(value="1", label="1 Stunde"), sel.SelectOptionDict(value="2", label="2 Stunden"),
                sel.SelectOptionDict(value="3", label="3 Stunden"), sel.SelectOptionDict(value="4", label="4 Stunden")])),
        }), {**self.opts, OPT_KOMFORT_BLOCK: str(self.opts.get(OPT_KOMFORT_BLOCK, DEFAULTS[OPT_KOMFORT_BLOCK]))})

    # ----------------------------------------------------------------- Holz
    async def async_step_holz(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        keys = [CONF_BOILER, CONF_FLOW, OPT_HOLZ_VOLL]
        if user_input is not None:
            self._merge(user_input, keys)
            return await self.async_step_init()
        return self._form("holz", vol.Schema({
            vol.Optional(CONF_BOILER): TEMP,
            vol.Optional(CONF_FLOW): TEMP,
            vol.Optional(OPT_HOLZ_VOLL): _num(50, 95, 1, "°C"),
        }))

    # ----------------------------------------------------------------- Licht & Anwesenheit
    async def async_step_licht(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        keys = [CONF_PERSONS, CONF_LIGHTS, OPT_LICHT_AN, OPT_LICHT_FENSTER, OPT_LICHT_TREFFER, OPT_ZEIT_AN,
                OPT_ZEIT_TAGE, OPT_ZEIT_TOL, OPT_DUNKEL, OPT_NUR_JEMAND]
        if user_input is not None:
            self._merge(user_input, keys)
            return await self.async_step_init()
        return self._form("licht", vol.Schema({
            vol.Optional(CONF_PERSONS): sel.EntitySelector(sel.EntitySelectorConfig(domain="person", multiple=True)),
            vol.Optional(CONF_LIGHTS): sel.EntitySelector(sel.EntitySelectorConfig(domain=["light", "switch"], multiple=True)),
            vol.Optional(OPT_LICHT_AN): BOOL,
            vol.Optional(OPT_LICHT_FENSTER): _num(2, 30, 1, "min"),
            vol.Optional(OPT_LICHT_TREFFER): _num(2, 5, 1, "von 5"),
            vol.Optional(OPT_ZEIT_AN): BOOL,
            vol.Optional(OPT_ZEIT_TAGE): _num(3, 7, 1, "Tage"),
            vol.Optional(OPT_ZEIT_TOL): _num(10, 60, 5, "min"),
            vol.Optional(OPT_DUNKEL): _num(-6, 10, 1, "°"),
            vol.Optional(OPT_NUR_JEMAND): BOOL,
        }))

    # ----------------------------------------------------------------- Ansagen
    async def async_step_ansagen(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        keys = [OPT_TTS, OPT_PLAYER, OPT_ANSAGE_VORSCHLAG, OPT_ANSAGE_HOLZ, OPT_RUHE_VON, OPT_RUHE_BIS]
        if user_input is not None:
            self._merge(user_input, keys)
            return await self.async_step_init()
        return self._form("ansagen", vol.Schema({
            vol.Optional(OPT_TTS): sel.EntitySelector(sel.EntitySelectorConfig(domain="tts")),
            vol.Optional(OPT_PLAYER): sel.EntitySelector(sel.EntitySelectorConfig(domain="media_player")),
            vol.Optional(OPT_ANSAGE_VORSCHLAG): BOOL,
            vol.Optional(OPT_ANSAGE_HOLZ): BOOL,
            vol.Optional(OPT_RUHE_VON): sel.TimeSelector(),
            vol.Optional(OPT_RUHE_BIS): sel.TimeSelector(),
        }))

    # ----------------------------------------------------------------- Regeln
    async def async_step_regeln(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        brain = self._brain()
        regeln = brain.data.get("regeln", {}) if brain else {}
        opts: list[sel.SelectOptionDict] = []
        name = lambda e: (s.name if (s := self.hass.states.get(e)) else e)  # noqa: E731
        for p, ls in regeln.get("ankunft", {}).items():
            opts += [sel.SelectOptionDict(value=f"ankunft:{p}|{li}", label=f"Wenn {name(p)} heimkommt → {name(li)}")
                     for li in ls]
        for k, m in regeln.get("zeit", {}).items():
            li, art = k.split("|")
            opts.append(sel.SelectOptionDict(value=f"zeit:{k}",
                                             label=f"{name(li)} {'frei' if art == 'frei' else 'werktags'} {m // 60:02d}:{m % 60:02d}"))
        if user_input is not None:
            for v in user_input.get("loeschen", []):
                art, k = v.split(":", 1)
                await brain.async_regel_entfernen(art, k)
            return await self.async_step_init()
        if not opts:
            return self.async_show_form(step_id="regeln", data_schema=vol.Schema({}),
                                        description_placeholders={"anzahl": "0"})
        return self.async_show_form(step_id="regeln", description_placeholders={"anzahl": str(len(opts))},
                                    data_schema=vol.Schema({vol.Optional("loeschen", default=[]): sel.SelectSelector(
                                        sel.SelectSelectorConfig(options=opts, multiple=True))}))

    # ----------------------------------------------------------------- Wissen zurücksetzen
    async def async_step_wissen(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        if user_input is not None:
            if user_input.get("sicher") and user_input.get("was"):
                await self._brain().async_vergessen(user_input["was"])
            return await self.async_step_init()
        opts = [sel.SelectOptionDict(value="komfort", label="Komfort (Handänderungen am Thermostat)"),
                sel.SelectOptionDict(value="licht", label="Licht & Licht-Regeln"),
                sel.SelectOptionDict(value="holz", label="Holz-Assistent"),
                *[sel.SelectOptionDict(value=f"raum:{r[CONF_ROOM_ID]}", label=f"Raum {r.get(CONF_ROOM_NAME)}")
                  for r in self.opts[CONF_ROOMS]],
                sel.SelectOptionDict(value="alles", label="ALLES (ARES fängt von vorne an)")]
        return self.async_show_form(step_id="wissen", data_schema=vol.Schema({
            vol.Optional("was"): sel.SelectSelector(sel.SelectSelectorConfig(options=opts)),
            vol.Optional("sicher", default=False): BOOL}))
