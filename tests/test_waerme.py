"""Tests für Wärmepumpe/Kessel (Laufzeit, Takten) und die Sicherheitsfunktionen."""
from custom_components.ares_smart_home.engine import waerme


def test_ist_an():
    assert waerme.ist_an("1200", 1200.0, 300) is True
    assert waerme.ist_an("50", 50.0, 300) is False
    assert waerme.ist_an("on", None, 300) is True
    assert waerme.ist_an("heating", None, 300) is True
    assert waerme.ist_an("off", None, 300) is False
    assert waerme.ist_an("unknown", None, 300) is None


def test_laufzeit_und_takten():
    lz = waerme.Laufzeit()
    t = 100_000.0
    # gesunder Betrieb: 2 lange Läufe
    for start in (0, 7200):
        assert lz.update(t + start, True)
        lz.update(t + start + 3600, False)
    jetzt = t + 7200 + 3600
    assert lz.laufzeit_seit(jetzt, t) == 7200
    assert lz.mittlere_laufzeit(jetzt) == 3600
    assert not lz.taktet(jetzt, 4)
    # Takten: 5 kurze Starts in einer Stunde
    for i in range(5):
        lz.update(jetzt + i * 600, True)
        lz.update(jetzt + i * 600 + 180, False)
    assert lz.taktet(jetzt + 3000, 4)
    lz2 = waerme.Laufzeit.from_dict(lz.as_dict())
    assert lz2.starts == lz.starts
