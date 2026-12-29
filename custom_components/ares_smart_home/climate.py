"""ARES regelt Räume selbst: ein Thermostat „ARES <Raum>“ je Raum.

- mehrere Heizkörperthermostate, Raumfühler und Fenster je Raum
- Heiztabelle mit mehreren Wochenprogrammen (Automatik), Manuell, Aus, Boost
- „Nur heute anders“ bis zu einer Uhrzeit
- Holz + Puffer: bei schwacher Wärme bekommen Nebenräume weniger, Überhitzungsschutz öffnet alles
- wer 19 °C einstellt, bekommt 19 °C: Auf/Zu mit kleinem Schaltabstand und Vorausschau
"""
from __future__ import annotations

from datetime import datetime, timedelta
import logging
import time
from typing import Any

import voluptuous as vol

from homeassistant.components.climate import ClimateEntity, ClimateEntityFeature, HVACAction, HVACMode
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import ATTR_TEMPERATURE, STATE_ON, UnitOfTemperature
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import config_validation as cv, entity_platform
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity import async_generate_entity_id
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.event import async_call_later, async_track_state_change_event, async_track_time_interval
from homeassistant.helpers.restore_state import RestoreEntity
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .brain import AresBrain
from .const import (
    CONF_BOILER, CONF_CLIMATE, CONF_EXT_TEMP, CONF_FEUCHTE, CONF_FLOW, CONF_MEHR_FENSTER, CONF_MEHR_FUEHLER, CONF_MEHR_THERMOSTATE,
    CONF_HYST_OBEN, CONF_HYST_UNTEN, CONF_MISCHUNG, CONF_PUFFER_MITTE, CONF_PUFFER_OBEN, CONF_REGELT, CONF_ROOM_ID, CONF_ROOM_NAME, CONF_TEMP,
    CONF_VENTIL_VORGABE, CONF_WINDOW, DOMAIN, EVENT_HEIZPLAN, OPT_FRUEHER, OPT_HOLZ_VOLL, OPT_REG_PREFIX,
    OPT_ROOM_PRIORITY, OPT_SCHUTZ_FUEHLER, SIGNAL_UPDATE, VERSION,
)
from .engine import heizplan as HP, heizung, regelung as R

_LOG = logging.getLogger(__name__)
ZYKLUS = timedelta(minutes=2)
PRESET_BOOST = "boost"
PRESET_NONE = "none"
BAD = ("unavailable", "unknown", None)


def _hhmm(ts: float) -> str:
    return dt_util.as_local(dt_util.utc_from_timestamp(ts)).strftime("%H:%M")


def liste(v: Any) -> list[str]:
    if not v:
        return []
    return [v] if isinstance(v, str) else [x for x in v if x]


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, add: AddEntitiesCallback) -> None:
    brain: AresBrain = hass.data[DOMAIN][entry.entry_id]
    add([AresRaumThermostat(brain, r) for r in brain.opt.get("rooms", []) if r.get(CONF_REGELT)])
    plattform = entity_platform.async_get_current_platform()
    plattform.async_register_entity_service("heizplan_setzen", {vol.Required("plan"): dict}, "async_heizplan_setzen")
    plattform.async_register_entity_service("programm_waehlen", {vol.Required("programm"): cv.string},
                                            "async_programm_waehlen")
    plattform.async_register_entity_service("nur_heute", {vol.Required("temperatur"): vol.Coerce(float),
                                                          vol.Required("bis"): cv.string}, "async_nur_heute")
    plattform.async_register_entity_service("nur_heute_beenden", {}, "async_nur_heute_beenden")
    plattform.async_register_entity_service("testmodus", {vol.Required("an"): cv.boolean}, "async_testmodus")


class AresRaumThermostat(ClimateEntity, RestoreEntity):
    _attr_has_entity_name = True
    _attr_should_poll = False
    if hasattr(ClimateEntity, "native_temperature_unit"):  # ab HA 2026.12
        _attr_native_temperature_unit = UnitOfTemperature.CELSIUS
    else:
        _attr_temperature_unit = UnitOfTemperature.CELSIUS
    _attr_hvac_modes = [HVACMode.AUTO, HVACMode.HEAT, HVACMode.OFF]
    _attr_preset_modes = [PRESET_NONE, PRESET_BOOST]
    _attr_min_temp = 5.0
    _attr_max_temp = 30.0
    _attr_target_temperature_step = 0.5
    # Ab HA 2026.11 heißen die Temperatur-Attribute native_* (alte Namen erzeugen Warnungen).
    _NEU_IST = hasattr(ClimateEntity, "native_current_temperature")
    _NEU_SOLL = hasattr(ClimateEntity, "native_target_temperature")

    @property
    def _ist(self):
        return getattr(self, "_attr_native_current_temperature" if self._NEU_IST else "_attr_current_temperature", None)

    @_ist.setter
    def _ist(self, wert):
        setattr(self, "_attr_native_current_temperature" if self._NEU_IST else "_attr_current_temperature", wert)

    @property
    def _soll(self):
        return getattr(self, "_attr_native_target_temperature" if self._NEU_SOLL else "_attr_target_temperature", None)

    @_soll.setter
    def _soll(self, wert):
        setattr(self, "_attr_native_target_temperature" if self._NEU_SOLL else "_attr_target_temperature", wert)

    _attr_supported_features = (ClimateEntityFeature.TARGET_TEMPERATURE | ClimateEntityFeature.PRESET_MODE
                                | ClimateEntityFeature.TURN_ON | ClimateEntityFeature.TURN_OFF)
    _attr_icon = "mdi:radiator"
    _enable_turn_on_off_backwards_compatibility = False
    # große, selten nützliche Attribute nicht in der Datenbank speichern
    _unrecorded_attributes = frozenset({"heizplan", "fuehler", "thermostate", "grund", "plan", "aktualisiert"})

    def __init__(self, brain: AresBrain, raum: dict) -> None:
        self.brain = brain
        self.hass = brain.hass
        self.raum = raum
        self.rid = raum[CONF_ROOM_ID]
        name = raum.get(CONF_ROOM_NAME, self.rid)
        self._attr_name = None  # Name kommt vom Gerät: „ARES <Raum>“
        self._attr_unique_id = f"{brain.entry.entry_id}_regler_{self.rid}"
        # gleiche ID wie ein vorhandenes Gerät (z. B. altes ares_thermostat)? Dann automatisch _2 usw.
        self.entity_id = async_generate_entity_id("climate.ares_{}", self.rid, hass=self.hass)
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, f"{brain.entry.entry_id}_{self.rid}")}, name=f"ARES {name}",
            manufacturer="ARES Smart Home", model="Raumregelung", sw_version=VERSION)
        # kein via_device: ab HA 2026.12 bricht das Anlegen neuer Geräte damit ab
        self.trvs = liste(raum.get(CONF_CLIMATE)) + liste(raum.get(CONF_MEHR_THERMOSTATE))
        self.fuehler = liste(raum.get(CONF_TEMP)) + liste(raum.get(CONF_MEHR_FUEHLER))
        self.fenster = liste(raum.get(CONF_WINDOW)) + liste(raum.get(CONF_MEHR_FENSTER))
        self.ventile = liste(raum.get(CONF_VENTIL_VORGABE))
        self.ext = liste(raum.get(CONF_EXT_TEMP))
        self.mischung = raum.get(CONF_MISCHUNG, "mittel")
        self.vorrang = bool(raum.get(OPT_ROOM_PRIORITY))
        self._attr_hvac_mode = HVACMode.AUTO
        self._attr_preset_mode = PRESET_NONE
        self._soll = 20.0
        self._ist = None
        self._attr_hvac_action = HVACAction.IDLE
        self.store = Store(self.hass, 1, f"{DOMAIN}.raum.{brain.entry.entry_id}.{self.rid}")
        self.daten: dict = {}
        self.verlauf: list[tuple[float, float]] = []
        self.an: bool | None = None
        self.trv_stand: dict[str, dict] = {}
        self._fremd: dict | None = None
        self.ext_stand: dict[str, tuple[float, float]] = {}
        self.boost_bis = 0.0
        self.fenster_zu_seit: float | None = None
        self.fenster_war = False
        self.schutz_an = False
        self._schutz_ende = 0.0
        self.zustand: dict = {}
        self._geplant = None
        self._plan_soll: float | None = None

    # ------------------------------------------------------------------ Einstellungen
    def _fremd_jetzt(self) -> dict | None:
        """Hat gerade jemand anderes (z. B. die CCU) ein Thermostat aufgemacht? Dann wartet ARES."""
        jetzt = time.time()
        for trv, st in self.trv_stand.items():
            if st.get("fremd_art") == "auf" and st.get("fremd_bis", 0) > jetzt:
                return {"thermostat": trv, "bis": _hhmm(st["fremd_bis"])}
        return None

    def reg(self, key: str) -> Any:
        v = self.brain.opt.get(OPT_REG_PREFIX + key)
        return R.REG_DEFAULTS[key] if v is None else v

    @property
    def reg_opt(self) -> dict:
        o = {k: self.reg(k) for k in R.REG_DEFAULTS}
        o["kessel_voll"] = self.brain.p(OPT_HOLZ_VOLL)
        return o

    @property
    def plan(self) -> dict:
        return self.daten.setdefault("plan", HP.standard_plan(20.0, 17.0))

    def _f(self, eid: str | None, attr: str | None = None) -> float | None:
        return self.brain._f(eid, attr)

    # ------------------------------------------------------------------ Lebenszyklus
    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        self.daten = await self.store.async_load() or {}
        alt = await self.async_get_last_state()
        if alt is not None:
            if alt.attributes.get(ATTR_TEMPERATURE) is not None:
                self._soll = float(alt.attributes[ATTR_TEMPERATURE])
            if alt.state in (HVACMode.AUTO, HVACMode.HEAT, HVACMode.OFF):
                self._attr_hvac_mode = HVACMode(alt.state)
        elif self.trvs and (s := self.hass.states.get(self.trvs[0])) and s.attributes.get(ATTR_TEMPERATURE):
            t = float(s.attributes[ATTR_TEMPERATURE])
            if 5 <= t <= 25:
                self._soll = t
                if "plan" not in self.daten:
                    self.daten["plan"] = HP.standard_plan(max(t, 19.0), 17.0)
        self.hass.data.setdefault(f"{DOMAIN}_regler", {})[self.rid] = self.entity_id
        # gleich beim Start Heizplan & Thermostate zeigen – sonst sieht die Oberfläche den Raum
        # bis zum ersten Regeldurchlauf (einige Sekunden) als „ohne ARES“ und die Heizzeiten verschwinden kurz
        bleibt = ("ventil", "grund", "plan", "programm", "programm_id", "heizzeit", "naechster_wechsel",
                  "soll_wirksam", "lernschritte", "waermequelle", "fenster", "vorrang")
        self.zustand = {**({k: alt.attributes.get(k) for k in bleibt if k in alt.attributes} if alt is not None else {}),
                        "thermostate": self.trvs, "heizplan": self.plan, "mischung": self.mischung,
                        "testmodus": self.im_test}
        beobachten = [*self.fuehler, *self.fenster]
        for k in (CONF_BOILER, CONF_FLOW, CONF_PUFFER_OBEN, CONF_PUFFER_MITTE):
            if self.brain.opt.get(k):
                beobachten.append(self.brain.opt[k])
        if beobachten:
            self.async_on_remove(async_track_state_change_event(self.hass, beobachten, self._aenderung))
        self.async_on_remove(async_track_time_interval(self.hass, self._zyklus_cb, ZYKLUS))
        self.async_on_remove(async_call_later(self.hass, 5, self._zyklus_cb))
        self.async_on_remove(async_dispatcher_connect(
            self.hass, f"{SIGNAL_UPDATE}_{self.brain.entry.entry_id}", self._brain_update))

    async def async_will_remove_from_hass(self) -> None:
        self.hass.data.get(f"{DOMAIN}_regler", {}).pop(self.rid, None)
        await self._rueckfall()
        await self.store.async_save(self.daten)

    async def _rueckfall(self) -> None:
        """ARES geht weg: die Thermostate regeln selbst auf den Sollwert weiter."""
        for eid in self.ventile:
            await self._dienst("number", "set_value", {"entity_id": eid, "value": 100})
        for trv in self.trvs:
            await self._dienst("climate", "set_temperature",
                               {"entity_id": trv, "temperature": self._soll or 18})

    @property
    def im_test(self) -> bool:
        """Testmodus für alle Räume oder nur für diesen Raum."""
        return self.brain.testmodus or bool(self.raum.get("ares_test")) or bool(self.daten.get("test"))

    async def _dienst(self, domain: str, service: str, data: dict) -> bool:
        if self.im_test and not self.schutz_an:  # der Kesselschutz schaltet immer, auch im Testmodus
            # Testmodus: ARES rechnet mit, schaltet aber nichts – nur aufschreiben, was es getan hätte
            self.brain.test_merken(self.rid, self.raum.get(CONF_ROOM_NAME, self.rid), domain, service, data,
                                   getattr(self, "_letzter_grund", ""))
            return True
        try:
            await self.hass.services.async_call(domain, service, data, blocking=True,
                                                context=self.brain._ctx())
            return True
        except Exception as err:  # noqa: BLE001
            _LOG.warning("ARES %s: %s.%s %s fehlgeschlagen: %s", self.rid, domain, service, data, err)
            return False

    async def _speichern(self) -> None:
        await self.store.async_save(self.daten)

    # ------------------------------------------------------------------ Bedienung
    async def async_set_temperature(self, **kwargs: Any) -> None:
        if (t := kwargs.get(ATTR_TEMPERATURE)) is not None:
            self._soll = max(5.0, min(30.0, float(t)))
            if self._attr_hvac_mode == HVACMode.AUTO and abs(float(t) - (self._plan_soll or 0)) > 0.01:
                # in Automatik von Hand verstellt: gilt bis zur nächsten Heizzeit-Grenze
                self.daten["hand"] = {"t": self._soll, "bis_wechsel": self._wechsel_schluessel()}
        if (m := kwargs.get("hvac_mode")) is not None:
            self._attr_hvac_mode = HVACMode(m)
        await self._zyklus(sofort=True)

    async def async_set_hvac_mode(self, hvac_mode: HVACMode) -> None:
        self._attr_hvac_mode = hvac_mode
        self.daten.pop("hand", None)
        # bewusst neu gewählt: ein „von außen offen“-Halten endet (der Kesselschutz bleibt davon unberührt)
        for st in self.trv_stand.values():
            if st.get("fremd_art") == "auf" and st.get("fremd_bis", 0):
                # als bekannt merken, sonst erkennt ARES denselben Wert gleich wieder als „von außen“
                st.update(fremd_bis=0, ziel=st.get("fremd_wert"), ts=time.time() - 120)
        if hvac_mode == HVACMode.OFF:
            self.boost_bis = 0
            self._attr_preset_mode = PRESET_NONE
        await self._zyklus(sofort=True)

    async def async_turn_on(self) -> None:
        await self.async_set_hvac_mode(HVACMode.AUTO)

    async def async_turn_off(self) -> None:
        await self.async_set_hvac_mode(HVACMode.OFF)

    async def async_set_preset_mode(self, preset_mode: str) -> None:
        if preset_mode == PRESET_BOOST:
            self.boost_bis = time.time() + 60 * float(self.reg("boost_minuten"))
            if self._attr_hvac_mode == HVACMode.OFF:
                self._attr_hvac_mode = HVACMode.HEAT
        else:
            self.boost_bis = 0
        self._attr_preset_mode = preset_mode
        await self._zyklus(sofort=True)

    async def async_heizplan_setzen(self, plan: dict) -> None:
        self.daten["plan"] = HP.pruefe(plan)
        self.daten.pop("hand", None)
        await self._speichern()
        self.hass.bus.async_fire(EVENT_HEIZPLAN, {"entity_id": self.entity_id, "raum": self.rid})
        await self._zyklus(sofort=True)

    async def async_programm_waehlen(self, programm: str) -> None:
        p = dict(self.plan)
        p["aktiv"] = programm
        self.daten["plan"] = HP.pruefe(p)
        await self._speichern()
        await self._zyklus(sofort=True)

    async def async_nur_heute(self, temperatur: float, bis: str) -> None:
        h, m = (int(x) for x in bis.split(":")[:2])
        jetzt = dt_util.now()
        ende = jetzt.replace(hour=h % 24, minute=m, second=0, microsecond=0)
        if ende <= jetzt:
            ende += timedelta(days=1)
        self.daten["heute"] = {"t": max(5.0, min(30.0, float(temperatur))), "bis": ende.timestamp()}
        if self._attr_hvac_mode == HVACMode.OFF:
            self._attr_hvac_mode = HVACMode.AUTO
        await self._speichern()
        await self._zyklus(sofort=True)

    async def async_nur_heute_beenden(self) -> None:
        self.daten.pop("heute", None)
        await self._speichern()
        await self._zyklus(sofort=True)

    async def async_testmodus(self, an: bool) -> None:
        """Testmodus nur für diesen Raum: ARES rechnet mit, schaltet aber nichts (Kesselschutz schon)."""
        if an:
            self.daten["test"] = True
        else:
            self.daten.pop("test", None)
        await self._speichern()
        name = self.raum.get(CONF_ROOM_NAME, self.rid)
        self.brain._log("heizung", name, "Testmodus an – ARES schaltet hier nichts" if an else "Testmodus aus – ARES regelt wieder")
        if not an and self.raum.get("ares_test"):
            # war in der Einrichtung auf „Testen“ gestellt → dort auch zurück auf „ARES regelt“
            rooms = [dict(r, ares_test=False) if r.get(CONF_ROOM_ID) == self.rid else r for r in self.brain.opt.get("rooms", [])]
            for r in rooms:
                if r.get("ares_test") is False:
                    r.pop("ares_test")
            self.hass.config_entries.async_update_entry(self.brain.entry, options={**self.brain.entry.options, "rooms": rooms})
            return
        await self._zyklus(sofort=True)

    # ------------------------------------------------------------------ Ereignisse
    @callback
    def _aenderung(self, _event: Event) -> None:
        if self._geplant:
            return

        @callback
        def _los(_now: Any) -> None:
            self._geplant = None
            self.hass.async_create_task(self._zyklus())

        self._geplant = async_call_later(self.hass, 3, _los)

    @callback
    @callback
    def _brain_update(self) -> None:
        # Regel-Feinheiten des Raums (Mischung, Schaltabstand, Vorrang) ohne Neuladen übernehmen
        for r in self.brain.opt.get("rooms", []) or []:
            if r.get(CONF_ROOM_ID) == self.rid:
                if r != self.raum:
                    self.raum = r
                    self.mischung = r.get(CONF_MISCHUNG, "mittel")
                    self.vorrang = bool(r.get(OPT_ROOM_PRIORITY))
                    self.hass.async_create_task(self._zyklus(sofort=True))
                break

    async def _zyklus_cb(self, _now: Any = None) -> None:
        await self._zyklus()

    # ------------------------------------------------------------------ Heiztabelle
    def _ferien(self) -> bool:
        """Ferien für diesen Raum: der ARES-Ferien-Schalter oder ein eigener Ferien-Kalender des Raums
        (z. B. Schulferien eines anderen Bundeslands fürs Kinderzimmer)."""
        if self.brain.data.get("ferien"):
            return True
        kal = self.raum.get("ferien_kalender")
        st = self.hass.states.get(kal) if kal else None
        return bool(st and st.state == "on")

    def _werktag(self, tag) -> bool:
        heute = dt_util.now().date()
        if tag == heute:
            return not self.brain._frei(dt_util.now())
        return tag.weekday() < 5

    def _wechsel_schluessel(self) -> str:
        """Kennung der aktuellen Heizzeit – ändert sich, sobald eine Heizzeit beginnt oder endet."""
        s = self._plan_info(dt_util.now())
        return f"{s['programm_id']}|{s['heizzeit']}|{s['bis']}"

    def _plan_info(self, jetzt: datetime) -> dict:
        return HP.soll_jetzt(self.plan, jetzt, self._werktag(jetzt.date()), self._ferien(),
                             bool(self.brain.urlaub))

    def _plan_soll_berechnen(self) -> tuple[float, str]:
        jetzt = dt_util.now()
        heute = self.daten.get("heute")
        if heute and heute["bis"] > jetzt.timestamp():
            return heute["t"], f"Nur heute: {heute['t']:.1f} °C bis {_hhmm(heute['bis'])}"
        if heute:
            self.daten.pop("heute", None)
        info = self._plan_info(jetzt)
        hand = self.daten.get("hand")
        if hand and hand.get("bis_wechsel") == f"{info['programm_id']}|{info['heizzeit']}|{info['bis']}":
            return hand["t"], "Von Hand verstellt bis zur nächsten Heizzeit"
        if hand:
            self.daten.pop("hand", None)
        t = info["t"]
        grund = (f"{info['programm']}: Heizzeit bis {info['bis']}" if info["heizzeit"]
                 else f"{info['programm']}: übrige Zeit" + (f", nächste Heizzeit {info['bis']}" if info["bis"] else ""))
        try:
            off = self.brain.komfort_jetzt(self.rid, jetzt)
        except Exception:  # noqa: BLE001
            off = 0.0
        if off:
            t = max(5.0, min(30.0, t + off))
            grund += f" · Komfort {off:+.1f} °C".replace(".", ",")
        # früher starten: so früh, dass es zu Beginn der Heizzeit warm ist
        if not info["heizzeit"] and self.brain.p(OPT_FRUEHER):
            nxt = HP.naechste_heizzeit(self.plan, jetzt, self._werktag, self._ferien(),
                                       bool(self.brain.urlaub), tage=1)
            if nxt and nxt[1] > t:
                rd = self.brain.data.get("raeume", {}).get(self.rid, {})
                w = heizung.RaumWissen.from_dict(rd.get("aktiv") or rd.get("lernen"))
                ist = self._ist
                vorlauf = self._f(self.brain.opt.get(CONF_FLOW))
                aussen = self._f(self.brain.opt.get("outdoor_sensor"))
                minuten = heizung.minuten_bis_warm(w, nxt[1], ist, vorlauf, aussen)
                bis_start = (nxt[0] - jetzt).total_seconds() / 60
                if minuten is not None and 0 < bis_start <= min(minuten, 180):
                    return nxt[1], f"Früher gestartet: um {nxt[0].strftime('%H:%M')} {nxt[1]:.1f} °C"
        return t, grund

    def _schaltabstand(self) -> tuple[float, float]:
        """Schaltabstand oben/unten: eigener Wert des Raums, sonst der allgemeine."""
        allg = float(self.reg_opt["hysterese"])
        def wert(k):
            v = self.raum.get(k)
            try:
                return allg if v in (None, "") else max(0.0, float(v))
            except (TypeError, ValueError):
                return allg
        return wert(CONF_HYST_OBEN), wert(CONF_HYST_UNTEN)

    # ------------------------------------------------------------------ Hauptregelung
    async def _zyklus(self, sofort: bool = False) -> None:
        jetzt = time.time()
        o = self.reg_opt
        b = self.brain
        if self.fuehler:
            raum_f = [self._f(e) for e in liste(self.raum.get(CONF_TEMP))]
            zusatz_f = [self._f(e) for e in liste(self.raum.get(CONF_MEHR_FUEHLER))]
            werte = R.fuehler_auswahl(raum_f, zusatz_f, self.mischung)
        else:
            werte = [self._f(t, "current_temperature") for t in self.trvs]
        ist = R.mische(werte, self.mischung)
        self._ist = ist
        self._attr_current_humidity = self._f(self.raum.get(CONF_FEUCHTE)) if self.raum.get(CONF_FEUCHTE) else None
        if ist is not None and (not self.verlauf or self.verlauf[-1][1] != ist or jetzt - self.verlauf[-1][0] > 600):
            self.verlauf.append((jetzt, ist))
        self.verlauf = [p for p in self.verlauf if jetzt - p[0] <= 3 * 3600]
        trend = R.trend_kh(self.verlauf, jetzt)

        # Sollwert
        if self._attr_hvac_mode == HVACMode.AUTO:
            soll, plan_grund = self._plan_soll_berechnen()
            self._plan_soll = soll
            self._soll = soll
        else:
            plan_grund = "Manuell"
        soll = self._soll

        # Fenster (irgendeines offen = zu), danach kurze Pause
        offen = any((s := self.hass.states.get(e)) is not None and s.state == STATE_ON for e in self.fenster)
        if offen:
            self.fenster_zu_seit = None
            # Das Thermostat kann schneller absenken, als der Fensterkontakt gemeldet ist: dann war es keine Handänderung
            if not self.fenster_war and jetzt - (self.daten.get("hand") or {}).get("geraet_ts", 0) < 120:
                self.daten.pop("hand", None)
                if self._attr_hvac_mode == HVACMode.AUTO:
                    soll, plan_grund = self._plan_soll_berechnen()
                    self._plan_soll = self._soll = soll
        elif self.fenster_war and self.fenster_zu_seit is None:
            self.fenster_zu_seit = jetzt
        self.fenster_war = offen
        pause = offen or (self.fenster_zu_seit is not None and jetzt - self.fenster_zu_seit < float(o["fenster_verzoegerung"]))

        # Wärmequelle
        kessel = self._f(b.opt.get(CONF_BOILER))
        vorlauf = self._f(b.opt.get(CONF_FLOW))
        po, pm = self._f(b.opt.get(CONF_PUFFER_OBEN)), self._f(b.opt.get(CONF_PUFFER_MITTE))
        quelle = R.waermequelle(b.erzeuger, o, kessel, vorlauf, po, pm)
        se, q_grund = R.soll_wirksam(soll, quelle, self.vorrang, o)
        strom_v, self._strom = b.strom_versatz()
        se = round(se + strom_v, 1)
        grenze = R.ventil_grenze(quelle, self.vorrang, o)
        # Kesselschutz: eigener Fühler (z. B. derselbe wie in der CCU), sonst der Kesselfühler
        s_eid = b.opt.get(OPT_SCHUTZ_FUEHLER) or (b.opt.get(CONF_BOILER) if b.erzeuger in ("holz", "puffer") else None)
        war = self.schutz_an
        if s_eid:
            s_temp = self._f(s_eid)
            self.schutz_an = R.schutz(s_temp, float(o["schutz_ab"]), self.schutz_an)
        else:
            s_temp, self.schutz_an = None, False
        if war and not self.schutz_an:
            self._schutz_ende = jetzt
        if self.schutz_an != war:
            self.brain._log("schutz", self.raum.get(CONF_ROOM_NAME, self.rid),
                            (f"Kesselschutz: Kessel {s_temp:.0f} °C – alle Heizkörper auf" if self.schutz_an
                             else "Kesselschutz beendet – ARES regelt wieder") if s_temp is not None else "Kesselschutz")

        boost = self.boost_bis > jetzt
        if not boost and self._attr_preset_mode == PRESET_BOOST:
            self._attr_preset_mode = PRESET_NONE
        if self.schutz_an:
            ventil, grund = 100, (f"Kesselschutz: Kessel {s_temp:.0f} °C – alle Heizkörper auf" if s_temp is not None
                                  else "Kesselschutz: alle Heizkörper auf")
        elif self._attr_hvac_mode == HVACMode.OFF:
            ventil, grund = 0, "Aus"
        elif pause:
            ventil, grund = 0, "Fenster offen – Heizung pausiert"
        elif boost:
            ventil, grund = 100, f"Boost bis {time.strftime('%H:%M', time.localtime(self.boost_bis))}"
        elif not b.aktiv:
            ventil, grund = None, "ARES pausiert – Thermostate regeln selbst auf den Sollwert"
        elif ist is None:
            ventil, grund = None, "Raumfühler meldet nichts – Thermostate regeln selbst"
        else:
            hy, hy_u = self._schaltabstand()
            self.an = R.zweipunkt(self.an, ist, soll, se, trend, hy, hyst_unten=hy_u)
            ventil = grenze if self.an else 0
            if self.an:
                grund = f"Heizt bis {se + hy:.1f} °C"
            else:
                grund = f"Pause bis {min(soll, se) - hy_u:.1f} °C"
            if q_grund == "schwach":
                grund += " · Wärme knapp, Vorrang-Räume zuerst"
            elif grenze < 100 and self.an:
                grund += f" · Ventil max. {grenze} %"

        if getattr(self, "_strom", "") in ("günstig", "teuer") and ventil is not None and not pause:
            grund += " · Strom günstig – etwas vorheizen" if self._strom == "günstig" else " · Strom teuer – etwas weniger"
        self._letzter_grund = grund
        await self._ext_temp(ist)
        if ventil is None:
            for trv in self.trvs:
                await self._trv_selbst(trv, soll)
            self._attr_hvac_action = HVACAction.IDLE
        else:
            for trv in self.trvs:
                await self._trv(trv, ventil, ist)
            for eid in self.ventile:
                await self._ventil_vorgabe(eid, ventil)
            self._attr_hvac_action = (HVACAction.OFF if self._attr_hvac_mode == HVACMode.OFF and not self.schutz_an
                                      else HVACAction.HEATING if ventil > 0 else HVACAction.IDLE)

        info = self._plan_info(dt_util.now()) if self.daten.get("plan") or self._attr_hvac_mode == HVACMode.AUTO else {}
        heute = self.daten.get("heute")
        self.zustand = {
            "ventil": ventil, "grund": grund, "plan": plan_grund,
            "von_hand": bool(self.daten.get("hand")) and self._attr_hvac_mode == HVACMode.AUTO,
            "programm": info.get("programm"),
            "programm_id": info.get("programm_id"), "heizzeit": info.get("heizzeit"), "naechster_wechsel": info.get("bis"),
            "nur_heute": None if not heute else {"t": heute["t"], "bis": _hhmm(heute["bis"])},
            "soll_wirksam": round(se, 1), "fremd_offen": self._fremd_jetzt(), "testmodus": self.im_test,
            "warm_in_min": (self.brain.raum_status.get(self.rid) or {}).get("warm_in_min"),
            "plus_1k_min": (self.brain.raum_status.get(self.rid) or {}).get("plus_1k_min"),
            "lernschritte": (self.brain.raum_status.get(self.rid) or {}).get("lernschritte"),
            "testmodus_alle": self.brain.testmodus, "waermequelle": quelle, "fenster": pause, "vorrang": self.vorrang,
            "trend_k_h": trend, "fuehler": {e: self._f(e) for e in self.fuehler}, "mischung": self.mischung,
            "thermostate": self.trvs, "heizplan": self.plan, "ferien": self._ferien(), "ferien_kalender": self.raum.get("ferien_kalender"),
            "aktualisiert": dt_util.now().strftime("%H:%M:%S"),
        }
        self.async_write_ha_state()
        if sofort or int(jetzt) % 900 < 130:
            await self._speichern()

    @property
    def extra_state_attributes(self) -> dict:
        return self.zustand

    # ------------------------------------------------------------------ Ansteuerung
    async def _ext_temp(self, ist: float | None) -> None:
        if ist is None:
            return
        jetzt = time.time()
        for eid in self.ext:
            alt = self.ext_stand.get(eid)
            if alt is None or alt[0] != ist or jetzt - alt[1] > 1800:
                if await self._dienst("number", "set_value", {"entity_id": eid, "value": round(ist, 1)}):
                    self.ext_stand[eid] = (ist, jetzt)

    async def _ventil_vorgabe(self, eid: str, pct: int) -> None:
        if pct <= 0:
            return  # zu macht das Thermostat über den Sollwert
        s = self.hass.states.get(eid)
        if s is None or s.state in BAD:
            return
        try:
            if abs(float(s.state) - pct) < 1:
                return
        except ValueError:
            pass
        await self._dienst("number", "set_value", {"entity_id": eid, "value": pct})

    async def _trv_selbst(self, trv: str, soll: float) -> None:
        """Ohne Raumfühler: das Thermostat bekommt einfach den Sollwert."""
        s = self.hass.states.get(trv)
        if s is None or s.state in BAD:
            return
        try:
            if abs(float(s.attributes.get("temperature")) - soll) < 0.25 and s.state == "heat":
                return
        except (TypeError, ValueError):
            pass
        if s.state != "heat":
            await self._dienst("climate", "set_hvac_mode", {"entity_id": trv, "hvac_mode": "heat"})
        await self._dienst("climate", "set_temperature", {"entity_id": trv, "temperature": soll})

    async def _trv(self, trv: str, pct: int, ist: float | None) -> None:
        s = self.hass.states.get(trv)
        if s is None or s.state in BAD:
            return
        jetzt = time.time()
        if trv not in self.trv_stand:
            # nach Neustart/Umbenennen: zuletzt selbst gesendeten Wert kennen – sonst hielte ARES
            # seine eigene Öffnung für ein Aufmachen von außen (CCU)
            eigen = (self.daten.get("trv_ziel") or {}).get(trv)
            self.trv_stand[trv] = {"pct": None, "ts": time.time() if eigen is not None else 0.0, "ziel": eigen}
        st = self.trv_stand[trv]
        try:
            trv_soll = float(s.attributes.get("temperature"))
        except (TypeError, ValueError):
            trv_soll = None
        try:
            trv_ist = float(s.attributes.get("current_temperature"))
        except (TypeError, ValueError):
            trv_ist = None
        try:
            tmin, tmax = float(s.attributes.get("min_temp", 5.0)), float(s.attributes.get("max_temp", 30.0))
        except (TypeError, ValueError):
            tmin, tmax = 5.0, 30.0
        hat_vorgabe = bool(self.ventile)
        ziel = R.trv_ziel(pct, hat_vorgabe, trv_ist, ist, tmin, tmax)
        # Jemand anderes hat das Thermostat verstellt (CCU, Hand am Gerät, anderes System)?
        if st.get("fremd_bis", 0) > jetzt:
            if st.get("fremd_art") == "auf" and trv_soll is not None and trv_soll >= st.get("fremd_wert", tmax) - 0.5:
                return  # CCU hat aufgemacht – ARES lässt es offen
            if st.get("fremd_art") == "auf":
                st["fremd_bis"] = 0  # wurde von außen wieder zugemacht → ARES regelt wieder
        elif trv_soll is not None and not self.im_test and (
                (st["ziel"] is not None and jetzt - st["ts"] > 90 and abs(trv_soll - st["ziel"]) > 0.4)
                or (st["ziel"] is None and trv_soll >= min(tmax, 28.0) - 0.01)):
            if trv_soll >= min(tmax, 28.0) - 0.01:
                minuten = float(self.reg("fremd_auf_min"))
                st.update(fremd_bis=jetzt + 60 * minuten, fremd_art="auf", fremd_wert=trv_soll)
                self.brain._log("heizung", self.raum.get(CONF_ROOM_NAME, self.rid),
                                f"Thermostat wurde von außen aufgemacht ({trv_soll:.0f} °C) – ARES lässt es {minuten:.0f} min offen")
                self._fremd = {"art": "auf", "bis": _hhmm(jetzt + 60 * minuten)}
                self.async_write_ha_state()
                return
            if self.fenster_war or (self.fenster_zu_seit is not None and jetzt - self.fenster_zu_seit < 600):
                # Fenster offen oder eben erst zu: das Thermostat senkt selbst ab (CCU, Fenster-auf-Temperatur) –
                # das ist keine Handänderung
                if self.fenster_war and pct == 0 and trv_ist is not None and trv_soll <= trv_ist - 3:
                    return  # ist schon zu – nicht dauernd dagegen funken
                st.update(ziel=None, ts=jetzt)
            elif self.schutz_an or jetzt - self._schutz_ende < 900:
                # während/kurz nach dem Kesselschutz ist ein Zurückdrehen keine Handänderung
                st.update(ziel=None, ts=jetzt)
            elif self.reg("fremd_uebernehmen") and self._attr_hvac_mode == HVACMode.AUTO:
                # wie in der CCU: von Hand verstellt → gilt bis zur nächsten Schaltzeit
                self.daten["hand"] = {"t": round(trv_soll * 2) / 2, "bis_wechsel": self._wechsel_schluessel(),
                                      "geraet_ts": jetzt}
                self.brain._log("heizung", self.raum.get(CONF_ROOM_NAME, self.rid),
                                f"Thermostat von außen auf {trv_soll:.1f} °C gestellt – gilt bis zur nächsten Schaltzeit")
                st.update(ziel=trv_soll, ts=jetzt, fremd_bis=0)
                self.hass.async_create_task(self._speichern())
                self.hass.async_create_task(self._zyklus(sofort=True))
                return
        modus_falsch = s.state != "heat"
        neu = st["pct"] != pct
        abweichung = trv_soll is None or abs(trv_soll - (st["ziel"] if st["ziel"] is not None else ziel)) > 0.4
        nachziehen = (not hat_vorgabe and 0 < pct < 100 and trv_ist is not None and trv_soll is not None
                      and trv_ist >= trv_soll - 0.3)
        if not (neu or abweichung or modus_falsch or nachziehen or jetzt - st["ts"] > 3600):
            return
        eilig = pct in (0, 100) or st["pct"] is None or modus_falsch
        if not eilig and jetzt - st["ts"] < 60 * float(self.reg("min_abstand")):
            return
        if modus_falsch:
            await self._dienst("climate", "set_hvac_mode", {"entity_id": trv, "hvac_mode": "heat"})
        if trv_soll is None or abs(trv_soll - ziel) >= 0.25 or modus_falsch:
            if not await self._dienst("climate", "set_temperature", {"entity_id": trv, "temperature": ziel}):
                return
        st.update(pct=pct, ts=jetzt, ziel=ziel)
        if (self.daten.get("trv_ziel") or {}).get(trv) != ziel and not self.im_test:
            self.daten.setdefault("trv_ziel", {})[trv] = ziel
            self.hass.async_create_task(self._speichern())
