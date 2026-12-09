"""ARES-Gehirn: verbindet die Lern-Logik mit Home Assistant."""
from __future__ import annotations

from datetime import datetime, timedelta
import logging
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_HOME, STATE_ON, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Context, Event, HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_track_state_change_event, async_track_time_interval
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import (
    CONF_BOILER, CONF_CLIMATE, CONF_FLOW, CONF_LIGHTS, CONF_OUTDOOR, CONF_PERSONS,
    CONF_ROOM_ID, CONF_ROOM_NAME, CONF_ROOMS, CONF_TEMP, CONF_VALVE, CONF_WINDOW, CONF_WORKDAY,
    DEFAULTS, DOMAIN, EVENT_LEARNED, EVENT_PROPOSAL, OPT_ANSAGE_HOLZ, OPT_ANSAGE_VORSCHLAG,
    OPT_DUNKEL, OPT_HOLZ_VOLL, OPT_KOMFORT_AN, OPT_KOMFORT_BLOCK, OPT_KOMFORT_MAX, OPT_KOMFORT_TAGE, OPT_LICHT_AN,
    OPT_LICHT_FENSTER, OPT_LICHT_TREFFER, OPT_NUR_JEMAND, OPT_PLAYER, OPT_ROOM_LEARN, OPT_RUHE_BIS, OPT_RUHE_VON,
    OPT_TTS, OPT_ZEIT_AN, OPT_ZEIT_TAGE, OPT_ZEIT_TOL, SIGNAL_UPDATE, STORE_VERSION,
)
from .engine import heizung, holz, komfort, licht
from .engine.vorschlaege import Vorschlaege, Vorschlag

_LOGGER = logging.getLogger(__name__)
BAD = (None, STATE_UNAVAILABLE, STATE_UNKNOWN, "")


class AresBrain:
    """Hält Wissen, Zustände und Listener einer ARES-Installation."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.store = Store(hass, STORE_VERSION, f"{DOMAIN}.{entry.entry_id}")
        self.data: dict[str, Any] = {}
        self.vorschlaege = Vorschlaege()
        self.trends: dict[str, heizung.Trend] = {}
        self.raum_status: dict[str, dict] = {}
        self.holz_status: dict[str, Any] = {}
        self._unsub: list = []
        self._eigene: set[str] = set()        # Context-IDs unserer eigenen Aktionen
        self._ankunft: dict[str, datetime] = {}  # person -> Zeitpunkt Heimkunft
        self._basis_soll: dict[str, float] = {}  # Raum -> zuletzt automatisch gesetzter Sollwert
        self._save_pending = False

    # ------------------------------------------------------------------ Konfiguration
    @property
    def opt(self) -> dict:
        return {**self.entry.data, **self.entry.options}

    def p(self, key: str) -> Any:
        """Einstellung mit Standardwert."""
        v = self.opt.get(key)
        return DEFAULTS.get(key) if v is None else v

    @property
    def rooms(self) -> list[dict]:
        return self.opt.get(CONF_ROOMS, [])

    # ------------------------------------------------------------------ Start/Stopp
    async def async_start(self) -> None:
        stored = await self.store.async_load() or {}
        self.data = stored
        self.data.setdefault("raeume", {})
        self.data.setdefault("komfort", {})
        self.data.setdefault("holz", {"events": [], "burns": []})
        self.data.setdefault("personen", {})
        self.data.setdefault("lichter", {})
        self.data.setdefault("regeln", {"ankunft": {}, "zeit": {}})
        self.vorschlaege = Vorschlaege(self.data.get("vorschlaege"))

        o = self.opt
        watch = [r[CONF_CLIMATE] for r in self.rooms if r.get(CONF_CLIMATE)]
        if watch:
            self._unsub.append(async_track_state_change_event(self.hass, watch, self._climate_cb))
        persons = o.get(CONF_PERSONS, [])
        if persons:
            self._unsub.append(async_track_state_change_event(self.hass, persons, self._person_cb))
        lights = o.get(CONF_LIGHTS, [])
        if lights:
            self._unsub.append(async_track_state_change_event(self.hass, lights, self._light_cb))
        self._unsub.append(async_track_time_interval(self.hass, self._zyklus, timedelta(minutes=2)))
        self._unsub.append(async_track_time_interval(self.hass, self._minute, timedelta(minutes=1)))
        self._unsub.append(async_track_time_interval(self.hass, self._save_cb, timedelta(minutes=10)))
        if o.get(CONF_BOILER):
            self._unsub.append(async_track_time_interval(self.hass, self._holz_lernen, timedelta(hours=1)))

        @callback
        def _gestartet(_hass: HomeAssistant) -> None:
            # erst wenn alle Integrationen geladen sind, sonst fehlen Thermostate & Fühler
            self._zyklus()
            if self.opt.get(CONF_BOILER):
                self.hass.async_create_task(self._holz_lernen())

        self._unsub.append(async_at_started(self.hass, _gestartet))

    async def async_stop(self) -> None:
        for u in self._unsub:
            u()
        self._unsub.clear()
        await self._save()

    async def _save(self) -> None:
        self.data["vorschlaege"] = self.vorschlaege.as_dict()
        await self.store.async_save(self.data)
        self._save_pending = False

    @callback
    def _save_cb(self, *_: Any) -> None:
        if self._save_pending:
            self.hass.async_create_task(self._save())

    def _dirty(self) -> None:
        self._save_pending = True
        async_dispatcher_send(self.hass, f"{SIGNAL_UPDATE}_{self.entry.entry_id}")

    # ------------------------------------------------------------------ Hilfen
    def _f(self, entity_id: str | None, attr: str | None = None) -> float | None:
        if not entity_id:
            return None
        s = self.hass.states.get(entity_id)
        if s is None:
            return None
        v = s.attributes.get(attr) if attr else s.state
        if v in BAD:
            return None
        try:
            return float(v)
        except (TypeError, ValueError):
            return None

    def _frei(self, jetzt: datetime) -> bool:
        wd = self.opt.get(CONF_WORKDAY)
        if wd and (s := self.hass.states.get(wd)) and s.state in ("on", "off"):
            return s.state == "off"
        return jetzt.weekday() >= 5

    def _dunkel(self) -> bool:
        s = self.hass.states.get("sun.sun")
        if s is None:
            return True
        el = s.attributes.get("elevation")
        return el is None or float(el) < float(self.p(OPT_DUNKEL))

    def _ctx(self) -> Context:
        c = Context()
        self._eigene.add(c.id)
        if len(self._eigene) > 500:
            self._eigene = set(list(self._eigene)[-200:])
        return c

    def _von_hand(self, ctx: Context) -> bool:
        """Änderung durch einen Menschen (App/Dashboard) oder direkt am Gerät?"""
        if ctx.id in self._eigene or (ctx.parent_id and ctx.parent_id in self._eigene):
            return False
        if ctx.user_id:
            return True
        return ctx.parent_id is None  # am Gerät selbst (Schalter, Thermostat-Rad)

    def _vorschlag(self, v: Vorschlag) -> None:
        v.erstellt = dt_util.now().strftime("%d.%m.%Y %H:%M")
        if self.vorschlaege.neu(v):
            self.hass.bus.async_fire(EVENT_PROPOSAL, {"id": v.id, "quelle": v.quelle, "titel": v.titel, "text": v.text})
            _LOGGER.info("Neuer Vorschlag: %s", v.titel)
            if self.p(OPT_ANSAGE_VORSCHLAG):
                self._ansage(f"ARES hat etwas gelernt. {v.titel}. Bitte auf dem Tablet freigeben oder ablehnen.")
            self._dirty()

    def _ruhezeit(self) -> bool:
        jetzt = dt_util.now().strftime("%H:%M:%S")
        von, bis = str(self.p(OPT_RUHE_VON)), str(self.p(OPT_RUHE_BIS))
        return (von <= jetzt or jetzt < bis) if von > bis else (von <= jetzt < bis)

    def _ansage(self, text: str) -> None:
        tts, player = self.opt.get(OPT_TTS), self.opt.get(OPT_PLAYER)
        if not tts or not player or self._ruhezeit():
            return
        self.hass.async_create_task(self.hass.services.async_call(
            "tts", "speak", {"entity_id": tts, "media_player_entity_id": player, "message": text},
            context=self._ctx()))

    async def async_vergessen(self, was: str) -> None:
        """Gelerntes zurücksetzen: 'alles', 'komfort', 'licht', 'holz' oder 'raum:<id>'."""
        d = self.data
        if was in ("alles", "komfort"):
            d["komfort"] = {}
        if was in ("alles", "licht"):
            d["lichter"], d["regeln"] = {}, {"ankunft": {}, "zeit": {}}
            for pd in d["personen"].values():
                pd.pop("ankuenfte", None)
        if was in ("alles", "holz"):
            d["holz"] = {"events": [], "burns": []}
        if was == "alles":
            d["raeume"], d["personen"] = {}, {}
            self.vorschlaege = Vorschlaege()
        if was.startswith("raum:"):
            d["raeume"].pop(was[5:], None)
            d["komfort"].pop(was[5:], None)
        await self._save()
        self._dirty()

    # ------------------------------------------------------------------ Freigabe
    async def async_freigabe(self, vid: str, ok: bool) -> bool:
        if vid == "alle":
            ids = list(self.vorschlaege.offen)
        else:
            ids = [vid]
        erledigt = False
        for i in ids:
            v = self.vorschlaege.entscheiden(i, ok, dt_util.now().strftime("%d.%m. %H:%M"))
            if v is None:
                continue
            erledigt = True
            if ok:
                self._uebernehmen(v)
                self.hass.bus.async_fire(EVENT_LEARNED, {"id": v.id, "quelle": v.quelle, "titel": v.titel})
        if erledigt:
            await self._save()
            self._dirty()
        return erledigt

    def _uebernehmen(self, v: Vorschlag) -> None:
        d = v.daten
        if v.quelle == "heizung":
            self.data["raeume"].setdefault(d["raum"], {})["aktiv"] = d["wissen"]
        elif v.quelle == "komfort":
            self.data["komfort"].setdefault(d["raum"], {}).setdefault(d["slot"], {})["offset"] = d["offset"]
            self.data["komfort"][d["raum"]][d["slot"]]["log"] = {}
        elif v.quelle == "holz":
            self.data["holz"]["aktiv"] = d["wissen"]
        elif v.quelle == "licht":
            self.data["regeln"]["ankunft"].setdefault(d["person"], [])
            if d["licht"] not in self.data["regeln"]["ankunft"][d["person"]]:
                self.data["regeln"]["ankunft"][d["person"]].append(d["licht"])
        elif v.quelle == "zeit":
            self.data["regeln"]["zeit"][f"{d['licht']}|{d['art']}"] = d["minute"]

    async def async_regel_entfernen(self, art: str, schluessel: str) -> None:
        if art == "ankunft":
            person, li = schluessel.split("|", 1)
            if li in self.data["regeln"]["ankunft"].get(person, []):
                self.data["regeln"]["ankunft"][person].remove(li)
        else:
            self.data["regeln"]["zeit"].pop(schluessel, None)
        await self._save()
        self._dirty()

    # ------------------------------------------------------------------ Heizung (alle 2 Min.)
    @callback
    def _zyklus(self, *_: Any) -> None:
        now = dt_util.utcnow().timestamp()
        aussen = self._f(self.opt.get(CONF_OUTDOOR))
        vorlauf = self._f(self.opt.get(CONF_FLOW))
        for r in self.rooms:
            rid = r[CONF_ROOM_ID]
            ist = self._f(r.get(CONF_TEMP)) if r.get(CONF_TEMP) else self._f(r.get(CONF_CLIMATE), "current_temperature")
            soll = self._f(r.get(CONF_CLIMATE), "temperature")
            tr = self.trends.setdefault(rid, heizung.Trend())
            tr.add(now, ist)
            trend = tr.k_pro_h(now)
            ventil = self._ventil(r)
            rd = self.data["raeume"].setdefault(rid, {})
            w = heizung.RaumWissen.from_dict(rd.get("lernen"))
            fenster = r.get(CONF_WINDOW) and (s := self.hass.states.get(r[CONF_WINDOW])) and s.state == STATE_ON
            if not fenster and r.get(OPT_ROOM_LEARN, True) and heizung.lerne(w, ventil, trend, vorlauf, ist, aussen):
                rd["lernen"] = w.as_dict()
                self._save_pending = True
            aktiv = heizung.RaumWissen.from_dict(rd.get("aktiv") or rd.get("lernen"))
            self.raum_status[rid] = {
                "name": r.get(CONF_ROOM_NAME, rid), "ist": ist, "soll": soll, "trend_k_h": trend,
                "ventil": ventil, "fenster": bool(fenster),
                "warm_in_min": heizung.minuten_bis_warm(aktiv, soll, ist, vorlauf, aussen),
                "aufheizen_aktiv": aktiv.gain, "auskuehlen_aktiv": aktiv.loss,
                "aufheizen_gelernt": w.gain, "auskuehlen_gelernt": w.loss,
                "lernschritte": w.lernschritte,
            }
            self._heizung_vorschlag(r, rd, w)
        if self.opt.get(CONF_BOILER):
            self._holz_bewerten()
        async_dispatcher_send(self.hass, f"{SIGNAL_UPDATE}_{self.entry.entry_id}")

    def _ventil(self, r: dict) -> float | None:
        if r.get(CONF_VALVE):
            return self._f(r[CONF_VALVE])
        s = self.hass.states.get(r.get(CONF_CLIMATE, ""))
        if s is None or s.state in BAD:
            return None
        act = s.attributes.get("hvac_action")
        if act is None:
            return None
        return 100.0 if act == "heating" else 0.0

    def _heizung_vorschlag(self, r: dict, rd: dict, w: heizung.RaumWissen) -> None:
        """Nach genug Lernschritten: neues Wissen zur Freigabe vorschlagen."""
        if w.lernschritte < 50:
            return
        aktiv = rd.get("aktiv")
        if aktiv and abs(aktiv["gain"] - w.gain) < 0.15 * aktiv["gain"] and abs(aktiv["loss"] - w.loss) < 0.15 * aktiv["loss"]:
            return
        name = r.get(CONF_ROOM_NAME, r[CONF_ROOM_ID])
        vid = f"heizung|{r[CONF_ROOM_ID]}"
        if vid in self.vorschlaege.offen:
            return
        self._vorschlag(Vorschlag(
            id=vid, quelle="heizung", titel=f"{name}: Heizverhalten gelernt",
            text=f"Aus {w.lernschritte} Beobachtungen: der Raum heizt mit {w.gain * 100:.2f} und kühlt mit "
                 f"{w.loss * 100:.2f} (Punkte je Kelvin). Damit werden „warm in …“-Zeiten genauer.",
            details=[f"Aufheizen: {(aktiv or {}).get('gain', heizung.DEF_GAIN) * 100:.2f} → {w.gain * 100:.2f}",
                     f"Auskühlen: {(aktiv or {}).get('loss', heizung.DEF_LOSS) * 100:.2f} → {w.loss * 100:.2f}"],
            daten={"raum": r[CONF_ROOM_ID], "wissen": w.as_dict()}))

    # ------------------------------------------------------------------ Komfort
    @callback
    def _climate_cb(self, event: Event) -> None:
        old, new = event.data.get("old_state"), event.data.get("new_state")
        if old is None or new is None:
            return
        try:
            alt_t, neu_t = float(old.attributes.get("temperature")), float(new.attributes.get("temperature"))
        except (TypeError, ValueError):
            return
        if alt_t == neu_t:
            return
        r = next((x for x in self.rooms if x.get(CONF_CLIMATE) == new.entity_id), None)
        if r is None:
            return
        rid = r[CONF_ROOM_ID]
        jetzt = dt_util.now()
        frei = self._frei(jetzt)
        key = komfort.slot_key(frei, jetzt.hour, int(self.p(OPT_KOMFORT_BLOCK)))
        slot = self.data["komfort"].setdefault(rid, {}).setdefault(key, {"offset": 0.0, "log": {}})
        if new.context.id in self._eigene:
            return  # unsere eigene Anpassung
        if not self._von_hand(new.context):
            # Plan/Automatik hat gesetzt: gelernten Zuschlag draufrechnen
            self._basis_soll[rid] = neu_t
            off = slot.get("offset", 0.0)
            if off and new.context.id not in self._eigene:
                self.hass.async_create_task(self.hass.services.async_call(
                    "climate", "set_temperature", {"entity_id": new.entity_id, "temperature": neu_t + off},
                    context=self._ctx()))
            return
        if not self.p(OPT_KOMFORT_AN):
            return
        basis = self._basis_soll.get(rid, alt_t)
        delta = neu_t - basis
        noetig = int(self.p(OPT_KOMFORT_TAGE))
        neu = komfort.lerne(slot, delta, jetzt.date().isoformat(), noetig, float(self.p(OPT_KOMFORT_MAX)))
        name = r.get(CONF_ROOM_NAME, rid)
        self.data.setdefault("komfort_verlauf", []).append(
            f"{jetzt.strftime('%d.%m. %H:%M')} {name} von Hand auf {neu_t:.1f} °C")
        del self.data["komfort_verlauf"][:-30]
        if neu is not None:
            art, zeit = key.split("|")
            wann = ("an freien Tagen " if art == "frei" else "werktags ") + zeit.replace("-", "–")
            self._vorschlag(Vorschlag(
                id=f"komfort|{rid}|{key}", quelle="komfort",
                titel=f"{name} {wann}: {'wärmer' if neu > 0 else 'kühler'} ({neu:+.1f} °C)".replace(".", ","),
                text=f"Du hast im {name} {wann} an {noetig} Tagen von Hand "
                     f"{'höher' if neu > 0 else 'tiefer'} gestellt. Vorschlag: dort künftig {neu:+.1f} °C.",
                details=[f"Korrekturen: {', '.join(f'{x:+.1f}' for x in list(slot['log'].values())[-noetig:])} °C"],
                daten={"raum": rid, "slot": key, "offset": neu}))
        self._dirty()

    # ------------------------------------------------------------------ Anwesenheit + Licht
    @callback
    def _person_cb(self, event: Event) -> None:
        old, new = event.data.get("old_state"), event.data.get("new_state")
        if new is None or old is None or old.state == new.state:
            return
        pid = new.entity_id
        pd = self.data["personen"].setdefault(pid, {})
        jetzt = dt_util.now()
        if new.state == STATE_HOME and old.state not in BAD:
            self._ankunft[pid] = jetzt
            licht.heimkomm_merken(pd, jetzt.hour * 60 + jetzt.minute, self._frei(jetzt))
            pd["zuletzt_heim"] = jetzt.isoformat()
            # freigegebene Regel: Lichter einschalten, wenn dunkel
            regel = self.data["regeln"]["ankunft"].get(pid, [])
            if regel and self._dunkel():
                aus = [li for li in regel if (s := self.hass.states.get(li)) and s.state != STATE_ON]
                if aus:
                    self.hass.async_create_task(self.hass.services.async_call(
                        "light", "turn_on", {"entity_id": aus}, context=self._ctx()))
        elif old.state == STATE_HOME:
            pd["zuletzt_weg"] = jetzt.isoformat()
        self._dirty()

    @callback
    def _light_cb(self, event: Event) -> None:
        old, new = event.data.get("old_state"), event.data.get("new_state")
        if new is None or old is None or not (old.state != STATE_ON and new.state == STATE_ON):
            return
        if old.state in BAD or not self._von_hand(new.context):
            return
        jetzt = dt_util.now()
        tag = jetzt.date().isoformat()
        lid = new.entity_id
        dunkel = self._dunkel()
        if not self.p(OPT_LICHT_AN):
            return
        if dunkel and self.p(OPT_ZEIT_AN):
            licht.zeit_merken(self.data["lichter"].setdefault(lid, {}), tag, jetzt.hour * 60 + jetzt.minute,
                              self._frei(jetzt))
            self._zeit_vorschlag(lid, jetzt)
        for pid, t in list(self._ankunft.items()):
            if jetzt - t <= timedelta(minutes=int(self.p(OPT_LICHT_FENSTER))) and dunkel:
                pd = self.data["personen"].setdefault(pid, {})
                licht.ankunft_merken(pd, f"{tag}T{t.strftime('%H:%M')}", [lid])
                self._ankunft_vorschlag(pid, pd)
        self._dirty()

    def _name(self, eid: str) -> str:
        s = self.hass.states.get(eid)
        return s.name if s else eid

    def _ankunft_vorschlag(self, pid: str, pd: dict) -> None:
        schon = set(self.data["regeln"]["ankunft"].get(pid, []))
        abg = {k.split("|", 2)[2] for k in self.vorschlaege.abgelehnt if k.startswith(f"licht|{pid}|")}
        for li, n in licht.ankunft_vorschlaege(pd, abg | schon, min_treffer=int(self.p(OPT_LICHT_TREFFER))):
            pn, ln = self._name(pid), self._name(li)
            self._vorschlag(Vorschlag(
                id=f"licht|{pid}|{li}", quelle="licht",
                titel=f"Wenn {pn} heimkommt: {ln} einschalten",
                text=f"{pn} hat bei {n} der letzten {min(len(pd.get('ankuenfte', [])), licht.FENSTER)} Heimkünfte "
                     f"im Dunkeln „{ln}“ eingeschaltet. Soll ARES das künftig automatisch machen?",
                daten={"person": pid, "licht": li}))

    def _zeit_vorschlag(self, lid: str, jetzt: datetime) -> None:
        frei = self._frei(jetzt)
        art = "frei" if frei else "werktag"
        m = licht.zeit_muster(self.data["lichter"].get(lid, {}), frei, int(self.p(OPT_ZEIT_TAGE)), int(self.p(OPT_ZEIT_TOL)))
        if m is None or self.data["regeln"]["zeit"].get(f"{lid}|{art}") == m:
            return
        ln = self._name(lid)
        wann = "an freien Tagen" if frei else "werktags"
        self._vorschlag(Vorschlag(
            id=f"zeit|{lid}|{art}", quelle="zeit",
            titel=f"{ln} {wann} um {licht.hhmm(m)} einschalten (wenn dunkel)",
            text=f"Du schaltest „{ln}“ {wann} meistens gegen {licht.hhmm(m)} Uhr ein. "
                 f"Soll ARES das übernehmen? (nur wenn es dunkel und jemand zu Hause ist)",
            daten={"licht": lid, "art": art, "minute": m}))

    @callback
    def _minute(self, *_: Any) -> None:
        """Freigegebene Zeit-Regeln ausführen."""
        regeln = self.data["regeln"]["zeit"]
        if not regeln:
            return
        jetzt = dt_util.now()
        art = "frei" if self._frei(jetzt) else "werktag"
        m = jetzt.hour * 60 + jetzt.minute
        jemand = any((s := self.hass.states.get(p)) and s.state == STATE_HOME for p in self.opt.get(CONF_PERSONS, [])) \
            or not self.opt.get(CONF_PERSONS) or not self.p(OPT_NUR_JEMAND)
        if not jemand or not self._dunkel():
            return
        an = [k.split("|")[0] for k, v in regeln.items() if k.endswith(f"|{art}") and v == m]
        an = [li for li in an if (s := self.hass.states.get(li)) and s.state != STATE_ON]
        if an:
            self.hass.async_create_task(self.hass.services.async_call(
                "light", "turn_on", {"entity_id": an}, context=self._ctx()))

    def anwesenheit(self) -> dict:
        out = {}
        for pid in self.opt.get(CONF_PERSONS, []):
            s = self.hass.states.get(pid)
            pd = self.data["personen"].get(pid, {})
            erstes = licht.erstes_licht(pd)
            out[pid] = {
                "name": s.name if s else pid,
                "zu_hause": bool(s and s.state == STATE_HOME),
                "heim_werktags": licht.hhmm(licht.heimkomm_zeit(pd, False)),
                "heim_frei": licht.hhmm(licht.heimkomm_zeit(pd, True)),
                "erstes_licht": self._name(erstes) if erstes else None,
                "regel_lichter": [self._name(li) for li in self.data["regeln"]["ankunft"].get(pid, [])],
            }
        return out

    # ------------------------------------------------------------------ Holz
    async def _holz_lernen(self, *_: Any) -> None:
        o = self.opt
        ids = [x for x in (o.get(CONF_BOILER), o.get(CONF_FLOW), o.get(CONF_OUTDOOR)) if x]
        try:
            from homeassistant.components.recorder import get_instance
            from homeassistant.components.recorder.statistics import statistics_during_period
        except ImportError:  # pragma: no cover
            return
        start = dt_util.utcnow() - timedelta(days=10)
        try:
            stats = await get_instance(self.hass).async_add_executor_job(
                statistics_during_period, self.hass, start, None, set(ids), "5minute", None, {"mean"})
        except Exception as err:  # noqa: BLE001
            _LOGGER.warning("Holz: Verlauf nicht lesbar: %s", err)
            return

        def serie(eid):
            out = []
            for row in stats.get(eid, []) if eid else []:
                st_ = row.get("start")
                ts = st_.timestamp() if hasattr(st_, "timestamp") else float(st_)
                if row.get("mean") is not None:
                    out.append((ts, float(row["mean"])))
            return out

        k, v, a = serie(o.get(CONF_BOILER)), serie(o.get(CONF_FLOW)), serie(o.get(CONF_OUTDOOR))
        if len(k) < 24:
            return
        ev, bu = holz.ereignisse(k, v, a, 300)
        hd = self.data["holz"]
        hd["events"], hd["burns"] = holz.zusammenfuehren(hd.get("events", []), hd.get("burns", []), ev, bu)
        neu = holz.wissen_aus(hd["events"], hd["burns"], dt_util.utcnow().timestamp())
        hd["gelernt"] = neu
        hd["letztes_lernen"] = dt_util.now().strftime("%d.%m.%Y %H:%M")
        aktiv = hd.get("aktiv")
        anders = aktiv is None or abs(neu["k_grenze"] - aktiv["k_grenze"]) >= 1 or abs(neu["v_grenze"] - aktiv["v_grenze"]) >= 1
        if neu["n_gelernt_k"] >= 3 and anders:
            self._vorschlag(Vorschlag(
                id="holz|grenzen", quelle="holz",
                titel=f"Holz: nachlegen bei Kessel {neu['k_grenze']:.0f}° / Vorlauf {neu['v_grenze']:.0f}°",
                text=f"Aus {neu['n_gelernt_k']} Nachlegevorgängen gelernt.",
                details=[f"Eine Ladung reicht ca. {neu['brenndauer_median_h'] or '–'} h",
                         f"Kessel typisch max. {neu['kessel_max_typisch'] or '–'} °C"],
                daten={"wissen": neu}))
        await self._save()
        self._holz_bewerten()

    def _holz_bewerten(self) -> None:
        o = self.opt
        now = dt_util.utcnow().timestamp()
        k, v, a = self._f(o.get(CONF_BOILER)), self._f(o.get(CONF_FLOW)), self._f(o.get(CONF_OUTDOOR))
        tk = self.trends.setdefault("_kessel", heizung.Trend())
        tv = self.trends.setdefault("_vorlauf", heizung.Trend())
        tk.add(now, k)
        tv.add(now, v)
        kt, vt = tk.k_pro_h(now), tv.k_pro_h(now)
        hd = self.data["holz"]
        w = dict(hd.get("aktiv") or {"k_grenze": holz.DEF_K_GRENZE, "v_grenze": holz.DEF_V_GRENZE})
        w["k_voll"] = float(self.p(OPT_HOLZ_VOLL))
        status, rest, text = holz.bewerten(k, v, kt, vt, w)
        if status == "nachlegen" and self.holz_status.get("status") not in (None, "nachlegen") and self.p(OPT_ANSAGE_HOLZ):
            self._ansage("Hinweis von ARES: Der Holzkessel braucht Holz. Bitte jetzt nachlegen.")
        bd = holz.brenndauer_fuer(w, a)
        self.holz_status = {
            "status": status, "text": text, "restzeit_min": None if rest is None else int(round(rest * 60)),
            "kessel": k, "vorlauf": v, "kessel_trend": kt, "vorlauf_trend": vt,
            "k_grenze": w.get("k_grenze"), "v_grenze": w.get("v_grenze"), "k_voll": w.get("k_voll"),
            "brenndauer_h": None if bd is None else round(bd, 1),
            "nachlegen_gesamt": len(hd.get("events", [])),
            "letzte_nachlegen": [
                {"zeit": dt_util.as_local(dt_util.utc_from_timestamp(e["ts"])).strftime("%d.%m. %H:%M"),
                 "kessel": e["kessel"], "vorlauf": e["vorlauf"]} for e in hd.get("events", [])[-5:]][::-1],
            "gelernt_neu": hd.get("gelernt"), "letztes_lernen": hd.get("letztes_lernen"),
        }
