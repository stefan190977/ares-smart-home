"""Tests für Raumregelung und Heiztabelle (reine Logik)."""
from datetime import datetime

import pytest

from custom_components.ares_smart_home.engine import heizplan as HP, regelung as R

O = {**R.REG_DEFAULTS, "kessel_voll": 72.0}


def test_mische():
    assert R.mische([20.0, 21.0, None], "mittel") == 20.5
    assert R.mische([20.0, 21.0], "min") == 20.0
    assert R.mische([20.0, 21.0], "max") == 21.0
    assert R.mische([None, None]) is None


def test_waermequelle_puffer_warm_trotz_kaltem_vorlauf():
    # kein Fluss: Vorlauf am Rohr kalt, aber Puffer oben heiß -> nicht „kalt“
    assert R.waermequelle("holz", O, kessel=40, vorlauf=30, puffer_oben=77, puffer_mitte=64) == "voll"
    assert R.waermequelle("holz", O, kessel=30, vorlauf=30) == "kalt"
    assert R.waermequelle("holz", O, kessel=50, vorlauf=44) == "normal"
    assert R.waermequelle("holz", O, kessel=44, vorlauf=40) == "schwach"


def test_waermepumpe_und_gas_nie_gedrosselt():
    for art in ("waermepumpe", "kessel", "keiner"):
        assert R.waermequelle(art, O, kessel=20, vorlauf=20) == "normal"
        assert R.ventil_grenze(R.waermequelle(art, O), False, O) == 100


def test_kein_vorheizen_ueber_soll():
    assert R.soll_wirksam(19.0, "voll", False, O) == (19.0, "normal")
    assert R.soll_wirksam(19.0, "schwach", False, O)[0] == 18.0
    assert R.soll_wirksam(19.0, "schwach", True, O)[0] == 19.0


def test_zweipunkt_19_heisst_19():
    hy = 0.3
    assert R.zweipunkt(None, 18.0, 19.0, 19.0, 0.0, hy) is True
    assert R.zweipunkt(True, 19.2, 19.0, 19.0, 0.0, hy) is True     # noch unter 19,3
    assert R.zweipunkt(True, 19.3, 19.0, 19.0, 0.0, hy) is False    # aus bei 19,3
    assert R.zweipunkt(True, 19.0, 19.0, 19.0, 0.8, hy) is False    # Vorausschau: steigt schnell
    assert R.zweipunkt(False, 18.8, 19.0, 19.0, 0.0, hy) is False   # bleibt aus bis 18,7
    assert R.zweipunkt(False, 18.7, 19.0, 19.0, 0.0, hy) is True


def test_schutz():
    assert R.schutz(84, 84, False) is True      # ab der Grenze an (wie die CCU)
    assert R.schutz(83.9, 84, False) is False
    assert R.schutz(80, 84, True) is True       # bleibt an bis 5 K darunter
    assert R.schutz(78.9, 84, True) is False
    assert R.schutz(None, 84, True) is True     # Fühler weg: Schutz läuft weiter


def test_trv_ziel():
    assert R.trv_ziel(0, False, 20, 20) == 5.0
    assert R.trv_ziel(100, False, 20, 20) == 30.0
    assert R.trv_ziel(100, True, 20, 20, 5, 35) == 35.0
    assert R.trv_ziel(100, False, 20, 20, 5, 25) == 25.0   # Grenze des Thermostats


PLAN = HP.pruefe({"aktiv": "auto", "programme": [
    {"id": "s", "name": "Schule", "wann": "werktags", "uebrig": 17,
     "tage": {"0": [{"von": "06:00", "bis": "07:00", "t": 19}, {"von": "13:00", "bis": "16:00", "t": 19},
                    {"von": "16:00", "bis": "18:00", "t": 20}, {"von": "18:00", "bis": "22:00", "t": 19}],
              "1": "=", "2": "=", "3": "=", "4": "=", "5": [{"von": "06:00", "bis": "20:00", "t": 19}], "6": "="}},
    {"id": "f", "name": "Ferien", "wann": "ferien", "uebrig": 17,
     "tage": {"0": [{"von": "08:00", "bis": "21:00", "t": 19}], **{str(i): "=" for i in range(1, 7)}}},
    {"id": "u", "name": "Urlaub", "wann": "urlaub", "uebrig": 16, "tage": {str(i): [] if i == 0 else "=" for i in range(7)}},
]})


def test_heizzeiten_und_wie_vortag():
    di = datetime(2026, 12, 22, 16, 30)  # Dienstag = wie Montag
    s = HP.soll_jetzt(PLAN, di, werktag=True)
    assert s["t"] == 20 and s["heizzeit"] and s["bis"] == "18:00" and s["programm"] == "Schule"
    s = HP.soll_jetzt(PLAN, datetime(2026, 12, 22, 10, 0), werktag=True)
    assert s["t"] == 17 and not s["heizzeit"] and s["bis"] == "13:00"


def test_umschalten_ferien_urlaub_manuell():
    mo = datetime(2026, 12, 21, 9, 0)
    assert HP.soll_jetzt(PLAN, mo, werktag=True, ferien=True)["programm"] == "Ferien"
    assert HP.soll_jetzt(PLAN, mo, werktag=True, urlaub=True)["t"] == 16
    p = HP.pruefe({**PLAN, "aktiv": "u"})
    assert HP.soll_jetzt(p, mo, werktag=True)["programm"] == "Urlaub"


def test_grenzen():
    with pytest.raises(ValueError):
        HP.pruefe({"programme": [{"name": "x", "tage": {"0": [{"von": f"{h:02d}:00", "bis": f"{h:02d}:30", "t": 20}
                                                              for h in range(14)]}}]})
    with pytest.raises(ValueError):
        HP.pruefe({"programme": []})
    p = HP.pruefe({"programme": [{"name": "x", "tage": {"0": [{"von": "10:00", "bis": "08:00", "t": 20}]}}]})
    assert p["programme"][0]["tage"]["0"] == []


def test_naechste_heizzeit():
    mo = datetime(2026, 12, 21, 12, 0)
    start, t = HP.naechste_heizzeit(PLAN, mo, lambda d: d.weekday() < 5)
    assert start.hour == 13 and t == 19
