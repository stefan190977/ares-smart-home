"""ARES Haus-Dienste: Prognosen, Wetter, Ansagen-Protokoll, Kamera, Netzbezug-Verlauf.

Alles läuft in Home Assistant selbst – kein AppDaemon nötig. Jeder Teil ist nur aktiv,
wenn er eingerichtet ist (Optionen), und kann nichts schalten: er liefert nur Werte.
"""
from __future__ import annotations

import asyncio
import datetime as dt
import logging
from typing import Any

from homeassistant.const import EVENT_CALL_SERVICE
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_call_later, async_track_time_change, async_track_time_interval
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import CONF_BOILER, CONF_ROOM_ID, CONF_ROOM_NAME, DOMAIN, SIGNAL_UPDATE
from .engine import geosphere as GEO
from .engine import prognose as PR

_LOG = logging.getLogger(__name__)
UTC = dt.timezone.utc
OM_VARS = ",".join(PR.WX_VARS)

OPT_PV_ZAEHLER = "prognose_pv_zaehler"      # kWh-Gesamtzähler des Wechselrichters
OPT_NETZ_LEISTUNG = "prognose_netz_leistung"  # W netto (Bezug +, Einspeisung −)
OPT_PROG_KESSEL = "prognose_kessel"          # Kessel-/Vorlauffühler für die Heizstunden
OPT_GEOSPHERE = "geosphere"                  # GeoSphere-Wetter (Österreich)
OPT_ANSAGEN = "ansagen_protokoll"
OPT_FRIGATE = "frigate_url"
OPT_FRIGATE_NAMEN = "frigate_namen"
OPT_FRIGATE_PERSONEN = "frigate_personen"
OPT_NETZ_TAG = "netzexport_netz_tag"         # kWh heute netto
OPT_PV_TAG = "netzexport_pv_tag"             # Wh heute (Wechselrichter)
MAX_ANSAGEN = 40
MERKEN = ("pv_prognose_heute", "pv_prognose_morgen", "verbrauch_prognose_heute", "verbrauch_prognose_morgen",
          "heizstunden_prognose_morgen", "wochenbilanz", "prognose_status", "geosphere_vorhersage", "geosphere_regen",
          "kamera", "starkregen")


class AresHaus:
    def __init__(self, hass: HomeAssistant, brain) -> None:
        self.hass = hass
        self.brain = brain
        self.store = Store(hass, 1, f"{DOMAIN}.haus.{brain.entry.entry_id}")
        self.daten: dict = {}
        self.werte: dict[str, tuple[Any, dict]] = {}
        self.modelle: PR.Modelle | None = None
        self._unsub: list = []
        self._laeuft: set[str] = set()

    # ------------------------------------------------------------------ Hilfen
    @property
    def opt(self) -> dict:
        return self.brain.opt

    def _setzen(self, key: str, state: Any, attrs: dict) -> None:
        self.werte[key] = (state, attrs)
        if key in MERKEN:
            # letzte Werte merken – nach einem Neustart sofort wieder da, nicht erst nach dem Lernen
            self.daten.setdefault("letzte", {})[key] = [state, attrs]
            self.store.async_delay_save(lambda: self.daten, 60)
        async_dispatcher_send(self.hass, f"{SIGNAL_UPDATE}_{self.brain.entry.entry_id}")

    async def _speichern(self) -> None:
        await self.store.async_save(self.daten)

    def aktiv(self, teil: str) -> bool:
        o = self.opt
        return {
            "prognose": bool(o.get(OPT_PV_ZAEHLER) or o.get(OPT_NETZ_LEISTUNG)),
            "wetter": bool(o.get(OPT_GEOSPHERE)),
            "ansagen": o.get(OPT_ANSAGEN, True) is not False,
            "kamera": bool(o.get(OPT_FRIGATE)),
            "netz": bool(o.get(OPT_NETZ_TAG)),
        }[teil]

    def _einmal(self, name: str):
        """Dekorator-Ersatz: dieselbe Abfrage läuft nie doppelt (langsame Server)."""
        if name in self._laeuft:
            return False
        self._laeuft.add(name)
        return True

    # ------------------------------------------------------------------ Start/Stop
    async def async_start(self) -> None:
        self.daten = await self.store.async_load() or {}
        self.daten.setdefault("ansagen", [])
        self.daten.setdefault("netz", [])
        for k, v in (self.daten.get("letzte") or {}).items():
            if k in MERKEN and isinstance(v, list) and len(v) == 2:
                self.werte[k] = (v[0], v[1])
        if self.aktiv("ansagen"):
            self._unsub.append(self.hass.bus.async_listen(EVENT_CALL_SERVICE, self._dienst_cb))
            self._ansagen_setzen()
            self._unsub.append(async_track_time_change(self.hass, self._mitternacht, 0, 0, 5))
        if self.aktiv("netz"):
            self._netz_setzen()
            self._unsub.append(async_track_time_change(self.hass, self._netz_tag, 23, 59, 55))

        @callback
        def _gestartet(_h: HomeAssistant) -> None:
            if self.aktiv("ansagen") and not self.daten["ansagen"]:
                alt = self.hass.states.get("sensor.ares_ansagen")
                liste = alt.attributes.get("liste") if alt else None
                if isinstance(liste, list) and liste:
                    self.daten["ansagen"] = [dict(x) for x in liste if isinstance(x, dict)][:MAX_ANSAGEN]
                    self.hass.async_create_task(self._speichern())
                    self._ansagen_setzen()
            if self.aktiv("netz") and not self.daten["netz"]:
                self.hass.async_create_task(self._netz_uebernehmen())
                # ein älteres System (z. B. AppDaemon) setzt seinen Sensor oft erst später
                self._unsub.append(async_call_later(self.hass, 300, self._netz_uebernehmen))
            if self.aktiv("ansagen"):
                self._unsub.append(async_call_later(self.hass, 300, self._ansagen_uebernehmen))
            if self.aktiv("wetter"):
                self.hass.async_create_task(self._vorhersage())
                self._unsub.append(async_call_later(self.hass, 20, self._regen))
                self._unsub.append(async_track_time_interval(self.hass, self._vorhersage, dt.timedelta(minutes=30)))
                self._unsub.append(async_track_time_interval(self.hass, self._regen, dt.timedelta(minutes=10)))
            if self.aktiv("kamera"):
                self._unsub.append(async_call_later(self.hass, 10, self._kamera))
                self._unsub.append(async_track_time_interval(self.hass, self._kamera, dt.timedelta(minutes=2)))
            if self.aktiv("prognose"):
                self._unsub.append(async_call_later(self.hass, 180, self._trainieren))
                self._unsub.append(async_track_time_change(self.hass, self._trainieren, 4, 10, 0))
                self._unsub.append(async_track_time_change(self.hass, self._vorhersagen, None, 7, 0))

        self._unsub.append(async_at_started(self.hass, _gestartet))

    def stop(self) -> None:
        for u in self._unsub:
            try:
                u()
            except Exception:  # noqa: BLE001
                pass
        self._unsub.clear()

    # ------------------------------------------------------------------ Ansagen-Protokoll
    @callback
    def _dienst_cb(self, event: Event) -> None:
        if event.data.get("domain") != "tts":
            return
        sd = event.data.get("service_data") or {}
        text = str(sd.get("message") or "").strip()
        if not text:
            return
        p = sd.get("media_player_entity_id") or sd.get("entity_id") or ""
        if isinstance(p, list):
            p = ", ".join(str(x) for x in p)
        jetzt = dt_util.now()
        self.daten["ansagen"].insert(0, {"z": jetzt.strftime("%d.%m. %H:%M"), "d": jetzt.strftime("%Y-%m-%d"),
                                         "t": text[:400], "p": str(p).replace("media_player.", "")})
        self.daten["ansagen"] = self.daten["ansagen"][:MAX_ANSAGEN]
        self.hass.async_create_task(self._speichern())
        self._ansagen_setzen()

    @callback
    def _mitternacht(self, *_: Any) -> None:
        self._ansagen_setzen()

    @callback
    def _ansagen_setzen(self) -> None:
        heute = dt_util.now().strftime("%Y-%m-%d")
        lst = self.daten.get("ansagen", [])
        self._setzen("ansagen", str(sum(1 for x in lst if x.get("d") == heute)),
                     {"liste": lst or "noch keine", "letzte": lst[0]["z"] if lst else "noch keine"})

    # ------------------------------------------------------------------ Netzbezug-Verlauf
    def _f(self, eid: str | None) -> float | None:
        s = self.hass.states.get(eid) if eid else None
        try:
            return float(s.state) if s else None
        except (TypeError, ValueError):
            return None

    async def _ansagen_uebernehmen(self, *_: Any) -> None:
        if self.daten["ansagen"]:
            return
        alt = self.hass.states.get("sensor.ares_ansagen")
        liste = alt.attributes.get("liste") if alt else None
        if isinstance(liste, list) and liste:
            self.daten["ansagen"] = [dict(x) for x in liste if isinstance(x, dict)][:MAX_ANSAGEN]
            await self._speichern()
            self._ansagen_setzen()

    async def _netz_uebernehmen(self, *_: Any) -> None:
        """Einmalig: bisherige Tageszeilen aus dem alten Sensor übernehmen."""
        if self.daten["netz"]:
            return
        alt = self.hass.states.get("sensor.netzbezug_ertrag_verlauf")
        rows = alt.attributes.get("rows") if alt else None
        if isinstance(rows, list) and rows:
            # ältere Systeme lassen Nullwerte weg → auffüllen
            self.daten["netz"] = [{"netzbezug": 0.0, "pv_ertrag": 0.0, "gesamt": 0.0, **r}
                                  for r in rows if isinstance(r, dict) and r.get("datum")]
            await self._speichern()
            self._netz_setzen()

    async def _netz_tag(self, *_: Any) -> None:
        heute = dt_util.now().strftime("%d.%m.%Y")
        if any(r.get("datum") == heute for r in self.daten["netz"]):
            return
        nb = self._f(self.opt.get(OPT_NETZ_TAG)) or 0.0
        pv_wh = self._f(self.opt.get(OPT_PV_TAG))
        pv = round((pv_wh / 1000.0) if pv_wh is not None else 0.0, 3)
        self.daten["netz"].append({"datum": heute, "netzbezug": round(nb, 3), "pv_ertrag": pv, "gesamt": round(nb + pv, 2)})
        grenze = dt_util.now().date() - dt.timedelta(days=183)

        def jung(r):
            try:
                return dt.datetime.strptime(r["datum"], "%d.%m.%Y").date() >= grenze
            except (KeyError, ValueError):
                return True
        self.daten["netz"] = [r for r in self.daten["netz"] if jung(r)]
        await self._speichern()
        self._netz_setzen()
        await self.hass.async_add_executor_job(self._netz_csv, list(self.daten["netz"]))

    def _netz_csv(self, rows: list[dict]) -> None:
        try:
            pfad = self.hass.config.path("www", "netzbezug_ertrag.csv")
            with open(pfad, "w", encoding="utf-8") as f:
                f.write("Datum;Netzbezug_kWh;PV_Ertrag_kWh;Gesamtertrag_kWh\n")
                for r in rows:
                    f.write(f"{r.get('datum')};{r.get('netzbezug', 0)};{r.get('pv_ertrag', 0)};{r.get('gesamt', 0)}\n")
        except OSError as err:
            _LOG.debug("CSV nicht geschrieben: %s", err)

    @callback
    def _netz_setzen(self) -> None:
        self._setzen("netzbezug_verlauf", len(self.daten["netz"]), {"unit_of_measurement": "Tage", "rows": self.daten["netz"]})

    # ------------------------------------------------------------------ GeoSphere
    async def _json(self, url: str, timeout: int) -> dict:
        s = async_get_clientsession(self.hass)
        async with asyncio.timeout(timeout):
            async with s.get(url, headers={"User-Agent": "ARES-HomeAssistant"}) as r:
                r.raise_for_status()
                return await r.json(content_type=None)

    async def _vorhersage(self, *_: Any) -> None:
        if not self._einmal("vorhersage"):
            return
        try:
            lat, lon = self.hass.config.latitude, self.hass.config.longitude
            ds, params = GEO.VORHERSAGE
            js = await self._json(GEO.url(ds, [(lat, lon)], params), 90)
            tz = dt_util.get_default_time_zone()
            zeiten, daten = GEO.lesen(js, tz)
            state, attrs = GEO.vorhersage(zeiten, daten, dt_util.now(), lat, lon)
            self._setzen("geosphere_vorhersage", state, attrs)
        except Exception as err:  # noqa: BLE001
            _LOG.warning("GeoSphere-Vorhersage nicht abrufbar: %s", err)
        finally:
            self._laeuft.discard("vorhersage")

    async def _regen(self, *_: Any) -> None:
        if not self._einmal("regen"):
            return
        try:
            lat, lon = self.hass.config.latitude, self.hass.config.longitude
            ds, params = GEO.NOWCAST
            js = await self._json(GEO.url(ds, GEO.raster(lat, lon), params), 90)
            zeiten, daten = GEO.lesen(js, dt_util.get_default_time_zone())
            state, attrs = GEO.regen(zeiten, daten, dt_util.now())
            self._setzen("geosphere_regen", state, attrs)
            sr, sa = GEO.starkregen(zeiten, daten, GEO.raster(lat, lon), dt_util.now())
            if sr == "ja":
                sa["ort"] = await self._ort(sa.pop("lat"), sa.pop("lon")) or f"Richtung {sa['richtung']}"
            self._setzen("starkregen", sr, sa)
        except Exception as err:  # noqa: BLE001
            _LOG.warning("GeoSphere-Nowcast nicht abrufbar: %s", err)
        finally:
            self._laeuft.discard("regen")

    async def _ort(self, lat: float, lon: float) -> str | None:
        """Ortsname für einen Rasterpunkt (OpenStreetMap, einmal pro Punkt, dann gemerkt)."""
        key = f"{lat:.3f},{lon:.3f}"
        orte = self.daten.setdefault("orte", {})
        if key in orte:
            return orte[key]
        try:
            js = await self._json("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=de"
                                  f"&lat={lat:.4f}&lon={lon:.4f}", 10)
            a = js.get("address") or {}
            name = a.get("village") or a.get("town") or a.get("city") or a.get("hamlet") or a.get("municipality")
        except Exception:  # noqa: BLE001
            return None
        orte[key] = name
        await self._speichern()
        return name

    # ------------------------------------------------------------------ Kamera (Frigate)
    async def _kamera(self, *_: Any) -> None:
        if not self._einmal("kamera"):
            return
        try:
            jetzt = dt_util.now()
            vor7 = jetzt.replace(hour=0, minute=0, second=0, microsecond=0) - dt.timedelta(days=7)
            basis = str(self.opt.get(OPT_FRIGATE)).rstrip("/")
            ev = await self._json(f"{basis}/api/events?after={int(vor7.timestamp())}&labels=person,dog"
                                  "&limit=5000&include_thumbnails=0", 20)
            namen = self.opt.get(OPT_FRIGATE_NAMEN) or {}
            personen = self.opt.get(OPT_FRIGATE_PERSONEN) or []
            n, attrs = GEO.kamera(ev if isinstance(ev, list) else [], jetzt, namen, personen)
            self._setzen("kamera", str(n), attrs)
        except Exception as err:  # noqa: BLE001
            _LOG.debug("Frigate nicht erreichbar: %s", err)
        finally:
            self._laeuft.discard("kamera")

    # ------------------------------------------------------------------ Prognosen
    async def _wetter(self, start: dt.date | None, ende: dt.date | None, past_days=0, days=3) -> dict:
        lat, lon = self.hass.config.latitude, self.hass.config.longitude
        if start:
            js = await self._json("https://archive-api.open-meteo.com/v1/archive?latitude={:.4f}&longitude={:.4f}"
                                  "&start_date={}&end_date={}&hourly={}&timezone=UTC".format(
                                      lat, lon, start.isoformat(), ende.isoformat(), OM_VARS), 180)
        else:
            js = await self._json("https://api.open-meteo.com/v1/forecast?latitude={:.4f}&longitude={:.4f}"
                                  "&hourly={}&forecast_days={}&past_days={}&timezone=UTC".format(
                                      lat, lon, OM_VARS, days, past_days), 60)
        return PR.parse_openmeteo(js)

    async def _statistik(self, ids: list[str], start: dt.datetime) -> dict:
        from homeassistant.components.recorder import get_instance
        from homeassistant.components.recorder.statistics import statistics_during_period
        st = await get_instance(self.hass).async_add_executor_job(
            statistics_during_period, self.hass, start, None, set(ids), "hour", None, {"mean", "sum"})
        out = {}
        for eid, rows in st.items():
            d = {}
            for r in rows:
                s = r.get("start")
                ts = dt.datetime.fromtimestamp(s, UTC) if isinstance(s, (int, float)) else dt_util.as_utc(s)
                d[ts] = (r.get("mean"), r.get("sum"))
            out[eid] = d
        return out

    async def _trainieren(self, *_: Any) -> None:
        if not self._einmal("training"):
            return
        o = self.opt
        try:
            try:
                import numpy  # noqa: F401
            except ImportError:
                self._status("numpy fehlt – Prognosen nicht möglich")
                return
            pv_id, netz_id = o.get(OPT_PV_ZAEHLER), o.get(OPT_NETZ_LEISTUNG)
            kes_id = o.get(OPT_PROG_KESSEL) or o.get(CONF_BOILER)
            ids = [x for x in (pv_id, netz_id, kes_id) if x]
            start = dt.datetime(2024, 1, 1, tzinfo=UTC)
            st = await self._statistik(ids, start)
            pv = PR.stundenmenge({ts: v[1] for ts, v in st.get(pv_id, {}).items()}) if pv_id else {}
            netz = {ts: v[0] for ts, v in st.get(netz_id, {}).items() if v[0] is not None} if netz_id else {}
            kes = {ts: v[0] for ts, v in st.get(kes_id, {}).items() if v[0] is not None} if kes_id else {}
            erste = min([*pv, *netz, *kes], default=None)
            if erste is None:
                self._status("keine Statistikdaten")
                return
            heute = dt_util.now().date()
            wx = await self._wetter(erste.date(), heute - dt.timedelta(days=2))
            for ts, row in (await self._wetter(None, None, past_days=10, days=1)).items():
                wx.setdefault(ts, row)
            tz = str(dt_util.get_default_time_zone())
            self._lern_daten = (pv, netz, kes, wx)
            neu = PR.Modelle(self.hass.config.latitude, self.hass.config.longitude, tz,
                             k=self.opt.get("prognose_k"), gewichte=self.opt.get("prognose_gewichte"))
            metrik = await self.hass.async_add_executor_job(neu.trainieren, pv, netz, kes, wx)
            self._annehmen(neu, metrik)
            if netz or pv:
                bil = PR.wochenbilanz(netz, pv, kes, heute, dt_util.get_default_time_zone())
                self._setzen("wochenbilanz", str(bil["diese_woche"]["verbrauch_kwh"]),
                             {"unit_of_measurement": "kWh", **bil})
            self.daten["letztes_training"] = dt_util.now().strftime("%d.%m.%Y %H:%M")
            await self._speichern()
            self._status("ok")
        except Exception as err:  # noqa: BLE001
            _LOG.warning("ARES-Prognose: Training fehlgeschlagen: %s", err)
            self._status(f"Fehler beim Training: {err}"[:250])
        finally:
            self._laeuft.discard("training")
        await self._vorhersagen()

    async def async_probieren(self, k: dict | None, gewichte: dict | None) -> dict:
        """Varianten an den echten Daten prüfen (nichts wird übernommen)."""
        if not getattr(self, "_lern_daten", None):
            return {"fehler": "noch kein Training gelaufen"}
        m = PR.Modelle(self.hass.config.latitude, self.hass.config.longitude, str(dt_util.get_default_time_zone()),
                       k=k, gewichte={x: tuple(v) for x, v in (gewichte or {}).items()})

        return await self.hass.async_add_executor_job(m.trainieren, *self._lern_daten)

    def _annehmen(self, neu: PR.Modelle, metrik: dict) -> None:
        """Neue Modelle nehmen, außer sie wären spürbar schlechter als die bisherigen."""
        alt = self.modelle
        if alt is None:
            self.modelle = neu
            return
        for k, attr in (("pv", "pv"), ("load", "last"), ("heat", "heiz")):
            fa = next((v for x, v in alt.metrik.get(k, {}).items() if x.startswith("fehler_") and x != "fehler_prozent"), None)
            fb = next((v for x, v in metrik.get(k, {}).items() if x.startswith("fehler_") and x != "fehler_prozent"), None)
            if fb is not None and (fa is None or fb <= fa * 1.1):
                setattr(alt, attr, getattr(neu, attr))
                alt.metrik[k] = metrik[k]

    async def _vorhersagen(self, *_: Any) -> None:
        if self.modelle is None:
            return
        try:
            fc = await self._wetter(None, None, past_days=1, days=3)
            erg = await self.hass.async_add_executor_job(self.modelle.vorhersagen, fc, dt_util.now())
        except Exception as err:  # noqa: BLE001
            # Der Wetterdienst ist ab und zu kurz nicht erreichbar (z. B. 503). Das alte Ergebnis bleibt
            # stehen; erst wenn es dreimal hintereinander scheitert, wird gewarnt.
            self._vh_fehler = getattr(self, "_vh_fehler", 0) + 1
            (_LOG.warning if self._vh_fehler == 3 else _LOG.debug)(
                "ARES-Prognose: Vorhersage nicht möglich (%s. Versuch): %s", self._vh_fehler, err)
            return
        self._vh_fehler = 0
        m = self.modelle.metrik
        for key in ("pv_heute", "pv_morgen", "verbrauch_heute", "verbrauch_morgen"):
            e = erg.get(key)
            if not e:
                continue
            attrs = {"unit_of_measurement": "kWh", "device_class": "energy", "stunden": e["stunden"],
                     "modellgüte": m.get("pv" if key.startswith("pv") else "load", {})}
            for x in ("rest_heute_kwh", "beste_stunde"):
                if x in e:
                    attrs[x] = e[x]
            art, tag = key.split("_")
            self._setzen(f"{art}_prognose_{tag}", e["summe"], attrs)
        if (h := erg.get("heiz_morgen")):
            self._setzen("heizstunden_prognose_morgen", h["summe"], {
                "unit_of_measurement": "h", "aussen_mittel": h["aussen_mittel"], "aussen_min": h["aussen_min"],
                "modellgüte": m.get("heat", {})})

    def _status(self, text: str) -> None:
        attrs = {f"güte_{k}": v for k, v in (self.modelle.metrik if self.modelle else {}).items()}
        if self.daten.get("letztes_training"):
            attrs["letztes_training"] = self.daten["letztes_training"]
        self._setzen("prognose_status", text, attrs)

    # ------------------------------------------------------------------ Komfort / Aufheizzeit (aus dem Brain)
    def komfort(self) -> tuple[int, dict]:
        namen = {r[CONF_ROOM_ID]: r.get(CONF_ROOM_NAME, r[CONF_ROOM_ID]) for r in self.brain.rooms}
        gelernt, merken = [], []
        for rid, slots in (self.brain.data.get("komfort") or {}).items():
            for slot, v in slots.items():
                art, zeit = (slot.split("|") + [""])[:2]
                wann = f"{'frei' if art == 'frei' else 'werktags'} {zeit.replace('-', '–')}"
                raum = namen.get(rid, rid)
                if v.get("offset"):
                    gelernt.append({"raum": raum, "wann": wann, "zuschlag": v["offset"], "seit": v.get("seit", "")})
                log = v.get("log") or {}
                if log:
                    merken.append({"raum": raum, "wann": wann, "gemerkt": f"{len(log)}/3",
                                   "korrekturen": ", ".join(f"{x:+.1f}" for x in list(log.values())[-3:])})
        return len(gelernt), {"gelernt": gelernt or "noch nichts", "merken": merken or "nichts"}
