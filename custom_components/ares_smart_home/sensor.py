"""Sensoren von ARES Smart Home."""
from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import UnitOfTime
from homeassistant.util import dt as dt_util
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .brain import AresBrain
from homeassistant.helpers.event import async_track_state_change_event, async_track_time_interval

from .const import (
    CONF_AKKU_ENTLADEN, CONF_AKKU_LADEN, CONF_AKKU_SOC, CONF_BOILER, CONF_EINSPEISUNG_HEUTE, CONF_ERZEUGER_LAEUFT, CONF_NETZ,
    CONF_PERSONS, CONF_PV_LEISTUNG, CONF_ROOM_ID, CONF_ROOM_NAME, CONF_WR_HEUTE, CONF_WR_LEISTUNG, DOMAIN, NAME,
    OPT_AKKU_KWH, OPT_AKKU_MAXW, OPT_AKKU_MIN, OPT_NETZ_AB, OPT_PREIS, SIGNAL_UPDATE, VERSION,
)
from .engine import energie, licht


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, add: AddEntitiesCallback) -> None:
    brain: AresBrain = hass.data[DOMAIN][entry.entry_id]
    ents: list[SensorEntity] = [AresStatus(brain), AresVorschlaege(brain)]
    ents += [AresRaum(brain, r[CONF_ROOM_ID], r.get(CONF_ROOM_NAME, r[CONF_ROOM_ID])) for r in brain.rooms]
    if brain.opt.get(CONF_BOILER) and brain.erzeuger in ("holz", "puffer"):
        brain.holz_ent = AresHolz(brain)
        ents.append(brain.holz_ent)
    brain.holz_add = add  # beim Umschalten der Wärmequelle kommt/geht der Holz-Sensor ohne Neuladen
    if brain.opt.get(CONF_ERZEUGER_LAEUFT):
        ents.append(AresErzeuger(brain))
    if brain.opt.get(CONF_PERSONS):
        ents.append(AresAnwesenheit(brain))
    if brain.opt.get(CONF_NETZ) or brain.opt.get(CONF_PV_LEISTUNG):
        rechner = EnergieRechner(hass, brain)
        ents += [AresEnergie(brain, rechner, k) for k in ENERGIE_SENSOREN]
        entry.async_on_unload(rechner.async_start())
    haus = getattr(brain, "haus", None)
    if haus is not None:
        if haus.aktiv("prognose"):
            ents += [AresHausWert(brain, k, n, i) for k, n, i in HAUS_PROGNOSE]
        if haus.aktiv("wetter"):
            ents += [AresHausWert(brain, k, n, i) for k, n, i in HAUS_WETTER]
        if haus.aktiv("ansagen"):
            ents.append(AresHausWert(brain, "ansagen", "Ansagen heute", "mdi:account-voice"))
        if haus.aktiv("kamera"):
            ents.append(AresHausWert(brain, "kamera", "Kamera heute", "mdi:cctv"))
        if haus.aktiv("netz"):
            ents.append(AresHausWert(brain, "netzbezug_verlauf", "Netzbezug & Ertrag Verlauf", "mdi:table"))
        ents.append(AresKomfort(brain))
        ents += [AresAufheizzeit(brain, r[CONF_ROOM_ID], r.get(CONF_ROOM_NAME, r[CONF_ROOM_ID]))
                 for r in brain.rooms if r.get("ares_regelt")]
    add(ents)


HAUS_PROGNOSE = (
    ("pv_prognose_heute", "PV-Prognose heute", "mdi:solar-power-variant"),
    ("pv_prognose_morgen", "PV-Prognose morgen", "mdi:solar-power-variant"),
    ("verbrauch_prognose_heute", "Verbrauchsprognose heute", "mdi:home-lightning-bolt"),
    ("verbrauch_prognose_morgen", "Verbrauchsprognose morgen", "mdi:home-lightning-bolt"),
    ("heizstunden_prognose_morgen", "Heizbedarf morgen (Kessel-Stunden)", "mdi:fire"),
    ("wochenbilanz", "Wochenbilanz", "mdi:calendar-week"),
    ("prognose_status", "Prognose-Status", "mdi:brain"),
)
HAUS_WETTER = (
    ("geosphere_vorhersage", "GeoSphere Vorhersage", "mdi:weather-partly-cloudy"),
    ("geosphere_regen", "GeoSphere Regen nächste 3 h", "mdi:weather-pouring"),
    ("starkregen", "Starkregen in der Nähe", "mdi:weather-lightning-rainy"),
)


class _Base(SensorEntity):
    _attr_should_poll = False
    _attr_has_entity_name = True

    def __init__(self, brain: AresBrain, key: str) -> None:
        self.brain = brain
        self._attr_unique_id = f"{brain.entry.entry_id}_{key}"
        self.entity_id = f"sensor.ares_smart_home_{key}"
        self._attr_device_info = DeviceInfo(identifiers={(DOMAIN, brain.entry.entry_id)}, name=NAME,
                                            manufacturer="ARES Smart Home", model="Lern-Zentrale", sw_version=VERSION)

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(async_dispatcher_connect(
            self.hass, f"{SIGNAL_UPDATE}_{self.brain.entry.entry_id}", self._upd))

    @callback
    def _upd(self) -> None:
        self.async_write_ha_state()


class AresStatus(_Base):
    _attr_translation_key = "status"
    _attr_icon = "mdi:atom"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = ["lernt", "wartet_auf_freigabe", "urlaub"]
    _unrecorded_attributes = frozenset({"protokoll", "komfort_verlauf", "wochenbericht"})

    def __init__(self, brain: AresBrain) -> None:
        super().__init__(brain, "status")

    @property
    def native_value(self) -> str:
        n = len(self.brain.vorschlaege.aktuell(dt_util.now().isoformat(timespec="minutes")))
        if n:
            return "wartet_auf_freigabe"
        return "urlaub" if self.brain.urlaub else "lernt"

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        b = self.brain
        return {
            "raeume": len(b.rooms),
            "lernschritte": sum(s.get("lernschritte", 0) for s in b.raum_status.values()),
            "offene_vorschlaege": len(b.vorschlaege.offen),
            "licht_regeln": sum(len(v) for v in b.data.get("regeln", {}).get("ankunft", {}).values())
            + len(b.data.get("regeln", {}).get("zeit", {})),
            "komfort_verlauf": list(reversed(b.data.get("komfort_verlauf", [])[-8:])),
            "fortschritt": round(sum(s.get("fortschritt", 0) for s in b.raum_status.values()) / len(b.raum_status))
            if b.raum_status else 0,
            "urlaub": b.urlaub,
            "fenster_vermutet": [s.get("name") for s in b.raum_status.values() if s.get("fenster_vermutet")],
            "vorheiz_regeln": len(b.data.get("regeln", {}).get("vorheizen", {})),
            "wochenbericht": b.data.get("letzter_bericht", {}).get("text"),
            "wochenbericht_datum": b.data.get("letzter_bericht", {}).get("datum"),
            "protokoll": list(reversed(b.data.get("protokoll", [])[-60:])),
            "gelernt": b.gelernt(),
            "sprache": "en" if b.en else "de",
            "automatik": b.aktiv,
        }


class AresVorschlaege(_Base):
    _attr_translation_key = "vorschlaege"
    _attr_icon = "mdi:check-decagram"
    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, brain: AresBrain) -> None:
        super().__init__(brain, "vorschlaege")

    @property
    def native_value(self) -> int:
        return len(self.brain.vorschlaege.aktuell(dt_util.now().isoformat(timespec="minutes")))

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        v = self.brain.vorschlaege
        regeln = self.brain.data.get("regeln", {})
        return {
            "offen": [x.as_dict() for x in v.offen.values()],
            "verlauf": list(reversed(v.verlauf[-15:])),
            "regeln_ankunft": [{"person": p, "licht": li, "schluessel": f"{p}|{li}"}
                               for p, ls in regeln.get("ankunft", {}).items() for li in ls],
            "regeln_zeit": [{"licht": k.split("|")[0], "art": k.split("|")[1], "uhrzeit": licht.hhmm(m),
                             "schluessel": k} for k, m in regeln.get("zeit", {}).items()],
            "regeln_vorheizen": [{"raum": k.split("|")[0], "name": self.brain.raum_status.get(k.split("|")[0], {}).get("name"),
                                  "art": k.split("|")[1], "uhrzeit": licht.hhmm(v["minute"]), "ziel": v["ziel"],
                                  "schluessel": k} for k, v in regeln.get("vorheizen", {}).items()],
        }


class AresRaum(_Base):
    _attr_icon = "mdi:radiator"
    _unrecorded_attributes = frozenset({"komfort_details"})
    _attr_native_unit_of_measurement = UnitOfTime.MINUTES

    def __init__(self, brain: AresBrain, rid: str, name: str) -> None:
        super().__init__(brain, f"raum_{rid}")
        self.rid = rid
        self._attr_translation_key = "raum"
        self._attr_translation_placeholders = {"name": name}

    @property
    def native_value(self) -> int | None:
        return self.brain.raum_status.get(self.rid, {}).get("warm_in_min")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        s = dict(self.brain.raum_status.get(self.rid, {}))
        komf = self.brain.data.get("komfort", {}).get(self.rid, {})
        s["komfort_zuschlaege"] = {k: v.get("offset") for k, v in komf.items() if v.get("offset")}
        s["komfort_gemerkt"] = {k: len(v.get("log", {})) for k, v in komf.items() if v.get("log")}
        s["komfort_details"] = [{"slot": k, "offset": v.get("offset"), "werte": list(v.get("log", {}).values())[-5:]}
                                for k, v in komf.items() if v.get("log") or v.get("offset")]
        s["freigegeben"] = bool(self.brain.data.get("raeume", {}).get(self.rid, {}).get("aktiv"))
        return s


class AresHolz(_Base):
    _attr_translation_key = "holz"
    _attr_icon = "mdi:fire"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = ["unbekannt", "nachlegen", "bald", "ok", "voll", "heizt"]

    def __init__(self, brain: AresBrain) -> None:
        super().__init__(brain, "holz")
        if brain.erzeuger == "puffer":
            self._attr_translation_key = "puffer"
            self._attr_icon = "mdi:storage-tank"

    @property
    def native_value(self) -> str | None:
        return self.brain.holz_status.get("status")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {k: v for k, v in self.brain.holz_status.items() if k != "status"}


class AresAnwesenheit(_Base):
    _attr_translation_key = "anwesenheit"
    _attr_icon = "mdi:home-account"

    def __init__(self, brain: AresBrain) -> None:
        super().__init__(brain, "anwesenheit")

    @property
    def native_value(self) -> int:
        return sum(1 for p in self.brain.anwesenheit().values() if p["zu_hause"])

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {"personen": self.brain.anwesenheit()}


class AresErzeuger(_Base):
    """Wärmepumpe oder Heizkessel: läuft, Starts, Laufzeit, Takten."""
    _attr_translation_key = "erzeuger"
    _attr_icon = "mdi:heat-pump"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = ["laeuft", "aus", "taktet", "unbekannt"]

    def __init__(self, brain: AresBrain) -> None:
        super().__init__(brain, "erzeuger")
        if brain.erzeuger != "waermepumpe":
            self._attr_icon = "mdi:water-boiler"

    @property
    def native_value(self) -> str:
        st = self.brain.erzeuger_status
        if not st:
            return "unbekannt"
        if st.get("taktet"):
            return "taktet"
        return "laeuft" if st.get("laeuft") else "aus"

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return dict(self.brain.erzeuger_status)


# ---------------------------------------------------------------------- Energie
def _liste(v: Any) -> list[str]:
    if not v:
        return []
    return [v] if isinstance(v, str) else list(v)


class EnergieRechner:
    """Liest PV, Akku und Netz und rechnet einmal für alle Energie-Sensoren."""

    def __init__(self, hass: HomeAssistant, brain: AresBrain) -> None:
        self.hass, self.brain = hass, brain
        self.wert: dict[str, Any] = {}
        self._hoerer: list = []

    def _quellen(self) -> list[str]:
        o = self.brain.opt
        ids: list[str] = []
        for k in (CONF_PV_LEISTUNG, CONF_AKKU_SOC, CONF_AKKU_LADEN, CONF_AKKU_ENTLADEN, CONF_WR_LEISTUNG, CONF_NETZ,
                  CONF_WR_HEUTE, CONF_EINSPEISUNG_HEUTE):
            ids += _liste(o.get(k))
        return ids

    def _zahl(self, eid: str) -> float | None:
        st = self.hass.states.get(eid)
        if st is None or st.state in ("unknown", "unavailable", ""):
            return None
        try:
            v = float(st.state)
        except ValueError:
            return None
        einheit = str(st.attributes.get("unit_of_measurement") or "")
        if einheit == "kW":
            v *= 1000
        elif einheit == "Wh":
            v /= 1000
        elif einheit == "MWh":
            v *= 1000
        return v

    def _summe(self, key: str) -> float:
        return sum(v for e in _liste(self.brain.opt.get(key)) if (v := self._zahl(e)) is not None)

    def rechnen(self) -> None:
        b = self.brain
        self.wert = energie.berechne({
            "sonne": self._summe(CONF_PV_LEISTUNG), "laden": self._summe(CONF_AKKU_LADEN),
            "entladen": self._summe(CONF_AKKU_ENTLADEN), "wr": self._summe(CONF_WR_LEISTUNG),
            "netz": self._summe(CONF_NETZ),
            "soc": [self._zahl(e) for e in _liste(b.opt.get(CONF_AKKU_SOC))],
            "kapazitaet": float(b.p(OPT_AKKU_KWH) or 0), "min_soc": float(b.p(OPT_AKKU_MIN)),
            "max_watt": float(b.p(OPT_AKKU_MAXW)), "preis": float(b.p(OPT_PREIS)), "netz_ab": float(b.p(OPT_NETZ_AB)),
            "wr_heute": self._summe(CONF_WR_HEUTE), "einspeisung_heute": self._summe(CONF_EINSPEISUNG_HEUTE),
        }, b.en)

    def async_start(self):
        from datetime import timedelta

        @callback
        def _neu(*_: Any) -> None:
            self.rechnen()
            for f in list(self._hoerer):
                f()

        self.rechnen()
        ab1 = async_track_state_change_event(self.hass, self._quellen(), _neu)
        ab2 = async_track_time_interval(self.hass, _neu, timedelta(minutes=1))

        def _stop() -> None:
            ab1()
            ab2()
        return _stop


# Schlüssel → (Wert im Ergebnis, Einheit, Geräteklasse, Symbol)
ENERGIE_SENSOREN: dict[str, tuple] = {
    "energiefluss": ("text", None, None, "mdi:transmission-tower-import"),
    "hausverbrauch": ("haus_w", "W", SensorDeviceClass.POWER, "mdi:home-lightning-bolt"),
    "akku_nutzbar": ("akku_nutzbar_kwh", "kWh", SensorDeviceClass.ENERGY_STORAGE, "mdi:battery-high"),
    "akku_reichweite": ("akku_reichweite_min", UnitOfTime.MINUTES, SensorDeviceClass.DURATION, "mdi:battery-clock"),
    "ersparnis_heute": ("ersparnis_heute", "EUR", SensorDeviceClass.MONETARY, "mdi:piggy-bank"),
}


class AresEnergie(_Base):
    def __init__(self, brain: AresBrain, rechner: EnergieRechner, key: str) -> None:
        super().__init__(brain, key)
        self.rechner, self.key = rechner, key
        feld, einheit, klasse, icon = ENERGIE_SENSOREN[key]
        self.feld = feld
        self._attr_translation_key = key
        self._attr_icon = icon
        self._attr_native_unit_of_measurement = einheit
        self._attr_device_class = klasse
        if klasse in (SensorDeviceClass.POWER, SensorDeviceClass.ENERGY_STORAGE):
            self._attr_state_class = SensorStateClass.MEASUREMENT

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        self.rechner._hoerer.append(self._upd)
        self.async_on_remove(lambda: self.rechner._hoerer.remove(self._upd))

    @property
    def native_value(self) -> Any:
        return self.rechner.wert.get(self.feld)

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        w = self.rechner.wert
        if self.key == "energiefluss":
            return dict(w)
        if self.key == "akku_reichweite":
            return {"text": w.get("akku_reichweite_text"), "bei_leistung_w": w.get("akku_reichweite_bei_w")}
        if self.key == "ersparnis_heute":
            return {"eigenstrom_kwh": w.get("eigenstrom_heute_kwh"), "preis_pro_kwh": self.brain.p(OPT_PREIS)}
        return None


class AresHausWert(_Base):
    """Werte aus haus.py (Prognosen, Wetter, Ansagen, Kamera …) – Attribute wie beim alten ARES."""

    _attr_has_entity_name = False

    def __init__(self, brain: AresBrain, key: str, name: str, icon: str) -> None:
        super().__init__(brain, key)
        self._attr_device_info = None  # ohne Gerät: Name bleibt genau wie früher (ohne „ARES Smart Home“ davor)
        self.key = key
        self._attr_name = f"ARES {name}" if not key.startswith("geosphere") else name
        self._attr_icon = icon

    @property
    def available(self) -> bool:
        return self.key in self.brain.haus.werte

    @property
    def native_value(self) -> Any:
        return self.brain.haus.werte.get(self.key, (None, {}))[0]

    @property
    def native_unit_of_measurement(self) -> str | None:
        return self.brain.haus.werte.get(self.key, (None, {}))[1].get("unit_of_measurement")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        a = dict(self.brain.haus.werte.get(self.key, (None, {}))[1])
        a.pop("unit_of_measurement", None)
        a.pop("device_class", None)
        return a


class AresKomfort(_Base):
    _attr_has_entity_name = False
    _attr_name = "ARES Komfort-Lernen"
    _attr_icon = "mdi:account-heart"

    def __init__(self, brain: AresBrain) -> None:
        super().__init__(brain, "komfort")
        self._attr_device_info = None

    @property
    def native_value(self) -> int:
        return self.brain.haus.komfort()[0]

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return self.brain.haus.komfort()[1]


class AresAufheizzeit(_Base):
    """Wie lange dauert es noch, bis der Raum warm ist? (gelernt aus dem Heizverhalten)."""

    _attr_has_entity_name = False
    _attr_icon = "mdi:timer-sand"
    _attr_native_unit_of_measurement = UnitOfTime.MINUTES

    def __init__(self, brain: AresBrain, rid: str, name: str) -> None:
        super().__init__(brain, f"aufheizzeit_{rid}")
        self._attr_device_info = None
        self.rid = rid
        self._attr_name = f"ARES Aufheizzeit {name}"

    def _rs(self) -> dict:
        try:
            return self.brain.raum_status.get(self.rid, {}) or {}
        except Exception:  # noqa: BLE001
            return {}

    @property
    def native_value(self) -> int | None:
        v = self._rs().get("warm_in_min")
        return None if v is None else int(v)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        r = self._rs()
        gain = r.get("aufheizen_aktiv")
        return {"ist": r.get("ist"), "soll": r.get("soll"),
                "aufheizrate_k_pro_stunde": None if gain is None else round(float(gain), 2)}
