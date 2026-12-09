"""Sensoren von ARES Smart Home."""
from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import UnitOfTime
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .brain import AresBrain
from .const import CONF_BOILER, CONF_ERZEUGER_LAEUFT, CONF_PERSONS, CONF_ROOM_ID, CONF_ROOM_NAME, DOMAIN, NAME, SIGNAL_UPDATE, VERSION
from .engine import licht


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, add: AddEntitiesCallback) -> None:
    brain: AresBrain = hass.data[DOMAIN][entry.entry_id]
    ents: list[SensorEntity] = [AresStatus(brain), AresVorschlaege(brain)]
    ents += [AresRaum(brain, r[CONF_ROOM_ID], r.get(CONF_ROOM_NAME, r[CONF_ROOM_ID])) for r in brain.rooms]
    if brain.opt.get(CONF_BOILER) and brain.erzeuger in ("holz", "puffer"):
        ents.append(AresHolz(brain))
    if brain.opt.get(CONF_ERZEUGER_LAEUFT):
        ents.append(AresErzeuger(brain))
    if brain.opt.get(CONF_PERSONS):
        ents.append(AresAnwesenheit(brain))
    add(ents)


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
        n = len(self.brain.vorschlaege.offen)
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
        return len(self.brain.vorschlaege.offen)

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
