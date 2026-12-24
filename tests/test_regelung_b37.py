from custom_components.ares_smart_home.engine import regelung as R


def test_fuehler_auswahl():
    assert R.fuehler_auswahl([18.5], [16.7], "raum") == [18.5]
    assert R.fuehler_auswahl([18.5], [16.7], "zusatz") == [16.7]
    assert R.fuehler_auswahl([None], [16.7], "raum") == [None, 16.7]
    assert R.mische(R.fuehler_auswahl([18.5], [16.7], "mittel"), "mittel") == 17.6


def test_zweipunkt_getrennt_und_null():
    # oben 0: aus genau beim Soll
    assert R.zweipunkt(True, 17.0, 17.0, 17.0, 0, 0.0, hyst_unten=0.5) is False
    # unten 0.5: zwischen 16.5 und 17 bleibt aus
    assert R.zweipunkt(False, 16.7, 17.0, 17.0, 0, 0.0, hyst_unten=0.5) is False
    assert R.zweipunkt(False, 16.5, 17.0, 17.0, 0, 0.0, hyst_unten=0.5) is True
    # ohne unten gilt hyst für beide Seiten
    assert R.zweipunkt(False, 16.7, 17.0, 17.0, 0, 0.3) is True


def test_vorschlag_abwarten():
    from custom_components.ares_smart_home.engine.vorschlaege import Vorschlaege, Vorschlag
    v = Vorschlaege()
    v.neu(Vorschlag(id="a", quelle="komfort", titel="T", text="x", daten={"raum": "r", "slot": 1}))
    assert len(v.aktuell("2026-12-23T08:00")) == 1
    assert v.abwarten("a", "2026-12-26T08:00")
    assert v.aktuell("2026-12-23T08:00") == []
    assert len(v.aktuell("2026-12-26T08:01")) == 1
    # gleicher Vorschlag erneut: bleibt im Abwarten
    assert v.neu(Vorschlag(id="a", quelle="komfort", titel="T", text="x", daten={"raum": "r", "slot": 1})) is False
    # mit anderen Werten: ersetzt und fragt wieder
    assert v.neu(Vorschlag(id="a", quelle="komfort", titel="T", text="y", daten={"raum": "r", "slot": 2}))
    assert len(v.aktuell("2026-12-23T08:00")) == 1
    # alte gespeicherte Daten ohne warten_bis laden weiter
    assert Vorschlaege({"offen": {"b": {"id": "b", "quelle": "q", "titel": "t", "text": "x"}}}).offen["b"].warten_bis == ""


def test_empfehlung_heizung():
    from custom_components.ares_smart_home.engine.vorschlaege import empfehlung_heizung, empfehlung_allgemein, Vorschlaege
    assert empfehlung_heizung(351, 0.0065, 0.0117)[0] == "annehmen"
    assert empfehlung_heizung(120, 0.0065, 0.0117)[0] == "beobachten"
    assert empfehlung_heizung(676, 0.0157, 0.06)[0] == "beobachten"
    assert empfehlung_heizung(500, -0.1, 0.01)[0] == "nein"
    assert empfehlung_allgemein(90)[0] == "annehmen"
    # alte gespeicherte Vorschläge ohne neue Felder laden weiter
    v = Vorschlaege({"offen": {"x": {"id": "x", "quelle": "q", "titel": "t", "text": "", "unbekannt": 1}}})
    assert v.offen["x"].empfehlung == ""


def test_lernen_ignoriert_ausreisser():
    from custom_components.ares_smart_home.engine import heizung
    w = heizung.RaumWissen(gain=0.01, loss=0.01, n_gain=50, n_loss=50)
    # normal: wird gelernt
    assert heizung.lerne(w, 0, -0.2, 50, 20, 0) is True
    # viel zu schnell abgekühlt (Fenster): ignoriert
    vorher = w.loss
    assert heizung.lerne(w, 0, -1.5, 50, 20, 0) is False and w.loss == vorher


def test_empfehlung_weiss_vom_lueften():
    from custom_components.ares_smart_home.engine.vorschlaege import empfehlung_heizung
    e, g = empfehlung_heizung(700, 0.015, 0.05, lueften_7=12, sauber=20)
    assert e == "beobachten" and "12×" in g
    assert empfehlung_heizung(700, 0.015, 0.05, lueften_7=0, sauber=200)[0] == "annehmen"
    e, g = empfehlung_heizung(700, 0.015, 0.05)
    assert e == "beobachten" and "kein Fenster" in g
