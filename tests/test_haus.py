"""Prognosen, GeoSphere, Kamera, Ansagen-Protokoll und Netzbezug-Verlauf (ohne AppDaemon)."""
import datetime as dt
import math
from zoneinfo import ZoneInfo

from custom_components.ares_smart_home.engine import geosphere as GEO
from custom_components.ares_smart_home.engine import prognose as PR

UTC = dt.timezone.utc
TZ = ZoneInfo("Europe/Vienna")


def _wetter(tage=60):
    wx, pv, netz, kes = {}, {}, {}, {}
    t0 = dt.datetime(2026, 10, 1, tzinfo=UTC)
    for h in range(24 * tage):
        ts = t0 + dt.timedelta(hours=h)
        el = PR.sonnenhoehe(ts, 48.2, 16.4)
        wolke = (h // 24 * 37) % 100
        rad = max(0.0, math.sin(math.radians(el))) * 800 * (1 - wolke / 130)
        wx[ts] = {"temperature_2m": 5 + 5 * math.sin(h / 24), "shortwave_radiation": rad, "direct_radiation": rad * 0.6,
                  "diffuse_radiation": rad * 0.4, "cloud_cover": wolke}
        pv[ts] = rad / 1000 * 0.8
        lt = ts.astimezone(TZ)
        netz[ts] = (400 + (300 if 17 <= lt.hour <= 20 else 0)) - pv[ts] * 1000
        kes[ts] = 60.0 if (lt.hour < 12 and wx[ts]["temperature_2m"] < 6) else 30.0
    return wx, pv, netz, kes


def test_prognose_lernt_und_sagt_vorher():
    wx, pv, netz, kes = _wetter(90)
    m = PR.Modelle(48.2, 16.4, "Europe/Vienna")
    metrik = m.trainieren(pv, netz, kes, wx)
    assert set(metrik) == {"pv", "load", "heat"}
    assert metrik["pv"]["fehler_prozent"] < 25 and metrik["load"]["fehler_prozent"] < 15
    assert "trainingsstunden" in metrik["pv"] and "trainingstage" in metrik["heat"]
    jetzt = dt.datetime(2026, 12, 29, 8, 30, tzinfo=TZ)
    fc = {ts + dt.timedelta(days=2): w for ts, w in wx.items() if ts >= max(wx) - dt.timedelta(days=3)}
    erg = m.vorhersagen(fc, jetzt)
    assert "pv_morgen" in erg and "verbrauch_heute" in erg and "heiz_morgen" in erg
    assert erg["pv_morgen"]["summe"] >= 0 and "rest_heute_kwh" in erg["verbrauch_heute"]
    assert all(k.endswith(":00") for k in erg["verbrauch_morgen"]["stunden"])
    assert 0 <= erg["heiz_morgen"]["summe"] <= 24


def test_stundenmenge_und_wochenbilanz():
    t = dt.datetime(2026, 12, 1, tzinfo=UTC)
    assert PR.stundenmenge({t: 10.0, t + dt.timedelta(hours=1): 10.5, t + dt.timedelta(hours=3): 11}) == {
        t + dt.timedelta(hours=1): 0.5}
    netz = {t + dt.timedelta(hours=h): 500.0 for h in range(24 * 14)}
    b = PR.wochenbilanz(netz, {}, {}, dt.date(2026, 12, 15), TZ)
    assert b["diese_woche"]["netzbezug_kwh"] > 80 and b["veraenderung_netzbezug_prozent"] is not None


def _geo_js(zeiten, params, punkte=1):
    return {"timestamps": [z.isoformat() for z in zeiten],
            "features": [{"properties": {"parameters": {p: {"data": [v(p, i) for i in range(len(zeiten))]}
                                                        for p, v in params.items()}}} for _ in range(punkte)]}


def test_geosphere_vorhersage_und_regen():
    jetzt = dt.datetime(2026, 12, 22, 8, 0, tzinfo=TZ)
    zeiten = [jetzt + dt.timedelta(hours=h) for h in range(48)]
    p = {k: (lambda k, i: 1.0) for k in GEO.VORHERSAGE[1]}
    p["2t"] = lambda k, i: 3.0 + i % 5
    p["tcc"] = lambda k, i: 80
    js = _geo_js(zeiten, p)
    z, d = GEO.lesen(js, TZ)
    state, attrs = GEO.vorhersage(z, d, jetzt, 48.2, 16.4)
    assert state == "3.0" and attrs["tage"][0]["tag"] == "Heute" and len(attrs["stunden"]) == 48
    zeiten = [jetzt + dt.timedelta(minutes=15 * k) for k in range(12)]
    js = _geo_js(zeiten, {"rr": lambda k, i: 0.2 if i >= 4 else 0.0, "t2m": lambda k, i: 4.0, "pt": lambda k, i: 1},
                 punkte=26)
    z, d = GEO.lesen(js, TZ)
    text, attrs = GEO.regen(z, d, jetzt)
    assert text == "Regen ab ca. 09:00" and len(attrs["karte"]) == 25


def test_kamera_zusammenfassung():
    jetzt = dt.datetime(2026, 12, 22, 8, 0, tzinfo=TZ)
    ev = [{"id": "a", "camera": "garten", "label": "person", "start_time": jetzt.timestamp() - 600, "sub_label": ["Anna", 0.9]},
          {"id": "b", "camera": "garten-ptz", "label": "person", "start_time": jetzt.timestamp() - 300},
          {"id": "c", "camera": "garten", "label": "dog", "start_time": jetzt.timestamp() - 90000}]
    n, a = GEO.kamera(ev, jetzt, {"garten": "Garten", "garten-ptz": "Schwenk-Kamera"}, ["Ben", "Anna"])
    assert n == 2 and a["heute"]["Garten"]["person"] == 1
    assert a["personen"][1]["name"] == "Anna" and a["personen"][1]["tag"] == "heute"
    assert a["letzte"][0]["id"] == "b" and len(a["ereignisse"]) == 3


async def test_ansagen_protokoll_und_netz(hass):
    from unittest.mock import patch

    from pytest_homeassistant_custom_component.common import MockConfigEntry, async_mock_service

    from custom_components.ares_smart_home.const import DOMAIN

    hass.states.async_set("sensor.netz_tag", "5.5")
    hass.states.async_set("sensor.pv_tag", "1200")
    entry = MockConfigEntry(domain=DOMAIN, data={}, options={"rooms": [], "netzexport_netz_tag": "sensor.netz_tag",
                                                             "netzexport_pv_tag": "sensor.pv_tag"})
    entry.add_to_hass(hass)
    with patch("custom_components.ares_smart_home.brain.AresBrain._holz_lernen", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    async_mock_service(hass, "tts", "speak")
    await hass.services.async_call("tts", "speak", {"entity_id": "tts.x", "media_player_entity_id": "media_player.tablet",
                                                    "message": "Guten Tag"}, blocking=True)
    await hass.async_block_till_done()
    st = hass.states.get("sensor.ares_smart_home_ansagen")
    assert st.state == "1" and st.attributes["liste"][0]["t"] == "Guten Tag" and st.attributes["liste"][0]["p"] == "tablet"
    b = hass.data[DOMAIN][entry.entry_id]
    with patch.object(b.haus, "_netz_csv"):
        await b.haus._netz_tag()
    await hass.async_block_till_done()
    st = hass.states.get("sensor.ares_smart_home_netzbezug_verlauf")
    assert st.state == "1" and st.attributes["rows"][0]["pv_ertrag"] == 1.2 and st.attributes["rows"][0]["gesamt"] == 6.7
    assert hass.states.get("sensor.ares_smart_home_komfort") is not None


async def test_freigabe_knopf_vom_tablet(hass):
    from unittest.mock import AsyncMock, patch

    from pytest_homeassistant_custom_component.common import MockConfigEntry

    from custom_components.ares_smart_home.const import DOMAIN

    entry = MockConfigEntry(domain=DOMAIN, data={}, options={"rooms": []})
    entry.add_to_hass(hass)
    with patch("custom_components.ares_smart_home.brain.AresBrain._holz_lernen", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    b = hass.data[DOMAIN][entry.entry_id]
    with patch.object(b, "async_freigabe", AsyncMock(return_value=True)) as f:
        hass.bus.async_fire("ares_freigabe", {"id": "alle", "ok": "true"})
        await hass.async_block_till_done()
        f.assert_called_once_with("alle", True)


async def test_anzeigename_ohne_geraetename(hass):
    from unittest.mock import patch

    from pytest_homeassistant_custom_component.common import MockConfigEntry

    from custom_components.ares_smart_home.const import DOMAIN

    entry = MockConfigEntry(domain=DOMAIN, data={}, options={"rooms": []})
    entry.add_to_hass(hass)
    with patch("custom_components.ares_smart_home.brain.AresBrain._holz_lernen", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    assert hass.states.get("sensor.ares_smart_home_ansagen").attributes["friendly_name"] == "ARES Ansagen heute"
    assert hass.states.get("sensor.ares_smart_home_komfort").attributes["friendly_name"] == "ARES Komfort-Lernen"


async def test_letzte_werte_nach_neustart(hass):
    from unittest.mock import patch

    from pytest_homeassistant_custom_component.common import MockConfigEntry

    from custom_components.ares_smart_home.const import DOMAIN
    from custom_components.ares_smart_home.haus import AresHaus

    entry = MockConfigEntry(domain=DOMAIN, data={}, options={"rooms": []})
    entry.add_to_hass(hass)
    with patch("custom_components.ares_smart_home.brain.AresBrain._holz_lernen", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    b = hass.data[DOMAIN][entry.entry_id]
    b.haus._setzen("pv_prognose_morgen", 2.5, {"stunden": {"12:00": 0.5}})
    await b.haus._speichern()
    neu = AresHaus(hass, b)
    await neu.async_start()
    assert neu.werte["pv_prognose_morgen"][0] == 2.5
    neu.stop()


def test_starkregen_erkennung():
    jetzt = dt.datetime(2026, 12, 22, 8, 0, tzinfo=TZ)
    zeiten = [jetzt + dt.timedelta(minutes=15 * k) for k in range(12)]
    pkt = GEO.raster(48.2, 16.4)
    daten = [{"rr": [0.0] * 12, "t2m": [5.0] * 12} for _ in pkt]
    st, a = GEO.starkregen(zeiten, daten, pkt, jetzt)
    assert st == "nein" and a["bei_dir"] == "nein"
    daten[7]["rr"][2] = 3.0   # Punkt westlich, in 30 min 12 mm/h
    st, a = GEO.starkregen(zeiten, daten, pkt, jetzt)
    assert st == "ja" and a["mmh"] == 12.0 and a["ab"] == "08:30" and a["km"] <= 11
    assert a["richtung"] in GEO.RICHTUNG
