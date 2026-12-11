"""Tests für den Energiefluss (Sonne, Akku, Netz)."""
from unittest.mock import patch

from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.ares_smart_home.const import DOMAIN
from custom_components.ares_smart_home.engine import energie

BASIS = {"kapazitaet": 6.144, "min_soc": 10, "max_watt": 1600, "preis": 0.32, "netz_ab": 40}


def test_sonne_und_netz():
    w = energie.berechne({**BASIS, "sonne": 100, "wr": 100, "netz": 480, "soc": [99, 99]})
    assert w["status"] == "sonne_netz"
    assert w["haus_w"] == 580 and w["netzbezug"] is True
    assert "Netz 480 W" in w["text"]


def test_akku_versorgt_allein():
    w = energie.berechne({**BASIS, "entladen": 400, "wr": 400, "netz": 10, "soc": [60, 60, 60]})
    assert w["status"] == "akku" and w["netzbezug"] is False
    assert w["akku_nutzbar_kwh"] == round(0.5 * 6.144, 2)
    assert w["akku_reichweite_min"] == round(0.5 * 6.144 * 60000 / 410)


def test_sonne_direkt_akku_voll_und_ersparnis():
    w = energie.berechne({**BASIS, "sonne": 600, "wr": 580, "netz": -20, "soc": [100], "wr_heute": 2.0,
                          "einspeisung_heute": 0.5})
    assert w["status"] == "sonne_voll"
    assert w["ersparnis_heute"] == 0.48 and w["eigenstrom_heute_kwh"] == 1.5


def test_nur_netz_und_rauschen():
    assert energie.berechne({**BASIS, "netz": 300})["status"] == "netz"
    assert energie.berechne({**BASIS, "netz": 30})["status"] == "ruhig"


def test_englisch():
    assert energie.berechne({**BASIS, "netz": 300}, en=True)["text"] == "House runs on the grid"


async def test_energie_sensoren(hass):
    hass.states.async_set("sun.sun", "above_horizon", {"elevation": 20})
    for e, v, u in (("sensor.pv", "500", "W"), ("sensor.wr", "450", "W"), ("sensor.netz", "0.2", "kW"),
                    ("sensor.soc1", "80", "%"), ("sensor.soc2", "60", "%"), ("sensor.laden", "50", "W"),
                    ("sensor.wr_heute", "1500", "Wh"), ("sensor.einsp", "0.5", "kWh")):
        hass.states.async_set(e, v, {"unit_of_measurement": u})
    entry = MockConfigEntry(domain=DOMAIN, data={}, options={
        "rooms": [], "pv_leistung": ["sensor.pv"], "wechselrichter_leistung": ["sensor.wr"], "netz_leistung": "sensor.netz",
        "akku_soc": ["sensor.soc1", "sensor.soc2"], "akku_laden": ["sensor.laden"], "akku_kapazitaet": 4.0,
        "wechselrichter_heute": "sensor.wr_heute", "einspeisung_heute": "sensor.einsp"})
    entry.add_to_hass(hass)
    with patch("custom_components.ares_smart_home.brain.AresBrain._holz_lernen", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    assert hass.states.get("sensor.ares_smart_home_hausverbrauch").state == "650"
    assert hass.states.get("sensor.ares_smart_home_ersparnis_heute").state == "0.32"
    fluss = hass.states.get("sensor.ares_smart_home_energiefluss")
    assert fluss.attributes["status"] == "sonne_netz" and fluss.attributes["akku_soc"] == 70
    assert float(hass.states.get("sensor.ares_smart_home_akku_nutzbar").state) == 2.4
    hass.states.async_set("sensor.netz", "-0.1", {"unit_of_measurement": "kW"})
    await hass.async_block_till_done()
    assert hass.states.get("sensor.ares_smart_home_energiefluss").attributes["status"] == "sonne_laedt_haus"
    assert hass.states.get("sensor.ares_smart_home_hausverbrauch").state == "350"
    assert await hass.config_entries.async_unload(entry.entry_id)
