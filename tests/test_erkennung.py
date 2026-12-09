"""Tests für die automatische Erkennung."""
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import entity_registry as er

from custom_components.ares_smart_home.erkennung import async_erkennen, klassifiziere, zusammenfassung


def test_klassifiziere():
    assert klassifiziere("climate.wz", None, None) == "thermostat"
    assert klassifiziere("binary_sensor.fenster_kueche", "window", None) == "fenster"
    assert klassifiziere("binary_sensor.haustuer", "door", None) == "tuer"
    assert klassifiziere("binary_sensor.kontakt", "opening", None, "Terrassentür") == "tuer"
    assert klassifiziere("binary_sensor.kontakt", "opening", None, "Bad") == "fenster"
    assert klassifiziere("binary_sensor.flur_pir", "motion", None) == "bewegung"
    assert klassifiziere("sensor.aussentemperatur", "temperature", "°C") == "aussen"
    assert klassifiziere("sensor.holzkessel", "temperature", "°C") == "kessel"
    assert klassifiziere("sensor.vorlauf_temp", "temperature", "°C") == "vorlauf"
    assert klassifiziere("sensor.wz_temp", "temperature", "°C") == "temperatur"
    assert klassifiziere("sensor.wz_valve_position", None, "%") == "ventil"
    assert klassifiziere("switch.licht_garten", None, None) == "licht"
    assert klassifiziere("switch.pumpe", None, None) is None
    assert klassifiziere("sensor.strom", "power", "W") is None


async def test_erkennen(hass):
    area = ar.async_get(hass).async_create("Wohnzimmer")
    reg = er.async_get(hass)
    for eid, dc, unit in (("climate.wz", None, None), ("sensor.wz_temp", "temperature", "°C"),
                          ("binary_sensor.wz_fenster", "window", None), ("sensor.aussen", "temperature", "°C")):
        d, o = eid.split(".")
        e = reg.async_get_or_create(d, "test", o, suggested_object_id=o)
        if eid != "sensor.aussen":
            reg.async_update_entity(e.entity_id, area_id=area.id)
        attrs = {"device_class": dc} if dc else {}
        if unit:
            attrs["unit_of_measurement"] = unit
        hass.states.async_set(eid, "20", attrs)
    hass.states.async_set("person.papa", "home")
    hass.states.async_set("light.flur", "off")
    erg = await async_erkennen(hass)
    v = erg["vorschlag"]
    assert v["rooms"] == [{"id": "wohnzimmer", "name": "Wohnzimmer", "climate": "climate.wz",
                           "temperature_sensor": "sensor.wz_temp", "window_sensor": "binary_sensor.wz_fenster"}]
    assert v["outdoor_sensor"] == "sensor.aussen"
    assert v["persons"] == ["person.papa"] and v["lights"] == ["light.flur"]
    text = zusammenfassung(erg)
    assert "1 Räume mit Thermostat" in text and "Wohnzimmer" in text
