"""Holz-Assistent: lernt Nachlege-Grenzen (Kessel + Vorlauf) und Brenndauer aus dem Verlauf."""
from __future__ import annotations

import statistics as st

DEF_K_GRENZE = 55.0
DEF_V_GRENZE = 50.0
DEF_K_VOLL = 72.0
PRIOR = 4  # Gewicht der Startwerte (wie 4 beobachtete Nachlegevorgänge)


def find_refuels(series, step_s, rise_k=4.0, window_s=1800, fall_s=3600, drop_k=6.0, look_s=10 * 3600):
    """Nachlegen erkennen: Kessel steigt in window_s um >= rise_k, nachdem er vorher
    fall_s lang nicht gestiegen und von einer Spitze um >= drop_k abgekühlt war.
    Liefert die Indizes der Tiefpunkte."""
    out = []
    n = len(series)
    window_s = max(window_s, step_s)
    w = max(1, int(round(window_s / step_s)))
    f = max(1, int(round(fall_s / step_s)))
    lk = max(1, int(round(look_s / step_s)))
    i = f
    while i < n - w:
        t0, k0 = series[i]
        t1, k1 = series[i + w]
        if t1 - t0 > window_s + step_s * 1.5:
            i += 1
            continue
        if k1 - k0 >= rise_k:
            prev = series[i - f][1]
            peak = max(v for _, v in series[max(0, i - lk):i])
            if k0 <= prev + 0.5 and peak - k0 >= drop_k:
                lo = min(range(max(0, i - w), min(n, i + w)), key=lambda j: series[j][1])
                if not out or series[lo][0] - series[out[-1]][0] > 2 * 3600:
                    out.append(lo)
                i = lo + w * 2
                continue
        i += 1
    return out


def value_at(series, t, tol):
    best = None
    for tt, v in series:
        if abs(tt - t) <= tol and (best is None or abs(tt - t) < abs(best[0] - t)):
            best = (tt, v)
    return best[1] if best else None


def peak_after(series, idx, max_s=6 * 3600):
    t0 = series[idx][0]
    best = series[idx]
    for t, v in series[idx:]:
        if t - t0 > max_s:
            break
        if v > best[1]:
            best = (t, v)
    return best


def blend(obs, default, lo, hi, ages_d=None, half_life_d=14.0):
    """Gewichteter Median (neuere Werte zählen mehr) + Startwert als Vorwissen."""
    if ages_d is None:
        ages_d = [0.0] * len(obs)
    pairs = [(o, 0.5 ** (a / half_life_d)) for o, a in zip(obs, ages_d) if o is not None and lo <= o <= hi]
    if not pairs:
        return default, 0
    pairs.sort()
    tot = sum(w for _, w in pairs)
    acc, med = 0.0, pairs[-1][0]
    for o, w in pairs:
        acc += w
        if acc >= tot / 2:
            med = o
            break
    wn = min(tot, 30.0)
    return round((med * wn + default * PRIOR) / (wn + PRIOR), 1), len(pairs)


def ereignisse(k_series, v_series, o_series, step_s):
    """Nachlegevorgänge und Brennphasen aus Zeitreihen (ts_s, wert) ermitteln."""
    ref = find_refuels(k_series, step_s)
    events = []
    for i in ref:
        t, k = k_series[i]
        v = value_at(v_series, t, step_s * 2)
        o = value_at(o_series, t, 3600)
        events.append({"ts": t, "kessel": round(k, 1), "vorlauf": None if v is None else round(v, 1),
                       "aussen": None if o is None else round(o, 1)})
    burns = []
    for a, b in zip(ref, ref[1:]):
        pt, pk = peak_after(k_series, a)
        dur = (k_series[b][0] - pt) / 3600
        if 1 <= dur <= 24:
            o = value_at(o_series, pt, 3600)
            burns.append({"start": pt, "stunden": round(dur, 2), "kessel_max": round(pk, 1),
                          "aussen": None if o is None else round(o, 1)})
    return events, burns


def wissen_aus(events, burns, now, k_voll=DEF_K_VOLL, tage=90):
    """Gelerntes Wissen aus allen bekannten Ereignissen (die letzten `tage` zählen)."""
    rec_e = [e for e in events if e["ts"] > now - tage * 86400]
    rec_b = [b for b in burns if b["start"] > now - tage * 86400]
    ages = [(now - e["ts"]) / 86400 for e in rec_e]
    k_gr, nk = blend([e["kessel"] for e in rec_e], DEF_K_GRENZE, 35, 66, ages)
    v_gr, nv = blend([e["vorlauf"] for e in rec_e], DEF_V_GRENZE, 30, 56, ages)
    bd = [(b["aussen"], b["stunden"]) for b in rec_b if b.get("aussen") is not None]
    reg = None
    if len(bd) >= 6 and len({round(x) for x, _ in bd}) >= 3:
        xs, ys = zip(*bd)
        mx, my = st.mean(xs), st.mean(ys)
        sxx = sum((x - mx) ** 2 for x in xs)
        if sxx > 0:
            b1 = sum((x - mx) * (y - my) for x, y in bd) / sxx
            reg = [round(my - b1 * mx, 3), round(b1, 4)]
    return {
        "k_grenze": k_gr, "v_grenze": v_gr, "k_voll": k_voll,
        "n_gelernt_k": nk, "n_gelernt_v": nv,
        "brenndauer_median_h": round(st.median([b["stunden"] for b in rec_b]), 2) if rec_b else None,
        "brenndauer_regression": reg,
        "kessel_max_typisch": round(st.median([b["kessel_max"] for b in rec_b]), 1) if rec_b else None,
    }


def zusammenfuehren(alt_events, alt_burns, neu_events, neu_burns):
    """Neue Ereignisse mit gespeicherten zusammenführen (2-h-Raster gegen Doppelte)."""
    ev = {int(e["ts"]) // 7200: e for e in alt_events}
    for e in neu_events:
        ev[int(e["ts"]) // 7200] = e
    bu = {int(b["start"]) // 7200: b for b in alt_burns}
    for b in neu_burns:
        bu[int(b["start"]) // 7200] = b
    return (sorted(ev.values(), key=lambda e: e["ts"])[-2000:],
            sorted(bu.values(), key=lambda b: b["start"])[-2000:])


def brenndauer_fuer(wissen, aussen):
    reg = wissen.get("brenndauer_regression")
    if reg and aussen is not None:
        return max(1.0, min(24.0, reg[0] + reg[1] * aussen))
    return wissen.get("brenndauer_median_h")


def bewerten(k, v, kt, vt, wissen):
    """Aktueller Zustand: (status, restzeit_h, text)."""
    kg, vg, kv = wissen["k_grenze"], wissen["v_grenze"], wissen["k_voll"]
    if k is None:
        return "unbekannt", None, "Kesselwert fehlt"
    kt = kt or 0.0
    vt = vt or 0.0
    if kt < 0.5 and ((k <= kg and kt < 0) or (v is not None and v <= vg and vt < 0)):
        return "nachlegen", 0.0, "Jetzt nachlegen"
    if kt >= 0.5 or vt >= 1:
        if k >= kv - 1:
            return "voll", None, "Kessel voll"
        return "heizt", None, "Kessel heizt auf"
    tk = (k - kg) / -kt if kt < -0.3 and k > kg else float("inf")
    tv = (v - vg) / -vt if (v is not None and vt < -0.3 and v > vg) else float("inf")
    tt = min(tk, tv)
    if tt == float("inf"):
        return ("voll" if k >= kv - 1 else "ok"), None, "Temperatur stabil"
    if tt <= 0.34:
        return "bald", tt, "Bald nachlegen"
    return "ok", tt, "Reicht noch"
