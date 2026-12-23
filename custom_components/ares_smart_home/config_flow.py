"""Einrichtung und Einstellungen von ARES Smart Home – alles per Klick, ohne YAML."""
from __future__ import annotations

import re
from typing import Any

import voluptuous as vol

from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.data_entry_flow import FlowResult
from homeassistant.helpers import selector as sel

from .erkennung import async_erkennen, zusammenfassung
from .const import (
    CONF_EXT_TEMP, CONF_MEHR_FENSTER, CONF_MEHR_FUEHLER, CONF_HYST_OBEN, CONF_HYST_UNTEN, CONF_MEHR_FUEHLER_ANLAGE, CONF_MEHR_THERMOSTATE, CONF_MISCHUNG,
    CONF_PUFFER_MITTE, CONF_PUFFER_OBEN, CONF_REGELT, CONF_VENTIL_VORGABE, OPT_FRUEHER, OPT_REG_PREFIX,
    CONF_BOILER, CONF_CLIMATE, CONF_ERZEUGER_LAEUFT, CONF_FLOW, CONF_LIGHTS, CONF_OUTDOOR, CONF_PERSONS, CONF_PUFFER_UNTEN, CONF_ROOMS, CONF_ROOM_ID, CONF_ROOM_NAME, CONF_TEMP, CONF_VALVE, CONF_WINDOW, CONF_WORKDAY, DEFAULTS, DOMAIN, NAME, OPT_ANSAGE_HOLZ, OPT_ANSAGE_VORSCHLAG, OPT_BERICHT_AN, OPT_BERICHT_ZEIT, OPT_DUNKEL, OPT_ERZEUGER, OPT_FENSTER_ABFALL, OPT_FENSTER_AN, OPT_HOLZ_VOLL, OPT_KOMFORT_AN, OPT_KOMFORT_BLOCK, OPT_KOMFORT_MAX, OPT_KOMFORT_TAGE, OPT_LEISTUNG_AN, OPT_LICHT_AN, OPT_LICHT_FENSTER, OPT_LICHT_TREFFER, OPT_MAX_AKTIONEN, OPT_NUR_JEMAND, OPT_PLAYER, OPT_PUFFER_MIN, OPT_ROOM_LEARN, OPT_ROOM_PRIORITY, OPT_RUHE_BIS, OPT_RUHE_VON, OPT_SIMULIEREN, OPT_SPRACHE, OPT_TAKT_STARTS, OPT_TTS, OPT_T_MAX, OPT_T_MIN, OPT_URLAUB_STD, OPT_VORHEIZEN_AN, OPT_VORHEIZ_ZIEL, OPT_ZEIT_AN, OPT_ZEIT_TAGE, OPT_ZEIT_TOL,
    CONF_AKKU_ENTLADEN, CONF_AKKU_LADEN, CONF_AKKU_SOC, CONF_EINSPEISUNG_HEUTE, CONF_NETZ, CONF_PV_LEISTUNG, CONF_WR_HEUTE,
    CONF_WR_LEISTUNG, OPT_AKKU_KWH, OPT_AKKU_MAXW, OPT_AKKU_MIN, OPT_NETZ_AB, OPT_PREIS,
)

TEMP = sel.EntitySelector(sel.EntitySelectorConfig(domain="sensor", device_class="temperature"))
BIN = sel.EntitySelector(sel.EntitySelectorConfig(domain="binary_sensor"))
BOOL = sel.BooleanSelector()


def _num(lo: float, hi: float, step: float, unit: str | None = None) -> sel.NumberSelector:
    cfg = {"min": lo, "max": hi, "step": step, "mode": sel.NumberSelectorMode.SLIDER}
    if unit:
        cfg["unit_of_measurement"] = unit
    return sel.NumberSelector(sel.NumberSelectorConfig(**cfg))


def _slug(name: str) -> str:
    s = name.lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        s = s.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "_", s).strip("_") or "raum"


def _clean(d: dict) -> dict:
    return {k: v for k, v in d.items() if v not in (None, "", [])}


def _raum_schema() -> vol.Schema:
    viele = lambda **kw: sel.EntitySelector(sel.EntitySelectorConfig(multiple=True, **kw))  # noqa: E731
    return vol.Schema({
        vol.Required(CONF_ROOM_NAME): sel.TextSelector(),
        vol.Required(CONF_CLIMATE): sel.EntitySelector(sel.EntitySelectorConfig(domain="climate")),
        vol.Optional(CONF_MEHR_THERMOSTATE): viele(domain="climate"),
        vol.Optional(CONF_TEMP): TEMP,
        vol.Optional(CONF_MEHR_FUEHLER): viele(domain="sensor", device_class="temperature"),
        vol.Optional(CONF_MISCHUNG, default="mittel"): sel.SelectSelector(sel.SelectSelectorConfig(
            options=["mittel", "raum", "zusatz", "min", "max"], translation_key="mischung")),
        vol.Optional(CONF_HYST_OBEN): _num(0, 2, 0.1, "K"),
        vol.Optional(CONF_HYST_UNTEN): _num(0, 2, 0.1, "K"),
        vol.Optional(CONF_WINDOW): BIN,
        vol.Optional(CONF_MEHR_FENSTER): viele(domain="binary_sensor"),
        vol.Optional(CONF_VALVE): sel.EntitySelector(sel.EntitySelectorConfig(domain=["sensor", "number"])),
        vol.Optional(CONF_REGELT, default=False): BOOL,
        vol.Optional(CONF_VENTIL_VORGABE): viele(domain="number"),
        vol.Optional(CONF_EXT_TEMP): viele(domain="number"),
        vol.Optional(OPT_ROOM_PRIORITY, default=False): BOOL,
        vol.Optional(OPT_ROOM_LEARN, default=True): BOOL,
    })


class AresConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    _erkannt: dict | None = None

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """Einrichtung: ARES schaut sich das ganze Zuhause an und schlägt alles vor."""
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        if self._erkannt is None:
            self._erkannt = await async_erkennen(self.hass)
        vorschlag = self._erkannt["vorschlag"]
        if user_input is not None:
            opts: dict[str, Any] = {CONF_ROOMS: []}
            if user_input.get("uebernehmen", True):
                opts.update(vorschlag)
            for k in (CONF_OUTDOOR, CONF_WORKDAY):
                if user_input.get(k):
                    opts[k] = user_input[k]
                elif not user_input.get("uebernehmen", True):
                    opts.pop(k, None)
            return self.async_create_entry(title=NAME, data={}, options=opts)
        en = not str(self.hass.config.language or "de").startswith("de")
        schema = vol.Schema({
            vol.Optional("uebernehmen", default=True): BOOL,
            vol.Optional(CONF_OUTDOOR): TEMP,
            vol.Optional(CONF_WORKDAY): BIN,
        })
        return self.async_show_form(
            step_id="user", data_schema=self.add_suggested_values_to_schema(schema, vorschlag),
            description_placeholders={"gefunden": zusammenfassung(self._erkannt, en)})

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
            "erkennen", "raeume", "heizung", "holz", "regelung", "energie", "licht", "ansagen", "allgemein", "regeln", "wissen", "fertig"])

    # ----------------------------------------------------------------- Allgemein & Sicherheit
    async def async_step_allgemein(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        keys = [OPT_SPRACHE, OPT_T_MIN, OPT_T_MAX, OPT_MAX_AKTIONEN]
        if user_input is not None:
            self._merge(user_input, keys)
            return await self.async_step_init()
        return self._form("allgemein", vol.Schema({
            vol.Optional(OPT_SPRACHE): sel.SelectSelector(sel.SelectSelectorConfig(
                options=["auto", "de", "en"], translation_key="sprache")),
            vol.Optional(OPT_T_MIN): _num(5, 18, 0.5, "°C"),
            vol.Optional(OPT_T_MAX): _num(19, 30, 0.5, "°C"),
            vol.Optional(OPT_MAX_AKTIONEN): _num(5, 100, 5),
        }))

    # ----------------------------------------------------------------- Automatisch erkennen
    async def async_step_erkennen(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """Neu suchen: neue Räume, Lichter und Personen dazunehmen, Vorhandenes bleibt."""
        erg = await async_erkennen(self.hass)
        v = erg["vorschlag"]
        da = {r[CONF_CLIMATE] for r in self.opts[CONF_ROOMS]}
        neue = [r for r in v.get(CONF_ROOMS, []) if r[CONF_CLIMATE] not in da]
        neue_l = [x for x in v.get(CONF_LIGHTS, []) if x not in self.opts.get(CONF_LIGHTS, [])]
        neue_p = [x for x in v.get(CONF_PERSONS, []) if x not in self.opts.get(CONF_PERSONS, [])]
        if user_input is not None:
            ids = {r[CONF_ROOM_ID] for r in self.opts[CONF_ROOMS]}
            for r in neue:
                if r[CONF_CLIMATE] in user_input.get("raeume", []):
                    while r[CONF_ROOM_ID] in ids:
                        r[CONF_ROOM_ID] += "_2"
                    ids.add(r[CONF_ROOM_ID])
                    self.opts[CONF_ROOMS] = [*self.opts[CONF_ROOMS], r]
            if user_input.get("lichter") and neue_l:
                self.opts[CONF_LIGHTS] = [*self.opts.get(CONF_LIGHTS, []), *neue_l]
            if user_input.get("personen") and neue_p:
                self.opts[CONF_PERSONS] = [*self.opts.get(CONF_PERSONS, []), *neue_p]
            for k in (CONF_OUTDOOR, CONF_WORKDAY, CONF_BOILER, CONF_FLOW, OPT_TTS):
                if k in v and not self.opts.get(k) and user_input.get("rest", True):
                    self.opts[k] = v[k]
            return await self.async_step_init()
        en = not str(self.hass.config.language or "de").startswith("de")
        schema: dict = {}
        if neue:
            schema[vol.Optional("raeume", default=[r[CONF_CLIMATE] for r in neue])] = sel.SelectSelector(
                sel.SelectSelectorConfig(options=[sel.SelectOptionDict(value=r[CONF_CLIMATE], label=f"{r[CONF_ROOM_NAME]} ({r[CONF_CLIMATE]})")
                                                  for r in neue], multiple=True))
        schema[vol.Optional("lichter", default=bool(neue_l))] = BOOL
        schema[vol.Optional("personen", default=bool(neue_p))] = BOOL
        schema[vol.Optional("rest", default=True)] = BOOL
        return self.async_show_form(step_id="erkennen", data_schema=vol.Schema(schema), description_placeholders={
            "gefunden": zusammenfassung(erg, en), "neu_raeume": str(len(neue)), "neu_lichter": str(len(neue_l)),
            "neu_personen": str(len(neue_p))})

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
            neu[CONF_REGELT] = user_input.get(CONF_REGELT, False)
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
        keys = [CONF_OUTDOOR, CONF_WORKDAY, OPT_KOMFORT_AN, OPT_KOMFORT_TAGE, OPT_KOMFORT_MAX, OPT_KOMFORT_BLOCK,
                OPT_VORHEIZEN_AN, OPT_VORHEIZ_ZIEL, OPT_FENSTER_AN, OPT_FENSTER_ABFALL]
        if user_input is not None:
            self._merge(user_input, keys)
            return await self.async_step_init()
        return self._form("heizung", vol.Schema({
            vol.Optional(CONF_OUTDOOR): TEMP,
            vol.Optional(CONF_WORKDAY): BIN,
            vol.Optional(OPT_KOMFORT_AN): BOOL,
            vol.Optional(OPT_KOMFORT_TAGE): _num(2, 7, 1, "Tage"),
            vol.Optional(OPT_KOMFORT_MAX): _num(0.5, 4, 0.5, "°C"),
            vol.Optional(OPT_KOMFORT_BLOCK): sel.SelectSelector(sel.SelectSelectorConfig(
                options=["1", "2", "3", "4"], translation_key="zeitfenster")),
            vol.Optional(OPT_VORHEIZEN_AN): BOOL,
            vol.Optional(OPT_VORHEIZ_ZIEL): _num(16, 25, 0.5, "°C"),
            vol.Optional(OPT_FENSTER_AN): BOOL,
            vol.Optional(OPT_FENSTER_ABFALL): _num(0.3, 2, 0.1, "K"),
        }), {**self.opts, OPT_KOMFORT_BLOCK: str(self.opts.get(OPT_KOMFORT_BLOCK, DEFAULTS[OPT_KOMFORT_BLOCK]))})

    # ----------------------------------------------------------------- Holz
    async def async_step_holz(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """Wärmeerzeuger: Holzvergaser, Pufferspeicher, Wärmepumpe, Kessel oder keiner."""
        keys = [OPT_ERZEUGER, CONF_BOILER, CONF_FLOW, CONF_PUFFER_OBEN, CONF_PUFFER_MITTE, CONF_PUFFER_UNTEN,
                CONF_MEHR_FUEHLER_ANLAGE, OPT_HOLZ_VOLL, OPT_PUFFER_MIN,
                CONF_ERZEUGER_LAEUFT, OPT_LEISTUNG_AN, OPT_TAKT_STARTS]
        if user_input is not None:
            self._merge(user_input, keys)
            return await self.async_step_init()
        return self._form("holz", vol.Schema({
            vol.Optional(OPT_ERZEUGER): sel.SelectSelector(sel.SelectSelectorConfig(
                options=["holz", "puffer", "waermepumpe", "kessel", "keiner"], translation_key="erzeuger")),
            vol.Optional(CONF_BOILER): TEMP,
            vol.Optional(CONF_FLOW): TEMP,
            vol.Optional(CONF_PUFFER_OBEN): TEMP,
            vol.Optional(CONF_PUFFER_MITTE): TEMP,
            vol.Optional(CONF_PUFFER_UNTEN): TEMP,
            vol.Optional(CONF_MEHR_FUEHLER_ANLAGE): sel.EntitySelector(sel.EntitySelectorConfig(
                domain="sensor", device_class="temperature", multiple=True)),
            vol.Optional(OPT_HOLZ_VOLL): _num(40, 95, 1, "°C"),
            vol.Optional(OPT_PUFFER_MIN): _num(25, 60, 1, "°C"),
            vol.Optional(CONF_ERZEUGER_LAEUFT): sel.EntitySelector(sel.EntitySelectorConfig(
                domain=["sensor", "binary_sensor", "switch", "climate", "water_heater"])),
            vol.Optional(OPT_LEISTUNG_AN): _num(10, 3000, 10, "W"),
            vol.Optional(OPT_TAKT_STARTS): _num(2, 10, 1),
        }))

    # ----------------------------------------------------------------- Raumregelung
    async def async_step_regelung(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """Wie ARES die Räume regelt, die es selbst steuert („ARES regelt diesen Raum“)."""
        from .engine.regelung import REG_DEFAULTS
        felder = {
            "hysterese": _num(0, 2, 0.1, "K"), "fenster_verzoegerung": _num(0, 600, 10, "s"),
            "boost_minuten": _num(5, 60, 5, "min"), "vorlauf_voll": _num(35, 80, 1, "°C"),
            "vorlauf_schwach": _num(25, 70, 1, "°C"), "vorlauf_kalt": _num(15, 50, 1, "°C"),
            "ventil_max_schwach": _num(10, 100, 5, "%"), "ventil_max_kalt": _num(10, 100, 5, "%"),
            "minus_schwach": _num(0, 3, 0.5, "K"), "schutz_ab": _num(70, 95, 1, "°C"), "min_abstand": _num(1, 30, 1, "min"),
        }
        keys = [OPT_REG_PREFIX + k for k in felder] + [OPT_FRUEHER]
        if user_input is not None:
            self._merge(user_input, keys)
            return await self.async_step_init()
        werte = {OPT_REG_PREFIX + k: v for k, v in REG_DEFAULTS.items()}
        werte.update(self.opts)
        schema = {vol.Optional(OPT_FRUEHER): BOOL}
        schema.update({vol.Optional(OPT_REG_PREFIX + k): f for k, f in felder.items()})
        return self._form("regelung", vol.Schema(schema), werte)

    # ----------------------------------------------------------------- Energie (PV, Akku, Netz)
    async def async_step_energie(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """Solar, Akku und Netz: Energiefluss, Akku-Reichweite und Ersparnis."""
        keys = [CONF_PV_LEISTUNG, CONF_AKKU_SOC, CONF_AKKU_LADEN, CONF_AKKU_ENTLADEN, CONF_WR_LEISTUNG, CONF_NETZ,
                CONF_WR_HEUTE, CONF_EINSPEISUNG_HEUTE, OPT_AKKU_KWH, OPT_AKKU_MIN, OPT_AKKU_MAXW, OPT_PREIS, OPT_NETZ_AB]
        if user_input is not None:
            self._merge(user_input, keys)
            return await self.async_step_init()
        leistung = sel.EntitySelector(sel.EntitySelectorConfig(domain="sensor", device_class="power", multiple=True))
        energie = sel.EntitySelector(sel.EntitySelectorConfig(domain="sensor", device_class="energy"))
        return self._form("energie", vol.Schema({
            vol.Optional(CONF_PV_LEISTUNG): leistung,
            vol.Optional(CONF_WR_LEISTUNG): leistung,
            vol.Optional(CONF_NETZ): sel.EntitySelector(sel.EntitySelectorConfig(domain="sensor", device_class="power")),
            vol.Optional(CONF_AKKU_SOC): sel.EntitySelector(sel.EntitySelectorConfig(domain="sensor", device_class="battery", multiple=True)),
            vol.Optional(CONF_AKKU_LADEN): leistung,
            vol.Optional(CONF_AKKU_ENTLADEN): leistung,
            vol.Optional(OPT_AKKU_KWH): _num(0, 50, 0.1, "kWh"),
            vol.Optional(OPT_AKKU_MIN): _num(0, 50, 1, "%"),
            vol.Optional(OPT_AKKU_MAXW): _num(100, 10000, 50, "W"),
            vol.Optional(CONF_WR_HEUTE): energie,
            vol.Optional(CONF_EINSPEISUNG_HEUTE): energie,
            vol.Optional(OPT_PREIS): sel.NumberSelector(sel.NumberSelectorConfig(min=0, max=2, step=0.01, unit_of_measurement="€/kWh", mode=sel.NumberSelectorMode.BOX)),
            vol.Optional(OPT_NETZ_AB): _num(0, 300, 5, "W"),
        }))

    # ----------------------------------------------------------------- Licht & Anwesenheit
    async def async_step_licht(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        keys = [CONF_PERSONS, CONF_LIGHTS, OPT_LICHT_AN, OPT_LICHT_FENSTER, OPT_LICHT_TREFFER, OPT_ZEIT_AN,
                OPT_ZEIT_TAGE, OPT_ZEIT_TOL, OPT_DUNKEL, OPT_NUR_JEMAND, OPT_URLAUB_STD, OPT_SIMULIEREN]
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
            vol.Optional(OPT_URLAUB_STD): _num(6, 96, 6, "h"),
            vol.Optional(OPT_SIMULIEREN): BOOL,
        }))

    # ----------------------------------------------------------------- Ansagen
    async def async_step_ansagen(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        keys = [OPT_TTS, OPT_PLAYER, OPT_ANSAGE_VORSCHLAG, OPT_ANSAGE_HOLZ, OPT_RUHE_VON, OPT_RUHE_BIS,
                OPT_BERICHT_AN, OPT_BERICHT_ZEIT]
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
            vol.Optional(OPT_BERICHT_AN): BOOL,
            vol.Optional(OPT_BERICHT_ZEIT): sel.TimeSelector(),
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
        for k, v in regeln.get("vorheizen", {}).items():
            rid, art = k.split("|")
            rn = next((r.get(CONF_ROOM_NAME, rid) for r in self.opts.get(CONF_ROOMS, []) if r[CONF_ROOM_ID] == rid), rid)
            opts.append(sel.SelectOptionDict(value=f"vorheizen:{k}", label=f"🔥 {rn} {'frei' if art == 'frei' else 'werktags'} "
                                             f"bis {v['minute'] // 60:02d}:{v['minute'] % 60:02d} → {v['ziel']} °C"))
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
        en = not str(self.hass.config.language or "de").startswith("de")
        L = {"komfort": ("Komfort (Handänderungen am Thermostat)", "Comfort (manual thermostat changes)"),
             "licht": ("Licht & Licht-Regeln", "Lights & light rules"),
             "holz": ("Wärmeerzeuger (Holz, Puffer, Wärmepumpe)", "Heat source (wood, buffer, heat pump)"),
             "alles": ("ALLES (ARES fängt von vorne an)", "EVERYTHING (ARES starts from scratch)")}
        opt = lambda k: sel.SelectOptionDict(value=k, label=L[k][1 if en else 0])  # noqa: E731
        raeume = [sel.SelectOptionDict(value=f"raum:{r[CONF_ROOM_ID]}", label=f"🌡 {r.get(CONF_ROOM_NAME)}")
                  for r in self.opts[CONF_ROOMS]]
        return self.async_show_form(step_id="wissen", data_schema=vol.Schema({
            vol.Optional("was"): sel.SelectSelector(sel.SelectSelectorConfig(
                options=[opt("komfort"), opt("licht"), opt("holz"), *raeume, opt("alles")])),
            vol.Optional("sicher", default=False): BOOL}))
