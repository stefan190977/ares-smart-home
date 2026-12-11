# Changelog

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
