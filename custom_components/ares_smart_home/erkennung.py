"""Automatische Erkennung: ARES schaut sich alle Geräte an und ordnet sie Räumen und Aufgaben zu.

Grundlage sind die Bereiche (Räume) in Home Assistant und die Geräteklassen der Entitäten.
Es wird nichts verändert – das Ergebnis ist nur ein Vorschlag für die Einrichtung.
"""
from __future__ import annotations

from collections import defaultdict
import re
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from .const import (
    CONF_BOILER, CONF_CLIMATE, CONF_FLOW, CONF_LIGHTS, CONF_OUTDOOR, CONF_PERSONS, CONF_ROOM_ID, CONF_ROOM_NAME,
    CONF_FEUCHTE, CONF_ROOMS, CONF_TEMP, CONF_VALVE, CONF_WINDOW, CONF_WORKDAY, OPT_TTS,
    CONF_ERZEUGER_LAEUFT, CONF_PUFFER_UNTEN, OPT_ERZEUGER, CONF_MEHR_THERMOSTATE, CONF_MEHR_FENSTER,
)

AUSSEN = re.compile(r"au(ss|ß)en|outdoor|outside|garten|garden|balkon|balcony|terrass|wetterstation|exterior", re.I)
KESSEL = re.compile(r"kessel|boiler|holz|ofen|stove|furnace", re.I)
PUFFER = re.compile(r"puffer|buffer", re.I)
WP = re.compile(r"w(ä|ae)rmepumpe|heat.?pump|\bwp\b|_wp_|luftw(ä|ae)rme", re.I)
VORLAUF = re.compile(r"vorlauf|flow|supply", re.I)
VENTIL = re.compile(r"ventil|valve|position|pi_heating_demand|heating_demand|stellgr", re.I)
LICHT_SCHALTER = re.compile(r"licht|lich\b|light|lamp|leuchte|beleuchtung|strahler|spot|lichterkette", re.I)
# Relais/Wandschalter (Shelly 1/1PM/Plus/Pro, Sonoff Mini/Basic, Zigbee-Wandschalter …) schalten fast immer Licht
RELAIS = re.compile(r"\b1pm\b|plus 1|pro ?[1-4]|\bmini\b|dimmer|wall switch|wandschalter|relay|relais|\bbasic\b|zbmini|gang switch|one-channel|unterputzschalter", re.I)
KEIN_LICHT = re.compile(r"plug|steckdose|stecker|socket|outlet|ventilator|pumpe|heiz|boiler|\btv\b|\bpc\b|child lock|indicator|internet", re.I)
NICHT_KESSEL = re.compile(r"r(ü|ue)cklauf|return|laddomat|abgas|flue|exhaust|_dt\b|delta|differenz|diff\b|spreizung", re.I)
# Plattformen, deren Entitäten keine echten Geräte im Haus sind
IGNORIEREN = {"browser_mod", "ares_smart_home"}
# „Hüllen“ um echte Thermostate: wenn vorhanden, nicht zusätzlich das innere Thermostat als eigenen Raum anlegen
HUELLEN = {"better_thermostat", "versatile_thermostat", "ares_thermostat", "generic_thermostat", "dual_smart_thermostat"}


def klassifiziere(entity_id: str, device_class: str | None, unit: str | None, name: str = "") -> str | None:
    """Was ist diese Entität? Rückgabe: thermostat, temperatur, aussen, kessel, vorlauf, ventil,
    fenster, tuer, bewegung, licht, person, feiertag, tts oder None."""
    domain = entity_id.split(".", 1)[0]
    text = f"{entity_id} {name}"
    if domain == "climate":
        return "thermostat"
    if domain == "person":
        return "person"
    if domain == "tts":
        return "tts"
    if domain == "light":
        return "licht"
    if domain == "switch" and LICHT_SCHALTER.search(text):
        return "licht"
    if domain == "switch" and RELAIS.search(text) and not KEIN_LICHT.search(text):
        return "licht"
    if domain == "binary_sensor":
        if device_class in ("window",):
            return "fenster"
        if device_class in ("door", "garage_door"):
            # als „Tür“ eingetragen, heißt aber Fenster (z. B. „Kinderzimmer Fenster Tür“)
            return "fenster" if re.search(r"fenster|window", text, re.I) else "tuer"
        if device_class == "opening":
            return "tuer" if re.search(r"t(ü|ue)r|door|tor\b", text, re.I) else "fenster"
        if device_class in ("motion", "occupancy", "presence"):
            return "bewegung"
        return None
    if domain in ("sensor", "number"):
        if unit == "%" and VENTIL.search(text):
            return "ventil"
        if unit in ("W", "kW") and WP.search(text):
            return "wp_leistung"
        if unit == "%" and (device_class == "humidity" or re.search(r"feucht|humid", text, re.I)):
            return "feuchte"
        if device_class == "temperature" or unit in ("°C", "°F"):
            if re.search(r"taupunkt|dew.?point|_ema|temperatur.?(ä|ae)nderung|trend", text, re.I):
                return None  # Taupunkt, Mittelwerte, Trends sind keine Raumtemperatur
            if PUFFER.search(text) and re.search(r"_dt\b|delta|differenz|spreizung|_zu_puffer", text, re.I):
                return "temperatur"
            if PUFFER.search(text):
                return "puffer_unten" if re.search(r"unten|bottom|lower", text, re.I) else "puffer"
            if VORLAUF.search(text):
                return "vorlauf"
            if domain == "number":
                return None  # Soll- oder Offset-Werte, keine Messung
            if KESSEL.search(text) and not NICHT_KESSEL.search(text):
                return "kessel"
            if AUSSEN.search(text):
                return "aussen"
            return "temperatur"
    return None


async def async_erkennen(hass: HomeAssistant) -> dict[str, Any]:
    """Alle Entitäten durchgehen und eine fertige Einrichtung vorschlagen."""
    ent_reg, dev_reg, area_reg = er.async_get(hass), dr.async_get(hass), ar.async_get(hass)
    funde: dict[str, list[str]] = defaultdict(list)
    bereich: dict[str, str | None] = {}
    geraet: dict[str, str | None] = {}

    for st in hass.states.async_all():
        eid = st.entity_id
        e = ent_reg.async_get(eid)
        if e is not None and (e.disabled_by or e.hidden_by or e.entity_category):
            continue
        if e is not None and e.platform in IGNORIEREN:
            continue
        if eid.startswith("person.") and not st.attributes.get("device_trackers"):
            continue  # Systemkonten (z. B. mqtt-user) ohne Handy/Tracker
        area = e.area_id if e else None
        if e and not area and e.device_id and (d := dev_reg.async_get(e.device_id)):
            area = d.area_id
        bereich[eid] = area
        geraet[eid] = e.device_id if e else None
        if e and e.platform == "workday" and eid.startswith("binary_sensor."):
            funde["feiertag"].append(eid)
            continue
        name = st.name
        if eid.startswith("switch.") and e and e.device_id and (d := dev_reg.async_get(e.device_id)):
            name = f"{name} {d.manufacturer or ''} {d.model or ''}"  # Gerätetyp hilft, Relais als Licht zu erkennen
        art = klassifiziere(eid, st.attributes.get("device_class"), st.attributes.get("unit_of_measurement"), name)
        if art:
            funde[art].append(eid)

    def im_bereich(art: str, area: str | None, nicht_geraet: str | None = None) -> list[str]:
        return [x for x in funde.get(art, []) if area and bereich.get(x) == area
                and (nicht_geraet is None or geraet.get(x) != nicht_geraet)]

    # Hüllen-Thermostate (Better Thermostat & Co.) ersetzen das echte Gerät, das sie steuern
    plattform = {x: (ent_reg.async_get(x).platform if ent_reg.async_get(x) else None) for x in funde.get("thermostat", [])}
    huellen = [x for x, p in plattform.items() if p in HUELLEN]
    innen: set[str] = set()
    for h in huellen:
        st_h = hass.states.get(h)
        for k in ("real_trvs", "trvs", "heater", "climate_entity", "thermostats", "target_entity"):
            v = st_h.attributes.get(k) if st_h else None
            if isinstance(v, str):
                innen.add(v)
            elif isinstance(v, (list, tuple)):
                innen.update(x for x in v if isinstance(x, str))
            elif isinstance(v, dict):
                innen.update(x for x in v if isinstance(x, str))
    # gleicher Bereich wie eine Hülle → das innere Thermostat weglassen
    bereiche_huellen = {bereich.get(h) for h in huellen if bereich.get(h)}
    thermostate = [x for x in funde.get("thermostat", []) if x not in innen
                   and not (x not in huellen and bereich.get(x) in bereiche_huellen)]

    def norm(t: str) -> str:
        t = t.lower().replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")
        return " " + re.sub(r"[^a-z0-9]+", " ", t).strip() + " "

    def bereich_name(area: str | None) -> str | None:
        a = area_reg.async_get_area(area) if area else None
        return a.name if a else None

    # Hülle ohne Bereich, deren Raum es schon mit echtem Gerät gibt → weglassen (z. B. „Bad Better Thermostat“)
    echte_bereiche = {bereich.get(x) for x in thermostate if x not in huellen and bereich.get(x)}
    namen = {a: norm(bereich_name(a) or "") for a in echte_bereiche}
    def doppelt(h: str) -> bool:
        st_h = hass.states.get(h)
        n = norm(st_h.name if st_h else h) + norm(h.split(".", 1)[1])
        return any(len(v.strip()) > 2 and v in n for v in namen.values())
    thermostate = [x for x in thermostate if not (x in huellen and not bereich.get(x) and doppelt(x))]

    # ein Raum pro Bereich – mehrere Thermostate (Heizkörper + Wandthermostat) gehören zusammen
    gruppen: dict[str, list[str]] = {}
    for cl in sorted(thermostate):
        gruppen.setdefault(bereich.get(cl) or cl, []).append(cl)

    raeume: list[dict] = []
    ids: set[str] = set()
    for schluessel, cls in gruppen.items():
        # Hauptgerät: das, das meldet, ob es heizt (Heizkörperthermostat)
        cls.sort(key=lambda c: (0 if (hass.states.get(c) and "hvac_action" in hass.states.get(c).attributes) else 1, c))
        cl = cls[0]
        area = bereich.get(cl)
        name = bereich_name(area) or (hass.states.get(cl).name if hass.states.get(cl) else cl)
        rid = re.sub(r"[^a-z0-9]+", "_", name.lower().replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")).strip("_") or "raum"
        basis, n = rid, 2
        while rid in ids:
            rid, n = f"{basis}_{n}", n + 1
        ids.add(rid)
        raum = {CONF_ROOM_ID: rid, CONF_ROOM_NAME: name, CONF_CLIMATE: cl}
        if len(cls) > 1:
            raum[CONF_MEHR_THERMOSTATE] = cls[1:]
        geraete = {g for c in cls if (g := geraet.get(c))}
        # eigener Raumfühler (nicht der im Thermostat), Fensterkontakt, Ventilstellung
        if fuehler := [x for x in im_bereich("temperatur", area) if geraet.get(x) not in geraete]:
            raum[CONF_TEMP] = fuehler[0]
        if fenster := im_bereich("fenster", area):
            raum[CONF_WINDOW] = fenster[0]
            if len(fenster) > 1:
                raum[CONF_MEHR_FENSTER] = fenster[1:]
        # Luftfeuchte: am liebsten vom selben Gerät wie der Raumfühler, sonst irgendeine im Raum
        fe = im_bereich("feuchte", area)
        tg = geraet.get(raum.get(CONF_TEMP)) if raum.get(CONF_TEMP) else None
        fe = [x for x in fe if tg and geraet.get(x) == tg] or [x for x in fe if geraet.get(x) in geraete] or fe
        if fe:
            raum[CONF_FEUCHTE] = fe[0]
        ventile = [x for x in funde.get("ventil", []) if geraet.get(x) and geraet.get(x) == geraet.get(cl)] or im_bereich("ventil", area)
        if ventile:
            raum[CONF_VALVE] = ventile[0]
        raeume.append(raum)

    vorschlag: dict[str, Any] = {CONF_ROOMS: raeume}
    if funde.get("aussen"):
        vorschlag[CONF_OUTDOOR] = funde["aussen"][0]
    if funde.get("feiertag"):
        vorschlag[CONF_WORKDAY] = funde["feiertag"][0]
    if funde.get("kessel"):
        vorschlag[CONF_BOILER] = funde["kessel"][0]
        vorschlag[OPT_ERZEUGER] = "holz"
        if funde.get("vorlauf"):
            vorschlag[CONF_FLOW] = funde["vorlauf"][0]
    elif funde.get("puffer"):
        vorschlag[CONF_BOILER] = funde["puffer"][0]
        vorschlag[OPT_ERZEUGER] = "puffer"
        if funde.get("puffer_unten"):
            vorschlag[CONF_PUFFER_UNTEN] = funde["puffer_unten"][0]
    if funde.get("wp_leistung"):
        vorschlag[CONF_ERZEUGER_LAEUFT] = funde["wp_leistung"][0]
        vorschlag.setdefault(OPT_ERZEUGER, "waermepumpe")
    if funde.get("person"):
        vorschlag[CONF_PERSONS] = funde["person"]
    if funde.get("licht"):
        vorschlag[CONF_LIGHTS] = funde["licht"][:60]
    if funde.get("tts"):
        vorschlag[OPT_TTS] = funde["tts"][0]

    zahlen = {k: len(v) for k, v in funde.items()}
    return {"vorschlag": vorschlag, "zahlen": zahlen}


def zusammenfassung(erg: dict[str, Any], en: bool = False) -> str:
    """Lesbare Liste für den Einrichtungsdialog."""
    v, z = erg["vorschlag"], erg["zahlen"]
    raeume = v.get(CONF_ROOMS, [])
    L = (lambda de, e: e) if en else (lambda de, e: de)
    zeilen = [f"🌡 **{len(raeume)} {L('Räume mit Thermostat', 'rooms with a thermostat')}**"
              + (f": {', '.join(r[CONF_ROOM_NAME] for r in raeume)}" if raeume else "")]
    mit_f = sum(1 for r in raeume if r.get(CONF_WINDOW))
    mit_t = sum(1 for r in raeume if r.get(CONF_TEMP))
    mit_v = sum(1 for r in raeume if r.get(CONF_VALVE))
    if raeume:
        zeilen.append(L(f"   davon {mit_f} mit Fensterkontakt, {mit_t} mit eigenem Fühler, {mit_v} mit Ventilstellung",
                        f"   {mit_f} with window contact, {mit_t} with own sensor, {mit_v} with valve position"))
    zeilen += [
        f"🪟 {z.get('fenster', 0)} {L('Fensterkontakte', 'window contacts')} · 🚪 {z.get('tuer', 0)} {L('Türkontakte', 'door contacts')}"
        f" · 🏃 {z.get('bewegung', 0)} {L('Bewegungsmelder', 'motion sensors')}",
        f"💡 {len(v.get(CONF_LIGHTS, []))} {L('Lichter', 'lights')} · 👤 {len(v.get(CONF_PERSONS, []))} {L('Personen', 'people')}",
        f"🌤 {L('Außentemperatur', 'Outdoor temperature')}: {v.get(CONF_OUTDOOR) or L('nicht gefunden', 'not found')}",
        f"📅 {L('Feiertage', 'Public holidays')}: {v.get(CONF_WORKDAY) or L('nicht gefunden', 'not found')}",
    ]
    art = v.get(OPT_ERZEUGER)
    if art == "holz":
        zeilen.append(f"🌲 {L('Holzkessel', 'Wood boiler')}: {v[CONF_BOILER]}" + (f" · {L('Vorlauf', 'flow')}: {v[CONF_FLOW]}" if v.get(CONF_FLOW) else ""))
    elif art == "puffer":
        zeilen.append(f"🛢 {L('Pufferspeicher', 'Buffer tank')}: {v[CONF_BOILER]}")
    if v.get(CONF_ERZEUGER_LAEUFT):
        zeilen.append(f"♨ {L('Wärmepumpe', 'Heat pump')}: {v[CONF_ERZEUGER_LAEUFT]}")
    return "\n".join(zeilen)
