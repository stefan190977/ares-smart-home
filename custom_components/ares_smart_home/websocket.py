"""Schnittstelle für die ARES-Seite in der Seitenleiste: Daten lesen, Einstellungen speichern, Vorschläge entscheiden."""
from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import CONF_ROOM_ID, CONF_ROOMS, DOMAIN, VERSION

# Diese Schlüssel darf die Seite setzen (alles, was auch der Assistent kann)
ERLAUBT_LISTEN = {CONF_ROOMS, "anlage_fuehler", "persons", "lights", "pv_leistung", "akku_soc"}


def _brain(hass: HomeAssistant):
    for b in hass.data.get(DOMAIN, {}).values():
        return b
    return None


@callback
def async_registrieren(hass: HomeAssistant) -> None:
    if hass.data.get(f"{DOMAIN}_ws"):
        return
    hass.data[f"{DOMAIN}_ws"] = True
    websocket_api.async_register_command(hass, ws_daten)
    websocket_api.async_register_command(hass, ws_optionen)
    websocket_api.async_register_command(hass, ws_entscheiden)
    websocket_api.async_register_command(hass, ws_neu_lernen)
    websocket_api.async_register_command(hass, ws_finden)


@websocket_api.websocket_command({vol.Required("type"): "ares_smart_home/daten"})
@callback
def ws_daten(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    b = _brain(hass)
    if b is None:
        connection.send_error(msg["id"], "nicht_eingerichtet", "ARES Smart Home ist noch nicht eingerichtet")
        return
    v = b.vorschlaege
    abgelehnt = [{**info, "id": k} for k, info in v.abgelehnt_info.items()]
    # ältere Ablehnungen ohne Details
    abgelehnt += [{"id": k, "titel": k.split("|")[0], "text": "", "quelle": k.split("|")[0], "daten": d}
                  for k, d in v.abgelehnt.items() if k not in v.abgelehnt_info]
    wissen = []
    for rid, rd in b.data.get("raeume", {}).items():
        st = b.raum_status.get(rid, {})
        if not st:
            continue
        wissen.append({"raum": rid, "name": st.get("name", rid), "aufheizen": st.get("aufheizen_gelernt"),
                       "auskuehlen": st.get("auskuehlen_gelernt"), "lernschritte": st.get("lernschritte", 0),
                       "fortschritt": st.get("fortschritt"), "uebernommen": bool(rd.get("aktiv"))})
    connection.send_result(msg["id"], {
        "version": VERSION, "entry_id": b.entry.entry_id, "optionen": dict(b.entry.options),
        "aktiv": b.aktiv, "erzeuger": b.erzeuger,
        "offen": [x.as_dict() for x in v.offen.values()],
        "verlauf": list(reversed(v.verlauf[-50:])), "abgelehnt": abgelehnt,
        "wissen": wissen, "raum_status": b.raum_status, "holz": b.holz_status, "anlage": b.erzeuger_status,
        "gelernt": b.gelernt(),
        "protokoll": list(reversed(b.data.get("protokoll", [])[-150:])),
        "urlaub": b.urlaub, "anwesenheit": b.anwesenheit(),
        "regeln": _regeln(b),
        "test": {k: v for k, v in (b.data.get("test") or {}).items() if k != "zuletzt"},
        "bericht": b.data.get("letzter_bericht"),
        "strom": {"preise": b.strom_preise(), "jetzt": b.strom_versatz()},
        "batterien": b.batterien(),
        "benachrichtigungen": sorted(hass.services.async_services().get("notify", {})),
        "holz_events": [e.get("ts") for e in b.data.get("holz", {}).get("events", [])[-60:]],
    })


def _regeln(b) -> list[dict]:
    """Freigegebene Licht- und Vorheiz-Regeln, lesbar für die Seite."""
    from .engine import licht

    rg, out = b.data.get("regeln", {}), []
    for p, ls in rg.get("ankunft", {}).items():
        for li in ls:
            out.append({"art": "ankunft", "schluessel": f"{p}|{li}", "licht": li, "person": p})
    for k, m in rg.get("zeit", {}).items():
        li, art = k.split("|")
        out.append({"art": "zeit", "schluessel": k, "licht": li, "wann": art, "uhrzeit": licht.hhmm(m)})
    for k, v in rg.get("vorheizen", {}).items():
        rid, art = k.split("|")
        out.append({"art": "vorheizen", "schluessel": k, "raum": rid, "wann": art, "uhrzeit": licht.hhmm(v["minute"]), "ziel": v.get("ziel")})
    return out


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "ares_smart_home/optionen", vol.Required("optionen"): dict})
@websocket_api.async_response
async def ws_optionen(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Einstellungen ändern. Werte None/""/[] löschen den Schlüssel. ARES lädt danach neu."""
    b = _brain(hass)
    if b is None:
        connection.send_error(msg["id"], "nicht_eingerichtet", "ARES Smart Home ist noch nicht eingerichtet")
        return
    neu: dict[str, Any] = dict(b.entry.options)
    for k, wert in msg["optionen"].items():
        if wert in (None, "", []) and k != CONF_ROOMS:
            neu.pop(k, None)
        else:
            neu[k] = wert
    raeume = neu.get(CONF_ROOMS, [])
    if not isinstance(raeume, list) or any(not isinstance(r, dict) or not r.get(CONF_ROOM_ID) for r in raeume):
        connection.send_error(msg["id"], "ungueltig", "Räume brauchen eine ID")
        return
    ids = [r[CONF_ROOM_ID] for r in raeume]
    if len(ids) != len(set(ids)):
        connection.send_error(msg["id"], "ungueltig", "Zwei Räume haben dieselbe ID")
        return
    if neu != dict(b.entry.options):
        hass.config_entries.async_update_entry(b.entry, options=neu)
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command({
    vol.Required("type"): "ares_smart_home/entscheiden", vol.Required("vorschlag"): str,
    vol.Required("aktion"): vol.In(["ok", "nein", "abwarten", "rueckgaengig", "doch", "loeschen"]),
})
@websocket_api.async_response
async def ws_entscheiden(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    b = _brain(hass)
    if b is None:
        connection.send_error(msg["id"], "nicht_eingerichtet", "ARES Smart Home ist noch nicht eingerichtet")
        return
    a, vid = msg["aktion"], msg["vorschlag"]
    if a in ("ok", "nein"):
        ok = await b.async_freigabe(vid, a == "ok")
    elif a == "abwarten":
        ok = await b.async_abwarten(vid)
    elif a == "rueckgaengig":
        ok = await b.async_rueckgaengig(vid)
    elif a == "doch":
        ok = await b.async_doch_uebernehmen(vid)
    else:
        ok = await b.async_abgelehnt_loeschen(vid)
    connection.send_result(msg["id"], {"ok": ok})


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "ares_smart_home/neu_lernen", vol.Required("was"): str})
@websocket_api.async_response
async def ws_neu_lernen(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    b = _brain(hass)
    if b is None:
        connection.send_error(msg["id"], "nicht_eingerichtet", "ARES Smart Home ist noch nicht eingerichtet")
        return
    await b.async_vergessen(msg["was"])
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "ares_smart_home/finden"})
@websocket_api.async_response
async def ws_finden(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Zuhause neu durchsuchen – nur Vorschlag, gespeichert wird erst, wenn der Mensch „Passt so“ sagt."""
    from .erkennung import async_erkennen

    erg = await async_erkennen(hass)
    v = erg["vorschlag"]
    connection.send_result(msg["id"], {
        "rooms": v.get(CONF_ROOMS, []), "lights": v.get("lights", []), "persons": v.get("persons", []),
        "outdoor_sensor": v.get("outdoor_sensor"), "boiler_sensor": v.get("boiler_sensor"), "flow_sensor": v.get("flow_sensor"),
    })
