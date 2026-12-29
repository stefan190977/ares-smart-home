# Changelog

## 2.1.1 – 2026-12-29
- 🔥 **Switching the heat source no longer restarts ARES**: wood ↔ gas (and other sources) changes instantly while running; thermostats are not touched. Buffer tank and a configured "heat source running" sensor still reload. *Wärmequelle umschalten ohne Neustart – die Thermostate bleiben unberührt.*
- 🪟 **Window setback of the thermostat is no longer mistaken for a manual change** (while a window is open and for 10 minutes after), and ARES no longer keeps sending against it. *Fenster-auf-Temperatur des Thermostats gilt nicht mehr als „von Hand“.*
- 🗓 **ARES → Heute** shows the mode of every room (automatic, manual, holidays, boost …); new attribute `von_hand`. *Betriebsart je Raum im Heizplan heute.*
- 📅 Heating plan and room card show which programme is running and why. *Heizplan und Raumkarte zeigen, welches Programm gerade läuft.*
- 🧠 Programme changes are no longer learned as comfort corrections. *Umschaltungen des Heizprogramms zählen nicht mehr als Komfortwunsch.*

## 2.1.0 – 2026-12-26
- 🎒 **Own holidays per room**: pick a calendar per room (e.g. school holidays of another state for a child's room). While it is "on", the room runs its holiday/free-day programme – even without the house-wide holiday switch. *Eigene Ferien je Raum (z. B. Kinderzimmer mit Schulferien-Kalender).*
- 🔥 **Switch the heat source with one tap**: new entity `select.ares_smart_home_waermequelle` (wood, gas, oil, pellets, heat pump, buffer, district heating). Put it on any dashboard; option `waermequellen_auswahl` (e.g. `["holz", "kessel:gas"]`) limits the choice to your own sources. *Wärmequelle mit einem Tipp umschalten.*
- 🧠 **Learning per heat source**: ARES keeps warm-up/cool-down values separately for each heat source. Switch from wood to gas and back – the wood values are still there. *Gelerntes je Wärmequelle getrennt.*

## 2.0.5 – 2026-12-26
- 🗂 **Haus → Ansagen** shows all announcement settings on one page (times, morning, windows, weather, warnings) plus the latest announcements – no third menu level. Other Haus pages can optionally get a sub-menu. *Alle Ansagezeiten auf einer Seite unter Haus → Ansagen.*
- ⏳ ARES asks less often: after you decide on a suggestion (accept, keep watching or no), ARES waits at least **24 hours** before asking the same thing again. New numbers for an open suggestion only update it quietly – no new message. Option `vorschlag_pause_h` (default 24). *ARES fragt nach einer Entscheidung frühestens nach 24 Stunden wieder.*

## 2.0.4 – 2026-12-24
- ⏱ Room card shows again how long the room needs to warm up: "warm in approx. X min" while heating or below target, and the learned "+1 °C takes approx. X min" otherwise. New attribute `plus_1k_min`. *Raumkarte zeigt wieder, wie lange der Raum zum Aufheizen braucht.*

## 2.0.3 – 2026-12-24
- 🧹 **Old ARES 1.x parts removed**: the old ARES card and dashboard (`custom:ares-card`, `strategy: custom:ares`) and the photo card "ARES Energy" (`custom:ares-energy-card`) are gone – everything now runs through the ARES page in the sidebar and the new room card. Old screenshots removed from the guide. *Alte Teile von ARES 1.x entfernt – alles läuft über die ARES-Seite und die neue Raumkarte.*
- 🌡 Room card fits narrow grid cells (wall tablets). *Raumkarte passt auch in schmale Spalten.*

## 2.0.2 – 2026-12-24
- 🌡 **New room card** `custom:ares-raum-card` – one compact card per room: actual and target temperature with −/+, window and humidity hint, one status line (heating · warm in X min · ✓ warm), what ARES is doing right now and the next switch time, buttons Auto · Manual · Boost · Off. Loaded automatically, no extra resource needed. *Neue Raumkarte für jeden Raum.*

## 2.0.1 – 2026-12-24
- 🪟 ARES now knows itself how often a window was open in a room (window contacts, airing without a contact, history of the last 7 days) and explains its recommendation with it – no more "maybe a window was open". *ARES weiß selbst, wie oft ein Fenster offen war, und begründet damit seine Empfehlung.*

## 2.0.0 – 2026-12-24
ARES 2.0 concentrates on **heating**. *ARES 2.0 konzentriert sich ganz auf die Heizung.*
- 🔥 **Own ARES panel in the sidebar** with four areas: **Einrichten · Heizung · Haus · ARES**. *Eigene ARES-Seite in der Seitenleiste.*
- 🏠 **Heizung → Räume**: every room on one page – what ARES is doing right now, ARES suggestions, heating times, control settings; devices in a pop-up. *Alle Räume auf einer Seite.*
- 🎚 **Per-room control**: regulate on the mean of all sensors, only the room sensor, only the thermostat sensors, the coldest or the warmest; separate switching gaps above/below the set point. *Regelung pro Raum.*
- 🗓 **Heating times**: several weekly programmes per room, holiday and bank-holiday plans. *Heizzeiten mit mehreren Wochenprogrammen.*
- 🧠 **Suggestions in plain language** with ARES' own recommendation (**Accept · Keep watching · No**), before/after bars and a measurement ring. *Vorschläge in Klartext mit Empfehlung.*
- 🪟 **Smarter learning**: open windows (all contacts), airing without a contact and the 30 minutes afterwards are ignored; flow and outdoor temperature are taken into account. *Lernen ignoriert offene Fenster und Lüften.*
- 📅 **ARES → Heute**: day timeline of all rooms with a "now" line, hints in a pop-up where you can decide right away. *Tages-Zeitleiste aller Räume.*
- ⚡ Room tweaks are applied live – no more reloading of the whole integration. *Raum-Einstellungen ohne Neuladen.*
- ⏱ Boost duration adjustable on Heute and Räume. *Boost-Dauer einstellbar.*
- 👀 Light, solar and power are hidden for now (preview) – switch them on under *Einrichten → Übersicht*. *Licht, PV und Strom vorerst ausgeblendet.*

## 1.0.0 Beta 2 – 2026-12-11
- ⚡ **Energy: solar, battery & grid** – new settings page, five new sensors (energy flow in one sentence, house consumption, usable battery energy, battery runtime, savings today) that Assist can answer questions about
- 🏡 **Photo card "ARES Energy"** (`custom:ares-energy-card`) – house photo with live lines in the colour of the source (yellow solar, green battery, red grid cable), automatic day / evening / night images, battery level in green/yellow/red, own photos possible
- Test fix: comfort test no longer depends on the weekday
*Energie: Solar, Akku & Netz mit fünf neuen Sensoren und der Foto-Karte „ARES Energie“ mit Tag-, Abend- und Nachtbild.*

## 1.0.0 Beta 1 – 2026-12-09
First public beta. Everything from 0.4.0, plus:
- 🛢 Buffer tank and ♨ heat pump / boiler support (runtime, starts, short-cycling warning)
- 🛡 Safety: pause switch, temperature limits, emergency brake, CodeQL scan, SECURITY.md
- 🌍 Language setting (automatic / Deutsch / English) in the integration and the card
- One-click install buttons, troubleshooting guide, "What do I need?", Home Assistant 2024.10 as minimum
*Erste öffentliche Beta: dazu Pufferspeicher und Wärmepumpe, Sicherheitsfunktionen, Sprachwahl, Ein-Klick-Installation und Hilfe bei Problemen.*

## 0.4.0 – 2026-12-09

### New / Neu
- 🔍 **Automatic setup** – finds thermostats, room sensors, window/door contacts, valves, outdoor temperature, holidays, wood boiler, lights and people by area and device class. *Automatische Einrichtung.*
- ⏱ **Pre-heating before arrival** – learned arrival times + heat-up rates, start time adapts to the weather. *Vorheizen vor dem Heimkommen.*
- 🪟 **Open-window detection** without a contact (sudden temperature drop). *Fenster-Erkennung ohne Kontakt.*
- ✈ **Holiday mode** with optional presence simulation. *Urlaubsmodus mit Anwesenheitssimulation.*
- 📊 **Weekly report** every Sunday. *Wochenbericht.*
- 🎯 **Confidence** for every suggestion. *Sicherheit je Vorschlag.*
- 🧾 **Event log** for heating, lights, windows, wood, presence and approvals. *Ereignis-Protokoll.*
- 🖼 **Full pages**: ARES hub and Events & knowledge, plus a ready-made dashboard (`strategy: type: custom:ares`). *Zentrale, Ereignisseite und fertiges Dashboard.*
- 🌍 **German & English** everywhere: settings, card, suggestions, sensor states, reports, blueprints. *Komplett zweisprachig.*
- 🩺 **Diagnostics download** (anonymised). *Diagnose-Download.*
- 4 blueprints: approve on phone, open window, wood refill, weekly report.
- MIT license, automatic checks (hassfest, HACS, tests).

## 0.3.0 – 2026-12-09
- Settings menu for everything, card with visual editor, new project page.

## 0.2.x
- First test versions.
