"""Tests für Vorheizen, Fenster-Erkennung, Urlaub, Fortschritt und Wochenbericht."""
from custom_components.ares_smart_home.engine import extras


def test_vorheiz_start_und_jetzt():
    # Ankunft 15:10, Raum braucht 40 min
    assert extras.vorheiz_start(910, 40) == 870
    assert extras.vorheizen_jetzt(875, 910, 40)
    assert not extras.vorheizen_jetzt(860, 910, 40)
    assert not extras.vorheizen_jetzt(910, 910, 40)
    # nie mehr als 3 h vorher, unbekannt = nichts tun
    assert extras.vorheiz_start(910, 500) == 730
    assert extras.vorheiz_start(910, None) is None


def test_erste_ankunft():
    assert extras.erste_ankunft([None, 900, 840]) == 840
    assert extras.erste_ankunft([None]) is None


def test_fenster_sturz():
    now = 10_000.0
    ruhig = [(now - 900, 21.0), (now - 600, 21.0), (now - 60, 20.9)]
    offen = [(now - 900, 21.0), (now - 600, 21.0), (now - 60, 20.1)]
    assert not extras.fenster_sturz(ruhig, now, 0.6)
    assert extras.fenster_sturz(offen, now, 0.6)
    assert not extras.fenster_sturz([], now, 0.6)


def test_urlaub():
    assert extras.urlaub([30.0, 26.0], 24)
    assert not extras.urlaub([30.0, 2.0], 24)
    assert not extras.urlaub([], 24)
    assert not extras.urlaub([30.0, None], 24)


def test_fortschritt_und_bericht():
    assert extras.fortschritt(0) == 0
    assert extras.fortschritt(75) == 50
    assert extras.fortschritt(1000) == 100
    t = extras.wochenbericht({"lernschritte": 120, "vorschlaege": 2, "freigegeben": 1, "licht": 5, "fenster": 1})
    assert t.startswith("Diese Woche: 120 neue Lernschritte")
    assert "5× Licht" in t and "1× offenes Fenster" in t


def test_bericht_englisch():
    t = extras.wochenbericht({"lernschritte": 5, "licht": 2}, en=True)
    assert t == "This week: 5 new learning steps, lights switched automatically 2×."
