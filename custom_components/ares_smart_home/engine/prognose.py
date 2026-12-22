"""Lernende Prognosen fürs Haus: Sonne (PV), Verbrauch, Kessel-Heizstunden, Wochenbilanz.

Reine Logik ohne Home Assistant. Gelernt wird aus den stündlichen Langzeit-Statistiken
von Home Assistant und dem Wetter von Open-Meteo (Verlauf + Vorhersage).

Verfahren: gewichtete „ähnlichste Stunden/Tage“ (k-nächste Nachbarn). Für eine Stunde morgen
sucht ARES die Stunden aus der Vergangenheit mit dem ähnlichsten Wetter, Sonnenstand und
Wochentag und nimmt deren Mittel. Die Güte wird – wie früher – auf den letzten 20 % der Tage
gemessen, die beim Lernen nicht mitzählen.
"""
from __future__ import annotations

import datetime as dt
import math
from zoneinfo import ZoneInfo

WX_VARS = ("temperature_2m", "shortwave_radiation", "direct_radiation", "diffuse_radiation", "cloud_cover")
HEAT_AN = 45.0  # °C – ab hier gilt der Kessel als „läuft“
UTC = dt.timezone.utc

# Gewichte der Merkmale (nach dem Normieren)
W_PV = (3.0, 2.0, 1.0, 2.0, 0.5, 2.0, 1.0, 1.0, 0.7, 0.7)
W_LOAD = (1.5, 1.5, 0.3, 2.0, 5.0, 5.0, 0.5, 0.0)
W_HEAT = (2.5, 1.0, 1.0, 1.0)


def sonnenhoehe(ts: dt.datetime, lat: float, lon: float) -> float:
    """Sonnenhöhe in Grad (vereinfachte NOAA-Formel)."""
    u = ts.astimezone(UTC)
    doy = u.timetuple().tm_yday
    hour = u.hour + u.minute / 60
    g = 2 * math.pi / 365 * (doy - 1 + (hour - 12) / 24)
    decl = (0.006918 - 0.399912 * math.cos(g) + 0.070257 * math.sin(g) - 0.006758 * math.cos(2 * g)
            + 0.000907 * math.sin(2 * g) - 0.002697 * math.cos(3 * g) + 0.00148 * math.sin(3 * g))
    eqt = 229.18 * (0.000075 + 0.001868 * math.cos(g) - 0.032077 * math.sin(g)
                    - 0.014615 * math.cos(2 * g) - 0.040849 * math.sin(2 * g))
    tst = hour * 60 + eqt + 4 * lon
    ha = math.radians(tst / 4 - 180)
    la = math.radians(lat)
    cz = math.sin(la) * math.sin(decl) + math.cos(la) * math.cos(decl) * math.cos(ha)
    return math.degrees(math.asin(max(-1.0, min(1.0, cz))))


def parse_openmeteo(js: dict) -> dict:
    """{ts_utc: {var: wert}} aus einer Open-Meteo-Antwort (hourly, timezone=UTC)."""
    out = {}
    h = js.get("hourly", {}) or {}
    zeiten = h.get("time", []) or []
    for i, t in enumerate(zeiten):
        ts = dt.datetime.fromisoformat(t).replace(tzinfo=UTC)
        row = {k: (h.get(k) or [None] * len(zeiten))[i] for k in WX_VARS}
        if row["shortwave_radiation"] is not None:
            out[ts] = row
    return out


def stundenmenge(serie: dict) -> dict:
    """Aus einem Zählerstand je Stunde {ts: summe} die Menge je Stunde."""
    out, prev = {}, None
    for ts in sorted(serie):
        s = serie[ts]
        if s is None:
            prev = None
            continue
        if prev is not None and prev[0] == ts - dt.timedelta(hours=1):
            d = s - prev[1]
            if 0 <= d < 5:  # Plausibilität: < 5 kWh/h
                out[ts] = d
        prev = (ts, s)
    return out


def _saison(lt: dt.datetime) -> tuple[float, float]:
    doy = lt.timetuple().tm_yday
    return math.sin(2 * math.pi * doy / 365), math.cos(2 * math.pi * doy / 365)


def pv_merkmale(ts, wx, lat, lon, tz):
    lt = ts.astimezone(tz)
    s, c = _saison(lt)
    return [wx["shortwave_radiation"] or 0, wx["direct_radiation"] or 0, wx["diffuse_radiation"] or 0,
            wx["cloud_cover"] or 0, wx["temperature_2m"] or 0, sonnenhoehe(ts, lat, lon),
            math.sin(2 * math.pi * lt.hour / 24), math.cos(2 * math.pi * lt.hour / 24), s, c]


def last_merkmale(ts, wx, tz):
    lt = ts.astimezone(tz)
    s, c = _saison(lt)
    return [math.sin(2 * math.pi * lt.hour / 24), math.cos(2 * math.pi * lt.hour / 24), lt.weekday() / 6,
            1.0 if lt.weekday() >= 5 else 0.0, s, c, wx["temperature_2m"] or 0, wx["shortwave_radiation"] or 0]


def heiz_merkmale(rows):
    t = [r["temperature_2m"] for r in rows if r["temperature_2m"] is not None]
    rad = [r["shortwave_radiation"] or 0 for r in rows]
    return [sum(t) / len(t), min(t), max(t), sum(rad) / 1000.0]


class Nachbarn:
    """Gewichtete k-nächste-Nachbarn-Regression (mit numpy, in Blöcken gegen Speicherspitzen)."""

    def __init__(self, gewichte, k: int = 12):
        self.w = gewichte
        self.k = k

    def fit(self, X, y):
        import numpy as np
        X = np.asarray(X, dtype=np.float32)
        self.mu = X.mean(axis=0)
        self.sd = X.std(axis=0) + 1e-6
        self.gw = np.asarray(self.w, dtype=np.float32)
        self.X = (X - self.mu) / self.sd * self.gw
        self.y = np.asarray(y, dtype=np.float32)
        return self

    def predict(self, X):
        import numpy as np
        Z = (np.asarray(X, dtype=np.float32) - self.mu) / self.sd * self.gw
        k = min(self.k, len(self.y))
        out = np.empty(len(Z), dtype=np.float32)
        for a in range(0, len(Z), 32):
            z = Z[a:a + 32]
            d = ((z[:, None, :] - self.X[None, :, :]) ** 2).sum(axis=2)
            idx = np.argpartition(d, k - 1, axis=1)[:, :k]
            dd = np.take_along_axis(d, idx, axis=1)
            w = 1.0 / (np.sqrt(dd) + 0.05)
            out[a:a + 32] = (w * self.y[idx]).sum(axis=1) / w.sum(axis=1)
        return np.clip(out, 0, None)


def lernen_und_pruefen(X, y, tage, gewichte, k=12, einheit="kwh_tag"):
    """Lernt, misst den Fehler auf den letzten 20 % der Tage (Tagessummen), lernt dann auf allem."""
    tl = sorted(set(tage))
    metrik = {}
    if len(tl) >= 10:
        schnitt = tl[int(len(tl) * 0.8)]
        tr = [i for i, g in enumerate(tage) if g < schnitt]
        te = [i for i, g in enumerate(tage) if g >= schnitt]
        m = Nachbarn(gewichte, k).fit([X[i] for i in tr], [y[i] for i in tr])
        p = m.predict([X[i] for i in te])
        wahr, prog = {}, {}
        for j, i in enumerate(te):
            wahr[tage[i]] = wahr.get(tage[i], 0.0) + y[i]
            prog[tage[i]] = prog.get(tage[i], 0.0) + float(p[j])
        fehler = [abs(prog[g] - wahr[g]) for g in wahr]
        mittel = (sum(wahr.values()) / len(wahr)) or 1.0
        f = sum(fehler) / len(fehler)
        metrik = {"testtage": len(wahr), f"fehler_{einheit}": round(f, 2),
                  "fehler_prozent": round(f / mittel * 100, 1)}
    return Nachbarn(gewichte, k).fit(X, y), metrik


W_PV_VERH = (1.0, 1.0, 0.3, 2.0, 1.0, 1.0, 1.0, 1.0)
SW_MIN = 20.0  # W/m²: darunter kein nennenswerter Ertrag


def pv_verh_merkmale(ts, wx, lat, lon, tz):
    """Merkmale für „Ertrag je Einstrahlung“ – ohne die Einstrahlung selbst."""
    lt = ts.astimezone(tz)
    s, c = _saison(lt)
    sw = wx["shortwave_radiation"] or 0
    return [(wx["diffuse_radiation"] or 0) / sw if sw > 0 else 1.0, wx["cloud_cover"] or 0, wx["temperature_2m"] or 0,
            sonnenhoehe(ts, lat, lon), math.sin(2 * math.pi * lt.hour / 24), math.cos(2 * math.pi * lt.hour / 24), s, c]


class PvVerhaeltnis:
    """PV = (gelernter Ertrag je kW/m² Einstrahlung) × vorhergesagte Einstrahlung."""

    def __init__(self, gewichte, k, lat, lon, tz):
        self.m = Nachbarn(gewichte, k)
        self.lat, self.lon, self.tz = lat, lon, tz

    def fit(self, ts_list, wx_list, y):
        X, r = [], []
        for ts, w, v in zip(ts_list, wx_list, y):
            sw = w["shortwave_radiation"] or 0
            if sw > SW_MIN:
                X.append(pv_verh_merkmale(ts, w, self.lat, self.lon, self.tz))
                r.append(max(0.0, v) / (sw / 1000.0))
        self.m.fit(X, r)
        return self

    def predict_ts(self, ts_list, wx_list):
        idx = [i for i, w in enumerate(wx_list) if (w["shortwave_radiation"] or 0) > SW_MIN]
        out = [0.0] * len(ts_list)
        if idx:
            p = self.m.predict([pv_verh_merkmale(ts_list[i], wx_list[i], self.lat, self.lon, self.tz) for i in idx])
            for j, i in enumerate(idx):
                out[i] = float(p[j]) * (wx_list[i]["shortwave_radiation"] or 0) / 1000.0
        return out


def heizstunden_je_tag(kessel: dict, tz) -> dict:
    """{datum: Stunden mit Kessel ≥ 45 °C} – nur Tage mit mindestens 20 Stundenwerten."""
    tage: dict = {}
    for ts, v in kessel.items():
        tage.setdefault(ts.astimezone(tz).date(), []).append(v)
    return {d: sum(1 for v in w if v >= HEAT_AN) for d, w in tage.items() if len(w) >= 20}


def wochenbilanz(netz_w: dict, pv_kwh: dict, kessel: dict, heute: dt.date, tz) -> dict:
    """Letzte 7 volle Tage gegen die 7 Tage davor."""
    def fenster(d0, d1):
        bezug = einsp = pv = 0.0
        heiz = 0
        for ts, w in netz_w.items():
            if d0 <= ts.astimezone(tz).date() < d1:
                if w >= 0:
                    bezug += w / 1000.0
                else:
                    einsp += -w / 1000.0
        for ts, k in pv_kwh.items():
            if d0 <= ts.astimezone(tz).date() < d1:
                pv += k
        for ts, v in kessel.items():
            if d0 <= ts.astimezone(tz).date() < d1 and v >= HEAT_AN:
                heiz += 1
        return {"netzbezug_kwh": round(bezug, 1), "einspeisung_kwh": round(einsp, 1), "pv_kwh": round(pv, 1),
                "verbrauch_kwh": round(bezug - einsp + pv, 1), "kessel_stunden": heiz}

    diese = fenster(heute - dt.timedelta(days=7), heute)
    vor = fenster(heute - dt.timedelta(days=14), heute - dt.timedelta(days=7))

    def pct(a, b):
        return None if not b else round((a - b) / b * 100)
    return {"zeitraum": f"{(heute - dt.timedelta(days=7)).strftime('%d.%m.')}–{(heute - dt.timedelta(days=1)).strftime('%d.%m.')}",
            "diese_woche": diese, "vorwoche": vor,
            "veraenderung_verbrauch_prozent": pct(diese["verbrauch_kwh"], vor["verbrauch_kwh"]),
            "veraenderung_netzbezug_prozent": pct(diese["netzbezug_kwh"], vor["netzbezug_kwh"]),
            "veraenderung_kessel_prozent": pct(diese["kessel_stunden"], vor["kessel_stunden"])}


K_STANDARD = {"pv": 12, "load": 40, "heat": 12, "pv_verh": 15}


class Modelle:
    """Training und Vorhersage – alles in einem Objekt, damit es im Hintergrund laufen kann."""

    def __init__(self, lat: float, lon: float, tz_name: str, k: dict | None = None, gewichte: dict | None = None):
        self.lat, self.lon = lat, lon
        self.tz = ZoneInfo(tz_name)
        self.k = {**K_STANDARD, **(k or {})}
        self.gw = {"pv": W_PV, "load": W_LOAD, "heat": W_HEAT, **(gewichte or {})}
        self.pv = self.last = self.heiz = None
        self.metrik: dict = {}

    def trainieren(self, pv_kwh: dict, netz_w: dict, kessel: dict, wx: dict) -> dict:
        metrik = {}
        X, y, g, T = [], [], [], []
        for ts, kwh in pv_kwh.items():
            if ts in wx:
                X.append(pv_merkmale(ts, wx[ts], self.lat, self.lon, self.tz))
                y.append(max(kwh, 0.0))
                g.append(ts.astimezone(self.tz).date())
                T.append(ts)
        if len(y) > 24 * 20:
            self.pv, m = lernen_und_pruefen(X, y, g, self.gw["pv"], k=self.k["pv"])
            m["trainingsstunden"] = len(y)
            m["verfahren"] = "aehnliche_stunden"
            m2 = self._pv_verh_pruefen(T, y, g, wx)
            if m2 and m.get("fehler_kwh_tag") is not None and m2["fehler_kwh_tag"] < m["fehler_kwh_tag"]:
                self.pv = PvVerhaeltnis(self.gw.get("pv_verh", W_PV_VERH), self.k.get("pv_verh", 15),
                                        self.lat, self.lon, self.tz).fit(T, [wx[t] for t in T], y)
                m = {**m2, "trainingsstunden": len(y), "verfahren": "ertrag_je_einstrahlung"}
            metrik["pv"] = m
        X, y, g = [], [], []
        for ts, w in netz_w.items():
            if ts in wx and (ts in pv_kwh or not pv_kwh):
                kwh = w / 1000.0 + pv_kwh.get(ts, 0.0)
                if 0 <= kwh <= 20:
                    X.append(last_merkmale(ts, wx[ts], self.tz))
                    y.append(kwh)
                    g.append(ts.astimezone(self.tz).date())
        if len(y) > 24 * 20:
            self.last, m = lernen_und_pruefen(X, y, g, self.gw["load"], k=self.k["load"])
            m["trainingsstunden"] = len(y)
            metrik["load"] = m
        nach_tag: dict = {}
        for ts, row in wx.items():
            nach_tag.setdefault(ts.astimezone(self.tz).date(), []).append(row)
        Xh, yh, gh = [], [], []
        for d, h in heizstunden_je_tag(kessel, self.tz).items():
            rows = nach_tag.get(d)
            if rows and len(rows) >= 20:
                Xh.append(heiz_merkmale(rows))
                yh.append(float(h))
                gh.append(d)
        if len(yh) > 60:
            self.heiz, m = lernen_und_pruefen(Xh, yh, gh, self.gw["heat"], k=self.k["heat"], einheit="stunden_tag")
            m["trainingstage"] = len(yh)
            metrik["heat"] = m
        self.metrik = metrik
        return metrik

    def _pv_verh_pruefen(self, T, y, g, wx) -> dict | None:
        tl = sorted(set(g))
        if len(tl) < 10:
            return None
        schnitt = tl[int(len(tl) * 0.8)]
        tr = [i for i, d in enumerate(g) if d < schnitt]
        te = [i for i, d in enumerate(g) if d >= schnitt]
        m = PvVerhaeltnis(self.gw.get("pv_verh", W_PV_VERH), self.k.get("pv_verh", 15), self.lat, self.lon, self.tz)
        m.fit([T[i] for i in tr], [wx[T[i]] for i in tr], [y[i] for i in tr])
        p = m.predict_ts([T[i] for i in te], [wx[T[i]] for i in te])
        wahr, prog = {}, {}
        for j, i in enumerate(te):
            wahr[g[i]] = wahr.get(g[i], 0.0) + y[i]
            prog[g[i]] = prog.get(g[i], 0.0) + p[j]
        f = sum(abs(prog[d] - wahr[d]) for d in wahr) / len(wahr)
        mittel = (sum(wahr.values()) / len(wahr)) or 1.0
        return {"testtage": len(wahr), "fehler_kwh_tag": round(f, 2), "fehler_prozent": round(f / mittel * 100, 1)}

    def vorhersagen(self, fc: dict, jetzt: dt.datetime) -> dict:
        """Prognosen für heute und morgen aus der Wettervorhersage."""
        out = {}
        jetzt = jetzt.astimezone(self.tz)
        stunde = jetzt.replace(minute=0, second=0, microsecond=0)
        tage = {"heute": jetzt.date(), "morgen": jetzt.date() + dt.timedelta(days=1)}
        for key, model, feat in (("pv", self.pv, lambda ts, w: pv_merkmale(ts, w, self.lat, self.lon, self.tz)),
                                 ("verbrauch", self.last, lambda ts, w: last_merkmale(ts, w, self.tz))):
            if model is None:
                continue
            for label, tag in tage.items():
                hs = sorted(ts for ts in fc if ts.astimezone(self.tz).date() == tag)
                if not hs:
                    continue
                if isinstance(model, PvVerhaeltnis):
                    pred = model.predict_ts(hs, [fc[ts] for ts in hs])
                else:
                    pred = [float(p) for p in model.predict([feat(ts, fc[ts]) for ts in hs])]
                if key == "pv":
                    pred = [p if sonnenhoehe(ts, self.lat, self.lon) > -2 else 0.0 for ts, p in zip(hs, pred)]
                stunden = {ts.astimezone(self.tz).strftime("%H:%M"): round(p, 2) for ts, p in zip(hs, pred)}
                if key == "pv":
                    stunden = {k: v for k, v in stunden.items() if v >= 0.005}
                e = {"summe": round(sum(pred), 2), "stunden": stunden}
                if label == "heute":
                    e["rest_heute_kwh"] = round(sum(p for ts, p in zip(hs, pred) if ts.astimezone(self.tz) >= stunde), 2)
                if key == "pv" and sum(pred) > 0.05:
                    e["beste_stunde"] = max(stunden, key=stunden.get)
                out[f"{key}_{label}"] = e
        if self.heiz is not None:
            rows = [fc[ts] for ts in fc if ts.astimezone(self.tz).date() == tage["morgen"]]
            if len(rows) >= 20:
                h = float(self.heiz.predict([heiz_merkmale(rows)])[0])
                t = [r["temperature_2m"] for r in rows if r["temperature_2m"] is not None]
                out["heiz_morgen"] = {"summe": round(min(24.0, max(0.0, h)), 1),
                                      "aussen_mittel": round(sum(t) / len(t), 1), "aussen_min": round(min(t), 1)}
        return out
