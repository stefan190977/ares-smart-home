"""Schnittstelle der ARES-Seite: Daten, Optionen speichern, Rückgängig und Doch übernehmen."""
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.ares_smart_home.const import DOMAIN
from custom_components.ares_smart_home.engine.vorschlaege import Vorschlag


async def _setup(hass):
    e = MockConfigEntry(domain=DOMAIN, data={}, options={"rooms": []})
    e.add_to_hass(hass)
    assert await hass.config_entries.async_setup(e.entry_id)
    await hass.async_block_till_done()
    return e, hass.data[DOMAIN][e.entry_id]


async def test_daten_und_optionen(hass, hass_ws_client):
    e, b = await _setup(hass)
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": "ares_smart_home/daten"})
    r = await ws.receive_json()
    assert r["success"] and r["result"]["entry_id"] == e.entry_id
    await ws.send_json({"id": 2, "type": "ares_smart_home/optionen", "optionen": {
        "rooms": [{"id": "bad", "name": "Bad", "climate": "climate.bad"}], "waermeerzeuger": "holz"}})
    r = await ws.receive_json()
    assert r["success"]
    await hass.async_block_till_done()
    assert e.options["rooms"][0]["name"] == "Bad" and e.options["waermeerzeuger"] == "holz"
    await ws.send_json({"id": 3, "type": "ares_smart_home/optionen", "optionen": {
        "rooms": [{"id": "x"}, {"id": "x"}]}})
    r = await ws.receive_json()
    assert not r["success"]


async def test_rueckgaengig_und_doch(hass, hass_ws_client):
    e, b = await _setup(hass)
    b.data["regeln"]["zeit"]["light.flur|werktag"] = 400
    v = Vorschlag(id="zeit|light.flur|werktag", quelle="zeit", titel="Flur", text="Flur 7:00",
                  daten={"licht": "light.flur", "art": "werktag", "minute": 420})
    b.vorschlaege.neu(v)
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": "ares_smart_home/entscheiden", "vorschlag": v.id, "aktion": "ok"})
    r = await ws.receive_json()
    assert r["success"] and r["result"]["ok"]
    assert b.data["regeln"]["zeit"]["light.flur|werktag"] == 420
    await ws.send_json({"id": 2, "type": "ares_smart_home/entscheiden", "vorschlag": v.id, "aktion": "rueckgaengig"})
    r = await ws.receive_json()
    assert r["result"]["ok"]
    assert b.data["regeln"]["zeit"]["light.flur|werktag"] == 400
    v2 = Vorschlag(id="zeit|light.bad|frei", quelle="zeit", titel="Bad", text="Bad",
                   daten={"licht": "light.bad", "art": "frei", "minute": 500})
    b.vorschlaege.neu(v2)
    assert await b.async_freigabe(v2.id, False)
    assert "light.bad|frei" not in b.data["regeln"]["zeit"]
    assert await b.async_doch_uebernehmen(v2.id)
    assert b.data["regeln"]["zeit"]["light.bad|frei"] == 500
    assert v2.id not in b.vorschlaege.abgelehnt


async def test_finden(hass, hass_ws_client):
    await _setup(hass)
    hass.states.async_set("climate.bad", "heat", {"temperature": 20, "current_temperature": 19})
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": "ares_smart_home/finden"})
    r = await ws.receive_json()
    assert r["success"] and any(x["climate"] == "climate.bad" for x in r["result"]["rooms"])


async def test_batterien(hass, hass_ws_client):
    e, b = await _setup(hass)
    hass.states.async_set("sensor.fenster_bad_batterie", "18", {"device_class": "battery", "unit_of_measurement": "%"})
    hass.states.async_set("sensor.noah_2000_soc", "5", {"device_class": "battery", "unit_of_measurement": "%"})
    hass.states.async_set("binary_sensor.wz_batterie", "on", {"device_class": "battery"})
    hass.states.async_set("sensor.flur_batterie", "0", {"device_class": "battery", "unit_of_measurement": "%"})
    liste = b.batterien()
    ids = [x["entity"] for x in liste]
    assert "sensor.noah_2000_soc" not in ids and "sensor.flur_batterie" not in ids
    assert liste[0]["entity"] == "sensor.fenster_bad_batterie" and liste[0]["stufe"] == 1
    b._ruhezeit = lambda: False
    b._bat_zuletzt = 0
    gesendet = []
    hass.services.async_register("persistent_notification", "create", lambda c: gesendet.append(c.data))
    b._batterien_pruefen()
    await hass.async_block_till_done()
    assert gesendet and "fenster" in gesendet[0]["message"].lower() and "18 %" in gesendet[0]["message"]
    b._bat_zuletzt = 0
    gesendet.clear()
    b._batterien_pruefen()
    await hass.async_block_till_done()
    assert not gesendet  # nicht doppelt melden
