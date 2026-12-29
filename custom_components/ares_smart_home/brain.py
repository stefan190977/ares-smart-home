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
    CONF_REGELT, CONF_ROOM_ID, CONF_ROOM_NAME, CONF_ROOMS, CONF_TEMP, CONF_VALVE, CONF_WINDOW, CONF_WORKDAY, CONF_MEHR_FENSTER,
    DEFAULTS, DOMAIN, EVENT_BERICHT, EVENT_FENSTER, EVENT_LEARNED, EVENT_PROPOSAL, EVENT_URLAUB,
    CONF_ERZEUGER_LAEUFT, CONF_PUFFER_MITTE, CONF_PUFFER_OBEN, CONF_PUFFER_UNTEN, EVENT_SCHUTZ, EVENT_TAKTEN, OPT_ERZEUGER, OPT_LEISTUNG_AN, OPT_MAX_AKTIONEN,
    OPT_PUFFER_MIN, OPT_SPRACHE, OPT_T_MAX, OPT_T_MIN, OPT_TAKT_STARTS,
    OPT_ANSAGE_HOLZ, OPT_ANSAGE_VORSCHLAG, OPT_VORSCHLAG_PAUSE_H, OPT_BERICHT_AN, OPT_BERICHT_ZEIT, OPT_FENSTER_ABFALL, OPT_FENSTER_AN,
    OPT_SIMULIEREN, OPT_URLAUB_STD, OPT_VORHEIZ_ZIEL, OPT_VORHEIZEN_AN,
    OPT_DUNKEL, OPT_HOLZ_VOLL, OPT_KOMFORT_AN, OPT_KOMFORT_BLOCK, OPT_KOMFORT_MAX, OPT_KOMFORT_TAGE, OPT_LICHT_AN,
    OPT_LICHT_FENSTER, OPT_LICHT_TREFFER, OPT_NUR_JEMAND, OPT_PLAYER, OPT_ROOM_LEARN, OPT_RUHE_BIS, OPT_RUHE_VON,
    OPT_TTS, OPT_ZEIT_AN, OPT_ZEIT_TAGE, OPT_ZEIT_TOL, SIGNAL_UPDATE, STORE_VERSION,
)
from .engine import extras, heizung, holz, komfort, licht, puffer as PF, waerme
from .engine.vorschlaege import Vorschlaege, Vorschlag, empfehlung_allgemein, empfehlung_heizung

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
        self._gestartet_um = dt_util.utcnow()
        self._ankunft: dict[str, datetime] = {}  # person -> Zeitpunkt Heimkunft
        self._basis_soll: dict[str, float] = {}  # Raum -> zuletzt automatisch gesetzter Sollwert
        self._save_pending = False
        self.urlaub = False
        self._urlaub_bis_heim = False
        self._aktionen: list[float] = []
        self.erzeuger_status: dict[str, Any] = {}
        self._fenster: dict[str, float] = {}     # Raum -> Zeitpunkt, seit dem ein offenes Fenster vermutet wird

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
        """Räume. Regelt ARES einen Raum selbst, ist dessen Thermostat „ARES <Raum>“ (climate.ares_…)."""
        regler = self.hass.data.get(f"{DOMAIN}_regler", {})
        out = []
        for r in self.opt.get(CONF_ROOMS, []):
            if r.get(CONF_REGELT):
                eid = regler.get(r[CONF_ROOM_ID]) or self._regler_id(r[CONF_ROOM_ID])
                if eid:
                    r = {**r, CONF_CLIMATE: eid, CONF_VALVE: None}
            out.append(r)
        return out

    def _regler_id(self, rid: str) -> str | None:
        from homeassistant.helpers import entity_registry as er
        return er.async_get(self.hass).async_get_entity_id("climate", DOMAIN, f"{self.entry.entry_id}_regler_{rid}")

    # ------------------------------------------------------------------ Start/Stopp
    async def _lueften_nachladen(self) -> None:
        """Einmalig: offene Fenster der letzten 7 Tage aus der Home-Assistant-Historie holen,
        damit ARES sofort weiß, wie oft in einem Raum gelüftet wurde."""
        try:
            from homeassistant.components.recorder import get_instance, history
        except Exception:  # noqa: BLE001 – ohne Recorder einfach überspringen
            return
        ende = dt_util.utcnow()
        start = ende - timedelta(days=7)
        for r in self.opt.get("rooms", []) or []:
            rd = self.data["raeume"].setdefault(r[CONF_ROOM_ID], {})
            if "lueften" in rd:
                continue
            ids = [f for f in [r.get(CONF_WINDOW)] + list(r.get(CONF_MEHR_FENSTER) or []) if f]
            zeiten: list[float] = []
            for f in ids:
                try:
                    st = await get_instance(self.hass).async_add_executor_job(
                        history.state_changes_during_period, self.hass, start, ende, f)
                except Exception:  # noqa: BLE001
                    continue
                zeiten += [x.last_changed.timestamp() for x in st.get(f, []) if x.state == STATE_ON]
            log: list[int] = []
            for t in sorted(zeiten):  # mehrmals Auf/Zu innerhalb 30 Min. = einmal gelüftet
                if not log or t - log[-1] > 1800:
                    log.append(round(t))
            rd["lueften"] = log
            self._save_pending = True

    async def async_start(self) -> None:
        self._gestartet_um = dt_util.utcnow()
        stored = await self.store.async_load() or {}
        self.data = stored
        if self.opt.get("testmodus") and (self.data.get("test") or {}).get("seit") != self.opt.get("testmodus_seit"):
            self.data["test"] = {"seit": self.opt.get("testmodus_seit"), "anzahl": 0, "log": [], "zuletzt": {}}
        self.data.setdefault("raeume", {})
        self._wissen_je_quelle()
        self.hass.async_create_task(self._lueften_nachladen())
        self.data.setdefault("komfort", {})
        self.data.setdefault("holz", {"events": [], "burns": []})
        self.data.setdefault("personen", {})
        self.data.setdefault("lichter", {})
        self.data.setdefault("regeln", {"ankunft": {}, "zeit": {}})
        self.data["regeln"].setdefault("vorheizen", {})
        self.data.setdefault("woche", {})
        self.data.setdefault("vorheizen_erledigt", {})
        self.vorschlaege = Vorschlaege(self.data.get("vorschlaege"))
        self._komfort_bereinigen()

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
            self._unsub.append(async_track_time_interval(self.hass, self._holz_lernen_wenn, timedelta(hours=1)))
        if o.get(CONF_ERZEUGER_LAEUFT):
            self._unsub.append(async_track_state_change_event(self.hass, [o[CONF_ERZEUGER_LAEUFT]], self._erzeuger_cb))

        @callback
        def _gestartet(_hass: HomeAssistant) -> None:
            # erst wenn alle Integrationen geladen sind, sonst fehlen Thermostate & Fühler
            self._zyklus()
            if self.opt.get(CONF_BOILER) and self.erzeuger == "holz":
                self.hass.async_create_task(self._holz_lernen())

        self._unsub.append(async_at_started(self.hass, _gestartet))

        @callback
        def _freigabe_event(ev: Event) -> None:
            # Knopf „Freigeben/Ablehnen“ vom Tablet (script.ares_freigabe → Event ares_freigabe {id, ok})
            ok = str(ev.data.get("ok", "")).lower() in ("true", "1", "ja", "on", "yes")
            self.hass.async_create_task(self.async_freigabe(str(ev.data.get("id", "")), ok))

        self._unsub.append(self.hass.bus.async_listen("ares_freigabe", _freigabe_event))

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
    @property
    def en(self) -> bool:
        """Texte auf Englisch: nach Einstellung, sonst nach der Sprache von Home Assistant."""
        wahl = self.p(OPT_SPRACHE)
        if wahl in ("de", "en"):
            return wahl == "en"
        return not str(self.hass.config.language or "de").lower().startswith("de")

    @property
    def erzeuger(self) -> str:
        return str(self.p(OPT_ERZEUGER) or "holz")

    async def _holz_lernen_wenn(self, *_: Any) -> None:
        if self.erzeuger == "holz":
            await self._holz_lernen()

    async def async_quelle_gewechselt(self) -> None:
        """Holz ↔ Gas & Co. im laufenden Betrieb: nichts neu laden, die Thermostate bleiben unberührt."""
        self._wissen_je_quelle()
        holz = bool(self.opt.get(CONF_BOILER)) and self.erzeuger == "holz"
        self.holz_status = {}
        alt = getattr(self, "holz_ent", None)
        if holz:
            self._holz_bewerten()
            self.hass.async_create_task(self._holz_lernen_wenn())
            if alt is None and getattr(self, "holz_add", None):
                from .sensor import AresHolz
                self.holz_ent = AresHolz(self)
                self.holz_add([self.holz_ent])
        elif alt is not None:
            self.holz_ent = None
            await alt.async_remove()
        self._dirty()

    def _wissen_je_quelle(self) -> None:
        """Gelerntes (Aufheizen/Auskühlen) je Wärmequelle getrennt halten.

        Wurde umgeschaltet (z. B. Holz → Gas), legt ARES die Werte der alten Quelle beiseite und holt die der
        neuen zurück. Gibt es für die neue Quelle noch nichts, lernt ARES von den bisherigen Werten aus weiter."""
        from .select import quelle_von
        q = quelle_von(self.opt)
        for rid, rd in self.data["raeume"].items():
            alt = rd.get("quelle") or self.opt.get("wissen_war_quelle") or q
            if alt != q:
                je = rd.setdefault("je_quelle", {})
                je[alt] = {k: rd[k] for k in ("lernen", "aktiv", "sauber") if rd.get(k) is not None}
                gespeichert = je.get(q)
                if gespeichert:
                    for k in ("lernen", "aktiv", "sauber"):
                        if k in gespeichert:
                            rd[k] = gespeichert[k]
                        else:
                            rd.pop(k, None)
                self._log("heizung", rd.get("name") or rid,
                          (f"Heat source {alt} → {q}: " + ("learned values restored" if gespeichert else "keeps learning"))
                          if self.en else (f"Wärmequelle {alt} → {q}: " + ("Gelerntes zurückgeholt" if gespeichert else "lernt weiter")))
                self._save_pending = True
            rd["quelle"] = q

    @property
    def aktiv(self) -> bool:
        """Darf ARES selbst schalten? (Pause-Schalter)"""
        return self.data.get("aktiv", True)

    async def async_aktiv_setzen(self, an: bool) -> None:
        self.data["aktiv"] = an
        self._log("schutz", ("ARES automation " + ("on" if an else "paused")) if self.en
                  else ("ARES-Automatik " + ("an" if an else "pausiert")))
        await self._save()
        self._dirty()

    def _aktion(self, domain: str, service: str, data: dict) -> bool:
        """Einziger Weg, auf dem ARES etwas schaltet – mit Pause-Schalter, Temperaturgrenzen und Bremse."""
        if domain != "tts" and not self.aktiv:
            return False
        jetzt = dt_util.utcnow().timestamp()
        verlauf = [t for t in self._aktionen if jetzt - t < 600]
        self._aktionen = verlauf
        if domain != "tts" and len(verlauf) >= int(self.p(OPT_MAX_AKTIONEN)):
            self.data["aktiv"] = False
            text = ("Too many actions in 10 minutes – ARES paused itself for safety." if self.en
                    else "Zu viele Aktionen in 10 Minuten – ARES hat sich zur Sicherheit pausiert.")
            self._log("schutz", "ARES", text)
            self.hass.bus.async_fire(EVENT_SCHUTZ, {"grund": "bremse", "text": text})
            from homeassistant.components import persistent_notification
            persistent_notification.async_create(self.hass, text, title="ARES Smart Home", notification_id="ares_schutz")
            self._dirty()
            return False
        if domain == "climate" and "temperature" in data:
            t = float(data["temperature"])
            lo, hi = float(self.p(OPT_T_MIN)), float(self.p(OPT_T_MAX))
            s = self.hass.states.get(data.get("entity_id", ""))
            if s is not None:
                lo = max(lo, float(s.attributes.get("min_temp", lo)))
                hi = min(hi, float(s.attributes.get("max_temp", hi)))
            data = {**data, "temperature": round(max(lo, min(hi, t)), 1)}
        self._aktionen.append(jetzt)
        self.hass.async_create_task(self.hass.services.async_call(domain, service, data, context=self._ctx()))
        return True

    def _wann(self, frei: bool) -> str:
        if self.en:
            return "on days off" if frei else "on workdays"
        return "an freien Tagen" if frei else "werktags"

    def _log(self, art: str, titel: str, text: str = "") -> None:
        """Ereignis-Protokoll für die Karte (die letzten 150 Einträge)."""
        p = self.data.setdefault("protokoll", [])
        p.append({"ts": dt_util.now().isoformat(timespec="seconds"), "art": art, "titel": titel, "text": text})
        del p[:-150]
        self._save_pending = True

    def _zaehle(self, key: str, n: int = 1) -> None:
        w = self.data.setdefault("woche", {})
        w[key] = w.get(key, 0) + n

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

    # ------------------------------------------------------------------ Batterien
    def batterien(self) -> list[dict]:
        """Alle Batterien im Haus (oder nur die der ARES-Geräte), schlechteste zuerst."""
        from homeassistant.helpers import entity_registry as er

        from .engine import batterie

        warnen, kritisch = float(self.opt.get("batterie_warnen", 25)), float(self.opt.get("batterie_kritisch", 10))
        reg = er.async_get(self.hass)
        eigene_geraete = None
        if not self.opt.get("batterie_alle", True):
            eigene_geraete = set()
            for r in self.rooms:
                for k in (CONF_CLIMATE, CONF_TEMP, CONF_WINDOW):
                    e = reg.async_get(r.get(k) or "")
                    if e and e.device_id:
                        eigene_geraete.add(e.device_id)
        ausschluss = set(self.opt.get("akku_soc") or []) | set(self.opt.get("batterie_ignorieren") or [])
        out = []
        for st in self.hass.states.async_all(("sensor", "binary_sensor")):
            if st.attributes.get("device_class") != "battery" or st.entity_id in ausschluss:
                continue
            e = reg.async_get(st.entity_id)
            if e and (e.platform in batterie.PLATTFORM_WEG or e.disabled_by or e.hidden_by):
                continue
            if batterie.KEIN_GERAET.search(f"{st.entity_id} {st.name}"):
                continue
            if eigene_geraete is not None and (not e or e.device_id not in eigene_geraete):
                continue
            wert, schwach = None, False
            if st.entity_id.startswith("binary_sensor."):
                if st.state not in ("on", "off"):
                    continue
                schwach = st.state == "on"
            else:
                try:
                    wert = float(st.state)
                except ValueError:
                    continue
                if wert <= 0:
                    continue  # 0 % meldet meist „weiß nicht“
            out.append({"entity": st.entity_id, "name": st.name, "wert": wert, "schwach": schwach,
                        "stufe": batterie.stufe(wert, schwach, warnen, kritisch)})
        out.sort(key=lambda x: (-x["stufe"], x["wert"] if x["wert"] is not None else 101))
        return out

    def _batterien_pruefen(self) -> None:
        """Einmal pro Stunde: schlechter gewordene Batterien melden (nicht in der Ruhezeit)."""
        from .engine import batterie

        jetzt = dt_util.utcnow().timestamp()
        if jetzt - getattr(self, "_bat_zuletzt", 0) < 3600 or not self.opt.get("batterie_melden", True):
            return
        if self._ruhezeit():
            return
        self._bat_zuletzt = jetzt
        liste = self.batterien()
        stand = {b["entity"]: b["stufe"] for b in liste}
        alt = self.data.setdefault("batterie_gemeldet", {})
        neu = batterie.neu_zu_melden(alt, stand)
        # wieder gut → vergessen, damit beim nächsten Mal wieder gemeldet wird
        for e in list(alt):
            if stand.get(e, 0) == 0:
                alt.pop(e)
        if not neu:
            return
        for e in neu:
            alt[e] = stand[e]
        zeilen = []
        for b in liste:
            if b["entity"] in neu:
                zeilen.append(f"{b['name']}: " + ("schwach" if b["schwach"] else f"{b['wert']:.0f} %"))
        titel = "ARES: battery low" if self.en else "ARES: Batterie schwach"
        text = "\n".join(zeilen)
        self._log("batterie", titel, ", ".join(zeilen))
        ziel = self.opt.get("benachrichtigung")
        if ziel:
            self.hass.async_create_task(self.hass.services.async_call("notify", ziel, {"title": titel, "message": text}))
        else:
            self.hass.async_create_task(self.hass.services.async_call(
                "persistent_notification", "create", {"title": titel, "message": text, "notification_id": "ares_batterie"}))
        self._save_pending = True

    # ------------------------------------------------------------------ Strompreis
    def strom_preise(self) -> list[float | None]:
        from .engine import strom

        sid = self.opt.get("strom_preis_sensor")
        st = self.hass.states.get(sid) if sid else None
        return strom.stunden_preise(dict(st.attributes), dt_util.now()) if st else []

    def strom_versatz(self) -> tuple[float, str]:
        """Sollwert-Versatz nach Strompreis (nur wenn eingeschaltet)."""
        if not self.opt.get("strom_an") or not self.opt.get("strom_preis_sensor"):
            return 0.0, ""
        from .engine import strom

        return strom.versatz(self.strom_preise(), dt_util.now().hour,
                             float(self.opt.get("strom_plus", 0.5)), float(self.opt.get("strom_minus", 0.5)))

    # ------------------------------------------------------------------ Testmodus
    @property
    def testmodus(self) -> bool:
        return bool(self.opt.get("testmodus"))

    def test_merken(self, rid: str, name: str, domain: str, service: str, data: dict, grund: str) -> None:
        """Was ARES im Testmodus geschaltet hätte – mit dem, was wirklich eingestellt ist."""
        t = self.data.setdefault("test", {"seit": self.opt.get("testmodus_seit") or dt_util.now().date().isoformat(), "anzahl": 0, "log": [], "zuletzt": {}})
        eid = data.get("entity_id")
        wert = data.get("temperature", data.get("value", data.get("hvac_mode")))
        key = f"{eid}|{service}"
        if t["zuletzt"].get(key) == wert:
            return
        t["zuletzt"][key] = wert
        s = self.hass.states.get(eid) if isinstance(eid, str) else None
        if s is None:
            wirklich = None
        elif service == "set_temperature":
            wirklich = s.attributes.get("temperature")
        elif service == "set_hvac_mode":
            wirklich = s.state
        else:
            wirklich = s.state
        t["anzahl"] += 1
        t["log"].append({"ts": dt_util.now().isoformat(timespec="seconds"), "raum": rid, "name": name, "entity": eid,
                         "dienst": service, "wert": wert, "wirklich": wirklich, "grund": grund})
        del t["log"][:-400]
        self._save_pending = True

    def _von_hand(self, ctx: Context) -> bool:
        """Änderung durch einen Menschen (App/Dashboard) oder direkt am Gerät?"""
        if ctx.id in self._eigene or (ctx.parent_id and ctx.parent_id in self._eigene):
            return False
        if timedelta(0) <= dt_util.utcnow() - self._gestartet_um < timedelta(minutes=10):
            return False  # nach dem Start melden sich alle Geräte – das ist niemand von Hand
        if ctx.user_id:
            return True
        return ctx.parent_id is None  # am Gerät selbst (Schalter, Thermostat-Rad)

    def _vorschlag(self, v: Vorschlag) -> None:
        v.erstellt = dt_util.now().strftime("%d.%m.%Y %H:%M")
        if not v.empfehlung:
            v.empfehlung, v.empfehlung_grund = empfehlung_allgemein(v.sicherheit, self.en)
        pause_h = float(self.p(OPT_VORSCHLAG_PAUSE_H) or 0)
        if self.vorschlaege.neu(v, dt_util.utcnow().timestamp(), pause_h * 3600):
            self._zaehle("vorschlaege")
            self._log("vorschlag", v.titel, "New suggestion" if self.en else "Neuer Vorschlag")
            self.hass.bus.async_fire(EVENT_PROPOSAL, {"id": v.id, "quelle": v.quelle, "titel": v.titel, "text": v.text,
                                                      "sicherheit": v.sicherheit})
            _LOGGER.info("Neuer Vorschlag: %s", v.titel)
            if self.p(OPT_ANSAGE_VORSCHLAG):
                self._ansage(f"ARES learned something. {v.titel}. Please approve or reject it on the dashboard." if self.en
                             else f"ARES hat etwas gelernt. {v.titel}. Bitte auf dem Tablet freigeben oder ablehnen.")
            self._dirty()

    def _ruhezeit(self) -> bool:
        jetzt = dt_util.now().strftime("%H:%M:%S")
        von, bis = str(self.p(OPT_RUHE_VON)), str(self.p(OPT_RUHE_BIS))
        return (von <= jetzt or jetzt < bis) if von > bis else (von <= jetzt < bis)

    def _ansage(self, text: str) -> None:
        tts, player = self.opt.get(OPT_TTS), self.opt.get(OPT_PLAYER)
        if not tts or not player or self._ruhezeit():
            return
        self._log("ansage", "Announcement" if self.en else "Ansage", text)
        self._aktion("tts", "speak", {"entity_id": tts, "media_player_entity_id": player, "message": text})

    async def async_vergessen(self, was: str) -> None:
        """Gelerntes zurücksetzen: 'alles', 'komfort', 'licht', 'holz' oder 'raum:<id>'."""
        d = self.data
        if was in ("alles", "komfort"):
            d["komfort"] = {}
        if was in ("alles", "licht"):
            d["lichter"], d["regeln"] = {}, {"ankunft": {}, "zeit": {}, "vorheizen": {}}
            for pd in d["personen"].values():
                pd.pop("ankuenfte", None)
        if was in ("alles", "holz"):
            d["holz"] = {"events": [], "burns": []}
            d.pop("erzeuger", None)
            self.erzeuger_status = {}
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
            vor = self.vorschlaege.offen.get(i)
            vorher = self._zustand_holen(vor) if (ok and vor) else None
            v = self.vorschlaege.entscheiden(i, ok, dt_util.now().strftime("%d.%m. %H:%M"), vorher, dt_util.utcnow().timestamp())
            if v is None:
                continue
            erledigt = True
            self._zaehle("freigegeben" if ok else "abgelehnt")
            self._log("freigabe", v.titel, ("approved" if ok else "rejected") if self.en else ("freigegeben" if ok else "abgelehnt"))
            if ok:
                self._uebernehmen(v)
                self.hass.bus.async_fire(EVENT_LEARNED, {"id": v.id, "quelle": v.quelle, "titel": v.titel})
        if erledigt:
            await self._save()
            self._dirty()
        return erledigt

    # ------------------------------------------------------------------ Rückgängig / Doch übernehmen
    def _ort(self, v: Vorschlag) -> tuple[dict, str] | None:
        """Wo ein Vorschlag seinen Wert ablegt (Behälter, Schlüssel)."""
        d, q = v.daten, v.quelle
        if q == "heizung":
            return self.data["raeume"].setdefault(d["raum"], {}), "aktiv"
        if q == "komfort":
            return self.data["komfort"].setdefault(d["raum"], {}).setdefault(d["slot"], {"offset": 0.0, "log": {}}), "offset"
        if q == "holz":
            return self.data["holz"], "aktiv"
        if q == "zeit":
            return self.data["regeln"]["zeit"], f"{d['licht']}|{d['art']}"
        if q == "vorheizen":
            return self.data["regeln"]["vorheizen"], f"{d['raum']}|{d['art']}"
        return None

    def _zustand_holen(self, v: Vorschlag | None) -> dict | None:
        if v is None:
            return None
        if v.quelle == "licht":
            return {"drin": v.daten["licht"] in self.data["regeln"]["ankunft"].get(v.daten["person"], [])}
        ort = self._ort(v)
        if ort is None:
            return None
        beh, key = ort
        return {"da": key in beh, "wert": beh.get(key)}

    def _zustand_setzen(self, v: Vorschlag, vorher: dict | None) -> None:
        if vorher is None:
            return
        if v.quelle == "licht":
            liste = self.data["regeln"]["ankunft"].setdefault(v.daten["person"], [])
            if not vorher.get("drin") and v.daten["licht"] in liste:
                liste.remove(v.daten["licht"])
            return
        ort = self._ort(v)
        if ort is None:
            return
        beh, key = ort
        if vorher.get("da"):
            beh[key] = vorher.get("wert")
        else:
            beh.pop(key, None)

    async def async_rueckgaengig(self, vid: str) -> bool:
        """Übernommenen Vorschlag zurücknehmen – alter Zustand wird wiederhergestellt."""
        e = self.vorschlaege.letzte_uebernahme(vid)
        if e is None or not e.get("vorschlag"):
            return False
        v = Vorschlag(**e["vorschlag"])
        self._zustand_setzen(v, e.get("vorher"))
        e["rueckgaengig"] = dt_util.now().strftime("%d.%m. %H:%M")
        self._log("freigabe", v.titel, "undone" if self.en else "rückgängig gemacht")
        await self._save()
        self._dirty()
        return True

    async def async_doch_uebernehmen(self, vid: str) -> bool:
        info = self.vorschlaege.abgelehnt_info.get(vid)
        if not info:
            return False
        felder = {k: info[k] for k in ("id", "quelle", "titel", "text", "details", "daten", "erstellt", "sicherheit") if k in info}
        v = Vorschlag(**felder)
        vorher = self._zustand_holen(v)
        self._uebernehmen(v)
        self.vorschlaege.eintragen(v, True, dt_util.now().strftime("%d.%m. %H:%M"), vorher, dt_util.utcnow().timestamp())
        self._zaehle("freigegeben")
        self._log("freigabe", v.titel, "approved" if self.en else "doch übernommen")
        await self._save()
        self._dirty()
        return True

    async def async_abwarten(self, vid: str, tage: int = 3) -> bool:
        """„Abwarten“: Vorschlag nicht annehmen und nicht ablehnen – ARES beobachtet weiter."""
        bis = (dt_util.now() + timedelta(days=tage)).isoformat(timespec="minutes")
        ids = list(self.vorschlaege.offen) if vid == "alle" else [vid]
        erledigt = any([self.vorschlaege.abwarten(i, bis) for i in ids])
        if erledigt:
            self._log("freigabe", self.vorschlaege.offen[ids[0]].titel if vid != "alle" else "alle", "wartet ab")
            await self._save()
            self._dirty()
        return erledigt

    async def async_abgelehnt_loeschen(self, vid: str) -> bool:
        """Abgelehnten Vorschlag vergessen – ARES darf ihn später wieder vorschlagen."""
        a = self.vorschlaege.abgelehnt.pop(vid, None)
        b = self.vorschlaege.abgelehnt_info.pop(vid, None)
        if a is None and b is None:
            return False
        await self._save()
        self._dirty()
        return True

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
        elif v.quelle == "vorheizen":
            self.data["regeln"]["vorheizen"][f"{d['raum']}|{d['art']}"] = {"minute": d["minute"], "ziel": d["ziel"]}

    async def async_regel_entfernen(self, art: str, schluessel: str) -> None:
        if art == "ankunft":
            person, li = schluessel.split("|", 1)
            if li in self.data["regeln"]["ankunft"].get(person, []):
                self.data["regeln"]["ankunft"][person].remove(li)
        elif art == "vorheizen":
            self.data["regeln"]["vorheizen"].pop(schluessel, None)
        else:
            self.data["regeln"]["zeit"].pop(schluessel, None)
        await self._save()
        self._dirty()

    # ------------------------------------------------------------------ Heizung (alle 2 Min.)
    @callback
    def _zyklus(self, *_: Any) -> None:
        now = dt_util.utcnow().timestamp()
        try:
            self._batterien_pruefen()
        except Exception as err:  # noqa: BLE001 - Batterien dürfen die Regelung nie stören
            _LOGGER.debug("Batterien: %s", err)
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
            fenster_ids = [r.get(CONF_WINDOW)] + list(r.get(CONF_MEHR_FENSTER) or [])
            fenster = any(f and (s := self.hass.states.get(f)) and s.state == STATE_ON for f in fenster_ids)
            vermutet = self._fenster_pruefen(rid, r, tr, now, ist, soll, bool(fenster))
            if vermutet:
                fenster = True
            # nach offenem Fenster 30 Min. nicht lernen – die Temperatur erholt sich erst, der Trend ist verfälscht
            zuletzt = getattr(self, "_fenster_zuletzt", None)
            if zuletzt is None:
                zuletzt = self._fenster_zuletzt = {}
            # auch ohne Fensterkontakt: plötzlicher Temperatursturz = jemand hat gelüftet (nur fürs Lernen, keine Meldung)
            gelueftet = bool(fenster) or extras.fenster_sturz(tr.punkte, now, float(self.p(OPT_FENSTER_ABFALL)))
            if gelueftet:
                # neues Lüften merken (für die Empfehlung: ARES weiß selbst, wie oft hier ein Fenster offen war)
                if now - zuletzt.get(rid, 0) > 1800:
                    log = [t for t in rd.get("lueften", []) if now - t < 14 * 86400] + [round(now)]
                    rd["lueften"] = log[-200:]
                    self._save_pending = True
                zuletzt[rid] = now
            nachlauf = now - zuletzt.get(rid, 0) < 1800
            if not fenster and not nachlauf and r.get(OPT_ROOM_LEARN, True) and heizung.lerne(w, ventil, trend, vorlauf, ist, aussen):
                rd["lernen"] = w.as_dict()
                rd["sauber"] = int(rd.get("sauber", 0)) + 1  # Messungen ohne Fenster-/Lüftungseinfluss
                self._save_pending = True
            aktiv = heizung.RaumWissen.from_dict(rd.get("aktiv") or rd.get("lernen"))
            self.raum_status[rid] = {
                "name": r.get(CONF_ROOM_NAME, rid), "ist": ist, "soll": soll, "trend_k_h": trend,
                "ventil": ventil, "fenster": bool(fenster), "fenster_vermutet": vermutet,
                "warm_in_min": heizung.minuten_bis_warm(aktiv, soll, ist, vorlauf, aussen),
                "plus_1k_min": heizung.minuten_bis_warm(aktiv, ist + 1, ist, vorlauf, aussen) if ist is not None else None,
                "aufheizen_aktiv": aktiv.gain, "auskuehlen_aktiv": aktiv.loss,
                "aufheizen_gelernt": w.gain, "auskuehlen_gelernt": w.loss,
                "lernschritte": w.lernschritte, "fortschritt": extras.fortschritt(w.lernschritte),
                "vorheizen": {k.split("|")[1]: licht.hhmm(v["minute"]) for k, v in self.data["regeln"]["vorheizen"].items()
                              if k.split("|")[0] == rid},
            }
            self._heizung_vorschlag(r, rd, w)
            self._vorheizen_vorschlag(r, rd)
        if self.opt.get(CONF_BOILER) and self.erzeuger in ("holz", "puffer"):
            self._holz_bewerten()
        if self.opt.get(CONF_ERZEUGER_LAEUFT):
            self._erzeuger_pruefen()
        self._urlaub_pruefen()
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
        alt_g, alt_l = (aktiv or {}).get("gain", heizung.DEF_GAIN), (aktiv or {}).get("loss", heizung.DEF_LOSS)
        if self.en:
            text = (f"ARES now knows this room ({w.lernschritte} measurements). With the heating fully on it gets "
                    f"1 degree warmer in about {_dauer(1 / (w.gain * 35), True)}. Without heating, at 0 °C outside, "
                    f"it cools down 1 degree in about {_dauer(1 / (w.loss * 20), True)}. "
                    "If you accept, ARES uses this to know when the room will be warm.")
            details = [f"Assumed so far: warm up 1 degree in {_dauer(1 / (alt_g * 35), True)}, cool down 1 degree in {_dauer(1 / (alt_l * 20), True)}"]
        else:
            text = (f"ARES kennt diesen Raum jetzt ({w.lernschritte} Messungen). Läuft die Heizung voll, wird es hier "
                    f"etwa alle {_dauer(1 / (w.gain * 35))} 1 Grad wärmer. Ohne Heizung kühlt er bei 0 °C draußen "
                    f"etwa alle {_dauer(1 / (w.loss * 20))} um 1 Grad ab. "
                    "Nimmst du an, weiß ARES damit genauer, wann der Raum warm ist.")
            details = [f"Bisher angenommen: 1 Grad wärmer in {_dauer(1 / (alt_g * 35))}, 1 Grad kühler in {_dauer(1 / (alt_l * 20))}"]
        rdx = self.data["raeume"].get(r[CONF_ROOM_ID], {})
        jetzt_ts = dt_util.utcnow().timestamp()
        lueften_7 = sum(1 for t in rdx.get("lueften", []) if jetzt_ts - t < 7 * 86400)
        emp = empfehlung_heizung(w.lernschritte, w.gain, w.loss, self.en, lueften_7=lueften_7, sauber=int(rdx.get("sauber", 0)),
                                  hat_kontakt=bool(r.get(CONF_WINDOW) or r.get(CONF_MEHR_FENSTER)))
        std = lambda x, k: round(1 / (x * k), 2) if x and x > 0 else None  # noqa: E731
        vergleich = {"auf_alt": std(alt_g, 35), "auf_neu": std(w.gain, 35), "ab_alt": std(alt_l, 20), "ab_neu": std(w.loss, 20),
                     "messungen": w.lernschritte}
        offen = self.vorschlaege.offen.get(vid)
        if offen is not None:
            # schon offen: nur Text und Zahlen aktuell halten
            offen.text, offen.details = text, details
            offen.empfehlung, offen.empfehlung_grund = emp
            offen.vergleich, offen.sicherheit = vergleich, extras.fortschritt(w.lernschritte)
            offen.daten = {"raum": r[CONF_ROOM_ID], "wissen": w.as_dict()}
            return
        self._vorschlag(Vorschlag(
            id=vid, quelle="heizung",
            titel=f"{name}: heating behaviour learned" if self.en else f"{name}: Heizverhalten gelernt",
            text=text, details=details,
            daten={"raum": r[CONF_ROOM_ID], "wissen": w.as_dict()}, sicherheit=extras.fortschritt(w.lernschritte),
            empfehlung=emp[0], empfehlung_grund=emp[1], vergleich=vergleich))

    # ------------------------------------------------------------------ Fenster-Erkennung
    def _fenster_pruefen(self, rid: str, r: dict, tr: heizung.Trend, now: float, ist: float | None,
                         soll: float | None, kontakt: bool) -> bool:
        """Offenes Fenster ohne Kontakt erkennen: plötzlicher Temperatursturz beim Heizen."""
        if kontakt or not self.p(OPT_FENSTER_AN) or r.get(CONF_WINDOW):
            self._fenster.pop(rid, None)
            return False
        seit = self._fenster.get(rid)
        if seit is not None:
            # Ende: Temperatur steigt wieder oder 45 Minuten vorbei
            trend = tr.k_pro_h(now)
            if now - seit > 45 * 60 or (now - seit > 15 * 60 and trend is not None and trend > 0):
                self._fenster.pop(rid, None)
                return False
            return True
        if ist is None or soll is None or soll - ist < -0.5:
            return False
        if extras.fenster_sturz(tr.punkte, now, float(self.p(OPT_FENSTER_ABFALL))):
            self._fenster[rid] = now
            self._zaehle("fenster")
            name = r.get(CONF_ROOM_NAME, rid)
            self._log("fenster", name, f"Window open? Temperature dropped to {ist:.1f} °C" if self.en
                      else f"Fenster offen? Temperatur auf {ist:.1f} °C gefallen")
            self.hass.bus.async_fire(EVENT_FENSTER, {"raum": rid, "name": name, "climate": r.get(CONF_CLIMATE),
                                                     "temperatur": ist})
            _LOGGER.info("Offenes Fenster vermutet: %s", name)
            return True
        return False

    # ------------------------------------------------------------------ Vorheizen
    def _ankunftszeiten(self, frei: bool) -> list[int | None]:
        return [licht.heimkomm_zeit(self.data["personen"].get(p, {}), frei) for p in self.opt.get(CONF_PERSONS, [])]

    def _vorheizen_vorschlag(self, r: dict, rd: dict) -> None:
        """Wer regelmäßig heimkommt und der Raum ist bekannt: rechtzeitig vorheizen?"""
        if not self.p(OPT_VORHEIZEN_AN) or not rd.get("aktiv") or not r.get(CONF_CLIMATE):
            return
        rid, name = r[CONF_ROOM_ID], r.get(CONF_ROOM_NAME, r[CONF_ROOM_ID])
        ziel = float(self.p(OPT_VORHEIZ_ZIEL))
        for frei in (False, True):
            art = "frei" if frei else "werktag"
            m = extras.erste_ankunft(self._ankunftszeiten(frei))
            if m is None:
                continue
            regel = self.data["regeln"]["vorheizen"].get(f"{rid}|{art}")
            if regel and abs(regel["minute"] - m) < 20:
                continue
            n = sum(len(self.data["personen"].get(p, {}).get("zeiten_frei" if frei else "zeiten_werktag", []))
                    for p in self.opt.get(CONF_PERSONS, []))
            wann = self._wann(frei)
            z = f"{ziel:.1f}".replace(".0", "")
            self._vorschlag(Vorschlag(
                id=f"vorheizen|{rid}|{art}", quelle="vorheizen",
                titel=f"Pre-heat {name} {wann} by {licht.hhmm(m)}" if self.en else f"{name} {wann} bis {licht.hhmm(m)} vorheizen",
                text=(f"{wann.capitalize()} the first person usually gets home around {licht.hhmm(m)}. ARES then heats "
                      f"the room to {z} °C in time – earlier or later depending on the weather, and only when nobody is home.")
                if self.en else
                     (f"{wann[0].upper() + wann[1:]} kommt der Erste meist gegen {licht.hhmm(m)} Uhr heim. ARES heizt den Raum "
                      f"dann rechtzeitig auf {z} °C vor, je nach Wetter früher oder später – nur wenn niemand zu Hause ist."),
                details=["Start time is calculated daily from what ARES learned (at most 3 h before)" if self.en
                         else "Start wird täglich aus dem Gelernten berechnet (höchstens 3 h vorher)"],
                daten={"raum": rid, "art": art, "minute": m, "ziel": ziel},
                sicherheit=min(100, n * 10)))

    def _vorheizen_ausfuehren(self, jetzt: datetime) -> None:
        regeln = self.data["regeln"].get("vorheizen", {})
        if not regeln or self.urlaub or not self.aktiv:
            return
        if any((s := self.hass.states.get(p)) and s.state == STATE_HOME for p in self.opt.get(CONF_PERSONS, [])):
            return
        art = "frei" if self._frei(jetzt) else "werktag"
        m_jetzt = jetzt.hour * 60 + jetzt.minute
        heute = jetzt.date().isoformat()
        aussen, vorlauf = self._f(self.opt.get(CONF_OUTDOOR)), self._f(self.opt.get(CONF_FLOW))
        for key, regel in regeln.items():
            rid, a = key.split("|", 1)
            if a != art or self.data["vorheizen_erledigt"].get(key) == heute:
                continue
            r = next((x for x in self.rooms if x[CONF_ROOM_ID] == rid), None)
            if r is None or not r.get(CONF_CLIMATE):
                continue
            st = self.raum_status.get(rid, {})
            ist, soll = st.get("ist"), st.get("soll")
            if ist is None or (soll is not None and soll >= regel["ziel"]) or st.get("fenster"):
                continue
            aktiv = heizung.RaumWissen.from_dict(self.data["raeume"].get(rid, {}).get("aktiv"))
            dauer = heizung.minuten_bis_warm(aktiv, regel["ziel"], ist, vorlauf, aussen)
            if extras.vorheizen_jetzt(m_jetzt, regel["minute"], dauer):
                self.data["vorheizen_erledigt"][key] = heute
                self._zaehle("vorheizen")
                self._log("heizung", r.get(CONF_ROOM_NAME, rid),
                          f"Pre-heating to {regel['ziel']} °C" if self.en else f"Vorheizen auf {regel['ziel']} °C")
                _LOGGER.info("Vorheizen: %s auf %.1f °C", r.get(CONF_ROOM_NAME, rid), regel["ziel"])
                self._aktion("climate", "set_temperature", {"entity_id": r[CONF_CLIMATE], "temperature": regel["ziel"]})
                self._dirty()

    # ------------------------------------------------------------------ Urlaub
    def _jemand_da(self) -> None:
        """Jemand schaltet von Hand: dann ist sicher kein Urlaub (z. B. Handy vergessen, Gäste)."""
        if self.urlaub:
            self.urlaub = False
            self._urlaub_bis_heim = True
            self.hass.bus.async_fire(EVENT_URLAUB, {"urlaub": False})
            self._dirty()

    def _urlaub_pruefen(self) -> None:
        persons = self.opt.get(CONF_PERSONS, [])
        jetzt = dt_util.now()
        weg = []
        for p in persons:
            s = self.hass.states.get(p)
            if s is None or s.state == STATE_HOME:
                weg.append(0.0)
                continue
            seit = self.data["personen"].get(p, {}).get("zuletzt_weg")
            if seit is None:
                seit = s.last_changed.isoformat()
            try:
                weg.append((jetzt - datetime.fromisoformat(seit)).total_seconds() / 3600)
            except (TypeError, ValueError):
                weg.append(None)
        neu = extras.urlaub(weg, float(self.p(OPT_URLAUB_STD)))
        if self._urlaub_bis_heim:
            if not neu or any(x == 0.0 for x in weg):
                self._urlaub_bis_heim = False
            neu = False
        if neu != self.urlaub:
            self.urlaub = neu
            self.hass.bus.async_fire(EVENT_URLAUB, {"urlaub": neu})
            self._log("anwesenheit", ("Holiday mode " + ("on" if neu else "off")) if self.en
                      else ("Urlaubsmodus " + ("an" if neu else "aus")))
            _LOGGER.info("Urlaubsmodus %s", "an" if neu else "aus")
            self._dirty()

    # ------------------------------------------------------------------ Wochenbericht
    def _bericht_pruefen(self, jetzt: datetime) -> None:
        if not self.p(OPT_BERICHT_AN) or jetzt.weekday() != 6:
            return
        if jetzt.strftime("%H:%M") != str(self.p(OPT_BERICHT_ZEIT))[:5]:
            return
        heute = jetzt.date().isoformat()
        if self.data.get("letzter_bericht", {}).get("datum") == heute:
            return
        w = dict(self.data.get("woche", {}))
        gesamt = sum(st.get("lernschritte", 0) for st in self.raum_status.values())
        w["lernschritte"] = max(0, gesamt - w.get("lernschritte_start", gesamt))
        w["holz"] = max(0, len(self.data["holz"].get("events", [])) - w.get("holz_start", 0)) if "holz_start" in w else 0
        text = extras.wochenbericht(w, en=self.en)
        self.data["letzter_bericht"] = {"datum": heute, "text": text, "zahlen": w}
        self._log("bericht", "Weekly report" if self.en else "Wochenbericht", text)
        self.data["woche"] = {"lernschritte_start": gesamt, "holz_start": len(self.data["holz"].get("events", []))}
        self.hass.bus.async_fire(EVENT_BERICHT, {"titel": "ARES weekly report" if self.en else "ARES Wochenbericht", "text": text, **{
            k: v for k, v in w.items() if not k.endswith("_start")}})
        self._dirty()

    # ------------------------------------------------------------------ Komfort
    def _komfort_bereinigen(self) -> None:
        """Einmalig: In Räumen, die ARES selbst regelt, wurden Umschaltungen des Heizprogramms als Handänderung
        notiert. Diese Notizen und daraus entstandene offene Vorschläge verwerfen – freigegebene Zuschläge bleiben."""
        if self.data.get("komfort_bereinigt"):
            return
        self.data["komfort_bereinigt"] = True
        geregelt = {r[CONF_ROOM_ID] for r in self.opt.get(CONF_ROOMS, []) or [] if r.get(CONF_REGELT)}
        for rid in geregelt:
            for slot in self.data["komfort"].get(rid, {}).values():
                slot["log"] = {}
        for vid in [v for v in self.vorschlaege.offen if v.startswith("komfort|") and v.split("|")[1] in geregelt]:
            self.vorschlaege.offen.pop(vid, None)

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
        hand = self._von_hand(new.context)
        if r.get(CONF_REGELT) and new.state == "auto" and not new.attributes.get("von_hand"):
            # ARES-Thermostat in Automatik: hier hat das Heizprogramm umgeschaltet (oder jemand ist zurück auf
            # „Auto“ gegangen). Diese Änderung hat keinen Absender, ist aber keine Handänderung.
            hand = False
        if not hand or neu_t <= 5.5:
            if r.get(CONF_REGELT):
                if neu_t > 5.5:
                    self._basis_soll[rid] = neu_t - self.komfort_jetzt(rid, jetzt)
                return  # regelt ARES selbst: der Zuschlag kommt im ARES-Regler auf die Heiztabelle
            # Plan/Automatik hat gesetzt (5 °C = aus/Fenster – das ist kein Komfortwunsch): gelernten Zuschlag draufrechnen
            self._basis_soll[rid] = neu_t
            off = slot.get("offset", 0.0)
            if off and new.context.id not in self._eigene:
                self._aktion("climate", "set_temperature", {"entity_id": new.entity_id, "temperature": neu_t + off})
            return
        self._jemand_da()
        if not self.p(OPT_KOMFORT_AN):
            return
        if r.get(CONF_REGELT):
            # gegen die Heiztabelle messen, auch wenn in mehreren Schritten verstellt wird
            basis = self._basis_soll.setdefault(rid, alt_t - self.komfort_jetzt(rid, jetzt))
        else:
            basis = self._basis_soll.get(rid, alt_t)
        delta = neu_t - basis
        noetig = int(self.p(OPT_KOMFORT_TAGE))
        neu = komfort.lerne(slot, delta, jetzt.date().isoformat(), noetig, float(self.p(OPT_KOMFORT_MAX)))
        name = r.get(CONF_ROOM_NAME, rid)
        self.data.setdefault("komfort_verlauf", []).append(
            f"{jetzt.strftime('%d.%m. %H:%M')} {name} von Hand auf {neu_t:.1f} °C")
        del self.data["komfort_verlauf"][:-30]
        self._log("komfort", name, f"set to {neu_t:.1f} °C by hand" if self.en else f"von Hand auf {neu_t:.1f} °C gestellt")
        if neu is not None:
            art, zeit = key.split("|")
            wann = self._wann(art == "frei") + " " + zeit.replace("-", "–")
            korr = ", ".join(f"{x:+.1f}" for x in list(slot["log"].values())[-noetig:])
            self._vorschlag(Vorschlag(
                id=f"komfort|{rid}|{key}", quelle="komfort",
                titel=f"{name} {wann}: {'warmer' if neu > 0 else 'cooler'} ({neu:+.1f} °C)" if self.en else
                      f"{name} {wann}: {'wärmer' if neu > 0 else 'kühler'} ({neu:+.1f} °C)".replace(".", ","),
                text=(f"On {noetig} days you turned the {name} {'up' if neu > 0 else 'down'} by hand {wann}. "
                      f"Suggestion: {neu:+.1f} °C there from now on.") if self.en else
                     (f"Du hast im {name} {wann} an {noetig} Tagen von Hand "
                      f"{'höher' if neu > 0 else 'tiefer'} gestellt. Vorschlag: dort künftig {neu:+.1f} °C."),
                details=[f"{'Changes' if self.en else 'Korrekturen'}: {korr} °C"],
                daten={"raum": rid, "slot": key, "offset": neu}, sicherheit=min(100, 60 + 10 * noetig)))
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
            self._log("anwesenheit", new.name, "came home" if self.en else "ist heimgekommen")
            # freigegebene Regel: Lichter einschalten, wenn dunkel
            regel = self.data["regeln"]["ankunft"].get(pid, [])
            if regel and self._dunkel():
                aus = [li for li in regel if (s := self.hass.states.get(li)) and s.state != STATE_ON]
                if aus:
                    self._zaehle("licht", len(aus))
                    self._log("licht", ", ".join(self._name(x) for x in aus),
                              f"{self._name(pid)} came home" if self.en else f"{self._name(pid)} ist heimgekommen")
                    self._aktion("light", "turn_on", {"entity_id": aus})
        elif old.state == STATE_HOME:
            pd["zuletzt_weg"] = jetzt.isoformat()
            self._log("anwesenheit", new.name, "left" if self.en else "ist gegangen")
        self._dirty()

    @callback
    def _light_cb(self, event: Event) -> None:
        old, new = event.data.get("old_state"), event.data.get("new_state")
        if new is None or old is None or not (old.state != STATE_ON and new.state == STATE_ON):
            return
        if old.state in BAD or not self._von_hand(new.context):
            return
        self._jemand_da()
        jetzt = dt_util.now()
        tag = jetzt.date().isoformat()
        lid = new.entity_id
        dunkel = self._dunkel()
        if not self.p(OPT_LICHT_AN) or self.urlaub:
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
                titel=f"When {pn} comes home: turn on {ln}" if self.en else f"Wenn {pn} heimkommt: {ln} einschalten",
                text=(f"{pn} switched on “{ln}” in the dark on {n} of the last "
                      f"{min(len(pd.get('ankuenfte', [])), licht.FENSTER)} arrivals. Should ARES do this automatically?")
                if self.en else
                     (f"{pn} hat bei {n} der letzten {min(len(pd.get('ankuenfte', [])), licht.FENSTER)} Heimkünfte "
                      f"im Dunkeln „{ln}“ eingeschaltet. Soll ARES das künftig automatisch machen?"),
                daten={"person": pid, "licht": li},
                sicherheit=round(100 * n / max(1, min(len(pd.get("ankuenfte", [])), licht.FENSTER)))))

    def _zeit_vorschlag(self, lid: str, jetzt: datetime) -> None:
        frei = self._frei(jetzt)
        art = "frei" if frei else "werktag"
        m = licht.zeit_muster(self.data["lichter"].get(lid, {}), frei, int(self.p(OPT_ZEIT_TAGE)), int(self.p(OPT_ZEIT_TOL)))
        if m is None or self.data["regeln"]["zeit"].get(f"{lid}|{art}") == m:
            return
        ln = self._name(lid)
        wann = self._wann(frei)
        self._vorschlag(Vorschlag(
            id=f"zeit|{lid}|{art}", quelle="zeit",
            titel=f"Turn on {ln} {wann} at {licht.hhmm(m)} (if dark)" if self.en
            else f"{ln} {wann} um {licht.hhmm(m)} einschalten (wenn dunkel)",
            text=(f"You usually switch on “{ln}” {wann} around {licht.hhmm(m)}. Should ARES take over? "
                  f"(only when it's dark and someone is home)") if self.en else
                 (f"Du schaltest „{ln}“ {wann} meistens gegen {licht.hhmm(m)} Uhr ein. "
                  f"Soll ARES das übernehmen? (nur wenn es dunkel und jemand zu Hause ist)"),
            daten={"licht": lid, "art": art, "minute": m}, sicherheit=min(100, 20 * int(self.p(OPT_ZEIT_TAGE)))))

    @callback
    def _minute(self, *_: Any) -> None:
        """Freigegebene Regeln ausführen, Vorheizen, Wochenbericht."""
        jetzt = dt_util.now()
        self._vorheizen_ausfuehren(jetzt)
        self._bericht_pruefen(jetzt)
        regeln = self.data["regeln"]["zeit"]
        if not regeln or not self.aktiv:
            return
        art = "frei" if self._frei(jetzt) else "werktag"
        m = jetzt.hour * 60 + jetzt.minute
        jemand = any((s := self.hass.states.get(p)) and s.state == STATE_HOME for p in self.opt.get(CONF_PERSONS, [])) \
            or not self.opt.get(CONF_PERSONS) or not self.p(OPT_NUR_JEMAND) \
            or (self.urlaub and self.p(OPT_SIMULIEREN))
        if not jemand or not self._dunkel():
            return
        an = [k.split("|")[0] for k, v in regeln.items() if k.endswith(f"|{art}") and v == m]
        an = [li for li in an if (s := self.hass.states.get(li)) and s.state != STATE_ON]
        if an:
            self._zaehle("licht", len(an))
            self._log("licht", ", ".join(self._name(x) for x in an), "Time rule" if self.en else "Zeit-Regel")
            self._aktion("light", "turn_on", {"entity_id": an})

    def gelernt(self) -> list[dict]:
        """Kurze Liste: was ARES bereits weiß und anwendet."""
        out = []
        d = self.data
        aktiv = d.get("holz", {}).get("aktiv")
        if aktiv:
            out.append({"art": "holz", "text": (f"Wood: add at boiler {aktiv['k_grenze']:.0f}° / flow {aktiv['v_grenze']:.0f}°" if self.en
                        else f"Holz: nachlegen bei Kessel {aktiv['k_grenze']:.0f}° / Vorlauf {aktiv['v_grenze']:.0f}°")})
        n_r = sum(1 for rd in d.get("raeume", {}).values() if rd.get("aktiv"))
        if n_r:
            out.append({"art": "heizung", "text": f"Heating behaviour known for {n_r} rooms" if self.en
                        else f"Heizverhalten von {n_r} Räumen bekannt"})
        n_k = sum(1 for slots in d.get("komfort", {}).values() for v in slots.values() if v.get("offset"))
        n_m = sum(1 for slots in d.get("komfort", {}).values() for v in slots.values() if v.get("log"))
        out.append({"art": "komfort", "text": f"Comfort: {n_k} applied · {n_m} noted" if self.en
                    else f"Komfort: {n_k} übernommen · {n_m} gemerkt"})
        rg = d.get("regeln", {})
        n_l = sum(len(v) for v in rg.get("ankunft", {}).values()) + len(rg.get("zeit", {}))
        if n_l:
            out.append({"art": "licht", "text": f"{n_l} light rules active" if self.en else f"{n_l} Licht-Regeln aktiv"})
        if rg.get("vorheizen"):
            out.append({"art": "vorheizen", "text": f"Pre-heating for {len(rg['vorheizen'])} time slots" if self.en
                        else f"Vorheizen für {len(rg['vorheizen'])} Zeiten"})
        return out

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
        abg = self._rolle("Abgas")
        ids = [x for x in (o.get(CONF_BOILER), o.get(CONF_FLOW), o.get(CONF_OUTDOOR), o.get(CONF_PUFFER_OBEN), abg) if x]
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
        # Puffer: wie schnell kühlt er ohne Abbrand ab – je Außentemperatur
        hist = PF.entladung_aus_verlauf(serie(o.get(CONF_PUFFER_OBEN)), serie(abg), a)
        tab = hd.setdefault("entladung", {})
        for b_, w_ in hist.items():
            if b_ not in tab or tab[b_].get("n", 0) < w_["n"]:
                tab[b_] = w_
        hd["events"], hd["burns"] = holz.zusammenfuehren(hd.get("events", []), hd.get("burns", []), ev, bu)
        neu = holz.wissen_aus(hd["events"], hd["burns"], dt_util.utcnow().timestamp())
        hd["gelernt"] = neu
        hd["letztes_lernen"] = dt_util.now().strftime("%d.%m.%Y %H:%M")
        aktiv = hd.get("aktiv")
        ab_k = float(self.opt.get("holz_vorschlag_ab_k") or 1.0)
        ab_h = float(self.opt.get("holz_vorschlag_ab_h") or 99.0)
        bd_neu, bd_alt = neu.get("brenndauer_median_h"), (aktiv or {}).get("brenndauer_median_h")
        anders = (aktiv is None or abs(neu["k_grenze"] - aktiv["k_grenze"]) >= ab_k
                  or abs(neu["v_grenze"] - aktiv["v_grenze"]) >= ab_k
                  or (bd_neu is not None and bd_alt is not None and abs(bd_neu - bd_alt) >= ab_h))
        if neu["n_gelernt_k"] >= 3 and anders:
            self._vorschlag(Vorschlag(
                id="holz|grenzen", quelle="holz",
                titel=f"Wood: add wood at boiler {neu['k_grenze']:.0f}° / flow {neu['v_grenze']:.0f}°" if self.en
                else f"Holz: nachlegen bei Kessel {neu['k_grenze']:.0f}° / Vorlauf {neu['v_grenze']:.0f}°",
                text=f"Learned from {neu['n_gelernt_k']} refills." if self.en else f"Aus {neu['n_gelernt_k']} Nachlegevorgängen gelernt.",
                details=[f"One load lasts about {neu['brenndauer_median_h'] or '–'} h" if self.en
                         else f"Eine Ladung reicht ca. {neu['brenndauer_median_h'] or '–'} h",
                         f"Boiler typically peaks at {neu['kessel_max_typisch'] or '–'} °C" if self.en
                         else f"Kessel typisch max. {neu['kessel_max_typisch'] or '–'} °C"],
                daten={"wissen": neu}, sicherheit=min(100, 15 * neu["n_gelernt_k"])))
        await self._save()
        self._holz_bewerten()

    def _rolle(self, rolle: str) -> str | None:
        """Entität mit dieser Rolle aus „Womit heizt du?“ (z. B. Abgas)."""
        return next((e for e, r in (self.opt.get("anlage_rollen") or {}).items() if r == rolle), None)

    def _alle_ventile_zu(self) -> bool:
        st_ = [self.hass.states.get(e) for e in self.hass.data.get(DOMAIN + "_regler", {}).values()]
        return all(s is None or not s.attributes.get("ventil") for s in st_)

    def _puffer_bewerten(self, now: float, aussen: float | None, vorlauf: float | None, w: dict, hd: dict) -> dict:
        """Puffer-Ladung, Abbrand (Abgas) und „nachlegen um“."""
        o = self.opt
        po, pm, pu = self._f(o.get(CONF_PUFFER_OBEN)), self._f(o.get(CONF_PUFFER_MITTE)), self._f(o.get(CONF_PUFFER_UNTEN))
        abgas = self._f(self._rolle("Abgas"))
        if po is None and abgas is None:
            return {}
        ta = self.trends.setdefault("_abgas", heizung.Trend())
        to = self.trends.setdefault("_puffer_oben", heizung.Trend())
        ta.add(now, abgas)
        to.add(now, po)
        at, ot = ta.k_pro_h(now), to.k_pro_h(now)
        war = bool(hd.get("abbrand_an"))
        if abgas is None:
            hd.setdefault("abgas_weg_seit", now)
        else:
            hd.pop("abgas_weg_seit", None)
        if abgas is None and now - hd.get("abgas_weg_seit", now) > 1800:
            # Abgasfühler länger weg: am Kessel erkennen (steigt = brennt)
            kt = self.trends.setdefault("_kessel", heizung.Trend()).k_pro_h(now)
            brennt = kt is not None and kt >= 0.5
        else:
            mangel = o.get("abgas_mangel")
            if mangel is not None and abgas is not None:
                if abgas < float(mangel):
                    hd.setdefault("abgas_unter_seit", now)
                else:
                    hd.pop("abgas_unter_seit", None)
            unter = (now - hd["abgas_unter_seit"]) / 60 if hd.get("abgas_unter_seit") else None
            brennt = PF.abbrand(abgas, at, war, None if mangel is None else float(mangel), unter,
                                float(o.get("abgas_mangel_min") or 30))
        if brennt and not war:
            hd["abbrand_seit"] = now
            self._log("holz", "Abbrand läuft" if not self.en else "Burning", f"Abgas {abgas or 0:.0f} °C")
        elif war and not brennt and hd.get("abbrand_seit"):
            hd["letzter_abbrand_h"] = round((now - hd["abbrand_seit"]) / 3600, 1)
            self._log("holz", "Abbrand vorbei" if not self.en else "Burn finished", f"{hd['letzter_abbrand_h']} h")
            hd.pop("abbrand_seit", None)
        hd["abbrand_an"] = brennt
        k_jetzt = self._f(o.get(CONF_BOILER))
        pumpe = PF.ladepumpe(k_jetzt, float(o.get("ladepumpe_ab") or 30), float(o.get("ladepumpe_hysterese") or 2),
                             bool(hd.get("ladepumpe")))
        hd["ladepumpe"] = pumpe
        mitte = PF.mittel([po, pm, pu])
        t_leer = float(self.p(OPT_PUFFER_MIN))
        t_voll = float(o.get("puffer_voll") or 75.0)
        rate_jetzt = -ot if ot is not None and ot < 0 else None
        if not brennt and rate_jetzt and now - hd.get("entl_ts", 0) > 900:
            PF.entladung_lernen(hd.setdefault("entladung", {}), aussen, rate_jetzt)
            hd["entl_ts"] = now
        gelernt = PF.entladung_fuer(hd.get("entladung", {}), aussen)
        rate = rate_jetzt if rate_jetzt and rate_jetzt > 0.05 else gelernt
        # Puffer oben zeigt die verfügbare Wärme; der Vorlauf kühlt aus, sobald alle Ventile zu sind
        basis = po if po is not None else vorlauf
        std = None if brennt else PF.zeit_bis(basis, w.get("v_grenze"), rate)
        um = None
        if std is not None:
            t = dt_util.now() + timedelta(hours=std)
            um = t.strftime("%H:%M") if t.date() == dt_util.now().date() else ("morgen " if not self.en else "tomorrow ") + t.strftime("%H:%M")
        seit = hd.get("abbrand_seit")
        return {
            "puffer_oben": po, "puffer_mitte": pm, "puffer_unten": pu, "puffer_mittel": mitte,
            "puffer_ladung": PF.ladung(mitte, t_leer, t_voll), "puffer_kwh": PF.energie_kwh(o.get("puffer_liter"), mitte, t_leer),
            "abgas": abgas, "abgas_trend": at, "abbrand": brennt, "ladepumpe": pumpe,
            "abgas_mangel": o.get("abgas_mangel"),
            "abgas_unter_mangel_min": None if not hd.get("abgas_unter_seit") else int((now - hd["abgas_unter_seit"]) / 60),
            "abbrand_seit": dt_util.as_local(dt_util.utc_from_timestamp(seit)).strftime("%H:%M") if seit else None,
            "letzter_abbrand_h": hd.get("letzter_abbrand_h"),
            "puffer_trend": ot, "abkuehlung_k_h": None if rate is None else round(rate, 2),
            "abkuehlung_gelernt": gelernt, "stunden": None if std is None else round(std, 2),
            "nachlegen_in_min": None if std is None else int(round(std * 60)), "nachlegen_um": um,
        }

    def komfort_jetzt(self, rid: str, jetzt=None) -> float:
        """Gelernter Komfort-Zuschlag für diesen Raum jetzt (°C)."""
        jetzt = jetzt or dt_util.now()
        key = komfort.slot_key(self._frei(jetzt), jetzt.hour, int(self.p(OPT_KOMFORT_BLOCK)))
        return float(((self.data.get("komfort") or {}).get(rid, {}).get(key) or {}).get("offset") or 0.0)

    async def async_komfort_setzen(self, rid: str, frei: bool, von: int, bis: int, offset: float) -> None:
        """Zuschlag für ein Zeitfenster setzen (z. B. aus einem älteren System übernommen)."""
        block = int(self.p(OPT_KOMFORT_BLOCK))
        for h in range(von, bis, block):
            key = komfort.slot_key(frei, h, block)
            slot = self.data["komfort"].setdefault(rid, {}).setdefault(key, {"offset": 0.0, "log": {}})
            slot["offset"] = round(float(offset) * 2) / 2
            slot["seit"] = dt_util.now().strftime("%d.%m.%Y %H:%M")
        await self._save()
        self._dirty()

    async def async_holz_grenzen(self, an: bool, k_grenze=None, v_grenze=None, k_voll=None,
                                 als_gelernt: bool = False, brenndauer_h=None) -> None:
        """Nachlege-Grenzen von Hand (z. B. vom Tablet) – oder als gelerntes Wissen übernehmen
        (z. B. aus einem älteren System)."""
        hd = self.data["holz"]
        if als_gelernt:
            alt = dict(hd.get("aktiv") or {})
            alt.update({x: float(y) for x, y in (("k_grenze", k_grenze), ("v_grenze", v_grenze)) if y is not None})
            if brenndauer_h is not None:
                alt["brenndauer_median_h"] = float(brenndauer_h)
            hd["aktiv"] = alt
            await self._save()
            self._holz_bewerten()
            async_dispatcher_send(self.hass, f"{SIGNAL_UPDATE}_{self.entry.entry_id}")
            return
        hd["manuell"] = {"an": bool(an), "k_grenze": k_grenze, "v_grenze": v_grenze, "k_voll": k_voll}
        await self._save()
        self._holz_bewerten()
        async_dispatcher_send(self.hass, f"{SIGNAL_UPDATE}_{self.entry.entry_id}")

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
        puffer = self.erzeuger == "puffer"
        if puffer:
            # Pufferspeicher: oben = Hauptwert, leer wenn er unter die nutzbare Mindesttemperatur fällt
            unten = self._f(o.get(CONF_PUFFER_UNTEN))
            w = {"k_grenze": float(self.p(OPT_PUFFER_MIN)), "v_grenze": -100.0}
            v = unten
        else:
            w = dict(hd.get("aktiv") or {"k_grenze": holz.DEF_K_GRENZE, "v_grenze": holz.DEF_V_GRENZE})
        w["k_voll"] = float(self.p(OPT_HOLZ_VOLL))
        man = hd.get("manuell")
        if man and man.get("an") and not puffer:
            w.update({x: float(man[x]) for x in ("k_grenze", "v_grenze", "k_voll") if man.get(x) is not None})
        status, rest, text = holz.bewerten(k, None if puffer else v, kt, None if puffer else vt, w)
        pz = self._puffer_bewerten(now, a, v, w, hd)
        if pz.get("stunden") is not None or pz.get("abbrand"):
            # mit Pufferspeicher zählt, wie lange die Wärme im Puffer noch reicht – nicht der kalte Kessel
            if pz.get("abbrand"):
                status, rest, text = ("voll" if (pz.get("ladung") or 0) >= 95 else "heizt"), None, "Abbrand läuft"
            elif pz["stunden"] <= 0:
                status, rest, text = "nachlegen", 0.0, "Jetzt nachlegen"
            elif pz["stunden"] <= 0.5:
                status, rest, text = "bald", pz["stunden"], f"Bald nachlegen – ca. {pz['nachlegen_um']}"
            else:
                status, rest, text = "ok", pz["stunden"], f"Nachlegen um ca. {pz['nachlegen_um']}"
        if status in ("nachlegen", "bald") and self.holz_status.get("status") not in (None, status):
            if puffer:
                titel = ("Buffer empty" if status == "nachlegen" else "Buffer empty soon") if self.en \
                    else ("Puffer leer" if status == "nachlegen" else "Puffer bald leer")
            else:
                titel = ("Add wood now" if status == "nachlegen" else "Add wood soon") if self.en \
                    else ("Jetzt nachlegen" if status == "nachlegen" else "Bald nachlegen")
            self._log("holz", titel, f"{k or 0:.0f}° / {v or 0:.0f}°")
        if status == "nachlegen" and self.holz_status.get("status") not in (None, "nachlegen") and self.p(OPT_ANSAGE_HOLZ):
            if puffer:
                self._ansage("Note from ARES: the buffer tank is empty." if self.en
                             else "Hinweis von ARES: Der Pufferspeicher ist leer.")
            else:
                self._ansage("Note from ARES: the wood boiler needs wood. Please add some now." if self.en
                             else "Hinweis von ARES: Der Holzkessel braucht Holz. Bitte jetzt nachlegen.")
        bd = holz.brenndauer_fuer(w, a)
        self.holz_status = {
            "status": status, "text": text, "art": self.erzeuger, "restzeit_min": None if rest is None else int(round(rest * 60)),
            "kessel": k, "vorlauf": v, "kessel_trend": kt, "vorlauf_trend": vt,
            "k_grenze": w.get("k_grenze"), "v_grenze": w.get("v_grenze"), "k_voll": w.get("k_voll"),
            "brenndauer_h": None if bd is None else round(bd, 1),
            "nachlegen_gesamt": len(hd.get("events", [])),
            "letzte_nachlegen": [
                {"zeit": dt_util.as_local(dt_util.utc_from_timestamp(e["ts"])).strftime("%d.%m. %H:%M"),
                 "kessel": e["kessel"], "vorlauf": e["vorlauf"]} for e in hd.get("events", [])[-5:]][::-1],
            "gelernt_neu": hd.get("gelernt"), "letztes_lernen": hd.get("letztes_lernen"),
            "gelernt_aus": (hd.get("gelernt") or {}).get("n_gelernt_k"),
            "kessel_max_typisch": (hd.get("gelernt") or {}).get("kessel_max_typisch"),
            "grenzen_manuell": bool(man and man.get("an")),
            "ventile_zu": "ja" if self._alle_ventile_zu() else "nein",
            **{x: y for x, y in pz.items() if x != "stunden"},
        }

    # ------------------------------------------------------------------ Wärmepumpe / Kessel: Laufzeit & Takten
    def _erzeuger_an(self) -> bool | None:
        eid = self.opt.get(CONF_ERZEUGER_LAEUFT)
        s = self.hass.states.get(eid) if eid else None
        if s is None or s.state in BAD:
            return None
        leistung = None
        if s.attributes.get("unit_of_measurement") in ("W", "kW"):
            leistung = self._f(eid)
            if leistung is not None and s.attributes.get("unit_of_measurement") == "kW":
                leistung *= 1000
        return waerme.ist_an(s.state, leistung, float(self.p(OPT_LEISTUNG_AN)))

    @callback
    def _erzeuger_cb(self, _event: Event) -> None:
        self._erzeuger_pruefen()

    def _erzeuger_pruefen(self) -> None:
        jetzt = dt_util.utcnow().timestamp()
        lz = waerme.Laufzeit.from_dict(self.data.get("erzeuger"))
        lz.update(jetzt, self._erzeuger_an())
        self.data["erzeuger"] = lz.as_dict()
        mitternacht = dt_util.as_utc(dt_util.start_of_local_day()).timestamp()
        taktet = lz.taktet(jetzt, int(self.p(OPT_TAKT_STARTS)))
        if taktet and not self.erzeuger_status.get("taktet"):
            name = "Heat pump" if self.erzeuger == "waermepumpe" and self.en else "Wärmepumpe" if self.erzeuger == "waermepumpe" \
                else ("Boiler" if self.en else "Heizkessel")
            text = (f"{name} is short-cycling: {lz.starts_seit(jetzt, 3600)} starts in the last hour" if self.en
                    else f"{name} taktet: {lz.starts_seit(jetzt, 3600)} Starts in der letzten Stunde")
            self._log("heizung", name, text)
            self._zaehle("takten")
            self.hass.bus.async_fire(EVENT_TAKTEN, {"text": text, "starts_stunde": lz.starts_seit(jetzt, 3600)})
        mittel = lz.mittlere_laufzeit(jetzt)
        self.erzeuger_status = {
            "art": self.erzeuger, "laeuft": lz.laeuft, "taktet": taktet,
            "starts_heute": sum(1 for x in lz.starts if x >= mitternacht),
            "starts_stunde": lz.starts_seit(jetzt, 3600),
            "laufzeit_heute_min": round(lz.laufzeit_seit(jetzt, mitternacht) / 60),
            "laufzeit_24h_min": round(lz.laufzeit_seit(jetzt, jetzt - 86400) / 60),
            "mittlere_laufzeit_min": None if mittel is None else round(mittel / 60),
            "max_starts_stunde": int(self.p(OPT_TAKT_STARTS)),
        }
        self._save_pending = True


def _dauer(stunden: float, en: bool = False) -> str:
    """0.75 → „45 Minuten“, 4.2 → „4 Stunden 10 Minuten“ (für Klartext-Vorschläge)."""
    if not stunden or stunden != stunden or stunden <= 0:
        return "?"
    m = int(round(stunden * 60 / 10.0) * 10) or 10
    h, m = divmod(m, 60)
    if en:
        return " ".join(p for p in (f"{h} h" if h else "", f"{m} min" if m else "") if p)
    if h >= 48:
        return f"{round(h / 24)} Tage"
    teile = [f"{h} Stunde{'n' if h != 1 else ''}" if h else "", f"{m} Minuten" if m else ""]
    return " ".join(p for p in teile if p)
