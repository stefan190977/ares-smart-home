"""Wetter von GeoSphere Austria (offene Daten): Vorhersage 60 h und Regen nächste 3 h.

Reine Logik ohne Home Assistant – die Abfrage selbst macht haus.py.
- Vorhersage: nwp-v2-1h-1km (AROME, 1 km)
- Regen: nowcast-v1-15min-1km (15-Minuten-Schritte) für den Ort und ein 5×5-Raster ums Haus
"""
from __future__ import annotations

import datetime as dt
import math
import urllib.parse

API = "https://dataset.api.hub.geosphere.at/v1/timeseries/forecast/"
TAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]
RASTER = 5
D_LAT, D_LON = 0.05, 0.07
VORHERSAGE = ("nwp-v2-1h-1km", ["2t", "tp", "rain", "sf", "tcc", "10fg", "10u", "10v", "2r", "sund", "msl"])
NOWCAST = ("nowcast-v1-15min-1km", ["rr", "t2m", "pt"])


def url(dataset: str, punkte: list[tuple[float, float]], params: list[str]) -> str:
    q = [("parameters", ",".join(params)), ("output_format", "geojson")]
    q += [("lat_lon", f"{la:.4f},{lo:.4f}") for la, lo in punkte]
    return API + dataset + "?" + urllib.parse.urlencode(q)


def lesen(js: dict, tz) -> tuple[list[dt.datetime], list[dict]]:
    zeiten = [dt.datetime.fromisoformat(t).astimezone(tz) for t in js["timestamps"]]
    return zeiten, [{k: v["data"] for k, v in f["properties"]["parameters"].items()} for f in js["features"]]


def raster(lat: float, lon: float) -> list[tuple[float, float]]:
    pkt = [(lat, lon)]
    for i in range(RASTER):
        for j in range(RASTER):
            pkt.append((lat + (RASTER // 2 - i) * D_LAT, lon + (j - RASTER // 2) * D_LON))
    return pkt


def sonnenhoehe(t: dt.datetime, lat: float, lon: float) -> float:
    u = t.astimezone(dt.timezone.utc)
    n = u.timetuple().tm_yday
    g = 2 * math.pi / 365 * (n - 1 + (u.hour - 12) / 24)
    decl = 0.006918 - 0.399912 * math.cos(g) + 0.070257 * math.sin(g) - 0.006758 * math.cos(2 * g) \
        + 0.000907 * math.sin(2 * g) - 0.002697 * math.cos(3 * g) + 0.00148 * math.sin(3 * g)
    eqt = 229.18 * (0.000075 + 0.001868 * math.cos(g) - 0.032077 * math.sin(g)
                    - 0.014615 * math.cos(2 * g) - 0.040849 * math.sin(2 * g))
    tst = u.hour * 60 + u.minute + eqt + 4 * lon
    ha = math.radians(tst / 4 - 180)
    la = math.radians(lat)
    cz = math.sin(la) * math.sin(decl) + math.cos(la) * math.cos(decl) * math.cos(ha)
    return math.degrees(math.asin(max(-1, min(1, cz))))


def zustand(tcc, rr, schnee, t, rh, tag):
    """HA-Wetterzustand aus Wolken, Niederschlag, Temperatur."""
    rr = rr or 0.0
    if rr >= 0.1:
        if (schnee or 0) > rr * 0.6 or (t is not None and t <= 0.5):
            return "snowy"
        if (schnee or 0) > 0.05:
            return "snowy-rainy"
        return "pouring" if rr >= 2.0 else "rainy"
    if rh is not None and rh >= 98 and (tcc or 0) < 90:
        return "fog"
    tcc = tcc or 0
    if tcc < 20:
        return "sunny" if tag else "clear-night"
    if tcc < 60:
        return "partlycloudy"
    return "cloudy"


def wichtig(lst):
    rang = ["snowy", "snowy-rainy", "pouring", "rainy", "fog", "cloudy", "partlycloudy", "sunny", "clear-night"]
    gez = {c: lst.count(c) for c in set(lst)}
    for c in rang[:4]:
        if gez.get(c, 0) >= 2:
            return c
    return max(gez, key=lambda c: (gez[c], -rang.index(c))) if gez else "cloudy"


def r1(x):
    return None if x is None else round(x, 1)


def vorhersage(zeiten, daten, jetzt, lat, lon) -> tuple[str, dict]:
    """(Zustand, Attribute) für sensor.geosphere_vorhersage – genau wie früher."""
    d = daten[0]
    stunden = []
    for i, z in enumerate(zeiten):
        if z < jetzt - dt.timedelta(hours=1):
            continue
        t = d["2t"][i]
        tag = sonnenhoehe(z, lat, lon) > -0.8
        u, v = d["10u"][i] or 0, d["10v"][i] or 0
        stunden.append({
            "z": z.strftime("%d.%m. %H:%M"), "h": z.hour, "tag": TAGE[z.weekday()],
            "t": r1(t), "r": r1(d["tp"][i]), "s": r1(d["sf"][i]), "w": round(d["tcc"][i] or 0),
            "ff": round(math.hypot(u, v) * 3.6), "b": round((d["10fg"][i] or 0) * 3.6),
            "rh": round(d["2r"][i] or 0), "sonne": round((d["sund"][i] or 0) / 60),
            "c": zustand(d["tcc"][i], d["tp"][i], d["sf"][i], t, d["2r"][i], tag),
        })
    tage = {}
    for s in stunden:
        datum = s["z"][:6]
        x = tage.setdefault(datum, {"tag": s["tag"], "datum": datum, "min": s["t"], "max": s["t"],
                                    "regen": 0.0, "schnee": 0.0, "sonne": 0, "wind": 0, "cs": [], "n": 0})
        if s["t"] is not None:
            x["min"] = min(x["min"], s["t"]) if x["min"] is not None else s["t"]
            x["max"] = max(x["max"], s["t"]) if x["max"] is not None else s["t"]
        x["regen"] += s["r"] or 0
        x["schnee"] += s["s"] or 0
        x["sonne"] += s["sonne"]
        x["wind"] = max(x["wind"], s["b"])
        x["n"] += 1
        if 7 <= s["h"] <= 18:
            x["cs"].append(s["c"])
    liste = []
    for x in tage.values():
        if x["n"] < 4:
            continue
        liste.append({"tag": x["tag"], "datum": x["datum"], "min": x["min"], "max": x["max"],
                      "regen": round(x["regen"], 1), "schnee": round(x["schnee"], 1),
                      "sonne": round(x["sonne"] / 60, 1), "boe": x["wind"],
                      "c": wichtig(x["cs"] or ["cloudy"]), "stunden": x["n"]})
    if liste:
        liste[0]["tag"] = "Heute"
    if len(liste) > 1:
        liste[1]["tag"] = "Morgen"
    jetzt_h = stunden[0] if stunden else {}
    return str(jetzt_h.get("t", "unknown")), {
        "unit_of_measurement": "°C", "zustand": jetzt_h.get("c", "cloudy"), "stunden": stunden[:48], "tage": liste,
        "stand": zeiten[0].strftime("%d.%m. %H:%M") if zeiten else "–",
        "quelle": "GeoSphere Austria, AROME 1 km (CC BY 4.0)"}


def regen(zeiten, daten, jetzt) -> tuple[str, dict]:
    """(Text, Attribute) für sensor.geosphere_regen – genau wie früher."""
    ab = jetzt - dt.timedelta(minutes=8)
    k0 = next((k for k, z in enumerate(zeiten) if z >= ab), 0)
    zeiten = zeiten[k0:]
    daten = [{p: v[k0:] for p, v in d.items()} for d in daten]
    haus = daten[0]
    werte = [{"z": z.strftime("%H:%M"), "rr": round(haus["rr"][k] or 0, 2), "t": r1(haus["t2m"][k])}
             for k, z in enumerate(zeiten)]
    nass = [w for w in werte if w["rr"] >= 0.05]
    if not nass:
        text = f"Kein Regen bis {werte[-1]['z']}" if werte else "keine Daten"
        beginn = None
    elif nass[0] is werte[0]:
        ende = next((w["z"] for w in werte if w["rr"] < 0.05), None)
        art = "Schnee" if (werte[0]["t"] is not None and werte[0]["t"] <= 0.5) else "Regen"
        text = f"{art} jetzt" + (f", bis ca. {ende}" if ende else ", hält an")
        beginn = werte[0]["z"]
    else:
        art = "Schnee" if (nass[0]["t"] is not None and nass[0]["t"] <= 0.5) else "Regen"
        text = f"{art} ab ca. {nass[0]['z']}"
        beginn = nass[0]["z"]
    karte = []
    for n, d in enumerate(daten[1:]):
        rr = [x or 0 for x in d["rr"]]
        mx = max(rr) * 4 if rr else 0
        erst = next((zeiten[k].strftime("%H:%M") for k, x in enumerate(rr) if x >= 0.05), None)
        karte.append({"i": n // RASTER, "j": n % RASTER, "mmh": round(mx, 1), "ab": erst})
    return text, {"beginn": beginn or "keiner", "summe_mm": str(round(sum(w["rr"] for w in werte), 1)),
                  "werte": werte, "karte": karte, "raster": RASTER, "km": round(D_LAT * 111 * (RASTER - 1)),
                  "stand": jetzt.strftime("%H:%M"), "quelle": "GeoSphere Austria Nowcast 1 km (CC BY 4.0)"}


def kamera(ev: list[dict], jetzt: dt.datetime, namen: dict, personen: list[str]) -> tuple[int, dict]:
    """Frigate-Ereignisse → Tageszusammenfassung (wie die alte Kamera-App)."""
    label = {"person": "Person", "dog": "Hund", "cat": "Katze", "car": "Auto"}
    mitternacht = jetzt.replace(hour=0, minute=0, second=0, microsecond=0)
    gestern = mitternacht - dt.timedelta(days=1)
    ev = sorted(ev, key=lambda e: e.get("start_time") or 0, reverse=True)
    heute = {n: {"person": 0, "dog": 0} for n in namen.values()}
    letzte, gesehen, liste = [], {}, []

    def sub(e):
        s = e.get("sub_label")
        if isinstance(s, list):
            s = s[0] if s else None
        return s or None

    for e in ev:
        t = dt.datetime.fromtimestamp(e.get("start_time") or 0, tz=jetzt.tzinfo)
        kam = namen.get(e.get("camera"), e.get("camera"))
        lab = e.get("label")
        name = sub(e)
        if t >= mitternacht and lab in ("person", "dog"):
            heute.setdefault(kam, {"person": 0, "dog": 0})[lab] += 1
        if name and name not in gesehen:
            gesehen[name] = {"name": name, "kamera": kam, "zeit": t.strftime("%H:%M"),
                             "tag": "heute" if t >= mitternacht else ("gestern" if t >= gestern else t.strftime("%d.%m."))}
        if lab in ("person", "dog") and t >= gestern and \
                sum(1 for x in liste if x["tag"] == ("heute" if t >= mitternacht else "gestern")) < 200:
            liste.append({"id": e.get("id"), "kamera": kam, "label": label.get(lab, lab), "name": name or "",
                          "zeit": t.strftime("%H:%M"), "tag": "heute" if t >= mitternacht else "gestern",
                          "dauer": str(int(max(0, (e.get("end_time") or e.get("start_time") or 0) - (e.get("start_time") or 0))))})
        if lab in ("person", "dog") and len(letzte) < 6:
            letzte.append({"id": e.get("id"), "kamera": kam, "label": label.get(lab, lab), "name": name or "",
                           "zeit": t.strftime("%H:%M"), "tag": "heute" if t >= mitternacht else t.strftime("%d.%m.")})
    pers = [gesehen.get(p, {"name": p, "kamera": "", "zeit": "", "tag": ""}) for p in personen]
    pers += [v for k, v in gesehen.items() if k not in personen]
    n = sum(v["person"] for v in heute.values())
    return n, {"unit_of_measurement": "Personen", "heute": heute, "personen": pers, "letzte": letzte or "keine",
               "ereignisse": liste or "keine", "stand": jetzt.strftime("%H:%M")}


RICHTUNG = ["Norden", "Nordosten", "Osten", "Südosten", "Süden", "Südwesten", "Westen", "Nordwesten"]


def _km(lat0, lon0, lat, lon) -> float:
    dy = (lat - lat0) * 111.2
    dx = (lon - lon0) * 111.2 * math.cos(math.radians(lat0))
    return math.hypot(dx, dy)


def _richtung(lat0, lon0, lat, lon) -> str:
    dy = lat - lat0
    dx = (lon - lon0) * math.cos(math.radians(lat0))
    w = (math.degrees(math.atan2(dx, dy)) + 360) % 360
    return RICHTUNG[int((w + 22.5) // 45) % 8]


def starkregen(zeiten, daten, punkte, jetzt, ab_mmh: float = 10.0, km_max: float = 11.0) -> tuple[str, dict]:
    """Starkregen in der nächsten Stunde im Umkreis? (ja/nein + wo, wie stark, ab wann)."""
    lat0, lon0 = punkte[0]
    ab = jetzt - dt.timedelta(minutes=8)
    ks = [k for k, z in enumerate(zeiten) if z >= ab][:4]  # 4 × 15 min = nächste Stunde
    best = None
    for n, d in enumerate(daten):
        la, lo = punkte[n]
        km = _km(lat0, lon0, la, lo)
        if km > km_max:
            continue
        for k in ks:
            mmh = (d["rr"][k] or 0) * 4
            if mmh >= ab_mmh and (best is None or mmh > best["mmh"]):
                best = {"mmh": round(mmh, 1), "km": round(km), "lat": la, "lon": lo,
                        "ab": zeiten[k].strftime("%H:%M"),
                        "richtung": "direkt über uns" if km < 1 else _richtung(lat0, lon0, la, lo)}
    haus = daten[0]
    nass = next((zeiten[k].strftime("%H:%M") for k in ks if (haus["rr"][k] or 0) >= 0.05), None)
    if not best:
        return "nein", {"mmh": 0, "km": None, "richtung": None, "ort": None, "ab": None, "bei_dir": nass or "nein"}
    return "ja", {**best, "ort": None, "bei_dir": nass or "nein"}
