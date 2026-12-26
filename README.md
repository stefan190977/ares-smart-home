<p align="center">
  <img src="docs/bilder/banner.png" alt="ARES Smart Home" width="100%">
</p>

<p align="center">
  <a href="https://github.com/hacs/integration"><img src="https://img.shields.io/badge/HACS-Custom-41BDF5?style=for-the-badge" alt="HACS Custom"></a>
  <img src="https://img.shields.io/badge/Home%20Assistant-2024.10%2B-18BCF2?style=for-the-badge&logo=homeassistant&logoColor=white" alt="Home Assistant 2024.10+">
  <a href="https://github.com/stefan190977/ares-smart-home/releases"><img src="https://img.shields.io/badge/Version-2.0-d4b478?style=for-the-badge" alt="Version 2.0"></a>
  <a href="https://github.com/stefan190977/ares-smart-home/actions/workflows/validate.yml"><img src="https://img.shields.io/github/actions/workflow/status/stefan190977/ares-smart-home/validate.yml?style=for-the-badge&label=Checks" alt="Checks"></a>
  <img src="https://img.shields.io/badge/License-MIT-5a8f3c?style=for-the-badge" alt="MIT">
</p>

<p align="center">
  🇬🇧 <b>English</b> · 🇩🇪 <a href="README.de.md">Deutsch</a>
</p>

<p align="center">
  <b>ARES learns how your home works and turns it into suggestions.</b><br>
  How fast your rooms heat up. When you like it warmer. When to pre-heat before you get home. When the wood boiler needs another load.<br>
  Which lights you switch on when you arrive. <b>Nothing is applied until you approve it.</b>
</p>

---

## What's new in ARES 2.0

ARES 2.0 is all about **heating**. Open **ARES** in the Home Assistant sidebar:

| Area | What you do there |
|---|---|
| **Einrichten** (setup) | Heat source, notifications – or let ARES find your devices |
| **Heizung** (heating) | All rooms on one page, heating times, heat source & system, test mode |
| **Haus** (house) | Your own settings page, announcements |
| **ARES** | Today's timeline, what ARES learned (accept · keep watching · no), history, health check |

Light, solar and power are hidden in 2.0 (preview). Tick *“Licht, PV und Strom anzeigen”* under **Einrichten → Übersicht** to show them.

| | |
|---|---|
| ![Heizung → Räume](docs/bilder/ares2-raeume.png) | ![ARES → Heute](docs/bilder/ares2-heute.png) |
| **Heizung → Räume** – every room on one page: what ARES is doing, suggestions, heating times, control | **ARES → Heute** – today's heating plan of all rooms as a timeline, white line = now |
| ![Gelernt](docs/bilder/ares2-gelernt.png) | ![Heizzeiten](docs/bilder/ares2-heizzeiten.png) |
| **ARES → Gelernt** – learned heating behaviour as bars (before / learned) with ARES' own recommendation | **Heizung → Heizzeiten** – several weekly programmes per room, copy days, holiday plan |

![Einrichten](docs/bilder/ares2-einrichten.png)
**Einrichten** – heat source, rooms and notifications in three steps, or let ARES find your devices.


## Contents

- [Why ARES?](#why-ares)
- [What ARES learns](#what-ares-learns)
- [What do I need?](#what-do-i-need)
- [Installation](#installation)
- [Automatic setup](#automatic-setup)
- [The ARES room card](#the-ares-room-card)
- [Energy: solar, battery & grid](#energy-solar-battery--grid)
- [Integration settings](#integration-settings)
- [Safety](#safety)
- [Language](#language)
- [Blueprints](#blueprints)
- [Hardware & performance](#hardware--performance)
- [Sensors, events & services](#sensors-events--services)
- [Privacy](#privacy)
- [FAQ](#faq)

## Why ARES?

With most smart homes you have to think up every automation yourself and maintain it by hand. ARES works the other way round: it **quietly observes**, spots patterns in what you already do, and **asks you** whether it should take over from now on.

| | |
|---|---|
| 🧠 **Learns along** | Heat-up rates, comfort preferences, arrival times, lights, wood boiler |
| ✋ **Always asks first** | Every rule is a suggestion with a reason and a confidence score. You approve or reject it |
| 🔍 **Sets itself up** | Finds thermostats, window contacts, sensors, lights and people on its own |
| 🖼️ **Own ARES page in the sidebar** | Setup, heating, house and ARES in one place, plus a room card for your dashboard – no extra HACS cards |
| 🌍 **German & English** | Follows your Home Assistant language: settings, card, suggestions, reports |
| 🛡 **Safe by design** | Pause switch, temperature limits, emergency brake – see [Safety](#safety) |
| 🪶 **Lightweight** | Runs on a Raspberry Pi next to Home Assistant |
| 🔒 **Stays at home** | No cloud, no account, no telemetry |

## What ARES learns

| Module | What ARES observes | What you get |
|---|---|---|
| 🔥 **Heating** | How fast each room heats up and cools down, depending on the outdoor temperature | "Living room warm in 25 minutes" |
| ⏱ **Pre-heating** | When the first person usually comes home + how long each room needs | "Pre-heat the living room on workdays by 17:30?" – starts automatically earlier when it's cold outside |
| 🛋️ **Comfort** | Your manual thermostat changes, split into workdays and days off | "Workdays 6–8 pm +1 °C?" |
| 🪟 **Open windows** | Sudden temperature drops in rooms without a window contact | Marked on the card, logged, optional phone alert and thermostat set-back |
| 💡 **Lights** | Which lights are switched on after arriving home in the dark, and which go on at fixed times | "When the kid comes home: turn on the hallway?" |
| 🏠 **Presence** | Arrival times per person, which light goes on first, holiday detection | "Who's home" overview; holiday mode with optional presence simulation |
| 🌲 **Wood boiler** *(optional)* | At which boiler/flow temperature wood is added and how long a load lasts | "Wood lasts about 2 h 30 more" |
| 🛢 **Buffer tank** *(optional)* | How fast the buffer cools down | "Buffer lasts 4 h 10 more", warning before it's empty |
| ♨ **Heat pump / boiler** *(optional)* | Starts, runtime and short-cycling (gas, oil, pellets too) | Starts today, runtime, warning when it short-cycles |
| ⚡ **Energy** *(optional)* | Solar, battery, grid and house consumption | "Solar 420 W + grid 380 W power the house", "battery lasts approx. 4 h 50 min", "saved €1.12 today" |
| 📊 **Weekly report** | Everything ARES learned and did this week | A short summary every Sunday |

**How a suggestion is made:**

```
  observe  ──►  detect a pattern  ──►  suggestion with reason + confidence  ──►  you decide
  (quietly)      (e.g. 4 of the last 5 arrivals)    "Should ARES do this?"          ✓ Approve  ✕ Reject
```

**Important:** ARES never takes over anything without asking. Only after your approval does it run a rule on its own – always within the [safety limits](#safety), and the **"ARES automation"** switch pauses everything with one click. For **energy**, ARES only shows and explains for now – it does not control anything (yet).

Rejected suggestions don't keep coming back. Approved rules can be removed at any time. ARES only learns from **manual** changes – automations and ARES itself are ignored. While you're on holiday, ARES learns nothing.

## What do I need?

| | |
|---|---|
| **Required** | Home Assistant 2024.10 or newer · [HACS](https://hacs.xyz) |
| **Recommended** | Thermostats (`climate`) assigned to areas · the Home Assistant **Companion app** on everyone's phone for reliable presence |
| **Optional** | Window contacts · room temperature sensors · outdoor temperature · Workday integration · a speaker with TTS · wood boiler / buffer temperatures · a power sensor for the heat pump |
| **Not needed** | ❌ Telegram bot · ❌ cloud or account · ❌ second Raspberry Pi or mini PC · ❌ MQTT · ❌ extra HACS cards · ❌ add-ons |

Notifications come through the Home Assistant app. If you prefer Telegram, Signal or e-mail, use ARES' [events](#sensors-events--services) in your own automation.

## Installation

You need Home Assistant **2024.10 or newer** and [HACS](https://hacs.xyz). It takes about 5 minutes.

### Step 1 – Download ARES with HACS

Click the button – it opens HACS in your own Home Assistant with ARES already selected:

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=stefan190977&repository=ares-smart-home&category=integration)

Then click **Download** (bottom right) and confirm.

<details>
<summary>Button doesn't work? Add it by hand</summary>

1. Open **HACS** → **⋮** in the top right → **Custom repositories**
2. Repository: `https://github.com/stefan190977/ares-smart-home`, type: **Integration** → **Add**
3. Search for **ARES Smart Home** in HACS → **Download**
</details>

### Step 2 – Restart Home Assistant

**Settings → System → ⏻ (top right) → Restart Home Assistant**. ARES is only loaded after a restart.

### Step 3 – Add ARES

[![Add integration](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=ares_smart_home)

Or: **Settings → Devices & services → Add integration → ARES Smart Home**. ARES now looks at your devices and shows what it found ([Automatic setup](#automatic-setup)). Click **Submit** – done.

### Step 4 – Open ARES

**ARES** appears in the sidebar. For your dashboard there is the [ARES room card](#the-ares-room-card).

### Step 5 – Get suggestions on your phone *(optional)*

Import the blueprint [Approve on your phone](#blueprints) and pick your phone.

### Manual installation (without HACS)

Download the [latest release](https://github.com/stefan190977/ares-smart-home/releases), copy the folder `custom_components/ares_smart_home` into `config/custom_components/` on your Home Assistant and restart.

### Updating & uninstalling

- **Update:** HACS shows a new version automatically → **Update** → restart.
- **Uninstall:** **Settings → Devices & services → ARES Smart Home → ⋮ → Delete**, then remove it in HACS and restart. Learned data is removed with it.

### Troubleshooting

| Problem | Solution |
|---|---|
| ARES doesn't appear in "Add integration" | Restart Home Assistant after downloading, then refresh the browser (Ctrl+F5) |
| Card or dashboard shows "Custom element doesn't exist" | Refresh the browser (Ctrl+F5); on the phone app: **Settings → Companion app → Debugging → Reset frontend cache** |
| Dashboard shows an error right after a restart | ARES is still loading – wait a moment and refresh |
| No rooms found | Assign your thermostats to areas in Home Assistant, then **Configure → 🔍 Detect automatically** |
| Someone at home is shown as away | Their phone isn't seen on Wi-Fi (guest network, rotating private Wi-Fi address). The Home Assistant Companion app is the most reliable presence source |
| No suggestions yet | ARES needs a few days of normal use – see the [FAQ](#faq) |
| Anything else | Open an [issue](https://github.com/stefan190977/ares-smart-home/issues) and attach the diagnostics file (**⋮ → Download diagnostics**) |

## Automatic setup

When you add the integration, ARES looks at **every device in your home** and sorts it automatically:

| ARES finds | How |
|---|---|
| 🌡 **Rooms** | One room per thermostat, named after its Home Assistant area |
| 🌡 **Room sensors** | Temperature sensors in the same area (not the one built into the thermostat) |
| 🪟 **Window contacts** / 🚪 **door contacts** | By device class (`window`, `door`, `opening`) and name |
| 🎚 **Valve position** | Percentage sensors named valve / position / heating demand |
| 🌤 **Outdoor temperature** | Temperature sensors named outdoor / garden / balcony / weather station |
| 📅 **Public holidays** | The Workday integration |
| 🌲 **Wood boiler & flow** | Temperature sensors named boiler / wood / stove / flow |
| 💡 **Lights** · 👤 **people** · 🔊 **TTS** | All lights and light switches, all people, the first TTS service |

You see a summary and can accept it with one click – or set everything up yourself. Later, **Configure → 🔍 Detect automatically** adds new rooms, lights and people without touching what you already set up.

> **Tip:** Assign your devices to areas in Home Assistant. ARES then gets rooms and sensors right straight away.

## The ARES room card

A compact card for **one room** – ideal for wall tablets. It is loaded automatically with ARES, you don't need to add a resource.

```yaml
type: custom:ares-raum-card
entity: climate.ares_living_room
name: Living room   # optional
```

The card shows:
- the **actual temperature** (big) and the **target** with − / +
- 🪟 when a window is open, 💧 only when humidity is above 65 %
- how long the room needs: *warm in approx. X min* or *+1 °C takes approx. X min* (learned)
- one status line: *window open · boost running · off · heating – warm in X min · ✓ warm*
- the **ARES line**: what ARES is doing right now and the next switch time
- buttons **Auto · Manual · Boost · Off**

Tip: put several room cards in a `grid` card with 4 columns.

## Energy: solar, battery & grid

Got solar panels, a battery or just an energy meter? ARES shows at a glance **who is powering your house right now** – solar, battery or grid – and says it in one sentence: *"Solar 420 W + grid 380 W power the house"*.

**Setup:** Settings → Devices & services → ARES Smart Home → Configure → **⚡ Energy**. Everything is optional, just use the sensors you have:

| Field | Example |
|---|---|
| Solar power (W) | Panel power, several allowed |
| Inverter into the house (W) | What the inverter delivers right now (solar + battery) |
| Grid (W) | Shelly 3EM or similar at the main connection: + import, − export |
| Battery level, charging and discharging power | One sensor per battery |
| Battery capacity, discharge limit, max. power | e.g. 6.1 kWh · 10 % · 800 W |
| Inverter today, exported today (kWh) | For "saved today" |
| Electricity price | All-in, e.g. 0.32 €/kWh |
| Grid import counts from | Smaller values are measurement noise (default 40 W) |

**New sensors:** `sensor.ares_smart_home_energiefluss` (sentence + all values as attributes), `…_hausverbrauch`, `…_akku_nutzbar`, `…_akku_reichweite` (minutes, attribute `text`, e.g. "4 h 50 min") and `…_ersparnis_heute` (€). Expose them to Assist and your voice assistant can answer *"How long will the battery last?"*.

## Integration settings

**Settings → Devices & services → ARES Smart Home → Configure**

<p align="center">
  <img src="docs/bilder/einstellungen.png" alt="Settings menu" width="90%">
</p>

| Menu | What you set |
|---|---|
| **🔍 Detect automatically** | Search again for new rooms, lights and people |
| **Rooms & thermostats** | Per room: thermostat, temperature sensor, valve, window contact, priority room, learning on/off |
| **Heating & comfort learning** | Outdoor temperature, workday sensor, comfort learning, **pre-heating** and target temperature, **open-window detection** and sensitivity |
| **Heat source** | Wood boiler, **buffer tank**, **heat pump**, gas/oil/pellet boiler or none · temperatures · running signal (power or on/off) · short-cycling threshold |
| **⚡ Energy** | Solar, inverter, grid, batteries, capacity, price – for energy flow, battery runtime and savings |
| **Lights & presence** | People and lights, arrival window, thresholds, fixed times, darkness, **holiday mode** and **presence simulation** |
| **General, language & safety** | **Language** (automatic / Deutsch / English) · lowest and highest temperature ARES may set · emergency brake |
| **Announcements & weekly report** | TTS and speaker, announcements, quiet hours, **weekly report** day/time |
| **Approved rules** | View and delete light and pre-heating rules |
| **Reset learned data** | Forget single areas, rooms or everything |

Every setting has a sensible default, so you can also just let ARES run.

## Safety

ARES is built so that it can't do anything you didn't agree to:

| | |
|---|---|
| ✋ **Approval first** | Only rules you approved are executed. Everything else stays a suggestion. |
| ⏸ **Pause switch** | `switch.ares_smart_home_automatik` (also a button on the hub page) stops every action immediately. ARES keeps learning and suggesting. |
| 🌡 **Temperature limits** | ARES never sets below/above your limits (default 12–25 °C) and always respects the thermostat's own min/max. |
| 🛑 **Emergency brake** | More than 30 actions in 10 minutes (adjustable) → ARES pauses itself, logs it and shows a notification. |
| 🎯 **One action path** | Every switching action goes through one checked function. |
| 🧠 **Learns only from people** | Changes by automations or by ARES itself are ignored. |
| 🔒 **Local only** | No cloud, no account, no outgoing connections, no telemetry, no third-party Python packages. |
| ✅ **Checked automatically** | Every change runs hassfest, HACS validation, unit tests and a GitHub CodeQL security scan. |

Found a security problem? Please report it privately – see [SECURITY.md](SECURITY.md).

## Language

ARES speaks **German and English**. By default it follows your Home Assistant language. You can switch it any time:

- **Integration:** *Configure → General, language & safety → Language* – for suggestions, log, announcements, weekly report and the card.
- The settings menus themselves follow the language in your Home Assistant **profile**.

## Blueprints

Ready-made automations, imported with one click. All are bilingual.

| Blueprint | What it does | Import |
|---|---|---|
| 📱 **Approve on your phone** | Every new suggestion as a phone notification with **Approve** / **Reject** buttons | [![Import](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fstefan190977%2Fares-smart-home%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fares_smart_home%2Ffreigabe_am_handy.yaml) |
| 🪟 **Open window alert** | Notification when ARES detects an open window, optional set-back of the thermostat | [![Import](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fstefan190977%2Fares-smart-home%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fares_smart_home%2Ffenster_offen.yaml) |
| 🔥 **Wood refill reminder** | Notification (and optional announcement) when wood needs adding, with quiet hours | [![Import](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fstefan190977%2Fares-smart-home%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fares_smart_home%2Fholz_nachlegen.yaml) |
| ♨ **System warnings** | Heat pump/boiler short-cycling or ARES' emergency brake | [![Import](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fstefan190977%2Fares-smart-home%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fares_smart_home%2Fanlage_warnung.yaml) |
| 📊 **Weekly report** | The Sunday summary on your phone | [![Import](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fstefan190977%2Fares-smart-home%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fares_smart_home%2Fwochenbericht.yaml) |

These need the Home Assistant Companion app on your phone.

## Hardware & performance

**ARES runs on the same device as Home Assistant. You don't need a second Raspberry Pi, a mini PC or any extra hardware.**

ARES sounds like AI, but it's deliberately lean: no neural network, no cloud, no extra add-on. It uses simple statistics (moving averages, trend lines and pattern counting), which are fast and easy to understand.

| | |
|---|---|
| **Minimum** | Raspberry Pi 4 (2 GB) or anything that runs Home Assistant well |
| **CPU** | Under 10 ms every 2 minutes, even with 20 rooms on a Pi 4 |
| **Memory** | A few megabytes at most |
| **Storage** | A few hundred kilobytes of learned data (`.storage/ares_smart_home.*`) |
| **SD card friendly** | Saves at most every 10 minutes, and only when something changed |
| **Database** | Reads 5-minute statistics once per hour (wood boiler only), not every single value. ARES' own sensors exclude their large attributes from the recorder |

Measured: learning one room takes 0.03 ms on a desktop (about 0.3 ms on a Pi 4), learning the wood boiler from 10 days of history about 2 ms (about 20 ms on a Pi 4).

## Sensors, events & services

| Sensor | Content |
|---|---|
| `sensor.ares_smart_home_status` | Learning / waiting for approval / holiday, learning progress, learned knowledge, weekly report, event log |
| `sensor.ares_smart_home_vorschlaege` | Open suggestions (with confidence), history, light and pre-heating rules |
| `sensor.ares_smart_home_raum_<room>` | Minutes until warm, learned rates, progress, open-window suspicion, comfort details |
| `sensor.ares_smart_home_holz` | Wood boiler or buffer tank: status, time left, thresholds |
| `sensor.ares_smart_home_erzeuger` | Heat pump / boiler: running, off, short-cycling, starts, runtime |
| `select.ares_smart_home_waermequelle` | Switch the heat source with one tap (e.g. wood ↔ gas). ARES keeps learned values separately per heat source |
| `switch.ares_smart_home_automatik` | Pause switch – off = ARES only learns and suggests |
| `sensor.ares_smart_home_anwesenheit` | People at home, arrival times, first light |

| Event | When |
|---|---|
| `ares_smart_home_vorschlag` | New suggestion (`id`, `titel`, `text`, `sicherheit`) |
| `ares_smart_home_gelernt` | Suggestion approved |
| `ares_smart_home_fenster` | Open window suspected (`raum`, `name`, `climate`, `temperatur`) |
| `ares_smart_home_urlaub` | Holiday mode on/off |
| `ares_smart_home_wochenbericht` | Weekly report (`titel`, `text` and the figures) |
| `ares_smart_home_takten` | Heat pump/boiler short-cycling (`text`, `starts_stunde`) |
| `ares_smart_home_schutz` | Emergency brake triggered (`text`) |

```yaml
action: ares_smart_home.freigabe          # approve or reject
data:
  id: "vorheizen|wohnzimmer|werktag"      # or "alle" (all)
  ok: true

action: ares_smart_home.regel_entfernen   # remove an approved rule
data:
  art: vorheizen                          # ankunft | zeit | vorheizen
  schluessel: "wohnzimmer|werktag"
```

**Diagnostics:** *Settings → Devices & services → ARES Smart Home → ⋮ → Download diagnostics* creates a file for bug reports. Names, people and texts are removed.

## Privacy

Everything stays **local in your Home Assistant**. ARES sends no data, needs no account and uses no cloud. Learning data comes from your own recorder.

## FAQ

<details>
<summary><b>Do I need a second Raspberry Pi or a mini PC for ARES?</b></summary>

No. ARES is an integration that runs inside Home Assistant on the same device. See [Hardware & performance](#hardware--performance).
</details>

<details>
<summary><b>How long until ARES has learned something?</b></summary>

Heat-up rates show up after one or two heating cycles; a room is "well known" after about 150 learning steps (shown as a progress ring). Comfort, light and pre-heating suggestions appear once a pattern has repeated (default: 3 days, or 3 of the last 5 arrivals).
</details>

<details>
<summary><b>Does ARES switch anything without my approval?</b></summary>

No. ARES only runs rules you have explicitly approved. Everything else stays a suggestion.
</details>

<details>
<summary><b>What if I'm home but my phone says I'm away?</b></summary>

As soon as someone switches a light or thermostat by hand, ARES knows someone is home: holiday mode ends right away.
</details>

<details>
<summary><b>Do I need a wood boiler or window contacts?</b></summary>

No. ARES works with any heating – wood, buffer tank, heat pump, gas, oil, pellets or district heating – and detects open windows even without contacts.
</details>

<details>
<summary><b>Do I need a Telegram bot or anything else?</b></summary>

No. Notifications come through the Home Assistant app. See [What do I need?](#what-do-i-need).
</details>

<details>
<summary><b>Can I delete what was learned?</b></summary>

Yes, under **Configure → Reset learned data**, for single areas, single rooms or everything.
</details>

## Contributing

Bug reports and ideas are welcome as [issues](https://github.com/stefan190977/ares-smart-home/issues), pull requests too – see [CONTRIBUTING.md](CONTRIBUTING.md). Licensed under the [MIT License](LICENSE).

<p align="center">
  <img src="docs/bilder/logo.png" width="72" alt=""><br>
  <sub>ARES Smart Home · learns along, asks first</sub>
</p>
