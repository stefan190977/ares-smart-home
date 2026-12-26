"""Tests der reinen Lern-Logik (ohne Home Assistant)."""
import importlib.util
import pathlib
import sys

BASE = pathlib.Path(__file__).resolve().parents[1] / "custom_components" / "ares_smart_home" / "engine"


def _load(name):
    spec = importlib.util.spec_from_file_location(f"ares_engine_{name}", BASE / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    spec.loader.exec_module(mod)
    return mod


heizung = _load("heizung")
komfort = _load("komfort")
holz = _load("holz")
licht = _load("licht")
vorschlaege = _load("vorschlaege")


# ---------------------------------------------------------------- Heizung
def test_trend_steigend():
    t = heizung.Trend()
    for i in range(10):
        t.add(i * 600, 20 + i * 0.1)  # +0,1 K je 10 min = 0,6 K/h
    assert abs(t.k_pro_h(9 * 600) - 0.6) < 0.01


def test_lernt_aufheizen_und_auskuehlen():
    w = heizung.RaumWissen()
    # Wahrer gain 0,02: Trend = 0,02*(60-20)*1 - 0,03*(20-0) = 0,8-0,6 = 0,2
    for _ in range(200):
        heizung.lerne(w, 100, 0.2, 60, 20, 0)
    assert abs(w.gain - 0.02) < 0.002
    for _ in range(200):
        heizung.lerne(w, 0, -0.8, 60, 20, 0)  # loss = 0,8/20 = 0,04
    assert abs(w.loss - 0.04) < 0.003
    assert w.lernschritte == 400


def test_warm_in():
    w = heizung.RaumWissen(gain=0.02, loss=0.03)
    assert heizung.minuten_bis_warm(w, 21, 20, 60, 0) == 300  # 1 K bei 0,2 K/h
    assert heizung.minuten_bis_warm(w, 21, 21.5, 60, 0) == 0
    assert heizung.minuten_bis_warm(w, 21, 20, 30, 0) is None  # schafft es nicht


# ---------------------------------------------------------------- Komfort
def test_komfort_nach_drei_tagen():
    slot = {"offset": 0.0, "log": {}}
    assert komfort.lerne(slot, 1.0, "2026-12-01") is None
    assert komfort.lerne(slot, 1.0, "2026-12-02") is None
    assert komfort.lerne(slot, 0.5, "2026-12-03") == 1.0


def test_komfort_gemischt_kein_vorschlag():
    slot = {"offset": 0.0, "log": {}}
    for d, x in (("2026-12-01", 1.0), ("2026-12-02", -1.0), ("2026-12-03", 1.0)):
        r = komfort.lerne(slot, x, d)
    assert r is None


def test_slot_key():
    assert komfort.slot_key(False, 7) == "werktag|06:00-08:00"
    assert komfort.slot_key(True, 23) == "frei|22:00-00:00"


# ---------------------------------------------------------------- Holz
def _kessel_kurve():
    """3 Tage: aufheizen auf 75, langsam auf 50 abkühlen, nachlegen, ..."""
    s, t, k = [], 0, 50.0
    for _ in range(3):
        for _ in range(12):      # 1 h aufheizen (5-min-Schritte)
            k += 2.1
            s.append((t, k)); t += 300
        for _ in range(12 * 12):  # 12 h abkühlen
            k -= 25 / 144
            s.append((t, k)); t += 300
    return s


def test_holz_erkennt_nachlegen():
    k = _kessel_kurve()
    v = [(t, x - 5) for t, x in k]
    ev, bu = holz.ereignisse(k, v, [], 300)
    assert len(ev) == 2
    assert all(48 <= e["kessel"] <= 52 for e in ev)
    assert bu and 11 <= bu[0]["stunden"] <= 13


def test_holz_bewerten():
    w = {"k_grenze": 55, "v_grenze": 50, "k_voll": 72}
    assert holz.bewerten(54, 49, -1, -1, w)[0] == "nachlegen"
    st, rest, _ = holz.bewerten(65, 60, -2, -2, w)
    assert st == "ok" and abs(rest - 5.0) < 0.01
    assert holz.bewerten(73, 65, 1, 1, w)[0] == "voll"


# ---------------------------------------------------------------- Licht & Anwesenheit
def test_licht_ankunft_vorschlag():
    pd = {}
    licht.ankunft_merken(pd, "2026-12-01T17:00", ["light.flur"])
    licht.ankunft_merken(pd, "2026-12-01T17:00", ["light.kueche"])  # gleiche Heimkunft
    licht.ankunft_merken(pd, "2026-12-02T17:10", ["light.flur"])
    assert licht.ankunft_vorschlaege(pd) == []
    licht.ankunft_merken(pd, "2026-12-03T16:55", ["light.flur", "light.wohnzimmer"])
    assert licht.ankunft_vorschlaege(pd) == [("light.flur", 3)]
    assert licht.erstes_licht(pd) == "light.flur"
    assert licht.ankunft_vorschlaege(pd, {"light.flur"}) == []


def test_licht_zeitmuster():
    ld = {}
    for i, m in enumerate([1080, 1085, 1075, 1200, 1090]):
        licht.zeit_merken(ld, f"2026-12-0{i + 1}", m, False)
    assert licht.zeit_muster(ld, False) == 1080  # 18:00
    assert licht.hhmm(1080) == "18:00"
    assert licht.zeit_muster(ld, True) is None


def test_heimkomm_zeit():
    pd = {}
    for m in (825, 830, 820, 900):
        licht.heimkomm_merken(pd, m, False)
    assert licht.heimkomm_zeit(pd, False) == 830


# ---------------------------------------------------------------- Vorschläge
def test_vorschlaege_freigabe_und_ablehnung():
    vs = vorschlaege.Vorschlaege()
    v = vorschlaege.Vorschlag(id="x", quelle="licht", titel="T", text="", daten={"a": 1})
    assert vs.neu(v) and not vs.neu(v)
    assert vs.entscheiden("x", False, "heute").id == "x"
    assert not vs.neu(vorschlaege.Vorschlag(id="x", quelle="licht", titel="T", text="", daten={"a": 1}))
    assert vs.neu(vorschlaege.Vorschlag(id="x", quelle="licht", titel="T", text="", daten={"a": 2}))
    vs.entscheiden("x", True, "heute")
    d = vorschlaege.Vorschlaege(vs.as_dict())
    assert [h["ergebnis"] for h in d.verlauf] == ["abgelehnt", "freigegeben"]


def test_vorschlag_pause_24h():
    vs = vorschlaege.Vorschlaege()
    V = lambda d: vorschlaege.Vorschlag(id="h", quelle="heizung", titel="T", text="", daten=d)  # noqa: E731
    P = 24 * 3600
    assert vs.neu(V({"a": 1}), 0, P)
    # schon offen, neue Zahlen: still aktualisieren, keine neue Meldung, Abwarten bleibt
    vs.abwarten("h", "2099-01-01T00:00")
    assert not vs.neu(V({"a": 2}), 100, P)
    assert vs.offen["h"].daten == {"a": 2} and vs.offen["h"].warten_bis == "2099-01-01T00:00"
    vs.entscheiden("h", True, "x", jetzt=1000)
    assert not vs.neu(V({"a": 3}), 1000 + P - 1, P)   # innerhalb 24 h: nicht fragen
    assert vs.neu(V({"a": 3}), 1000 + P + 1, P)       # danach wieder
    assert vorschlaege.Vorschlaege(vs.as_dict()).entschieden["h"] == 1000
