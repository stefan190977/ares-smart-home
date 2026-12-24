<p align="center">
  <img src="docs/bilder/banner.png" alt="ARES Smart Home" width="100%">
</p>

<p align="center">
  <a href="https://github.com/hacs/integration"><img src="https://img.shields.io/badge/HACS-Custom-41BDF5?style=for-the-badge" alt="HACS Custom"></a>
  <img src="https://img.shields.io/badge/Home%20Assistant-2024.10%2B-18BCF2?style=for-the-badge&logo=homeassistant&logoColor=white" alt="Home Assistant 2024.10+">
  <a href="https://github.com/stefan190977/ares-smart-home/releases"><img src="https://img.shields.io/badge/Version-2.0-d4b478?style=for-the-badge" alt="Version 2.0"></a>
  <a href="https://github.com/stefan190977/ares-smart-home/actions/workflows/validate.yml"><img src="https://img.shields.io/github/actions/workflow/status/stefan190977/ares-smart-home/validate.yml?style=for-the-badge&label=Pr%C3%BCfung" alt="Prüfung"></a>
  <img src="https://img.shields.io/badge/Lizenz-MIT-5a8f3c?style=for-the-badge" alt="MIT">
</p>

<p align="center">
  🇬🇧 <a href="README.md">English</a> · 🇩🇪 <b>Deutsch</b>
</p>

<p align="center">
  <b>ARES lernt, wie dein Zuhause funktioniert, und macht dir daraus Vorschläge.</b><br>
  Wie schnell deine Räume warm werden. Wann du es lieber wärmer hast. Wann vor dem Heimkommen vorgeheizt werden soll. Wann der Holzkessel nachgelegt werden will.<br>
  Welches Licht beim Heimkommen angeht. <b>Nichts wird übernommen, bevor du zustimmst.</b>
</p>

---

<p align="center">
  <img src="docs/bilder/seite-zentrale-de.png" alt="ARES-Zentrale" width="100%">
</p>

## Neu in ARES 2.0

ARES 2.0 konzentriert sich ganz auf die **Heizung**. Öffne **ARES** in der Seitenleiste von Home Assistant:

| Bereich | Was du dort machst |
|---|---|
| **Einrichten** | Wärmequelle, Benachrichtigungen – oder ARES findet deine Geräte selbst |
| **Heizung** | Alle Räume auf einer Seite, Heizzeiten, Wärmequelle & Anlage, Testmodus |
| **Haus** | Deine eigene Einstellungsseite, Ansagen |
| **ARES** | Heute als Zeitleiste, was ARES gelernt hat (Annehmen · Weiter beobachten · Nein), Verlauf, „Läuft alles?“ |

Licht, PV und Strom sind in 2.0 noch ausgeblendet (Vorschau). Unter **Einrichten → Übersicht** kannst du sie mit *„Licht, PV und Strom anzeigen“* einblenden.

| | |
|---|---|
| ![Heizung → Räume](docs/bilder/ares2-raeume.png) | ![ARES → Heute](docs/bilder/ares2-heute.png) |
| **Heizung → Räume** – jeder Raum auf einer Seite: was ARES gerade macht, Vorschläge, Heizzeiten, Regelung | **ARES → Heute** – der Heizplan aller Räume als Zeitleiste, weiße Linie = jetzt |
| ![Gelernt](docs/bilder/ares2-gelernt.png) | ![Heizzeiten](docs/bilder/ares2-heizzeiten.png) |
| **ARES → Gelernt** – gelerntes Heizverhalten als Balken (bisher / gelernt) mit ARES' eigener Empfehlung | **Heizung → Heizzeiten** – mehrere Wochenprogramme pro Raum, Tage kopieren, Ferienplan |

![Einrichten](docs/bilder/ares2-einrichten.png)
**Einrichten** – Wärmequelle, Räume und Benachrichtigungen in drei Schritten, oder ARES findet deine Geräte selbst.


## Inhalt

- [Warum ARES?](#warum-ares)
- [Was ARES lernt](#was-ares-lernt)
- [Was brauche ich?](#was-brauche-ich)
- [Installation](#installation)
- [Automatische Einrichtung](#automatische-einrichtung)
- [Das fertige ARES-Dashboard](#das-fertige-ares-dashboard)
- [Die ARES-Karte](#die-ares-karte)
- [Die ARES-Raumkarte](#die-ares-raumkarte)
- [Energie: Solar, Akku & Netz](#energie-solar-akku--netz)
- [Einstellungen der Integration](#einstellungen-der-integration)
- [Sicherheit](#sicherheit)
- [Sprache](#sprache)
- [Blueprints](#blueprints)
- [Hardware & Leistung](#hardware--leistung)
- [Sensoren, Ereignisse & Dienste](#sensoren-ereignisse--dienste)
- [Datenschutz](#datenschutz)
- [Häufige Fragen](#häufige-fragen)

## Warum ARES?

Die meisten Automationen musst du dir selbst ausdenken und von Hand pflegen. ARES geht den umgekehrten Weg: Es **beobachtet still**, erkennt Muster in dem, was du ohnehin tust, und **fragt dich**, ob es das künftig für dich übernehmen soll.

| | |
|---|---|
| 🧠 **Lernt mit** | Aufheizraten, Komfortwünsche, Heimkommzeiten, Licht, Holzkessel |
| ✋ **Fragt immer zuerst** | Jede Regel ist ein Vorschlag mit Begründung und Sicherheit. Du gibst frei oder lehnst ab |
| 🔍 **Richtet sich selbst ein** | Findet Thermostate, Fensterkontakte, Fühler, Lichter und Personen von allein |
| 🖼️ **Komplettes Dashboard dabei** | Zentrale und Ereignisseite mit einer Zeile, keine weiteren HACS-Karten |
| 🌍 **Deutsch & Englisch** | Richtet sich nach der Sprache von Home Assistant: Einstellungen, Karte, Vorschläge, Berichte |
| 🛡 **Sicher gebaut** | Pause-Schalter, Temperaturgrenzen, Notbremse – siehe [Sicherheit](#sicherheit) |
| 🪶 **Leichtgewicht** | Läuft auf einem Raspberry Pi neben Home Assistant |
| 🔒 **Bleibt zu Hause** | Keine Cloud, kein Konto, keine Telemetrie |

## Was ARES lernt

| Modul | Was ARES beobachtet | Was du davon hast |
|---|---|---|
| 🔥 **Heizung** | Wie schnell jeder Raum aufheizt und auskühlt, abhängig von der Außentemperatur | „Wohnzimmer warm in 25 Minuten“ |
| ⏱ **Vorheizen** | Wann der Erste meist heimkommt und wie lange jeder Raum braucht | „Wohnzimmer werktags bis 17:30 vorheizen?“ – startet bei Kälte automatisch früher |
| 🛋️ **Komfort** | Deine Handänderungen am Thermostat, getrennt nach Werktag und frei | „Werktags 18–20 Uhr +1 °C?“ |
| 🪟 **Offene Fenster** | Plötzliche Temperaturstürze in Räumen ohne Fensterkontakt | Anzeige auf der Karte, Protokoll, auf Wunsch Mitteilung und Absenken |
| 💡 **Licht** | Welche Lichter nach dem Heimkommen im Dunkeln angehen und welche zu festen Zeiten | „Wenn das Kind heimkommt: Flur einschalten?“ |
| 🏠 **Anwesenheit** | Heimkommzeiten je Person, erstes Licht, Urlaub | „Wer ist zu Hause“, Urlaubsmodus mit Anwesenheitssimulation |
| 🌲 **Holzkessel** *(optional)* | Bei welcher Kessel-/Vorlauftemperatur nachgelegt wird, wie lange eine Ladung reicht | „Holz reicht noch ca. 2 h 30“ |
| 🛢 **Pufferspeicher** *(optional)* | Wie schnell der Puffer auskühlt | „Puffer reicht noch 4 h 10“, Warnung bevor er leer ist |
| ♨ **Wärmepumpe / Kessel** *(optional)* | Starts, Laufzeit und Takten (auch Gas, Öl, Pellets) | Starts heute, Laufzeit, Warnung wenn sie taktet |
| ⚡ **Energie** *(optional)* | Solar, Akku, Netz und Hausverbrauch | „Sonne 420 W + Netz 380 W versorgen das Haus“, „Akku reicht ca. 4 h 50 min“, „heute 1,12 € gespart“ |
| 📊 **Wochenbericht** | Alles, was ARES in der Woche gelernt und getan hat | Jeden Sonntag eine kurze Zusammenfassung |

**So entsteht ein Vorschlag:**

```
  beobachten  ──►  Muster erkennen  ──►  Vorschlag mit Begründung + Sicherheit  ──►  du entscheidest
  (still)          (z. B. 4 von 5 Heimkünften)   „Soll ARES das übernehmen?“            ✓ Freigeben  ✕ Ablehnen
```

**Wichtig:** ARES übernimmt nie etwas ungefragt. Erst nach deiner Freigabe steuert es eine Regel selbstständig – immer innerhalb der [Sicherheitsgrenzen](#sicherheit), und mit dem Schalter **„ARES-Automatik“** pausierst du alles mit einem Klick. Bei **Energie** zeigt und erklärt ARES vorerst nur, gesteuert wird dort (noch) nichts.

Abgelehnte Vorschläge kommen nicht ständig wieder. Freigegebene Regeln lassen sich jederzeit entfernen. ARES lernt nur aus **Handänderungen** – Automationen und ARES selbst werden ignoriert. Im Urlaub lernt ARES nichts.

## Was brauche ich?

| | |
|---|---|
| **Pflicht** | Home Assistant 2024.10 oder neuer · [HACS](https://hacs.xyz) |
| **Empfohlen** | Thermostate (`climate`), die Bereichen zugeordnet sind · die **Home-Assistant-App** auf allen Handys für zuverlässige Anwesenheit |
| **Optional** | Fensterkontakte · Raumfühler · Außentemperatur · Arbeitstag-Integration · Lautsprecher mit Sprachausgabe · Holzkessel-/Puffertemperaturen · Leistungssensor der Wärmepumpe |
| **Nicht nötig** | ❌ Telegram-Bot · ❌ Cloud oder Konto · ❌ zweiter Raspberry Pi oder Mini-PC · ❌ MQTT · ❌ weitere HACS-Karten · ❌ Add-ons |

Mitteilungen kommen über die Home-Assistant-App. Wer lieber Telegram, Signal oder E-Mail nutzt, kann die [Ereignisse](#sensoren-ereignisse--dienste) von ARES in einer eigenen Automation verwenden.

## Installation

Du brauchst Home Assistant **2024.10 oder neuer** und [HACS](https://hacs.xyz). Dauer: etwa 5 Minuten.

### Schritt 1 – ARES mit HACS herunterladen

Klick auf den Knopf – er öffnet HACS in deinem eigenen Home Assistant, ARES ist schon ausgewählt:

[![In HACS öffnen](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=stefan190977&repository=ares-smart-home&category=integration)

Dann unten rechts auf **Herunterladen** klicken und bestätigen.

<details>
<summary>Knopf funktioniert nicht? Von Hand hinzufügen</summary>

1. **HACS** öffnen → oben rechts **⋮** → **Benutzerdefinierte Repositories**
2. Repository: `https://github.com/stefan190977/ares-smart-home`, Typ: **Integration** → **Hinzufügen**
3. In HACS nach **ARES Smart Home** suchen → **Herunterladen**
</details>

### Schritt 2 – Home Assistant neu starten

**Einstellungen → System → ⏻ (oben rechts) → Home Assistant neu starten**. ARES wird erst nach dem Neustart geladen.

### Schritt 3 – ARES hinzufügen

[![Integration hinzufügen](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=ares_smart_home)

Oder: **Einstellungen → Geräte & Dienste → Integration hinzufügen → ARES Smart Home**. ARES schaut sich jetzt deine Geräte an und zeigt, was es gefunden hat ([Automatische Einrichtung](#automatische-einrichtung)). Auf **Absenden** klicken – fertig.

### Schritt 4 – Dashboard anlegen *(optional, empfohlen)*

Siehe [Das fertige ARES-Dashboard](#das-fertige-ares-dashboard) – eine Zeile YAML.

### Schritt 5 – Vorschläge aufs Handy *(optional)*

Den Blueprint [Freigabe am Handy](#blueprints) importieren und dein Handy auswählen.

### Manuelle Installation (ohne HACS)

Das [neueste Release](https://github.com/stefan190977/ares-smart-home/releases) herunterladen, den Ordner `custom_components/ares_smart_home` nach `config/custom_components/` in deinem Home Assistant kopieren und neu starten.

### Aktualisieren & Entfernen

- **Aktualisieren:** HACS zeigt neue Versionen automatisch an → **Aktualisieren** → neu starten.
- **Entfernen:** **Einstellungen → Geräte & Dienste → ARES Smart Home → ⋮ → Löschen**, danach in HACS entfernen und neu starten. Das Gelernte wird mit gelöscht.

### Hilfe bei Problemen

| Problem | Lösung |
|---|---|
| ARES erscheint nicht bei „Integration hinzufügen“ | Nach dem Herunterladen Home Assistant neu starten, dann den Browser neu laden (Strg+F5) |
| Karte oder Dashboard zeigt „Custom element doesn't exist“ | Browser neu laden (Strg+F5); in der Handy-App: **Einstellungen → Companion App → Debugging → Frontend-Cache zurücksetzen** |
| Dashboard zeigt direkt nach einem Neustart einen Fehler | ARES lädt noch – kurz warten und neu laden |
| Keine Räume gefunden | Thermostate in Home Assistant einem Bereich zuordnen, dann **Konfigurieren → 🔍 Automatisch erkennen** |
| Jemand ist zu Hause, wird aber als weg angezeigt | Das Handy ist im WLAN nicht sichtbar (Gast-WLAN, wechselnde private WLAN-Adresse). Die Home-Assistant-App ist die zuverlässigste Quelle für Anwesenheit |
| Noch keine Vorschläge | ARES braucht ein paar Tage normalen Alltag – siehe [Häufige Fragen](#häufige-fragen) |
| Etwas anderes | Ein [Issue](https://github.com/stefan190977/ares-smart-home/issues) aufmachen und die Diagnose-Datei anhängen (**⋮ → Diagnose herunterladen**) |

## Automatische Einrichtung

Beim Hinzufügen schaut sich ARES **alle Geräte in deinem Zuhause** an und ordnet sie selbst zu:

| ARES findet | Woran |
|---|---|
| 🌡 **Räume** | Ein Raum je Thermostat, benannt nach dem Bereich in Home Assistant |
| 🌡 **Raumfühler** | Temperaturfühler im selben Bereich (nicht der im Thermostat) |
| 🪟 **Fensterkontakte** / 🚪 **Türkontakte** | Geräteklasse (`window`, `door`, `opening`) und Name |
| 🎚 **Ventilstellung** | Prozent-Sensoren mit Ventil / Position / Heizbedarf im Namen |
| 🌤 **Außentemperatur** | Temperaturfühler mit Außen / Garten / Balkon / Wetterstation im Namen |
| 📅 **Feiertage** | Die Arbeitstag-Integration (Workday) |
| 🌲 **Holzkessel & Vorlauf** | Temperaturfühler mit Kessel / Holz / Ofen / Vorlauf im Namen |
| 💡 **Lichter** · 👤 **Personen** · 🔊 **Sprachdienst** | Alle Lichter und Licht-Schalter, alle Personen, der erste Sprachdienst |

Du siehst eine Zusammenfassung und übernimmst sie mit einem Klick – oder richtest alles selbst ein. Später nimmt **Konfigurieren → 🔍 Automatisch erkennen** neue Räume, Lichter und Personen dazu, ohne Eingerichtetes zu verändern.

> **Tipp:** Ordne deine Geräte in Home Assistant Bereichen (Räumen) zu. Dann erkennt ARES Räume und Fühler sofort richtig.

## Das fertige ARES-Dashboard

Ein komplettes Dashboard mit zwei Seiten – **ARES-Zentrale** und **Ereignisse & Wissen** – mit einer Zeile:

1. **Einstellungen → Dashboards → Dashboard hinzufügen → Neues Dashboard von Grund auf**, Name „ARES“
2. Öffnen → **✏️ Bearbeiten** → **⋮** → **Raw-Konfigurationseditor**
3. Alles ersetzen durch:

```yaml
strategy:
  type: custom:ares
  # optional:
  # hintergrund: /local/haus.jpg   # Hintergrundfoto aus deinem www-Ordner
  # stil: ha                        # Farben deines Themes
```

<p align="center">
  <img src="docs/bilder/seite-ereignisse-de.png" alt="Ereignisse & Wissen" width="100%">
</p>

Die Ereignisseite zeigt eine filterbare Zeitleiste (Heizung, Licht, Fenster, Holz, Anwesenheit, Freigaben), offene Vorschläge, das Gelernte je Raum, deine Komfort-Änderungen, den Holzkessel und alle freigegebenen Regeln.

## Die ARES-Karte

Die Karte wird **mit der Integration mitgeliefert**, keine weiteren HACS-Karten nötig. In jedem Dashboard: **Karte hinzufügen → „ARES Smart Home“**. Alles wird im grafischen Editor eingestellt, aufgeteilt in aufklappbare Bereiche.

<table>
  <tr>
    <td width="45%" valign="top"><img src="docs/bilder/karten-editor.png" alt="Karten-Editor"></td>
    <td width="55%" valign="top">

| Bereich | Einstellungen |
|---|---|
| ⚙️ **Allgemein** | Ansicht, Titel, Stil, Spalten, Akzentfarbe, Hintergrundfoto, kompakt, ohne Hintergrund |
| ▭ **Kopfzeile** | Logo, Zähler, Lernfortschritt-Ring, Wochenbericht, **beliebige eigene Werte** (Außentemperatur, PV, Strompreis …) |
| ✅ **Vorschläge** | Offene Vorschläge, Sicherheit, „Alle freigeben“, Verlauf |
| 🌡️ **Räume** | Alle oder ausgewählte Räume, Trend, Ventilbalken, Lernfortschritt, Fensterhinweis |
| 🔥 **Holz-Assistent** | Grenzen, Brenndauer, letzte Nachlegevorgänge |
| 🏠 **Licht & Anwesenheit** | Personenfotos, Heimkommzeiten, erstes Licht, freigegebene Regeln |

</td>
  </tr>
</table>

| Ansicht | Zeigt |
|---|---|
| `zentrale` | ARES-Zentrale – ganze Seite (siehe oben) |
| `ereignisse` | Ereignisse & Wissen – ganze Seite |
| `alles` | Alles in einer Karte |
| `vorschlaege` · `raeume` · `holz` · `licht` | Einzelne Bereiche, z. B. Vorschläge fürs Handy |

<table>
  <tr>
    <td width="62%"><img src="docs/bilder/karte-ha-design.png" alt="Karte im Home-Assistant-Design"></td>
    <td width="38%"><img src="docs/bilder/karte-vorschlaege-handy.png" alt="Vorschläge auf dem Handy"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Stil „Home-Assistant-Design“</b>: übernimmt die Farben deines Themes</sub></td>
    <td align="center"><sub><b>Nur Vorschläge</b>: ideal fürs Handy</sub></td>
  </tr>
</table>

<details>
<summary><b>Alle Kartenoptionen (YAML)</b></summary>

| Option | Standard | Bedeutung |
|---|---|---|
| `ansicht` | `alles` | `zentrale`, `ereignisse`, `alles`, `vorschlaege`, `raeume`, `holz`, `licht` |
| `titel` | ARES | Überschrift |
| `stil` | `champagner` | `champagner` (dunkel, gold) oder `ha` (Theme-Farben) |
| `spalten` | `auto` | `auto`, `1`, `2`, `3` |
| `akzent` | – | Akzentfarbe, z. B. `amber`, `teal` oder `#e3c98f` |
| `hintergrund` | – | Hintergrundfoto, z. B. `/local/haus.jpg` |
| `kompakt` / `transparent` | `false` | Weniger Abstand / ohne Hintergrund |
| `kopf`, `kopf_zahlen`, `fortschritt`, `bericht` | `true` | Kopfzeile, Zähler, Fortschrittsring, Wochenbericht |
| `extra` | `[]` | Eigene Entitäten als Werte in der Kopfzeile |
| `vorschlaege`, `sicherheit`, `alle_freigeben`, `verlauf` | `true` | Vorschläge, Sicherheit, „Alle freigeben“, Verlauf |
| `verlauf_anzahl` | `5` | Einträge im Verlauf |
| `raeume`, `trend`, `ventil`, `lernschritte`, `fenster` | `true` | Räume und ihre Details |
| `raum_auswahl` | `[]` | Nur diese Raumsensoren |
| `holz`, `holz_grenzen` | `true` | Holz-Assistent |
| `holz_verlauf` | `3` | Letzte Nachlegevorgänge |
| `anwesenheit`, `fotos`, `heimkommen`, `erstes_licht`, `licht_regeln` | `true` | Anwesenheit, Fotos, Heimkommzeiten, erstes Licht, Regeln |
| `ereignisse_pfad` / `zurueck_pfad` | `ereignisse` / `ares` | Verknüpfung zwischen Zentrale und Ereignisseite |

</details>

## Die ARES-Raumkarte

Eine kompakte Karte für **einen Raum** – ideal fürs Wandtablet. Sie wird mit ARES automatisch geladen, du musst keine Ressource anlegen.

```yaml
type: custom:ares-raum-card
entity: climate.ares_wohnzimmer
name: Wohnzimmer   # optional
```

Die Karte zeigt:
- die **Ist-Temperatur** (groß) und das **Soll** mit − / +
- 🪟 bei offenem Fenster, 💧 nur bei über 65 % Luftfeuchte
- eine Statuszeile: *Fenster offen · Boost läuft · aus · heizt – warm in X Min · ✓ warm*
- die **ARES-Zeile**: was ARES gerade macht und der nächste Wechsel
- Knöpfe **Auto · Manuell · Boost · Aus**

Tipp: Mehrere Raumkarten in eine `grid`-Karte mit 4 Spalten legen.

## Energie: Solar, Akku & Netz

<p align="center">
  <img src="docs/bilder/energie-tag-de.jpg" alt="ARES Energie – Tag" width="49%">
  <img src="docs/bilder/energie-nacht-de.jpg" alt="ARES Energie – Nacht" width="49%">
</p>

Hast du eine PV-Anlage, einen Balkonkraftwerk-Speicher oder einfach einen Stromzähler? Dann zeigt dir ARES auf einen Blick, **wer dein Haus gerade versorgt** – Sonne, Akku oder Netz – und erklärt es in einem Satz: *„Sonne 420 W + Netz 380 W versorgen das Haus“*.

**Einrichten:** Einstellungen → Geräte & Dienste → ARES Smart Home → Konfigurieren → **⚡ Energie**. Alles ist optional, nimm einfach die Sensoren, die du hast:

| Feld | Beispiel |
|---|---|
| Solarleistung (W) | Leistung der Module, auch mehrere |
| Wechselrichter ins Haus (W) | Was der Wechselrichter gerade liefert (Sonne + Akku) |
| Netz (W) | Shelly 3EM o. ä. am Hausanschluss: + Bezug, − Einspeisung |
| Akku-Ladestand, Lade- und Entladeleistung | Je Akku ein Sensor |
| Akku-Kapazität, Entladegrenze, max. Leistung | z. B. 6,1 kWh · 10 % · 800 W |
| Wechselrichter heute, Einspeisung heute (kWh) | Für „heute gespart“ |
| Strompreis | Alles inklusive, z. B. 0,32 €/kWh |
| Netzbezug zählt ab | Kleinere Werte sind Messrauschen (Standard 40 W) |

**Neue Sensoren:** `sensor.ares_smart_home_energiefluss` (Satz + alle Werte als Attribute), `…_hausverbrauch`, `…_akku_nutzbar`, `…_akku_reichweite` (Minuten, Attribut `text` z. B. „4 h 50 min“) und `…_ersparnis_heute` (€). Gibst du sie für Assist frei, beantwortet dein Sprachassistent Fragen wie *„Wie lange reicht der Akku noch?“*.

### Die Foto-Karte „ARES Energie“

```yaml
type: custom:ares-energy-card
```

Ein Hausfoto mit leuchtenden Leitungen in den Farben der Quelle – **gelb** Sonne, **grün** Akku, **rot** Netz (als Erdkabel über den Boden). Die Karte wechselt nach Sonnenstand automatisch zwischen **Tag-, Abend- und Nachtbild**. Der Akku-Ladestand ist grün (ab 40 %), gelb (ab 20 %) oder rot.

<details>
<summary>Eigenes Hausbild und alle Optionen</summary>

| Option | Standard | Bedeutung |
|---|---|---|
| `entity` | `sensor.ares_smart_home_energiefluss` | Energie-Sensor von ARES |
| `bilder` | mitgelieferte Bilder | `{tag: …, abend: …, nacht: …}` – eigene Bilder, z. B. `/local/mein-haus-tag.jpg` |
| `szenen` | passend zu den Bildern | Je Bild `punkt`, `kasten` und `linie` (Werte 0–1 im Bild) – für eigene Bilder |
| `fokus` | `0.75` | Welcher Bildteil bei schmaler Karte sichtbar bleibt (0 = links, 1 = rechts) |
| `rahmen` | `false` | `true` = Karte mit Rahmen, `false` = Foto läuft weich in den Hintergrund aus |
| `hoehe` | `480px` | Mindesthöhe |

Eigene Bilder: am besten 16:9, Schrägansicht von oben. Ein KI-Bild deines Hauses in drei Tageszeiten funktioniert sehr gut.

</details>

## Einstellungen der Integration

**Einstellungen → Geräte & Dienste → ARES Smart Home → Konfigurieren**

<p align="center">
  <img src="docs/bilder/einstellungen.png" alt="Einstellungsmenü" width="90%">
</p>

| Menü | Was du einstellst |
|---|---|
| **🔍 Automatisch erkennen** | Neu suchen nach Räumen, Lichtern und Personen |
| **Räume & Thermostate** | Je Raum: Thermostat, Fühler, Ventil, Fensterkontakt, Vorrang-Raum, Lernen an/aus |
| **Heizung & Komfort-Lernen** | Außentemperatur, Arbeitstag-Sensor, Komfort-Lernen, **Vorheizen** und Zieltemperatur, **Fenster-Erkennung** und Empfindlichkeit |
| **Wärmeerzeuger** | Holzvergaser, **Pufferspeicher**, **Wärmepumpe**, Gas-/Öl-/Pelletkessel oder keiner · Temperaturen · Läuft-Signal (Leistung oder an/aus) · Takt-Grenze |
| **⚡ Energie** | Solar, Wechselrichter, Netz, Akkus, Kapazität, Strompreis – für Energiefluss, Akku-Reichweite und Ersparnis |
| **Licht & Anwesenheit** | Personen und Lichter, Zeitfenster, Schwellen, feste Zeiten, Dunkelheit, **Urlaubsmodus** und **Anwesenheitssimulation** |
| **Allgemein, Sprache & Sicherheit** | **Sprache** (automatisch / Deutsch / English) · tiefste und höchste Temperatur, die ARES stellen darf · Notbremse |
| **Ansagen & Wochenbericht** | Sprachdienst und Lautsprecher, Ansagen, Ruhezeit, **Wochenbericht** |
| **Freigegebene Regeln** | Licht- und Vorheiz-Regeln ansehen und löschen |
| **Gelerntes zurücksetzen** | Einzelne Bereiche, Räume oder alles vergessen |

Jede Einstellung hat einen sinnvollen Standardwert. Du kannst ARES also auch einfach laufen lassen.

## Sicherheit

ARES ist so gebaut, dass es nichts tun kann, dem du nicht zugestimmt hast:

| | |
|---|---|
| ✋ **Erst Freigabe** | Nur freigegebene Regeln werden ausgeführt. Alles andere bleibt ein Vorschlag. |
| ⏸ **Pause-Schalter** | `switch.ares_smart_home_automatik` (auch als Knopf in der Zentrale) stoppt sofort alle Aktionen. ARES lernt und schlägt weiter vor. |
| 🌡 **Temperaturgrenzen** | ARES stellt nie tiefer oder höher als deine Grenzen (Standard 12–25 °C) und hält immer die Min/Max des Thermostats ein. |
| 🛑 **Notbremse** | Mehr als 30 Aktionen in 10 Minuten (einstellbar) → ARES pausiert sich selbst, protokolliert es und zeigt eine Meldung. |
| 🎯 **Ein Weg für alles** | Jede Schaltaktion läuft durch eine einzige geprüfte Funktion. |
| 🧠 **Lernt nur von Menschen** | Änderungen durch Automationen oder durch ARES selbst werden ignoriert. |
| 🔒 **Nur lokal** | Keine Cloud, kein Konto, keine Verbindungen nach außen, keine Telemetrie, keine fremden Python-Pakete. |
| ✅ **Automatisch geprüft** | Jede Änderung durchläuft Hassfest, HACS-Prüfung, Tests und den Sicherheits-Scan GitHub CodeQL. |

Sicherheitsproblem gefunden? Bitte vertraulich melden – siehe [SECURITY.md](SECURITY.md).

## Sprache

ARES spricht **Deutsch und Englisch**. Standardmäßig richtet es sich nach der Sprache von Home Assistant. Umstellen geht jederzeit:

- **Integration:** *Konfigurieren → Allgemein, Sprache & Sicherheit → Sprache* – für Vorschläge, Protokoll, Ansagen, Wochenbericht und die Karte.
- **Karte:** *Karte bearbeiten → Allgemein → Sprache* – nur für diese eine Karte.
- Die Einstellungsmenüs selbst folgen der Sprache in deinem Home-Assistant-**Profil**.

## Blueprints

Fertige Automationen, mit einem Klick importiert. Alle zweisprachig.

| Blueprint | Was er macht | Import |
|---|---|---|
| 📱 **Freigabe am Handy** | Jeder neue Vorschlag als Mitteilung mit **Freigeben** / **Ablehnen** | [![Import](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fstefan190977%2Fares-smart-home%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fares_smart_home%2Ffreigabe_am_handy.yaml) |
| 🪟 **Offenes Fenster melden** | Mitteilung, wenn ARES ein offenes Fenster erkennt, auf Wunsch Thermostat absenken | [![Import](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fstefan190977%2Fares-smart-home%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fares_smart_home%2Ffenster_offen.yaml) |
| 🔥 **Holz nachlegen melden** | Mitteilung (und auf Wunsch Sprachansage), wenn Holz nachgelegt werden muss, mit Ruhezeit | [![Import](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fstefan190977%2Fares-smart-home%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fares_smart_home%2Fholz_nachlegen.yaml) |
| ♨ **Warnungen der Anlage** | Wärmepumpe/Kessel taktet oder ARES-Notbremse | [![Import](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fstefan190977%2Fares-smart-home%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fares_smart_home%2Fanlage_warnung.yaml) |
| 📊 **Wochenbericht** | Die Sonntags-Zusammenfassung aufs Handy | [![Import](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fstefan190977%2Fares-smart-home%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fares_smart_home%2Fwochenbericht.yaml) |

Dafür braucht es die Home-Assistant-App auf dem Handy.

## Hardware & Leistung

**ARES läuft auf demselben Gerät wie Home Assistant. Du brauchst keinen zweiten Raspberry Pi, keinen Mini-PC und keine zusätzliche Hardware.**

ARES klingt nach KI, ist aber bewusst schlank gebaut: kein neuronales Netz, keine Cloud, kein zusätzliches Add-on. Es arbeitet mit einfacher Statistik (gleitende Mittelwerte, Trendlinien und Zählen von Mustern) – schnell und nachvollziehbar.

| | |
|---|---|
| **Mindestens** | Raspberry Pi 4 (2 GB) oder alles, worauf Home Assistant gut läuft |
| **Rechenzeit** | Unter 10 ms alle 2 Minuten, selbst mit 20 Räumen auf einem Pi 4 |
| **Arbeitsspeicher** | Höchstens wenige Megabyte |
| **Speicherplatz** | Wenige hundert Kilobyte Gelerntes (`.storage/ares_smart_home.*`) |
| **Schont die SD-Karte** | Speichert höchstens alle 10 Minuten und nur bei Änderungen |
| **Datenbank** | Liest einmal pro Stunde die 5-Minuten-Statistik (nur Holzkessel), nicht jeden Einzelwert. Große Attribute der ARES-Sensoren werden nicht in der Datenbank gespeichert |

Gemessen: Ein Raum-Lernschritt dauert 0,03 ms am Desktop (ca. 0,3 ms auf einem Pi 4), das Holzkessel-Lernen aus 10 Tagen Verlauf etwa 2 ms (ca. 20 ms auf einem Pi 4).

## Sensoren, Ereignisse & Dienste

| Sensor | Inhalt |
|---|---|
| `sensor.ares_smart_home_status` | Lernt / wartet auf Freigabe / Urlaub, Lernfortschritt, Gelerntes, Wochenbericht, Protokoll |
| `sensor.ares_smart_home_vorschlaege` | Offene Vorschläge (mit Sicherheit), Verlauf, Licht- und Vorheiz-Regeln |
| `sensor.ares_smart_home_raum_<raum>` | Minuten bis warm, gelernte Raten, Fortschritt, Fenster-Verdacht, Komfort-Details |
| `sensor.ares_smart_home_holz` | Holzkessel oder Pufferspeicher: Status, Restzeit, Grenzen |
| `sensor.ares_smart_home_erzeuger` | Wärmepumpe / Kessel: läuft, aus, taktet, Starts, Laufzeit |
| `switch.ares_smart_home_automatik` | Pause-Schalter – aus = ARES lernt und schlägt nur vor |
| `sensor.ares_smart_home_anwesenheit` | Wer ist zu Hause, Heimkommzeiten, erstes Licht |

| Ereignis | Wann |
|---|---|
| `ares_smart_home_vorschlag` | Neuer Vorschlag (`id`, `titel`, `text`, `sicherheit`) |
| `ares_smart_home_gelernt` | Vorschlag freigegeben |
| `ares_smart_home_fenster` | Offenes Fenster vermutet (`raum`, `name`, `climate`, `temperatur`) |
| `ares_smart_home_urlaub` | Urlaubsmodus an/aus |
| `ares_smart_home_wochenbericht` | Wochenbericht (`titel`, `text` und die Zahlen) |
| `ares_smart_home_takten` | Wärmepumpe/Kessel taktet (`text`, `starts_stunde`) |
| `ares_smart_home_schutz` | Notbremse ausgelöst (`text`) |

```yaml
action: ares_smart_home.freigabe          # freigeben oder ablehnen
data:
  id: "vorheizen|wohnzimmer|werktag"      # oder "alle"
  ok: true

action: ares_smart_home.regel_entfernen   # freigegebene Regel entfernen
data:
  art: vorheizen                          # ankunft | zeit | vorheizen
  schluessel: "wohnzimmer|werktag"
```

**Diagnose:** *Einstellungen → Geräte & Dienste → ARES Smart Home → ⋮ → Diagnose herunterladen* erstellt eine Datei für Fehlermeldungen. Namen, Personen und Texte werden dabei entfernt.

## Datenschutz

Alles bleibt **lokal in deinem Home Assistant**. ARES verschickt keine Daten, braucht kein Konto und nutzt keine Cloud. Die Lerndaten kommen aus deinem eigenen Recorder.

## Häufige Fragen

<details>
<summary><b>Brauche ich für ARES einen zweiten Raspberry Pi oder einen Mini-PC?</b></summary>

Nein. ARES ist eine Integration und läuft in Home Assistant auf demselben Gerät. Siehe [Hardware & Leistung](#hardware--leistung).
</details>

<details>
<summary><b>Wie lange dauert es, bis ARES etwas gelernt hat?</b></summary>

Aufheizraten sind nach ein bis zwei Heizzyklen sichtbar; ein Raum gilt nach etwa 150 Lernschritten als „gut bekannt“ (Fortschrittsring). Komfort-, Licht- und Vorheiz-Vorschläge kommen, sobald sich ein Muster wiederholt hat (Standard: an 3 Tagen bzw. bei 3 von 5 Heimkünften).
</details>

<details>
<summary><b>Schaltet ARES etwas ohne meine Zustimmung?</b></summary>

Nein. ARES führt nur Regeln aus, die du ausdrücklich freigegeben hast. Alles andere bleibt ein Vorschlag.
</details>

<details>
<summary><b>Was, wenn ich zu Hause bin, aber das Handy sagt „weg“?</b></summary>

Sobald jemand von Hand Licht oder Thermostat schaltet, weiß ARES, dass jemand da ist: Der Urlaubsmodus endet sofort.
</details>

<details>
<summary><b>Brauche ich einen Holzkessel oder Fensterkontakte?</b></summary>

Nein. ARES funktioniert mit jeder Heizung – Holz, Pufferspeicher, Wärmepumpe, Gas, Öl, Pellets oder Fernwärme – und erkennt offene Fenster auch ohne Kontakte.
</details>

<details>
<summary><b>Brauche ich einen Telegram-Bot oder sonst etwas?</b></summary>

Nein. Mitteilungen kommen über die Home-Assistant-App. Siehe [Was brauche ich?](#was-brauche-ich).
</details>

<details>
<summary><b>Kann ich das Gelernte löschen?</b></summary>

Ja, unter **Konfigurieren → Gelerntes zurücksetzen**, einzeln für Bereiche, Räume oder alles.
</details>

## Mitmachen

Fehler und Ideen gern als [Issue](https://github.com/stefan190977/ares-smart-home/issues), Pull Requests ebenso – siehe [CONTRIBUTING.md](CONTRIBUTING.md). Lizenz: [MIT](LICENSE).

<p align="center">
  <img src="docs/bilder/logo.png" width="72" alt=""><br>
  <sub>ARES Smart Home · lernt mit, fragt zuerst</sub>
</p>
