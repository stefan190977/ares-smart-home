/* ARES Smart Home – eigene Seite in der Seitenleiste, aufgebaut wie die Vorlage „ARES Smart Home 2.0“.
 * Einrichten (Schritt 1–4) · Heiztabelle · Anlage · Gelernt · Übersicht · Licht · Ereignisse
 */
(() => {
const BASIS = "/ares_smart_home";
const G = "#e3c98f", BG = "#0f0d12", K1 = "#1a171e", K2 = "#14120f", K3 = "#1f1b23", LI = "#3a3228", TX = "#f3ecdf", MU = "#b3a891", MU2 = "#8f8676", HE = "#c9bfab";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const F = (v, d = 1) => (v == null || v === "" || isNaN(v)) ? "–" : Number(v).toLocaleString("de-AT", { minimumFractionDigits: d, maximumFractionDigits: d });
const kopie = (o) => JSON.parse(JSON.stringify(o ?? {}));
const slug = (n) => String(n).toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "raum";
const farbe = (v) => isNaN(v) ? TX : v >= 45 ? "#ffb08a" : v >= 30 ? "#ffd39a" : v < 15 ? "#9cc4ff" : TX;

const GRUPPEN = [
  ["setup", "Einrichten", [["einrichten", "Übersicht"], ["e1", "Wärmequelle"], ["e4", "Licht"], ["e5", "Solar"], ["e6", "Benachrichtigungen"]]],
  ["heizung", "Heizung", [["raeume", "Räume"], ["heiztabelle", "Heizzeiten"], ["anlage", "Wärmequelle & Anlage"], ["test", "Testmodus"]]],
  ["licht", "Licht", [["licht", "Licht"]]],
  ["pv", "PV", [["solar", "Solar"]]],
  ["strom", "Strom", [["strom", "Strompreis"]]],
  ["haus", "Haus", [["haus", "Einstellungen"], ["ansagen", "Ansagen"]]],
  ["ares", "ARES", [["uebersicht", "Heute"], ["gelernt", "Gelernt"], ["woche", "Verlauf"], ["probleme", "Läuft alles?"]]],
];
const REITER = GRUPPEN.flatMap(([, , l]) => l);
const GRUPPE_VON = Object.fromEntries(GRUPPEN.flatMap(([g, , l]) => l.map(([k]) => [k, g])));
const ARTEN = [
  { id: "holz", wert: "holz", name: "Holzvergaser + Puffer", kurz: "Holz", text: "Kessel, Puffer, Abgas. ARES rechnet aus, wie voll der Puffer ist und wann du nachlegen musst.",
    rollen: ["Kessel", "Vorlauf", "Puffer oben", "Puffer Mitte", "Puffer unten", "Außen"],
    extra: ["Puffer (weitere Schicht)", "Abgas", "Kessel-Rücklauf", "Laddomat", "Heizkreis-Rücklauf", "Warmwasser", "Weitere"],
    felder: [["puffer_liter", "Puffergröße", "Liter"], ["puffer_min", "Puffer reicht nicht mehr unter", "°C"],
      ["ladepumpe_ab", "Ladepumpe ein ab Kessel", "°C"], ["ladepumpe_hysterese", "Ladepumpe aus darunter", "°C"],
      ["abgas_mangel", "Holz aus, wenn Abgas unter", "°C"], ["abgas_mangel_min", "… länger als", "min"]],
    hilfe: { fuehler: "Kessel, Vorlauf, Puffer oben/Mitte/unten (beliebig viele Schichten), Abgas, Kessel-Rücklauf, Laddomat, Heizkreis-Rücklauf, Warmwasser, Außen – und alles Weitere.",
      lernt: ["Wie voll der Puffer ist (in % oder kWh) und wie lange die Wärme reicht", "Wann du nachlegen musst – als Uhrzeit", "Wie lange ein Abbrand dauert und wie viel er in den Puffer bringt (Abgas zeigt Anfang und Ende)", "Wie viel Wärme das Haus bei welcher Außentemperatur braucht", "Ob der Laddomat richtig lädt (Rücklauf zu kalt?)", "Überhitzungsschutz: zu heißer Kessel → alle Heizkörper auf"],
      einstellung: "Puffergröße in Litern und ab welcher Temperatur es für die Heizkörper nicht mehr reicht. Ohne Literangabe rechnet ARES in Prozent. Aus dem Servicemenü deines Kesselreglers: Einschalttemperatur der Kreislauf-/Ladepumpe (z. B. P 30) und ihre Hysterese (Ph 2), Abgastemperatur bei Brennstoffmangel (z. B. c 90) und die Messdauer (Fb 30) – dann erkennt ARES Abbrand-Ende und Ladepumpe genau wie dein Regler." } },
  { id: "wp", wert: "waermepumpe", name: "Wärmepumpe", kurz: "Wärmepumpe", text: "Vorlauf, Außen, Strom. ARES heizt bevorzugt bei Sonnenstrom oder günstigem Strom.",
    rollen: ["Vorlauf", "Außen", "Läuft / Leistung"],
    extra: ["Rücklauf", "Strom heute", "Wärmemenge heute", "Abtauen", "Warmwasser", "Puffer (weitere Schicht)", "Weitere"],
    felder: [["wp_leistung_kw", "Heizleistung", "kW"]],
    hilfe: { fuehler: "Vorlauf, Rücklauf, Außen, Stromverbrauch (W oder kWh), Wärmemenge, Kompressor an/aus, Abtauen, Warmwasser, Puffer – und alles Weitere.",
      lernt: ["Wie effizient sie läuft (COP: Wärme pro kWh Strom, je nach Außentemperatur)", "Ob sie taktet (zu oft kurz an und aus)", "Wann Heizen am günstigsten ist – Sonnenstrom oder billiger Strompreis", "Ob die Heizkurve passt („Vorlauf könnte 2° niedriger sein“)", "Wie oft sie abtaut"],
      einstellung: "Die Heizleistung in kW (steht auf dem Typenschild). Für Strompreis-Heizen siehe Strom." } },
  { id: "gas", wert: "kessel", brennstoff: "gas", name: "Gasheizung", kurz: "Gas", text: "Gastherme oder Brennwertkessel: Vorlauf, Rücklauf, Brenner. ARES verhindert Takten und spart Gas.",
    rollen: ["Vorlauf", "Brenner", "Außen"],
    extra: ["Rücklauf", "Modulation", "Abgas", "Gaszähler", "Warmwasser", "Wasserdruck", "Weitere"],
    felder: [["gaspreis", "Gaspreis", "€/kWh"]],
    hilfe: { fuehler: "Vorlauf, Rücklauf, Außen, Brenner an/aus oder Modulation in %, Abgas, Gaszähler (m³ oder kWh), Warmwasser, Wasserdruck – und alles Weitere.",
      lernt: ["Gasverbrauch pro Tag je nach Außentemperatur – und was er kostet", "Ob die Therme taktet", "Brennwert: ob der Rücklauf kalt genug ist (unter ca. 55 °C), sonst Vorschlag für eine niedrigere Heizkurve", "Wasserdruck fällt langsam → Wasser nachfüllen"],
      einstellung: "Der Gaspreis pro kWh – für die Kosten." } },
  { id: "oel", wert: "kessel", brennstoff: "oel", name: "Ölheizung", kurz: "Öl", text: "Vorlauf, Brenner, Öltank. ARES sagt dir, wie lange das Öl noch reicht.",
    rollen: ["Vorlauf", "Brenner", "Außen"],
    extra: ["Rücklauf", "Abgas", "Öltank", "Warmwasser", "Weitere"],
    felder: [["oeltank_liter", "Tankgröße", "Liter"], ["oelpreis", "Ölpreis", "€/Liter"]],
    hilfe: { fuehler: "Vorlauf, Rücklauf, Außen, Brenner an/aus, Abgas, Öltank-Füllstand (Liter oder %), Warmwasser – und alles Weitere.",
      lernt: ["Ölverbrauch pro Tag je nach Außentemperatur", "„Öl reicht noch bis ca. …“ – rechtzeitig nachbestellen", "Brennerstarts und Laufzeit, Warnung beim Takten", "Ob Heizkurve und Nachtabsenkung passen", "Abgas: ob der Wirkungsgrad schlechter wird (Service fällig?)"],
      einstellung: "Tankgröße in Litern und Ölpreis – für Reichweite und Kosten." } },
  { id: "keine", wert: "keiner", name: "Nur Thermostate", kurz: "Keine", text: "Keine Kesseldaten (z. B. Wohnung). ARES regelt nur die Räume.", rollen: ["Außen"], extra: ["Weitere"], felder: [],
    hilfe: { fuehler: "Nur die Außentemperatur (optional) – den Rest machen die Thermostate in den Räumen.",
      lernt: ["Wie schnell jeder Raum warm wird und auskühlt", "Wann eine Heizzeit früher starten muss, damit es pünktlich warm ist", "Deine Handänderungen als Vorschlag für die Heiztabelle"],
      einstellung: "Keine – einfach weiter zu den Räumen." } },
];
const ROLLE_KEY = { "Kessel": "boiler_sensor", "Vorlauf": "flow_sensor", "Puffer oben": "puffer_oben_sensor", "Puffer Mitte": "puffer_mitte_sensor",
  "Puffer unten": "puffer_unten_sensor", "Außen": "outdoor_sensor", "Läuft / Leistung": "erzeuger_laeuft", "Brenner": "erzeuger_laeuft" };
const NICHT_TEMP = /Läuft|Brenner|Strom|Wärmemenge|Abtauen|Modulation|Gaszähler|Wasserdruck|Öltank/;
const HILFE = {
  einrichten: ["Einrichten – Übersicht", "Hier richtest du ARES ein: Heizung, Räume, Licht, Solar und Benachrichtigungen. Jede Kachel zeigt, was schon eingestellt ist (✓).",
    ["Tippe eine Kachel an, um diesen Bereich zu ändern.", "„Der Reihe nach einrichten“ führt dich durch alle 6 Schritte.", "„Geräte automatisch finden“ sucht Thermostate, Fühler und Fenster selbst."],
    "Nichts davon schaltet sofort etwas – ARES fragt immer erst, und mit dem Testmodus kannst du alles gefahrlos ausprobieren."],
  e1: ["Wärmequelle", "Womit du heizt und welche Fühler deine Anlage hat. Daraus rechnet ARES, wie viel Wärme da ist.",
    ["Heizungsart antippen – das „?“ in jeder Kachel erklärt, was ARES damit kann.", "Für jeden Fühler die Rolle wählen (Kessel, Puffer, Abgas …) und den Sensor dazu.", "„+ Fühler hinzufügen“ – beliebig viele, auch „Weitere“."],
    "Fühler mit „Weitere“ beobachtet ARES selbst und meldet, wenn einer ungewöhnliche Werte zeigt."],
  e2: ["Räume & Fühler", "Jeder Raum mit seinen Thermostaten, Temperaturfühlern und Fenstern.",
    ["Raum oben antippen, um ihn zu bearbeiten – Name antippen zum Umbenennen.", "„ARES regelt diesen Raum“: ARES stellt die Thermostate selbst nach der Heiztabelle. Aus: ARES beobachtet nur.", "Mehrere Fühler: Mittelwert, Minimum oder Maximum wählen.", "„Geräte automatisch finden“ sucht alles neu – deine Einstellungen bleiben."],
    "Erst mit Testmodus einschalten – dann rechnet ARES nur mit, ohne zu schalten."],
  e3: ["Heizzeiten", "Die Heiztabelle für die Räume, die ARES selbst regelt.", ["Siehe „Heiztabelle“ – hier ist sie direkt in der Einrichtung."], "Ohne „ARES regelt“ bleibt diese Seite leer."],
  e4: ["Licht & Personen", "Welche Lampen und Schalter ARES beobachten soll und wer im Haus wohnt.",
    ["Häkchen setzen oder per Raum „alle“ antippen.", "„Auch andere Schalter zeigen“ für Steckdosen mit Lampe.", "Personen anhaken – für „Licht an beim Heimkommen“."],
    "ARES schaltet nie ein Licht ohne dein OK – es merkt sich nur und fragt dann."],
  e5: ["Solar & Akku", "Welche Sensoren deine Solaranlage, deinen Akku und den Netzzähler messen.",
    ["Die wahrscheinlichsten Sensoren sind schon angehakt – prüfen und anpassen.", "Akku-Größe und Strompreis eintragen, dann rechnet ARES Reichweite und Ersparnis."],
    "Keine Solaranlage? „Keine Solaranlage“ und „Weiter“."],
  e6: ["Benachrichtigungen", "Wie und wann ARES Bescheid sagt.",
    ["Lautsprecher für Ansagen wählen.", "„Nachricht ans Handy“: z. B. dein iPhone.", "Ruhezeit: dann bleibt ARES still."],
    "Batterie-Grenzen stellst du unter ARES → Läuft alles? ein."],
  raeume: ["Räume", "Alles zu einem Raum auf einer Seite: was ARES gerade macht, seine Vorschläge, Heizzeiten, Regelung und Geräte.",
    ["Links den Raum wählen.", "Oben umschalten: Beobachten, Testen oder ARES regelt – und Automatik, Heizen, Aus oder Boost.", "Vorschläge annehmen, abwarten oder ablehnen.", "Regelung: wonach geregelt wird und wie viel über/unter Soll.", "Geräte: Thermostate, Fühler und Fenster hinzufügen oder entfernen."],
    "Alles hier speichert sich sofort."],
  heiztabelle: ["Heiztabelle", "Für jeden Raum, den ARES regelt: Wochenprogramme und Heizzeiten.",
    ["Links den Raum wählen, oben das Programm (bis zu 8).", "Tag antippen, dann Heizzeiten mit −/+ ändern oder „+ Heizzeit“ (bis zu 8 pro Tag).", "„Übrige Zeit“ = Temperatur außerhalb der Heizzeiten. „wie am Vortag“ übernimmt den Tag davor.", "„Nur heute“ für eine Ausnahme bis zu einer Uhrzeit."],
    "Änderungen speichern sich sofort – du musst nichts bestätigen."],
  anlage: ["Anlage", "Was deine Wärmequelle gerade macht – mit allen eingetragenen Fühlern – und was ARES dazu fragt.",
    ["Vorschläge rechts mit „Übernehmen“ oder „Nein danke“ entscheiden.", "Heizungsart oder Fühler ändern: oben auf die Art tippen."],
    "Fehlende Fühler werden einfach ausgeblendet."],
  test: ["Testmodus", "ARES rechnet für alle Räume mit „ARES regelt“ mit, schaltet aber nichts. Du siehst, was es gemacht hätte.",
    ["„Testmodus starten“ – 7 Tage sind ein guter Zeitraum.", "Die Tabelle zeigt: was wirklich eingestellt ist – und was ARES anders gemacht hätte.", "„Jetzt scharf schalten“, wenn alles passt."],
    "Deine CCU und dein bisheriges System laufen im Testmodus ganz normal weiter."],
  licht: ["Licht", "Deine Lichter, was ARES bemerkt hat und welche Regeln schon laufen.",
    ["Licht antippen schaltet es um.", "Vorschläge mit „Übernehmen“ oder „Nein“ entscheiden.", "Rechts: Regeln ein/aus und deine Szenen."],
    "„Freigegebene Regeln ausführen“ muss an sein, damit übernommene Regeln auch schalten."],
  solar: ["Solar", "Was die Sonne bringt, wohin der Strom geht und wie lange der Akku reicht.",
    ["„Sensoren ändern“ zum Anpassen, „Automatisch suchen“ findet sie neu.", "Akku-Größe eintragen für die Reichweite."],
    "Grün „Überschuss“ = guter Zeitpunkt für Waschmaschine & Co."],
  strom: ["Strompreis", "Bei günstigem Strom heizt ARES etwas vor, bei teurem etwas weniger – vor allem für Wärmepumpen.",
    ["Oben „An“ einschalten und eine Preisquelle wählen (Tibber, Nordpool, EPEX …).", "Mit −/+ festlegen, wie weit ARES höchstens vor- oder zurückheizt."],
    "Es wird nie kälter als dein Soll minus der eingestellten Grenze."],
  uebersicht: ["Heute", "Was heute los ist: draußen, wer zu Hause ist, wie viel Wärme da ist, und was ARES heute plant.",
    ["„Nur heute anders“: Raum, Temperatur und bis wann – danach läuft das Programm normal.", "„Boost alle“ heizt alle geregelten Räume kurz voll.", "„Ferien“ schaltet die Ferien-Programme ein."],
    "Rot bei „Achtung“ = etwas braucht dich (Fenster offen, Holz nachlegen …)."],
  gelernt: ["Gelernt", "Alles, was ARES gelernt hat – offen, übernommen, abgelehnt – und was es über dein Haus weiß.",
    ["„Übernehmen“ oder „Nein danke“ bei neuen Vorschlägen.", "„Rückgängig“ nimmt etwas Übernommenes zurück.", "„Doch übernehmen“ holt Abgelehntes zurück.", "Links unten: wie ARES lernen soll."],
    "Nichts wird ohne dein OK geändert."],
  lernt: ["Lernt noch", "Wie weit ARES mit dem Lernen ist: pro Raum, bei deinen Handänderungen, beim Holzkessel und beim Licht.",
    ["Einfach anschauen – hier musst du nichts tun."], "Ist ein Balken voll, fragt ARES unter „Gelernt“, ob es das Wissen übernehmen soll."],
  woche: ["Deine Woche", "Die letzten 7 Tage: Abbrände, wie genau geregelt wurde, Fenster offen, Heizstunden pro Raum.",
    ["Mit ‹ › zu früheren Wochen blättern.", "Unten: Wochenbericht ans Handy ein/aus."], "Die Zahlen kommen aus dem Verlauf von Home Assistant."],
  probleme: ["Läuft alles?", "ARES prüft rund um die Uhr Thermostate, Fühler, Fenster, Heizraum und alle Batterien im Haus.",
    ["Bei einem Hinweis „Erledigt“ oder „Erinnern in 1 Woche“.", "Batterien: ab wann ARES warnt, ab wann es wichtig ist, und wohin die Nachricht geht."],
    "Hausakkus (Solar) und Handys zählen nicht als Batterie."],
  haus: ["Haus – Einstellungen", "Deine Haus-Einstellungen an einem Ort: Ansagezeiten, Lüften, Warnungen, Kamera und mehr. Es sind dieselben Schalter und Werte wie auf deinem Tablet – änderst du hier etwas, gilt es dort sofort auch.",
    ["Oben die Rubrik wählen.", "Schalter: an/aus · Zahlen: mit − und + · Uhrzeiten: antippen und Zeit wählen.", "„Anpassen“: Rubriken und Einstellungen hinzufügen, umbenennen oder entfernen."], "Jede Home-Assistant-Automation, jeder Helfer (Zahl, Schalter, Uhrzeit, Auswahl) und jedes Skript lässt sich hier einhängen."],
  ansagen: ["Ansagen", "Alles zu Ansagen auf einer Seite: Sprechzeit, Morgenansage, Fenster, Wetter, Warnungen – und was zuletzt angesagt wurde. Dieselben Schalter wie am Tablet.", ["Uhrzeiten antippen und ändern.", "Glocke an = dieses Fenster wird angesagt.", "„Anpassen“: Einstellungen hinzufügen oder entfernen."], "Gibt es in Haus-Einstellungen eine Rubrik mit „Ansage“ im Namen, erscheint sie hier statt dort."],
  ereignisse: ["Ereignisse", "Alles, was ARES bemerkt und getan hat – die letzten 150 Einträge.", ["Links nach Art filtern."], "Hilfreich, wenn du wissen willst, warum etwas passiert ist."],
  teilen: ["Teilen", "Ein Wochenprogramm als Code weitergeben oder eines übernehmen.",
    ["Programm wählen, „Code kopieren“ und weitergeben.", "Code einfügen, Raum wählen, „Als neues Programm übernehmen“."], "Raumnamen und Geräte werden nicht mitgeschickt."],
};
const SCHRITTE = ["Wärmequelle", "Räume", "Heizzeiten", "Licht", "Solar", "Benachrichtigungen"];
// Räume und Heizzeiten liegen unter „Heizung“ – in der Einrichtung nur noch diese Schritte
const SICHTBAR_ALLE = [1, 4, 5, 6];
// Licht, PV und Strom sind in ARES 2.0 ausgeblendet (Vorschau) – über eine Option wieder einblendbar
const EXTRA_GRUPPEN = ["licht", "pv", "strom"], EXTRA_REITER = ["licht", "solar", "strom", "e4", "e5"];
// zusammengelegte Reiter: alte Namen führen auf die neue Seite
const ALT_REITER = { e2: "raeume", e3: "heiztabelle", lernt: "gelernt", ereignisse: "woche", teilen: "probleme" };
const ICON = {
  zeit: "M12 6v6l4 2M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18", temp: "M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0",
  holz: "M12 3c3 4 5 6 5 10a5 5 0 0 1-10 0c0-2 1-4 2-5c0 2 1 3 2 3c0-3 0-5 1-8", x: "M6 6l12 12M18 6L6 18", ok: "M5 12l5 5L20 7",
  licht: "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3",
};
const QUELLE_ICON = { heizung: "temp", komfort: "zeit", vorheizen: "zeit", holz: "holz", licht: "licht", zeit: "licht" };

let geladen = null;
const laden = () => geladen || (geladen = Promise.all(["ares-heizplan-card"].map((d) =>
  customElements.get(d) ? null : import(`${BASIS}/${d}.js`).catch(() => null))));

class AresPanel extends HTMLElement {
  constructor() {
    super();
    const h = ALT_REITER[(location.hash || "").slice(1)] || (location.hash || "").slice(1);
    this.reiter = REITER.some(([k]) => k === h) ? h : null;
    if (/^e\d$/.test(this.reiter || "")) this.schritt = +this.reiter[1];
    this.schritt = 1; this.raumIdx = 0; this.gTab = 0; this.gFilter = "Alle"; this.zusatz = {};
    // Werte, die Home Assistant schon vor dem Laden gesetzt hat, an die richtigen Stellen geben
    const frueh = {};
    for (const k of ["narrow", "panel", "hass"]) if (Object.prototype.hasOwnProperty.call(this, k)) { frueh[k] = this[k]; delete this[k]; }
    queueMicrotask(() => { for (const k of ["narrow", "panel", "hass"]) if (k in frueh) this[k] = frueh[k]; });
    if (!document.querySelector("link[data-ares-font]")) {
      const l = document.createElement("link"); l.rel = "stylesheet"; l.dataset.aresFont = "1";
      l.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;700&display=swap";
      document.head.appendChild(l);
    }
  }
  set narrow(v) { this._narrow = v; const m = this.shadowRoot?.querySelector("ha-menu-button"); if (m) m.narrow = v; }
  set panel(p) { this._panel = p; }
  set hass(h) {
    const erst = !this._h; this._h = h;
    if (erst) { this.attachShadow({ mode: "open" }); laden().then(() => this._seite()); this._laden().then(() => this.render()); this.render(); return; }
    const m = this.shadowRoot.querySelector("ha-menu-button"); if (m) m.hass = h;
    if (this._karte) this._karte.hass = h;
    if (this.reiter === "solar" && this.d && !this._tippt && !this._sSetup) {
      const f = h.states["sensor.ares_smart_home_energiefluss"]; const sig = f ? f.last_updated : "";
      if (sig !== this._fsig) { this._fsig = sig; this._seite(); }
    }
    if (["haus", "ansagen"].includes(this.reiter) && this.d && !this._tippt && !this._hsEdit) {
      const sig = (this.reiter === "ansagen" ? h.states["sensor.ares_ansagen"]?.last_updated : "") + (this.d.optionen.einstellungen_seiten || []).flatMap((r) => (r.zeilen || []).flatMap((z) => [z.e, ...(z.items || []).flatMap((x) => [x[0], x[2]])])).map((e) => e && (h.states[e]?.state + (h.states[e]?.attributes.friendly_name || ""))).join();
      if (sig !== this._hsig) { this._hsig = sig; this._seite(); }
    }
    if (this.reiter === "licht" && this.d && !this._tippt) {
      const sig = (this.d.optionen.lights || []).map((e) => h.states[e]?.state + (h.states[e]?.attributes.brightness ?? "")).join();
      if (sig !== this._lsig) { this._lsig = sig; this._seite(); }
    }
    if (this.reiter === "raeume" && this.d && this.entwurf && !this._tippt && !(this.zusatz && Object.keys(this.zusatz).length)) {
      const sig = this._raumSig(); if (sig !== this._sig) { this._sig = sig; this._seite(); }
    }
    const jetzt = Date.now();
    if (jetzt - (this._zuletzt || 0) > 15000 && !this._tippt && ["anlage", "gelernt", "uebersicht", "licht", "ereignisse", "woche", "probleme", "test", "raeume"].includes(this.reiter) || (this.reiter === "solar" && !this._sSetup && this.d?.optionen && !this._tippt)) {
      this._zuletzt = jetzt; this._laden().then(() => { if (!this._tippt) this._seite(); });
    }
  }
  async _laden() {
    try { this.d = await this._h.callWS({ type: "ares_smart_home/daten" }); this.fehler = null; }
    catch (e) { this.fehler = e.message || String(e); }
    this._zuletzt = Date.now();
    if (!this.entwurf && this.d) this._entwurfNeu();
    this._startseite();
  }
  _startseite() { if (!this.reiter) this.reiter = (this.d?.optionen?.rooms || []).length ? "uebersicht" : "einrichten"; }
  _entwurfNeu() { this.entwurf = kopie(this.d.optionen); this.entwurf.rooms = this.entwurf.rooms || []; this._fRows = null; this._geaendert = false; }
  async _speichern(teil) {
    this._msg = null;
    try {
      await this._h.callWS({ type: "ares_smart_home/optionen", optionen: teil });
      Object.assign(this.d.optionen, kopie(teil)); this._geaendert = false; this._msg = ["ok", "Gespeichert ✓"]; return true;
    } catch (e) { this._msg = ["err", "Konnte nicht speichern: " + (e.message || e)]; this._seite(); return false; }
  }
  async _entscheiden(vorschlag, aktion) {
    this._msg = null;
    try { await this._h.callWS({ type: "ares_smart_home/entscheiden", vorschlag, aktion }); } catch (e) { this._msg = ["err", e.message || String(e)]; }
    await this._laden(); this.render();
  }

  /* ------------------------------------------------------------------ Rahmen */
  render() {
    const r = this.shadowRoot;
    r.innerHTML = `<style>
      :host{display:block;min-height:100%;background:${BG};color:${TX};font-family:Inter,sans-serif}
      button{font-family:inherit;cursor:pointer}
      .top{position:sticky;top:0;z-index:3;background:rgba(15,13,18,.96);border-bottom:1px solid ${LI};display:flex;align-items:center;gap:14px;padding:10px 20px;flex-wrap:wrap}
      ha-menu-button{color:${TX};margin-left:-12px}
      .logo{width:40px;height:40px;border-radius:12px;background:#2a2318;border:1px solid ${G};display:flex;align-items:center;justify-content:center;font-family:'Space Grotesk';font-weight:700;color:${G};font-size:18px;flex:none}
      .name{font-family:'Space Grotesk';font-weight:700;font-size:19px;margin-right:auto}
      .name small{display:block;font-family:Inter;font-weight:400;font-size:12px;color:${MU}}
      .tabs{display:flex;gap:6px;flex-wrap:wrap}
      .tab{min-height:40px;border-radius:999px;padding:6px 18px;font-size:15px;font-weight:600;background:${K3};color:${HE};border:1px solid ${LI}}
      .tab.on{background:${G};color:#1a1408;border-color:${G}}
      .unter{position:sticky;top:61px;z-index:2;display:flex;gap:4px;flex-wrap:wrap;padding:8px 20px 0;background:rgba(15,13,18,.96);border-bottom:1px solid ${LI}}
      .utab{background:none;border:0;border-bottom:2px solid transparent;color:${MU};font-size:14px;font-weight:600;padding:10px 12px;min-height:44px}
      .utab.on{color:${G};border-bottom-color:${G}}
      .utab .zahl{background:#c0563a;color:#fff;border-radius:999px;padding:1px 7px;font-size:12px;margin-left:6px}
      .tab .zahl{background:#c0563a;color:#fff;border-radius:999px;padding:1px 7px;font-size:12px;margin-left:6px}
      .seite{padding:28px 32px;box-sizing:border-box;display:flex;flex-direction:column;align-items:center}
      .karte{background:${K1};border:1px solid ${LI};border-radius:20px;box-sizing:border-box;display:flex;flex-direction:column}
      .box{background:${K2};border:1px solid ${LI};border-radius:14px;padding:14px 16px;box-sizing:border-box}
      .cap{font-size:12px;letter-spacing:1.5px;color:${G};font-weight:600;text-transform:uppercase}
      h1,h2{margin:0;font-family:'Space Grotesk';font-weight:700}
      .gold{background:${G};color:#1a1408;border:0;border-radius:12px;padding:14px 28px;font-size:15px;font-weight:700;min-height:48px}
      .gold.k{border-radius:10px;padding:10px 18px;font-size:14px;min-height:44px}
      .leise{background:transparent;color:${HE};border:1px solid ${LI};border-radius:12px;padding:12px 22px;font-size:15px;min-height:48px}
      .leise.k{border-radius:10px;padding:10px 16px;font-size:14px;min-height:44px}
      .leise.g{color:${G};border-color:#5a4e3c;font-weight:600}
      .add{min-height:44px;border-radius:10px;border:1px dashed #5a4e3c;background:transparent;color:${G};font-size:14px;font-weight:600}
      .x{width:44px;height:44px;border-radius:10px;border:1px solid ${LI};background:transparent;color:${MU};font-size:18px;flex:none}
      .pill{min-height:40px;border-radius:999px;padding:6px 14px;font-size:13px;font-weight:600;background:${K3};color:${HE};border:1px solid ${LI}}
      .pill.on{background:${G};color:#1a1408;border-color:${G}}
      select,input[type=text],input[type=time]{background:${K3};color:${TX};border:1px solid ${LI};border-radius:8px;padding:0 10px;height:44px;font-size:13px;font-family:inherit;box-sizing:border-box}
      select.rolle{width:140px;background:#2a2318;color:${G};border-color:#5a4e3c;font-weight:600;flex:none}
      .msg{border-radius:10px;padding:10px 14px;font-size:14px}.msg.ok{background:#18241b;color:#9fe0a8}.msg.err{background:#2a1a18;color:#e59a8c}
      .leer{color:${MU2};font-size:15px;padding:24px;text-align:center}
      label.sw{display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:14px;min-height:40px}
      label.sw input{width:22px;height:22px;accent-color:${G};flex:none}
      .zeile{display:flex;align-items:center;gap:10px;background:${K3};border:1px solid ${LI};border-radius:10px;padding:8px 8px 8px 12px}
      .badge{font-size:12px;color:#9fe0a8;background:#18241b;border-radius:6px;padding:4px 8px;white-space:nowrap}
      .typ{font-size:11px;color:#1a1408;border-radius:6px;padding:3px 7px;font-weight:700;width:76px;text-align:center;flex:none}
      @media (max-width:900px){.seite{padding:16px}.zwei,.drei{grid-template-columns:1fr!important}.vier{grid-template-columns:repeat(2,minmax(0,1fr))!important}.gl{flex-direction:column}.gl>div:first-child{width:auto!important}}
    </style>
    <div class="top"><ha-menu-button></ha-menu-button><div class="logo">A</div>
      <div class="name">ARES Smart Home<small>lernt dein Zuhause kennen · fragt immer zuerst</small></div>
      <div class="tabs">${this._gruppen().map(([g, n, l]) => `<button class="tab ${g === GRUPPE_VON[this.reiter] ? "on" : ""}" data-g="${g}">${n}${g === "ares" && this._offenAktiv().length ? `<span class="zahl">${this._offenAktiv().length}</span>` : ""}</button>`).join("")}</div></div>
    <div class="unter">${(this._gruppen().find(([g]) => g === GRUPPE_VON[this.reiter]) || this._gruppen()[0])[2].map(([k, n]) => `<button class="utab ${k === this.reiter ? "on" : ""}" data-r="${k}">${n}${k === "gelernt" && this._offenAktiv().length ? `<span class="zahl">${this._offenAktiv().length}</span>` : ""}</button>`).join("")}</div>
    <div class="seite" id="seite"></div>`;
    const m = r.querySelector("ha-menu-button"); m.hass = this._h; m.narrow = this._narrow;
    r.querySelectorAll("[data-g]").forEach((b) => b.onclick = () => {
      const g = this._gruppen().find(([x]) => x === b.dataset.g); if (GRUPPE_VON[this.reiter] === g[0]) return;
      this.reiter = (this._letzter || {})[g[0]] || g[2][0][0]; this._wechsel();
    });
    r.querySelectorAll("[data-r]").forEach((b) => b.onclick = () => { this.reiter = b.dataset.r; this._wechsel(); });
    this._seite();
  }
  _wechsel() {
    if (ALT_REITER[this.reiter]) this.reiter = ALT_REITER[this.reiter];
    if (this.d && !this._extras() && EXTRA_REITER.includes(this.reiter)) this.reiter = "einrichten";
    (this._letzter = this._letzter || {})[GRUPPE_VON[this.reiter]] = this.reiter;
    if (/^e\d$/.test(this.reiter)) {
      this.schritt = +this.reiter[1]; this._finden = null;
      if (this.reiter === "e4") { this._lWahl = null; this._pWahl = null; }
      if (this.reiter === "e5") this._solWahl = null;
    }
    history.replaceState(null, "", "#" + this.reiter); this._msg = null;
    if (this.reiter === "woche") this._woche = null;
    this.render();
    if (["einrichten", "anlage", "gelernt", "uebersicht", "licht", "ereignisse", "solar", "probleme", "test", "strom", "woche", "teilen", "lernt", "raeume"].includes(this.reiter)) this._laden().then(() => this._seite());
  }
  // Betriebsart eines Raums für „Heizplan heute“: [Text, Farbe, Hintergrund, Hinweis]
  _modus(st) {
    const a = st.attributes, HAND = ["#ffd39a", "#33270f"], FREI = ["#9cc4ff", "#14202a"];
    if (st.state === "off") return ["Aus", MU2, "#232028", "Raum ist ausgeschaltet"];
    if (a.preset_mode === "boost") return ["Boost", "#ffb08a", "#3a2414", "Boost läuft"];
    if (st.state === "heat") return ["Manuell", ...HAND, "Feste Temperatur, der Heizplan ist nicht aktiv"];
    if (a.nur_heute) return ["Nur heute", ...HAND, `${a.nur_heute.t} °C bis ${a.nur_heute.bis}`];
    if (a.von_hand) return ["Von Hand", ...HAND, "Von Hand verstellt, gilt bis zur nächsten Schaltzeit"];
    if (this.d?.urlaub) return ["Urlaub", ...FREI, "Alle sind länger weg"];
    if (a.ferien && /ferien/i.test(a.programm_id + " " + a.programm)) return ["Ferien", ...FREI, a.programm || ""];
    return ["Automatik", "#a9a294", "#232028", a.programm || ""];
  }
  _seite() {
    this._seiteInnen();
    try { this._hilfeEinbauen(); } catch (e) { /* Hilfe ist nur Zugabe */ }
  }
  _hilfeEinbauen() {
    const box = this.shadowRoot?.getElementById("seite"), hilfe = HILFE[this.reiter];
    if (!box || !hilfe) return;
    let h = box.querySelector("h1, h2");
    if (!h) { // Seiten ohne eigene Überschrift (z. B. Heiztabelle-Karte): kleine Kopfzeile davor
      const kopf = document.createElement("div"); kopf.style.cssText = "width:1280px;max-width:100%;margin-bottom:12px";
      kopf.innerHTML = `<h2 style="font-size:22px">${hilfe[0]}</h2>`; box.prepend(kopf); h = kopf.firstElementChild;
    }
    if (h.querySelector("[data-seitehilfe]")) return;
    const offen = this._hilfeSeite === this.reiter;
    const knopf = document.createElement("button");
    knopf.dataset.seitehilfe = "1"; knopf.textContent = "?"; knopf.title = "Was ist das hier?"; knopf.setAttribute("aria-label", `Hilfe zu ${hilfe[0]}`);
    knopf.style.cssText = `margin-left:10px;width:30px;height:30px;border-radius:50%;border:1px solid ${G};background:${offen ? G : "#2a2318"};color:${offen ? "#1a1408" : G};font:700 14px Inter,sans-serif;vertical-align:middle;cursor:pointer`;
    knopf.onclick = () => { this._hilfeSeite = offen ? null : this.reiter; this._seite(); };
    h.appendChild(knopf);
    if (!offen) return;
    const p = document.createElement("div");
    p.setAttribute("role", "region"); p.setAttribute("aria-label", `Hilfe ${hilfe[0]}`);
    p.style.cssText = `width:1200px;max-width:100%;box-sizing:border-box;background:${TX};color:#1a1408;border-radius:14px;padding:16px 18px;font-size:14px;line-height:1.5;margin-bottom:16px`;
    p.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><b style="font-size:16px">${hilfe[0]}</b><button data-hz aria-label="Schließen" style="background:none;border:0;font-size:20px;color:#6a5a3a;cursor:pointer">×</button></div>
      <div style="margin-top:4px">${hilfe[1]}</div>
      <div style="margin-top:8px"><b>Das kannst du hier tun:</b><ul style="margin:4px 0 0 18px;padding:0">${hilfe[2].map((x) => `<li>${x}</li>`).join("")}</ul></div>
      <div style="margin-top:6px;font-size:13px;color:#6a5a3a">Tipp: ${hilfe[3]}</div>`;
    p.querySelector("[data-hz]").onclick = () => { this._hilfeSeite = null; this._seite(); };
    box.prepend(p);
  }
  _seiteInnen() {
    const box = this.shadowRoot?.getElementById("seite"); if (!box) return;
    this._karte = null;
    if (this.fehler && !this.d) { box.innerHTML = `<div class="karte" style="padding:30px;max-width:700px"><h2>ARES ist noch nicht bereit</h2><p style="color:${HE}">${esc(this.fehler)}</p></div>`; return; }
    if (this.reiter === "heiztabelle" && !this._regler().length) {
      box.innerHTML = `<div class="karte" style="width:880px;max-width:100%;padding:30px 44px;gap:16px">
        <h1 style="font-size:32px">Heiztabelle</h1>
        <p style="margin:-6px 0 0;font-size:15px;color:${HE};line-height:1.6">Hier stehen die Wochenprogramme und Heizzeiten der Räume, die ARES selbst regelt.
          Im Moment regelt ARES noch keinen Raum – deine Thermostate laufen wie bisher (z. B. über die CCU).</p>
        <div class="box" style="display:flex;flex-direction:column;gap:8px;font-size:14px;color:${HE};line-height:1.5">
          <span class="cap">So geht's</span>
          <span>1. Unter <b style="color:${TX}">Heizung → Räume</b> einen Raum antippen.</span>
          <span>2. Oben <b style="color:${TX}">„ARES regelt“</b> drücken.</span>
          <span>3. Hier die Heizzeiten einstellen. Tipp: erst mit einem Raum ausprobieren.</span></div>
        <button class="gold" data-zuraeumen style="align-self:flex-start">Zu den Räumen</button></div>`;
      box.querySelector("[data-zuraeumen]").onclick = () => { this.reiter = "raeume"; this._wechsel(); };
      return;
    }
    const embed = { heiztabelle: ["ares-heizplan-card", this._hpEntity ? { entity: this._hpEntity } : {}] }[this.reiter];
    if (embed) return this._einbetten(box, ...embed);
    if (!this.d) { box.innerHTML = `<div class="leer">Lädt …</div>`; return; }
    if (this.reiter === "raeume") return this._raeumeSeite(box);
    if (this.reiter === "anlage") return this._anlage(box);
    if (this.reiter === "gelernt") return this._zusammen(box, [["", (b) => this._gelernt(b)], ["Lernt noch", (b) => this._lerntNoch(b)]]);
    if (this.reiter === "uebersicht") return this._heute(box);
    if (this.reiter === "licht") return this._lichtSeite(box);
    if (this.reiter === "solar") return this._solar(box);
    if (this.reiter === "test") return this._test(box);
    if (this.reiter === "woche") return this._zusammen(box, [["", (b) => this._wocheSeite(b)], ["Ereignisse", (b) => this._ereignisse(b)]]);
    if (this.reiter === "probleme") return this._zusammen(box, [["", (b) => this._probleme(b)], ["Teilen", (b) => this._teilen(b)]]);
    if (this.reiter === "strom") return this._stromSeite(box);
    if (this.reiter === "teilen") return this._teilen(box);
    if (this.reiter === "lernt") return this._lerntNoch(box);
    if (this.reiter === "ereignisse") return this._ereignisse(box);
    if (this.reiter === "haus") return this._hausSeite(box);
    if (this.reiter === "ansagen") return (this.d.optionen.einstellungen_seiten || []).some((r) => /ansage/i.test(r.name || "")) ? this._hausSeite(box) : this._ansagenSeite(box);
    if (this.reiter === "einrichten") return this._einrichtenStart(box);
    if (/^e\d$/.test(this.reiter)) { this.schritt = +this.reiter[1]; }
    return this._einrichten(box);
  }
  _zusammen(box, teile) {
    box.innerHTML = `<div style="width:100%;display:flex;flex-direction:column;align-items:center;gap:26px">${teile.map(([t], i) => `${t ? `<div style="width:1200px;max-width:100%;display:flex;align-items:center;gap:14px;margin-top:6px"><span style="font-family:'Space Grotesk';font-size:22px;font-weight:700">${t}</span><span style="flex:1;height:1px;background:${LI}"></span></div>` : ""}<div data-teil="${i}" style="width:100%;display:flex;justify-content:center"></div>`).join("")}</div>`;
    teile.forEach(([, fn], i) => { try { fn(box.querySelector(`[data-teil="${i}"]`)); } catch (e) { console.error("ARES Teilseite", e); } });
  }
  _einbetten(box, tag, cfg) {
    box.innerHTML = "";
    if (!customElements.get(tag)) { box.innerHTML = `<div class="leer">Lädt …</div>`; customElements.whenDefined(tag).then(() => this._seite()); return; }
    const k = document.createElement(tag); k.setConfig(cfg); k.hass = this._h; k.style.cssText = "width:100%;max-width:1280px;display:block"; box.appendChild(k); this._karte = k;
  }

  /* ------------------------------------------------------------------ Hilfen */
  _st(e) { return this._h.states[e]; }
  _n(e) { const s = this._st(e); return s ? (s.attributes.friendly_name || e) : e; }
  _wert(e) {
    const s = this._st(e); if (!s) return "–";
    if (e.startsWith("binary_sensor.")) return s.state === "on" ? "offen" : s.state === "off" ? "zu" : s.state;
    if (e.startsWith("climate.")) return F(s.attributes.current_temperature) + "°";
    const v = parseFloat(s.state); if (isNaN(v)) return s.state;
    const u = s.attributes.unit_of_measurement || ""; return u === "°C" ? F(v) + "°" : `${F(v, v % 1 ? 1 : 0)} ${u}`.trim();
  }
  _liste(art) {
    const h = this._h, eigene = new Set(Object.values(h.entities || {}).filter((x) => x.platform === "ares_smart_home").map((x) => x.entity_id));
    return Object.keys(h.states).filter((e) => {
      if (eigene.has(e)) return false;
      const a = h.states[e].attributes;
      if (art === "temp") return e.startsWith("sensor.") && (a.device_class === "temperature" || a.unit_of_measurement === "°C");
      if (art === "fenster") return e.startsWith("binary_sensor.") && ["window", "door", "opening", "garage_door"].includes(a.device_class);
      if (art === "klima") return e.startsWith("climate.");
      if (art === "laeuft") return /^(binary_sensor|switch|climate|water_heater)\./.test(e) || (e.startsWith("sensor.") && a.device_class === "power");
      if (art === "power") return e.startsWith("sensor.") && (a.device_class === "power" || ["W", "kW"].includes(a.unit_of_measurement));
      if (art === "battery") return e.startsWith("sensor.") && (a.device_class === "battery" || (a.unit_of_measurement === "%" && /akku|batter|soc/i.test(e + (a.friendly_name || ""))));
      if (art === "energy") return e.startsWith("sensor.") && (a.device_class === "energy" || ["kWh", "Wh"].includes(a.unit_of_measurement));
      if (art === "tts") return e.startsWith("tts.");
      if (art === "player") return e.startsWith("media_player.");
      return true;
    }).sort((a, b) => this._n(a).localeCompare(this._n(b), "de"));
  }
  _select(art, wert, attrs) {
    const l = this._liste(art); if (wert && !l.includes(wert)) l.unshift(wert);
    return `<select ${attrs} style="flex:1;min-width:0"><option value="">${art === "fenster" ? "Fensterkontakt wählen …" : art === "klima" ? "Thermostat wählen …" : "Sensor wählen …"}</option>
      ${l.map((e) => `<option value="${e}" ${e === wert ? "selected" : ""}>${esc(this._n(e))}</option>`).join("")}</select>`;
  }
  _hausSeite(box) {
    const h = this._h, o = this.d.optionen, seiten = Array.isArray(o.einstellungen_seiten) ? o.einstellungen_seiten : [];
    // Die Ansagen-Rubrik hat ihre eigene Seite (Haus → Ansagen) – keine dritte Ebene unter „Einstellungen“
    const ansIdx = seiten.findIndex((r) => /ansage/i.test(r.name || "")), modusAns = this.reiter === "ansagen" && ansIdx >= 0;
    const sicht = seiten.map((r, i) => i).filter((i) => modusAns ? i === ansIdx : i !== ansIdx);
    if (modusAns) this._hsWahlAns = ansIdx; else if (this._hsWahl == null || !sicht.includes(this._hsWahl)) this._hsWahl = sicht[0] ?? 0;
    const wahl = modusAns ? ansIdx : this._hsWahl;
    const rub = seiten[wahl], ed = !!this._hsEdit;
    const st = (e) => h.states[e]?.state;
    const zeile = (z, i) => {
      const s = h.states[z.e], dom = (z.e || "").split(".")[0], fehlt = !s && z.typ !== "kopf";
      const nm = esc(z.n || s?.attributes.friendly_name || z.e), sub = z.s ? `<div style="font-size:12px;color:${MU2};margin-top:2px">${esc(z.s)}</div>` : "";
      const weg = ed ? `<button class="x" style="width:30px;height:30px;margin-left:8px" data-hdel="${i}" title="Entfernen">×</button>` : "";
      if (z.typ === "kopf") return `<div style="display:flex;align-items:center;justify-content:space-between;margin-top:${i ? 10 : 0}px"><span class="cap">${esc(z.n)}</span>${weg}</div>`;
      let ctl = "";
      if (fehlt) ctl = `<span style="font-size:12px;color:#f08a7a">nicht gefunden</span>`;
      else if (z.typ === "chips") ctl = "";
      else if (dom === "input_number" || dom === "number") {
        const a = s.attributes, step = +a.step || 1, d = step < 1 ? (String(step).split(".")[1] || "").length : 0;
        ctl = `<div style="display:flex;align-items:center;gap:6px"><button class="x" style="width:36px;height:36px" data-hnum="${z.e}|-1">−</button><b style="min-width:84px;text-align:center;font-size:16px">${F(+s.state, d)}${a.unit_of_measurement ? " " + esc(a.unit_of_measurement) : ""}</b><button class="x" style="width:36px;height:36px" data-hnum="${z.e}|1">+</button></div>`;
      } else if (dom === "input_datetime") {
        const v = (s.attributes.has_time === false ? "" : String(s.state).slice(-8, -3));
        ctl = `<input type="time" value="${esc(v)}" data-hzeit="${z.e}" style="background:${K3};color:${TX};border:1px solid ${LI};border-radius:10px;padding:7px 10px;font-size:16px;font-family:inherit">`;
      } else if (dom === "input_select" || dom === "select") {
        ctl = `<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${(s.attributes.options || []).map((op) => `<button class="utab ${op === s.state ? "on" : ""}" style="padding:6px 12px" data-hsel="${z.e}|${esc(op)}">${esc(op)}</button>`).join("")}</div>`;
      } else if (dom === "script" || dom === "button" || dom === "input_button") {
        ctl = `<button class="utab ${s.state === "on" ? "on" : ""}" style="padding:7px 14px" data-hrun="${z.e}">${s.state === "on" ? "⏹ Stoppen" : "▶ Starten"}</button>`;
      } else if (["sensor", "binary_sensor", "input_text"].includes(dom)) {
        ctl = `<span style="font-size:14px;color:${HE};text-align:right;max-width:340px">${esc(s.state)}${s.attributes.unit_of_measurement ? " " + esc(s.attributes.unit_of_measurement) : ""}</span>`;
      } else {
        ctl = `<label class="sw"><input type="checkbox" data-htgl="${z.e}" ${s.state === "on" ? "checked" : ""}></label>`;
      }
      if (z.typ === "chips") {
        const ch = (z.items || []).map(([e, n, zu]) => `<button style="padding:7px 12px;border-radius:999px;font:inherit;font-size:14px;cursor:pointer;border:1px solid ${st(e) === "on" ? G : LI};background:${st(e) === "on" ? "rgba(227,201,143,.16)" : "transparent"};color:${st(e) === "on" ? TX : MU2}" data-htgl2="${e}">${st(e) === "on" ? "🔔 " : "🔕 "}${esc(n)}${zu && st(zu) === "on" ? ` <em style="color:#9cc4ff;font-style:normal">· offen</em>` : ""}</button>`).join("");
        return `<div style="padding:8px 0;border-top:1px solid ${LI}"><div style="display:flex;justify-content:space-between"><div style="font-size:15px">${esc(z.n || "")}${sub}</div>${weg}</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${ch}</div></div>`;
      }
      return `<div style="display:flex;align-items:center;justify-content:space-between;gap:14px;padding:9px 0;border-top:1px solid ${LI}"><div style="min-width:0"><div style="font-size:15px">${nm}</div>${sub}</div><div style="display:flex;align-items:center">${ctl}${weg}</div></div>`;
    };
    const zeilen = rub ? (rub.zeilen || []) : [];
    // Untermenü: jede Überschrift wird ein eigener Unterpunkt (plus „Verlauf“ für Ansagen-Rubriken)
    const unter = !!rub?.untermenue && !modusAns, gruppen = [];
    if (unter) zeilen.forEach((z, i) => { if (z.typ === "kopf" || !gruppen.length) gruppen.push({ n: z.kurz || z.n || "Allgemein", roh: !!z.kurz, paare: [] }); gruppen[gruppen.length - 1].paare.push([z, i]); });
    const mitVerlauf = unter && /ansage/i.test(rub?.name || "");
    if (this._hsUnter == null || this._hsUnter > gruppen.length - (mitVerlauf ? 0 : 1)) this._hsUnter = 0;
    const zeigVerlauf = mitVerlauf && this._hsUnter === gruppen.length;
    const paare = unter ? (zeigVerlauf ? [] : gruppen[this._hsUnter]?.paare || []).filter(([z], j) => !(j === 0 && z.typ === "kopf")) : zeilen.map((z, i) => [z, i]);
    const gew = ([z]) => z.typ === "chips" ? 1 + Math.ceil((z.items || []).length / 4) : 1, summe = paare.reduce((a, p) => a + gew(p), 0);
    let teil = -1, best = 1e9, lauf = 0;
    paare.forEach((p, j) => { if (j > 0 && p[0].typ === "kopf" && Math.abs(lauf - summe / 2) < best) { best = Math.abs(lauf - summe / 2); teil = j; } lauf += gew(p); });
    if (teil < 1) teil = paare.length > 8 ? Math.ceil(paare.length / 2) : paare.length;
    const spalte = (von, bis) => `<div class="karte" style="padding:18px 20px;border-radius:16px;gap:0">${paare.slice(von, bis).map(([z, i]) => zeile(z, i)).join("") || `<div style="color:${MU2};font-size:14px">Noch leer.</div>`}</div>`;
    const kurz = (t) => { const x = String(t).split(/\s[–-]\s/)[0].toLowerCase(); return x.replace(/(^|[\s&\/])(\S)/g, (m, a, b) => a + b.toUpperCase()); };
    const unterBar = unter ? `<div style="display:flex;gap:6px;flex-wrap:wrap;padding-bottom:10px;border-bottom:1px solid ${LI}">${gruppen.map((g, i) => `<button class="utab ${i === this._hsUnter ? "on" : ""}" style="padding:6px 14px;font-size:14px" data-hunt="${i}">${esc(g.roh ? g.n : kurz(g.n))}</button>`).join("")}${mitVerlauf ? `<button class="utab ${zeigVerlauf ? "on" : ""}" style="padding:6px 14px;font-size:14px" data-hunt="${gruppen.length}">Verlauf</button>` : ""}</div>` : "";
    const karten = () => { const g = []; zeilen.forEach((z, i) => { if (z.typ === "kopf" || !g.length) g.push([]); g[g.length - 1].push([z, i]); });
      return `<div style="columns:2 420px;column-gap:14px">${g.map((pp) => `<div class="karte" style="padding:16px 20px;border-radius:16px;gap:0;break-inside:avoid;margin-bottom:14px">${pp.map(([z, i]) => zeile(z, i)).join("")}</div>`).join("")}
        <div class="karte" style="padding:16px 20px;border-radius:16px;gap:0;break-inside:avoid;margin-bottom:14px"><span class="cap">ZULETZT ANGESAGT</span>${this._ansagenListe(8).html}</div></div>`; };
    const inhalt = modusAns ? karten() : zeigVerlauf ? `<div class="karte" style="padding:16px 20px;border-radius:16px;gap:0">${this._ansagenListe().html}</div>`
      : paare.length <= 6 ? `<div style="display:grid;grid-template-columns:minmax(0,1fr);max-width:700px;gap:14px">${spalte(0, paare.length)}</div>`
      : `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start">${spalte(0, teil)}${spalte(teil, paare.length)}</div>`;
    const kandidaten = Object.keys(h.states).filter((e) => /^(automation|input_boolean|input_number|input_datetime|input_select|script|switch|number|select)\./.test(e)).sort();
    box.innerHTML = `<div style="width:1200px;max-width:100%;display:flex;flex-direction:column;gap:16px">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap">
        <div><h1 style="font-size:32px">${modusAns ? "Ansagen" : "Haus-Einstellungen"}</h1><div style="font-size:14px;color:${MU};margin-top:4px">${modusAns ? "Was angesagt wird und wann – alles auf einer Seite. Dieselben Schalter wie am Tablet." : "Dieselben Schalter und Werte wie am Tablet – eine Änderung gilt überall."}</div></div>
        <button class="utab ${ed ? "on" : ""}" data-hedit="1">${ed ? "✓ Fertig" : "✎ Anpassen"}</button></div>
      ${this._msg ? `<div class="msg ${this._msg[0]}">${esc(this._msg[1])}</div>` : ""}
      ${modusAns ? "" : `<div style="display:flex;gap:8px;flex-wrap:wrap">${sicht.map((i) => `<button class="utab ${i === wahl ? "on" : ""}" data-hrub="${i}">${esc(seiten[i].name)}</button>`).join("")}${ed ? `<button class="utab" data-hneu="1">+ Rubrik</button>` : ""}</div>`}
      ${!seiten.length ? `<div class="box" style="color:${HE};font-size:14px">Noch keine Rubriken. Tippe „Anpassen“ und dann „+ Rubrik“.</div>` : `
      ${unterBar}${inhalt}`}
      ${ed && rub ? `<div class="box" style="display:flex;flex-direction:column;gap:10px;font-size:14px;color:${HE}">
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span>Rubrik</span><input id="hrn" value="${esc(rub.name)}" style="background:${K3};color:${TX};border:1px solid ${LI};border-radius:10px;padding:7px 10px;font-size:14px">
          <button class="utab" data-hren="1">Umbenennen</button>${modusAns ? "" : `<button class="utab ${unter ? "on" : ""}" data-hunter="1">Untermenü ${unter ? "an" : "aus"}</button>`}${modusAns ? "" : `<button class="utab" data-hmov="-1">◀</button><button class="utab" data-hmov="1">▶</button><button class="utab" data-hrdel="1" style="color:#f08a7a">Rubrik entfernen</button>`}</div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span>Neue Einstellung</span>
          <select id="hne" style="max-width:340px"><option value="">Entität wählen …</option>${kandidaten.map((e) => `<option value="${e}">${esc(h.states[e].attributes.friendly_name || e)} · ${e}</option>`).join("")}</select>
          <input id="hnn" placeholder="Name (optional)" style="background:${K3};color:${TX};border:1px solid ${LI};border-radius:10px;padding:7px 10px;font-size:14px">
          <input id="hns" placeholder="Hinweis (optional)" style="background:${K3};color:${TX};border:1px solid ${LI};border-radius:10px;padding:7px 10px;font-size:14px">
          <button class="utab" data-hadd="1">+ Hinzufügen</button></div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span>Neue Überschrift</span><input id="hnk" placeholder="z. B. MORGENS" style="background:${K3};color:${TX};border:1px solid ${LI};border-radius:10px;padding:7px 10px;font-size:14px"><button class="utab" data-hkopf="1">+ Überschrift</button></div></div>` : ""}
    </div>`;
    const sv = async (neu) => { await this._speichern({ einstellungen_seiten: neu }); this._seite(); };
    const kp = () => kopie(seiten);
    const call = (d, sv_, data) => h.callService(d, sv_, data).catch((e) => { this._msg = ["err", e.message || String(e)]; this._seite(); });
    box.querySelectorAll("[data-hrub]").forEach((b) => b.onclick = () => { this._hsWahl = +b.dataset.hrub; this._hsUnter = 0; this._seite(); });
    box.querySelectorAll("[data-hunt]").forEach((b) => b.onclick = () => { this._hsUnter = +b.dataset.hunt; this._seite(); });
    box.querySelector("[data-hedit]").onclick = () => { this._hsEdit = !ed; this._msg = null; this._seite(); };
    box.querySelectorAll("[data-htgl],[data-htgl2]").forEach((c) => {
      const e = c.dataset.htgl || c.dataset.htgl2, dom = e.split(".")[0];
      const fn = () => call(dom === "automation" ? "automation" : "homeassistant", c.dataset.htgl2 || dom !== "automation" ? "toggle" : (c.checked ? "turn_on" : "turn_off"), { entity_id: e });
      if (c.dataset.htgl2) c.onclick = fn; else c.onchange = fn;
    });
    box.querySelectorAll("[data-hnum]").forEach((b) => b.onclick = () => {
      const [e, r] = b.dataset.hnum.split("|"), s = h.states[e], a = s.attributes, step = +a.step || 1;
      const mn = isNaN(+a.min) ? -1e9 : +a.min, mx = isNaN(+a.max) ? 1e9 : +a.max; const v = Math.max(mn, Math.min(mx, Math.round((+s.state + step * +r) / step) * step));
      call(e.split(".")[0], "set_value", { entity_id: e, value: +v.toFixed(4) });
    });
    box.querySelectorAll("input,select").forEach((el) => { el.addEventListener("focus", () => this._tippt = true); el.addEventListener("blur", () => this._tippt = false); });
    box.querySelectorAll("[data-hzeit]").forEach((c) => c.onchange = () => c.value && call("input_datetime", "set_datetime", { entity_id: c.dataset.hzeit, time: c.value + ":00" }));
    box.querySelectorAll("[data-hsel]").forEach((b) => b.onclick = () => { const [e, op] = b.dataset.hsel.split("|"); call(e.split(".")[0], "select_option", { entity_id: e, option: op }); });
    box.querySelectorAll("[data-hrun]").forEach((b) => b.onclick = () => { const e = b.dataset.hrun, dom = e.split(".")[0]; call(dom, dom === "script" ? "toggle" : "press", { entity_id: e }); });
    if (!ed) return;
    box.querySelector("[data-hneu]")?.addEventListener("click", () => { const n = kp(); n.push({ name: "Neue Rubrik", zeilen: [] }); this._hsWahl = n.length - 1; sv(n); });
    box.querySelectorAll("[data-hdel]").forEach((b) => b.onclick = () => { const n = kp(); n[wahl].zeilen.splice(+b.dataset.hdel, 1); sv(n); });
    if (!rub) return;
    box.querySelector("[data-hunter]")?.addEventListener("click", () => { const n = kp(); n[wahl].untermenue = !unter; this._hsUnter = 0; sv(n); });
    if (false) box.querySelector("[data-hunter]").onclick = () => { const n = kp(); n[wahl].untermenue = !unter; this._hsUnter = 0; sv(n); };
    box.querySelector("[data-hren]").onclick = () => { const n = kp(); n[wahl].name = box.querySelector("#hrn").value.trim() || rub.name; sv(n); };
    box.querySelectorAll("[data-hmov]").forEach((b) => b.onclick = () => { const n = kp(), i = wahl, j = i + +b.dataset.hmov; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; this._hsWahl = j; sv(n); });
    if (box.querySelector("[data-hrdel]")) box.querySelector("[data-hrdel]").onclick = () => { const n = kp(); n.splice(this._hsWahl, 1); this._hsWahl = 0; sv(n); };
    box.querySelector("[data-hadd]").onclick = () => { const e = box.querySelector("#hne").value; if (!e) return; const n = kp(), z = { e }; const nn = box.querySelector("#hnn").value.trim(), ss = box.querySelector("#hns").value.trim(); if (nn) z.n = nn; if (ss) z.s = ss; n[wahl].zeilen.push(z); sv(n); };
    box.querySelector("[data-hkopf]").onclick = () => { const t = box.querySelector("#hnk").value.trim(); if (!t) return; const n = kp(); n[wahl].zeilen.push({ typ: "kopf", n: t.toUpperCase() }); sv(n); };
  }
  _ansagenSeite(box) {
    const { html, nh, n } = this._ansagenListe();
    box.innerHTML = `<div style="width:1000px;max-width:100%;display:flex;flex-direction:column;gap:16px">
      <div><h1 style="font-size:32px">Was angesagt wurde</h1><div style="font-size:14px;color:${MU};margin-top:4px">Heute ${nh} Ansage${nh === 1 ? "" : "n"} · gespeichert werden die letzten ${n}</div></div>
      <div class="karte" style="padding:16px 20px;border-radius:16px;gap:0">${html}</div></div>`;
  }
  _ansagenListe(max = 0) {
    const s = this._h.states["sensor.ares_ansagen"] || Object.values(this._h.states).find((x) => x.entity_id.startsWith("sensor.") && Array.isArray(x.attributes.liste) && /ansage/i.test(x.entity_id));
    let L = s?.attributes.liste || []; if (typeof L === "string") { try { L = JSON.parse(L); } catch (e) { L = []; } }
    if (max) L = L.slice(0, max);
    const iso = (d) => d.toISOString().slice(0, 10), heute = iso(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4)), gestern = iso(new Date(Date.now() - 864e5 - new Date().getTimezoneOffset() * 6e4));
    const lab = (d) => d === heute ? "Heute" : d === gestern ? "Gestern" : (d || "").slice(8, 10) + "." + (d || "").slice(5, 7) + ".";
    let tag = "", html = "";
    L.forEach((e) => { if (e.d !== tag) { tag = e.d; html += `<div class="cap" style="margin-top:12px">${lab(e.d)}</div>`; } html += `<div style="display:flex;gap:16px;padding:9px 0;border-top:1px solid ${LI};font-size:15px"><b style="font-family:'Space Grotesk';color:${G};min-width:50px">${esc((e.z || "").slice(-5))}</b><span style="color:${TX}">${esc(e.t).replace(/\n/g, " ")}</span></div>`; });
    const nh = L.filter((e) => e.d === heute).length;
    return { html: html || `<div style="color:${MU2};font-size:14px">Noch keine Ansagen.</div>`, nh, n: L.length };
  }
  _selectFrei(art, wert, attrs, leer) {
    const l = this._liste(art); if (wert && !l.includes(wert)) l.unshift(wert);
    return `<select ${attrs}><option value="">${leer}</option>${l.map((e) => `<option value="${e}" ${e === wert ? "selected" : ""}>${esc(this._n(e))}</option>`).join("")}</select>`;
  }
  _herkunft(e) {
    const p = this._h.entities?.[e]?.platform || "";
    return { homematicip_local: "Homematic", homematic: "Homematic", homematicip_cloud: "Homematic IP", mqtt: "Zigbee", zha: "Zigbee", deconz: "Zigbee",
      better_thermostat: "Better Thermostat", ares_thermostat: "ARES alt", tado: "tado°", shelly: "Shelly", esphome: "ESPHome" }[p] || (p ? p.replace(/_/g, " ") : "");
  }
  _kopf(n) {
    return `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div style="display:flex;align-items:center;gap:14px"><div class="logo" style="width:44px;height:44px;font-size:20px">A</div>
      <div><div style="font-family:'Space Grotesk';font-weight:700;font-size:20px">ARES Smart Home einrichten</div><div style="font-size:13px;color:${MU}">Schritt ${this._sichtbar().indexOf(n) + 1} von ${this._sichtbar().length} · ${SCHRITTE[n - 1]}</div></div></div>
      <div style="display:flex;gap:6px">${this._sichtbar().map((nr, i) => [nr, SCHRITTE[nr - 1]]).map(([nr, s], i) => `<button data-sprung="${nr}" aria-label="Schritt ${i + 1}: ${s}" title="${s}" style="width:40px;height:16px;border:0;padding:5px 0;background:transparent"><span style="display:block;height:6px;border-radius:3px;background:${nr <= n ? G : LI}"></span></button>`).join("")}</div></div>
      ${this._msg ? `<div class="msg ${this._msg[0]}">${esc(this._msg[1])}</div>` : ""}`;
  }
  _fuss(n, weiterText = "Weiter") {
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
      ${n > 1 ? `<button class="leise" data-zurueck>Zurück</button>` : `<button class="leise" data-zurstart>Übersicht</button>`}
      <button class="gold" data-weiter>${weiterText}</button></div>`;
  }
  _zuSchritt(n) {
    if (!this._sichtbar().includes(n)) { const vor = n > this.schritt; n = vor ? (this._sichtbar().find((x) => x > n) ?? this._sichtbar()[this._sichtbar().length - 1]) : ([...this._sichtbar()].reverse().find((x) => x < n) ?? 1); }
    this.schritt = n;
    if (/^e\d$/.test(this.reiter)) { this.reiter = `e${n}`; (this._letzter = this._letzter || {})[GRUPPE_VON[this.reiter]] = this.reiter; history.replaceState(null, "", "#" + this.reiter); this.render(); }
    else this._seite();
  }
  _schrittEvents(box, speichern) {
    box.querySelectorAll("[data-sprung]").forEach((b) => b.onclick = async () => { if (await speichern()) this._zuSchritt(+b.dataset.sprung); });
    const z = box.querySelector("[data-zurueck]"); if (z) z.onclick = async () => { if (await speichern()) this._zuSchritt([...this._sichtbar()].reverse().find((x) => x < this.schritt) ?? 1); };
    const zs = box.querySelector("[data-zurstart]"); if (zs) zs.onclick = async () => { if (await speichern()) { this.reiter = "einrichten"; this._wechsel(); } };
    const w = box.querySelector("[data-weiter]"); if (w) w.onclick = async () => {
      w.disabled = true; w.textContent = "Speichert …";
      if (await speichern()) {
        const naechst = this._sichtbar().find((x) => x > this.schritt);
        if (naechst) return this._zuSchritt(naechst);
        this.reiter = "raeume"; this.raumIdx = 0; this._wechsel(); this._msg = ["ok", "Fertig ✓ – ARES ist eingerichtet. Hier stellst du jetzt jeden Raum ein."]; this._seite();
      } else { w.disabled = false; w.textContent = "Weiter"; }
    };
    box.querySelectorAll("input,select").forEach((el) => { el.addEventListener("focus", () => this._tippt = true); el.addEventListener("blur", () => this._tippt = false); });
  }

  /* ------------------------------------------------------------------ Einrichten: Übersicht über alles */
  _einrichtenStart(box) {
    const o = this.d.optionen, h = this._h, L = (v) => Array.isArray(v) ? v : v ? [v] : [];
    const art = this._artVon(o.waermeerzeuger || this.d.erzeuger), rooms = o.rooms || [], geregelt = rooms.filter((r) => r.ares_regelt).length;
    const fuehler = ["boiler_sensor", "flow_sensor", "puffer_oben_sensor", "puffer_mitte_sensor", "puffer_unten_sensor", "outdoor_sensor"].filter((k) => o[k]).length + L(o.anlage_fuehler).length;
    const solarN = ["pv_leistung", "akku_soc", "akku_laden", "akku_entladen", "wechselrichter_leistung", "netz_leistung", "wechselrichter_heute", "einspeisung_heute"].reduce((n, k) => n + L(o[k]).length, 0);
    const ziel = o.benachrichtigung ? o.benachrichtigung.replace(/^mobile_app_/, "Handy: ").replace(/^alexa_media_/, "Alexa: ").replace(/_/g, " ") : "nur in Home Assistant";
    const K = [
      ["e1", "Wärmequelle", "M12 3c3 4 5 6 5 10a5 5 0 0 1-10 0c0-2 1-4 2-5c0 2 1 3 2 3c0-3 0-5 1-8", "#ffb08a", `${art.name}${fuehler ? ` · ${fuehler} Fühler` : ""}`, !!o.waermeerzeuger || fuehler > 0],
      ["raeume", "Räume & Heizzeiten", "M3 11l9-7 9 7M5 10v10h14V10", G, rooms.length ? `${rooms.length} Räume · ${geregelt ? `${geregelt} von ARES geregelt` : "ARES beobachtet nur"} · jetzt unter „Heizung“` : "noch keine Räume – unter „Heizung → Räume“", rooms.length > 0],
      ["e4", "Licht & Personen", "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3", "#f2c46a", `${L(o.lights).length} Lichter · ${L(o.persons).length} Personen`, L(o.lights).length > 0],
      ["e5", "Solar & Akku", "M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2", "#9fe0a8", solarN ? `${solarN} Sensoren` : "nicht eingerichtet (optional)", solarN > 0],
      ["e6", "Benachrichtigungen", "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4", "#9cc4ff", `${ziel} · Ruhezeit ${String(o.ruhe_von || "22:00").slice(0, 5)}–${String(o.ruhe_bis || "07:00").slice(0, 5)}`, true],
    ];
    if (!this._extras()) for (let i = K.length - 1; i >= 0; i--) if (EXTRA_REITER.includes(K[i][0])) K.splice(i, 1);
    const fertig = K.filter((k) => k[5]).length;
    box.innerHTML = `<div style="width:1100px;max-width:100%;display:flex;flex-direction:column;gap:18px">
      <div class="karte" style="padding:28px 32px;gap:14px;flex-direction:row;align-items:center;flex-wrap:wrap">
        <div class="logo" style="width:56px;height:56px;font-size:26px;border-radius:14px">A</div>
        <div style="flex:1;min-width:260px"><h1 style="font-size:30px">ARES Smart Home einrichten</h1>${this._msg ? `<div class="msg ${this._msg[0]}" style="margin-top:8px">${esc(this._msg[1])}</div>` : ""}
          <div style="font-size:15px;color:${HE};margin-top:4px;line-height:1.5">${this._extras() ? "Heizung, Räume, Licht, Solar und Benachrichtigungen" : "Heizung, Räume und Benachrichtigungen"} – alles an einer Stelle. ARES sucht deine Geräte selbst, du hakst nur an. ${fertig} von ${K.length} Bereichen sind schon eingerichtet.</div></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="leise g" data-efinden>Geräte automatisch finden</button><button class="gold" data-ealles>Der Reihe nach einrichten</button></div></div>
      <div class="drei" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px">${K.map(([k, n, ic, c, txt, ok], i) => `
        <button data-eschritt="${k}" style="text-align:left;background:${K1};border:1px solid ${ok ? "#3a4a30" : LI};border-radius:18px;padding:18px 20px;display:flex;flex-direction:column;gap:10px;color:${TX};min-height:150px">
          <div style="display:flex;align-items:center;gap:12px;width:100%">
            <div style="width:44px;height:44px;border-radius:12px;background:${K3};display:flex;align-items:center;justify-content:center;color:${c};flex:none"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ic}"></path></svg></div>
            <div style="flex:1"><div style="font-size:12px;color:${MU2}">Schritt ${i + 1}</div><div style="font-size:17px;font-weight:700">${n}</div></div>
            <span style="width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;background:${ok ? "#18241b" : K3};color:${ok ? "#9fe0a8" : MU2}">${ok ? "✓" : "·"}</span></div>
          <div style="font-size:14px;color:${HE};line-height:1.45;flex:1">${esc(txt)}</div>
          <span style="font-size:13px;font-weight:600;color:${G}">${ok ? "Ändern →" : "Einrichten →"}</span></button>`).join("")}</div>
      <div class="box" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;font-size:14px;color:${HE}">
        <span style="flex:1;min-width:240px">Erst mal ausprobieren, ohne dass sich an der Heizung etwas ändert? Im <b style="color:${TX}">Testmodus</b> rechnet ARES nur mit.</span>
        <button class="leise k g" data-etest>Zum Testmodus</button>
        <button class="leise k" data-eexperte>Experten-Einstellungen</button></div>
      <label class="box" style="display:flex;gap:10px;align-items:center;font-size:14px;color:${HE};cursor:pointer"><input type="checkbox" data-extras ${this._extras() ? "checked" : ""}>
        <span><b style="color:${TX}">Licht, PV und Strom anzeigen</b> – Vorschau, noch in Arbeit. Ohne Haken konzentriert sich ARES ganz auf die Heizung.</span></label></div>`;
    box.querySelectorAll("[data-eschritt]").forEach((b) => b.onclick = () => { this.reiter = b.dataset.eschritt; this._wechsel(); });
    box.querySelector("[data-ealles]").onclick = () => { this.reiter = "e1"; this._wechsel(); };
    box.querySelector("[data-efinden]").onclick = () => { this.reiter = "raeume"; this._wechsel(); this._findenStart(); };
    box.querySelector("[data-etest]").onclick = () => { this.reiter = "test"; this._wechsel(); };
    box.querySelector("[data-extras]").onchange = async (e) => { await this._speichern({ zeige_licht_pv_strom: e.target.checked }); this.render(); this._wechsel(); };
    box.querySelector("[data-eexperte]").onclick = () => { history.pushState(null, "", "/config/integrations/integration/ares_smart_home"); window.dispatchEvent(new CustomEvent("location-changed")); };
  }

  /* ------------------------------------------------------------------ Seite 1: Einrichten */
  _einrichten(box) {
    if (!this.entwurf) this._entwurfNeu();
    if (this.schritt === 1) return this._s1(box);
    if (this.schritt === 2) return this._s2(box);
    if (this.schritt === 3) return this._s3(box);
    if (this.schritt === 4) return this._sLicht(box);
    if (this.schritt === 5) return this._sSolar(box);
    return this._s4(box);
  }
  _artVon(w, b) {
    b = b ?? (this.entwurf?.brennstoff || this.d?.optionen?.brennstoff);
    if (w === "kessel") return ARTEN.find((a) => a.brennstoff === (b || "gas"));
    return ARTEN.find((a) => a.wert === w || (w === "puffer" && a.id === "holz")) || ARTEN[ARTEN.length - 1];
  }
  _art() { return this._artVon(this.entwurf.waermeerzeuger || this.d.erzeuger, this.entwurf.brennstoff); }
  _fRowsBauen() {
    const o = this.entwurf, art = this._art(), rows = [];
    art.rollen.forEach((r) => rows.push({ rolle: r, e: o[ROLLE_KEY[r]] || "" }));
    const rollen = o.anlage_rollen || {};
    (o.anlage_fuehler || []).forEach((e) => rows.push({ rolle: rollen[e] || "Weitere", e }));
    this._fRows = rows;
  }
  _fRowsSync() { this.shadowRoot.querySelectorAll("[data-fe]").forEach((s) => { if (this._fRows[+s.dataset.fe]) this._fRows[+s.dataset.fe].e = s.value; }); }
  _s1(box) {
    if (!this._fRows) this._fRowsBauen();
    const art = this._art(), rows = this._fRows, rollenOpt = [...art.rollen, ...art.extra];
    const hilfe = this._hilfeArt ? ARTEN.find((a) => a.id === this._hilfeArt) : null;
    box.innerHTML = `<div class="karte" style="width:880px;max-width:100%;padding:30px 44px;gap:16px">${this._kopf(1)}
      <h1 style="font-size:32px">Womit heizt du?</h1>
      <p style="margin:-8px 0 0;font-size:15px;color:${HE};line-height:1.5">ARES passt die Regelung an deine Anlage an. Fehlt ein Fühler, regelt ARES trotzdem – nur mit weniger Wissen.</p>
      <div class="zwei" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px">${ARTEN.map((a) => `
        <div style="position:relative"><button data-art="${a.id}" style="width:100%;text-align:left;min-height:84px;border-radius:14px;padding:12px 52px 12px 16px;background:${a.id === art.id ? "#2a2318" : K3};border:${a.id === art.id ? `2px solid ${G}` : `1px solid ${LI}`}">
          <div style="font-size:17px;font-weight:600;color:${TX}">${a.name}</div><div style="font-size:13px;color:${MU};line-height:1.45;margin-top:6px">${a.text}</div></button>
          <button data-hilfe="${a.id}" aria-label="Was ARES bei ${a.name} kann" title="Mehr erfahren" style="position:absolute;top:10px;right:10px;width:32px;height:32px;border-radius:50%;border:1px solid ${G};background:${this._hilfeArt === a.id ? G : "#2a2318"};color:${this._hilfeArt === a.id ? "#1a1408" : G};font-weight:700;font-size:15px">?</button></div>`).join("")}</div>
      ${hilfe ? `<div role="region" aria-label="Erklärung ${hilfe.name}" style="background:${TX};color:#1a1408;border-radius:14px;padding:16px 18px;font-size:14px;line-height:1.5;display:flex;flex-direction:column;gap:8px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><b style="font-size:16px">${hilfe.name}: was ARES damit kann</b><button data-hilfe="${hilfe.id}" aria-label="Schließen" style="background:none;border:0;font-size:20px;color:#6a5a3a">×</button></div>
        <div><b>Fühler, die du eintragen kannst:</b> ${hilfe.hilfe.fuehler}</div>
        <div><b>Was ARES daraus lernt:</b><ul style="margin:4px 0 0 18px;padding:0">${hilfe.hilfe.lernt.map((x) => `<li>${x}</li>`).join("")}</ul></div>
        <div><b>Einstellungen:</b> ${hilfe.hilfe.einstellung}</div>
        <div style="font-size:12px;color:#6a5a3a">Fühler mit „Weitere“: ARES lernt selbst, was für sie normal ist, und meldet Ungewöhnliches unter „Läuft alles?“. Fehlt ein Fühler, regelt ARES trotzdem – nur mit weniger Wissen.</div></div>` : ""}
      <div class="box" style="display:flex;flex-direction:column;gap:8px">
        <div style="display:flex;justify-content:space-between;align-items:center"><span class="cap">Fühler (optional) · ${esc(art.name)}</span><span style="font-size:12px;color:${MU2}">${rows.filter((r) => r.e).length} Fühler · beliebig viele</span></div>
        <div class="zwei" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">${rows.map((r, i) => `
          <div style="display:flex;align-items:center;gap:6px">
            <select class="rolle" data-rolle="${i}" aria-label="Art">${rollenOpt.map((x) => `<option ${x === r.rolle ? "selected" : ""}>${x}</option>`).join("")}</select>
            ${this._select(r.rolle === "Läuft / Leistung" || r.rolle === "Brenner" ? "laeuft" : NICHT_TEMP.test(r.rolle) ? "alle" : "temp", r.e, `data-fe="${i}" aria-label="Sensor"`)}
            <button class="x" data-fx="${i}" aria-label="entfernen">×</button></div>`).join("")}</div>
        <button class="add" data-fadd>+ Fühler hinzufügen</button></div>
      ${art.felder.length ? `<div class="box" style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;font-size:14px;color:${HE}"><span class="cap" style="margin-right:auto">Für die Rechnung</span>
        ${art.felder.map(([k, n, e]) => `<label style="display:flex;align-items:center;gap:8px">${n} <input type="text" inputmode="decimal" data-af="${k}" value="${esc(this.entwurf[k] ?? ({ puffer_min: 40, ladepumpe_ab: 30, ladepumpe_hysterese: 2, abgas_mangel: 90, abgas_mangel_min: 30 })[k] ?? "")}" style="width:90px"> ${e}</label>`).join("")}</div>` : ""}
      ${art.id !== "keine" ? `<div class="box" style="display:flex;flex-direction:column;gap:8px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span class="cap">Kesselschutz · alle Heizkörper auf</span>${this._ksAktiv() ? `<span class="badge" style="background:#e59a8c;color:#1a1408">läuft gerade</span>` : ""}</div>
        <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;font-size:14px;color:${HE}">Fühler ${this._select("temp", this.entwurf.kesselschutz_fuehler || this.entwurf.boiler_sensor || "", `data-ks aria-label="Fühler für den Kesselschutz"`)}
          <label style="display:flex;align-items:center;gap:8px">ab <input type="text" inputmode="decimal" data-ksab value="${esc(this.entwurf.reg_schutz_ab ?? 85)}" style="width:70px"> °C</label></div>
        <div style="font-size:12px;color:${MU2};line-height:1.45">Ab dieser Temperatur dreht ARES in allen Räumen, die es regelt, die Heizkörper voll auf – auch bei offenem Fenster, „Aus“ oder im Testmodus. Schluss erst 5 °C darunter. Nimm am besten denselben Fühler wie die CCU. Das Programm der CCU läuft unabhängig davon weiter; ARES dreht nichts zu, was die CCU aufgemacht hat.</div></div>` : ""}
      ${this._fuss(1)}</div>`;
    box.querySelectorAll("[data-art]").forEach((b) => b.onclick = () => {
      const a = ARTEN.find((x) => x.id === b.dataset.art); this._fRowsSync(); this.entwurf.waermeerzeuger = a.wert; this.entwurf.brennstoff = a.brennstoff || null;
      const alt = this._fRows; this._fRowsBauen();
      alt.filter((r) => r.e).forEach((r) => {
        const z = this._fRows.find((x) => x.rolle === r.rolle && !x.e);
        if (z) z.e = r.e; else if (!this._fRows.some((x) => x.e === r.e)) this._fRows.push({ rolle: a.extra.includes(r.rolle) ? r.rolle : "Weitere", e: r.e });
      });
      this._geaendert = true; this._seite();
    });
    box.querySelectorAll("[data-rolle]").forEach((s) => s.onchange = () => { this._fRowsSync(); this._fRows[+s.dataset.rolle].rolle = s.value; this._geaendert = true; this._seite(); });
    box.querySelectorAll("[data-fe]").forEach((s) => s.onchange = () => { this._fRows[+s.dataset.fe].e = s.value; this._geaendert = true; });
    box.querySelectorAll("[data-fx]").forEach((b) => b.onclick = () => {
      this._fRowsSync(); const i = +b.dataset.fx, r = this._fRows[i];
      if (art.rollen.includes(r.rolle) && this._fRows.filter((x) => x.rolle === r.rolle).length === 1) r.e = ""; else this._fRows.splice(i, 1);
      this._geaendert = true; this._seite();
    });
    box.querySelector("[data-fadd]").onclick = () => { this._fRowsSync(); this._fRows.push({ rolle: "Weitere", e: "" }); this._seite(); };
    box.querySelectorAll("[data-hilfe]").forEach((b) => b.onclick = () => { this._hilfeArt = this._hilfeArt === b.dataset.hilfe ? null : b.dataset.hilfe; this._fRowsSync(); this._seite(); });
    box.querySelectorAll("[data-af]").forEach((i) => i.onchange = () => { const v = parseFloat(String(i.value).replace(",", ".")); this.entwurf[i.dataset.af] = isNaN(v) ? null : v; this._geaendert = true; });
    const ks = box.querySelector("[data-ks]"), ksab = box.querySelector("[data-ksab]");
    if (ks) ks.onchange = () => { this.entwurf.kesselschutz_fuehler = ks.value || null; this._geaendert = true; };
    if (ksab) ksab.onchange = () => { const v = parseFloat(String(ksab.value).replace(",", ".")); this.entwurf.reg_schutz_ab = isNaN(v) ? null : Math.max(60, Math.min(98, v)); this._geaendert = true; };
    this._schrittEvents(box, () => this._s1speichern());
  }
  _ksAktiv() {
    return Object.values(this._hass?.states || this.hass?.states || {}).some((st) => st.entity_id.startsWith("climate.") && String(st.attributes.grund || st.attributes.letzter_grund || "").startsWith("Kesselschutz"));
  }
  async _s1speichern() {
    this._fRowsSync();
    const art = this._art(), teil = { waermeerzeuger: art.wert, brennstoff: art.brennstoff || null };
    art.felder.forEach(([k]) => { teil[k] = this.entwurf[k] ?? ({ puffer_min: 40 })[k] ?? null; });
    Object.values(ROLLE_KEY).forEach((k) => teil[k] = null);
    const extra = [], rollen = {};
    this._fRows.filter((r) => r.e).forEach((r) => {
      if (ROLLE_KEY[r.rolle] && !teil[ROLLE_KEY[r.rolle]]) teil[ROLLE_KEY[r.rolle]] = r.e;
      else if (!extra.includes(r.e)) { extra.push(r.e); rollen[r.e] = ROLLE_KEY[r.rolle] ? "Weitere" : r.rolle; }
    });
    teil.anlage_fuehler = extra; teil.anlage_rollen = Object.keys(rollen).length ? rollen : null;
    teil.kesselschutz_fuehler = art.id === "keine" ? null : (this.entwurf.kesselschutz_fuehler || null);
    teil.reg_schutz_ab = art.id === "keine" ? null : (this.entwurf.reg_schutz_ab ?? null);
    Object.assign(this.entwurf, teil);
    const vorher = this.d.optionen, gleich = Object.keys(teil).every((k) => JSON.stringify(vorher[k] ?? null) === JSON.stringify(teil[k] ?? null) || (Array.isArray(teil[k]) && !teil[k].length && !vorher[k]));
    if (gleich) return true;
    return this._speichern(teil);
  }

  /* Schritt 2: Räume */
  _s2(box) {
    if (this._finden) return this._findenSeite(box);
    const rs = this.entwurf.rooms; if (this.raumIdx >= rs.length) this.raumIdx = Math.max(0, rs.length - 1);
    const r = rs[this.raumIdx], z = this.zusatz;
    const chips = rs.map((x, i) => `<button data-raum="${i}" style="min-height:44px;border-radius:12px;padding:8px 16px;font-size:14px;font-weight:600;background:${i === this.raumIdx ? "#2a2318" : K3};color:${i === this.raumIdx ? TX : HE};border:${i === this.raumIdx ? `2px solid ${G}` : `1px solid ${LI}`}">${esc(x.name)}${x.ares_regelt ? ` <span style="color:${x.ares_test ? "#b8b0ff" : G}">●</span>` : ""}</button>`).join("");
    const neuRaum = z.neuRaum ? `<input type="text" data-neuname placeholder="Name, z. B. Bad" style="width:180px"><button class="gold k" data-neuok>Anlegen</button><button class="leise k" data-neuab>×</button>`
      : `<button data-neu style="min-height:44px;border-radius:12px;padding:8px 14px;font-size:14px;font-weight:600;background:transparent;color:${G};border:1px dashed #5a4e3c">+ Raum</button>`;
    let inhalt = `<div class="leer">Noch kein Raum. Tippe auf „+ Raum“.</div>`;
    if (r) {
      const th = [r.climate, ...(r.weitere_thermostate || [])].filter(Boolean);
      const sens = [...[r.temperature_sensor, ...(r.weitere_fuehler || [])].filter(Boolean).map((e) => ({ typ: "Temperatur", c: "#ffb08a", e })),
        ...[r.window_sensor, ...(r.weitere_fenster || [])].filter(Boolean).map((e) => ({ typ: "Fenster", c: "#9cc4ff", e }))];
      const misch = r.fuehler_mischung || "mittel";
      inhalt = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        ${z.umbenennen ? `<div style="display:flex;gap:8px"><input type="text" data-umname value="${esc(r.name)}" style="font-size:20px;width:260px"><button class="gold k" data-umok>OK</button></div>`
          : `<h1 style="font-size:28px;cursor:pointer" data-um title="Antippen zum Umbenennen">${esc(r.name)} <span style="font-size:14px;color:${MU2};font-family:Inter;font-weight:400">✎</span></h1>`}
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <div role="radiogroup" aria-label="Was ARES in diesem Raum macht" style="display:flex;border:1px solid ${LI};border-radius:12px;overflow:hidden">${[["aus", "Beobachten"], ["test", "Testen"], ["an", "ARES regelt"]].map(([k, n]) => { const akt = !r.ares_regelt ? "aus" : r.ares_test ? "test" : "an"; return `<button role="radio" aria-checked="${akt === k}" data-modusraum="${k}" style="min-height:44px;padding:8px 14px;border:0;font-size:13px;font-weight:600;background:${akt === k ? (k === "test" ? "#b8b0ff" : G) : K3};color:${akt === k ? "#1a1408" : HE}">${n}</button>`; }).join("")}</div>
          ${z.loeschen ? `<button class="leise k" data-weg style="color:#e59a8c;border-color:#6a3a2e">Wirklich löschen?</button>` : `<button class="leise k" data-weg>Raum löschen</button>`}</div></div>
      <div style="font-size:13px;color:${MU};margin-top:-6px">${!r.ares_regelt ? "Beobachten: ARES lernt nur – geregelt wird wie bisher (z. B. von der CCU)." : r.ares_test ? "Testen: ARES rechnet mit der Heiztabelle mit, schaltet aber nichts. Unter Heizung → Testmodus siehst du, was es gemacht hätte." : "ARES regelt: ARES stellt die Thermostate selbst nach der Heiztabelle. Macht die CCU ein Thermostat auf, lässt ARES es offen."}</div>
      <div class="zwei" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px">
        <div class="box" style="padding:16px 18px;display:flex;flex-direction:column;gap:10px">
          <div style="display:flex;justify-content:space-between;align-items:center"><span class="cap">Thermostate (${th.length})</span><span style="font-size:12px;color:${MU2}">regeln gemeinsam</span></div>
          ${th.map((e, i) => `<div class="zeile"><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600">${esc(this._n(e))}</div><div style="font-size:12px;color:${MU};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e} · ${this._wert(e)}</div></div>
            ${this._herkunft(e) ? `<span class="badge">${esc(this._herkunft(e))}</span>` : ""}<button class="x" data-thx="${i}" aria-label="entfernen">×</button></div>`).join("")}
          ${z.neuTh ? `<div style="display:flex;gap:6px">${this._select("klima", "", "data-thneu")}<button class="x" data-thab aria-label="abbrechen">×</button></div>` : `<button class="add" data-thadd>+ Thermostat hinzufügen</button>`}</div>
        <div class="box" style="padding:16px 18px;display:flex;flex-direction:column;gap:10px">
          <div style="display:flex;justify-content:space-between;align-items:center"><span class="cap">Sensoren (${sens.length})</span><span style="font-size:12px;color:${MU2}">Regelt nach: ${({ mittel: "Mittelwert", raum: "nur Raumfühler", zusatz: "nur Thermostat-Fühler", min: "kältestem Fühler", max: "wärmstem Fühler" })[misch] || "Mittelwert"}</span></div>
          ${sens.map((s, i) => `<div class="zeile"><span class="typ" style="background:${s.c}">${s.typ}</span><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600">${esc(this._n(s.e))}</div><div style="font-size:12px;color:${MU};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${s.e}</div></div>
            <span style="font-family:'Space Grotesk';font-size:17px;font-weight:700">${this._wert(s.e)}</span><button class="x" data-sx="${i}" aria-label="entfernen">×</button></div>`).join("")}
          ${z.neuS ? `<div style="display:flex;gap:6px"><select class="rolle" data-styp style="width:120px"><option ${z.neuS === "Temperatur" ? "selected" : ""}>Temperatur</option><option ${z.neuS === "Fenster" ? "selected" : ""}>Fenster</option></select>${this._select(z.neuS === "Fenster" ? "fenster" : "temp", "", "data-sneu")}<button class="x" data-sab aria-label="abbrechen">×</button></div>`
            : `<button class="add" data-sadd>+ Sensor hinzufügen</button>`}</div></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;font-size:13px;color:${HE};align-items:center">
        <div class="box" style="flex-basis:100%;padding:14px 16px;display:flex;flex-direction:column;gap:10px">
          <span class="cap">Regelung in diesem Raum</span>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span style="min-width:120px">Wonach regeln</span>
            <div role="radiogroup" aria-label="Wonach regeln" style="display:flex;flex-wrap:wrap;border:1px solid ${LI};border-radius:12px;overflow:hidden">${[["mittel", "Mittelwert (alle)"], ["raum", "Nur Raumfühler"], ["zusatz", "Nur Thermostat-Fühler"], ["min", "Kältester"], ["max", "Wärmster"]].map(([k, n]) => `<button role="radio" aria-checked="${k === misch}" data-misch="${k}" style="min-height:40px;padding:8px 12px;border:0;font-size:13px;font-weight:600;background:${k === misch ? G : K3};color:${k === misch ? "#1a1408" : HE}">${n}</button>`).join("")}</div></div>
          <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap">
            <label style="display:flex;align-items:center;gap:8px">So viel über Soll heizen <input type="text" inputmode="decimal" data-hyst="schaltabstand_oben" value="${r.schaltabstand_oben == null ? "" : String(r.schaltabstand_oben).replace(".", ",")}" placeholder="${this._hystAllg()}" style="width:80px"> K</label>
            <label style="display:flex;align-items:center;gap:8px">So viel unter Soll wieder anfangen <input type="text" inputmode="decimal" data-hyst="schaltabstand_unten" value="${r.schaltabstand_unten == null ? "" : String(r.schaltabstand_unten).replace(".", ",")}" placeholder="${this._hystAllg()}" style="width:80px"> K</label></div>
          <div style="font-size:12px;color:${MU}">Beispiel Soll 17 °C, 0,2 über / 0,3 unter: aus bei 17,2 °C, wieder an bei 16,7 °C. Leer = allgemeiner Wert (${this._hystAllg()} K), 0 = genau beim Soll. „Nur Thermostat-Fühler“ nimmt die weiteren Temperatur-Fühler (z. B. am Thermostat).</div></div>
        <span class="box" style="padding:8px 12px;border-radius:10px">Fenster offen → alle Thermostate zu</span>
        <span class="box" style="padding:8px 12px;border-radius:10px">Fühler fällt aus → ARES nimmt die anderen</span></div>`;
    }
    box.innerHTML = `<div class="karte" style="width:1040px;max-width:100%;padding:26px 40px;gap:14px">${this._kopf(2)}
      <div class="box" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 16px"><span style="flex:1;min-width:220px;font-size:14px;color:${HE}">${rs.length ? `${rs.length} Räume eingerichtet.` : "Noch keine Räume."} ARES kann deine Thermostate, Fühler und Fenster auch selbst suchen.</span><button class="gold k" data-finden>Geräte automatisch finden</button></div>
      ${rs.length ? `<div class="box" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 16px;border-color:#5a4e3c"><span style="flex:1;min-width:220px;font-size:14px;color:${HE}">Jeden Raum stellst du jetzt unter <b style="color:${TX}">Heizung → Räume</b> ein – mit Vorschlägen, Heizzeiten, Regelung und Geräten auf einer Seite.</span><button class="leise k g" data-zuheiz>Zu Heizung → Räume</button></div>` : ""}
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${chips}${neuRaum}</div>${inhalt}${this._fuss(2)}</div>`;
    box.querySelector("[data-finden]").onclick = () => this._findenStart();
    const zh = box.querySelector("[data-zuheiz]"); if (zh) zh.onclick = async () => { if (await this._s2speichern()) { this.reiter = "raeume"; this._wechsel(); } };
    const q = (s) => box.querySelector(s), aendern = () => { this._geaendert = true; this._seite(); };
    box.querySelectorAll("[data-raum]").forEach((b) => b.onclick = () => { this.raumIdx = +b.dataset.raum; this.zusatz = {}; this._seite(); });
    if (q("[data-neu]")) q("[data-neu]").onclick = () => { this.zusatz = { neuRaum: 1 }; this._seite(); setTimeout(() => this.shadowRoot.querySelector("[data-neuname]")?.focus(), 30); };
    if (q("[data-neuab]")) q("[data-neuab]").onclick = () => { this.zusatz = {}; this._seite(); };
    const anlegen = () => {
      const n = q("[data-neuname]").value.trim(); if (!n) return;
      let id = slug(n), i = 2; while (rs.some((x) => x.id === id)) id = `${slug(n)}_${i++}`;
      rs.push({ id, name: n, fuehler_mischung: "mittel" }); this.raumIdx = rs.length - 1; this.zusatz = {}; this._tippt = false; aendern();
    };
    if (q("[data-neuok]")) { q("[data-neuok]").onclick = anlegen; q("[data-neuname]").onkeydown = (e) => { if (e.key === "Enter") anlegen(); }; }
    if (r) {
      if (q("[data-um]")) q("[data-um]").onclick = () => { this.zusatz = { umbenennen: 1 }; this._seite(); };
      if (q("[data-umok]")) { const ok = () => { const v = q("[data-umname]").value.trim(); if (v) r.name = v; this.zusatz = {}; this._tippt = false; aendern(); }; q("[data-umok]").onclick = ok; q("[data-umname]").onkeydown = (e) => { if (e.key === "Enter") ok(); }; }
      box.querySelectorAll("[data-modusraum]").forEach((b) => b.onclick = () => { const k = b.dataset.modusraum; r.ares_regelt = k !== "aus"; r.ares_test = k === "test"; if (k !== "test") delete r.ares_test; aendern(); });
      q("[data-weg]").onclick = () => { if (!this.zusatz.loeschen) { this.zusatz = { loeschen: 1 }; return this._seite(); } rs.splice(this.raumIdx, 1); this.zusatz = {}; aendern(); };
      box.querySelectorAll("[data-thx]").forEach((b) => b.onclick = () => {
        const th = [r.climate, ...(r.weitere_thermostate || [])].filter(Boolean); th.splice(+b.dataset.thx, 1);
        r.climate = th[0] || ""; r.weitere_thermostate = th.slice(1); aendern();
      });
      if (q("[data-thadd]")) q("[data-thadd]").onclick = () => { this.zusatz = { neuTh: 1 }; this._seite(); };
      if (q("[data-thab]")) q("[data-thab]").onclick = () => { this.zusatz = {}; this._seite(); };
      if (q("[data-thneu]")) q("[data-thneu]").onchange = (e) => { const v = e.target.value; if (!v) return; if (!r.climate) r.climate = v; else if (r.climate !== v) r.weitere_thermostate = [...new Set([...(r.weitere_thermostate || []), v])]; this.zusatz = {}; this._tippt = false; aendern(); };
      box.querySelectorAll("[data-sx]").forEach((b) => b.onclick = () => {
        const temp = [r.temperature_sensor, ...(r.weitere_fuehler || [])].filter(Boolean), fen = [r.window_sensor, ...(r.weitere_fenster || [])].filter(Boolean);
        const i = +b.dataset.sx; if (i < temp.length) temp.splice(i, 1); else fen.splice(i - temp.length, 1);
        r.temperature_sensor = temp[0] || ""; r.weitere_fuehler = temp.slice(1); r.window_sensor = fen[0] || ""; r.weitere_fenster = fen.slice(1); aendern();
      });
      if (q("[data-sadd]")) q("[data-sadd]").onclick = () => { this.zusatz = { neuS: "Temperatur" }; this._seite(); };
      if (q("[data-sab]")) q("[data-sab]").onclick = () => { this.zusatz = {}; this._seite(); };
      if (q("[data-styp]")) q("[data-styp]").onchange = (e) => { this.zusatz = { neuS: e.target.value }; this._seite(); };
      if (q("[data-sneu]")) q("[data-sneu]").onchange = (e) => {
        const v = e.target.value; if (!v) return;
        if (this.zusatz.neuS === "Fenster") { if (!r.window_sensor) r.window_sensor = v; else if (r.window_sensor !== v) r.weitere_fenster = [...new Set([...(r.weitere_fenster || []), v])]; }
        else { if (!r.temperature_sensor) r.temperature_sensor = v; else if (r.temperature_sensor !== v) r.weitere_fuehler = [...new Set([...(r.weitere_fuehler || []), v])]; }
        this.zusatz = {}; this._tippt = false; aendern();
      };
      box.querySelectorAll("[data-misch]").forEach((b) => b.onclick = () => { r.fuehler_mischung = b.dataset.misch; aendern(); });
      box.querySelectorAll("[data-hyst]").forEach((inp) => inp.onchange = () => { const k = inp.dataset.hyst, v = inp.value.trim().replace(",", "."); if (v === "") delete r[k]; else { const n = Math.max(0, Math.min(2, parseFloat(v))); if (isNaN(n)) return; r[k] = Math.round(n * 10) / 10; } this._tippt = false; aendern(); });
    }
    this._schrittEvents(box, () => this._s2speichern());
  }
  _hystAllg() { const v = (this.d?.optionen || {}).reg_hysterese; return String(v == null || v === "" ? 0.3 : v).replace(".", ","); }
  async _s2speichern() {
    const ohne = this.entwurf.rooms.find((r) => !r.climate);
    if (ohne) { this._msg = ["err", `„${ohne.name}“ braucht noch ein Thermostat.`]; this.raumIdx = this.entwurf.rooms.indexOf(ohne); this._seite(); return false; }
    const rooms = this.entwurf.rooms.map((r) => Object.fromEntries(Object.entries(r).filter(([, v]) => !(v === "" || (Array.isArray(v) && !v.length)))));
    if (!this._geaendert && JSON.stringify(rooms) === JSON.stringify(this.d.optionen.rooms || [])) return true;
    return this._speichern({ rooms });
  }

  /* Schritt 3: Heizzeiten */
  _s3(box) {
    const geregelt = (this.entwurf.rooms || []).filter((r) => r.ares_regelt);
    box.innerHTML = `<div class="karte" style="width:1240px;max-width:100%;padding:26px 32px;gap:14px">${this._kopf(3)}
      <h1 style="font-size:28px">Wann soll es warm sein?</h1>
      <p style="margin:-6px 0 0;font-size:15px;color:${HE}">Pro Raum bis zu 8 Wochenprogramme und 8 Heizzeiten pro Tag. Änderungen speichern sich sofort.</p>
      <div id="plan">${geregelt.length ? "" : `<div class="box leer">Noch kein Raum wird von ARES geregelt. Schalte in Schritt 2 bei einem Raum „ARES regelt diesen Raum“ ein.</div>`}</div>
      ${this._fuss(3)}</div>`;
    if (geregelt.length) {
      const ziel = box.querySelector("#plan");
      const los = () => { const k = document.createElement("ares-heizplan-card"); k.setConfig({}); k.hass = this._h; ziel.appendChild(k); this._karte = k; };
      customElements.get("ares-heizplan-card") ? los() : customElements.whenDefined("ares-heizplan-card").then(los);
    }
    this._schrittEvents(box, async () => true);
  }

  /* Schritt 4: Licht & Personen */
  _lichtKandidaten() {
    const h = this._h, LICHT = /licht|lampe|leuchte|light|lamp|beleuchtung|led|strahler|spot|deckenlicht|stehlampe|lichterkette/i;
    const bereich = (e) => { const en = h.entities?.[e]; const a = en?.area_id || (en?.device_id && h.devices?.[en.device_id]?.area_id); return a ? (h.areas?.[a]?.name || a) : "Ohne Raum"; };
    const raus = (e) => { const en = h.entities?.[e]; return en && (["browser_mod", "ares_smart_home"].includes(en.platform) || en.hidden || en.entity_category); };
    const alle = Object.keys(h.states).filter((e) => (e.startsWith("light.") || e.startsWith("switch.")) && !raus(e));
    const RELAIS = /\b1pm\b|plus 1|pro ?[1-4]|\bmini\b|dimmer|wall switch|wandschalter|relay|relais|\bbasic\b|zbmini|gang switch|one-channel|unterputzschalter/i;
    const KEIN = /plug|steckdose|stecker|socket|outlet|ventilator|pumpe|heiz|boiler|\btv\b|\bpc\b|child lock|indicator|internet/i;
    const geraet = (e) => { const d = h.devices?.[h.entities?.[e]?.device_id]; return d ? `${d.manufacturer || ""} ${d.model || ""}` : ""; };
    const txt = (e) => e + " " + (h.states[e].attributes.friendly_name || "");
    const lichter = alle.filter((e) => e.startsWith("light.") || LICHT.test(txt(e)) || (RELAIS.test(txt(e) + " " + geraet(e)) && !KEIN.test(txt(e) + " " + geraet(e))));
    const andere = alle.filter((e) => !lichter.includes(e));
    return { lichter, andere, bereich, geraet };
  }
  _sLicht(box) {
    const o = this.entwurf, h = this._h, { lichter, andere, bereich, geraet } = this._lichtKandidaten();
    const bm = (e) => ["browser_mod"].includes(h.entities?.[e]?.platform) || !h.states[e];
    if (!this._lWahl) { this._lWahl = new Set((o.lights || []).filter((e) => !bm(e))); if (this._lWahl.size !== (o.lights || []).length) this._geaendert = true; }
    if (!this._pWahl) this._pWahl = new Set(o.persons || []);
    const wahl = this._lWahl, such = (this._lSuch || "").toLowerCase();
    const liste = [...new Set([...lichter, ...(this._lAndere ? andere : []), ...[...wahl].filter((e) => !lichter.includes(e) && h.states[e])])]
      .filter((e) => !such || (this._n(e) + " " + e + " " + bereich(e)).toLowerCase().includes(such));
    const gruppen = {}; liste.forEach((e) => (gruppen[bereich(e)] = gruppen[bereich(e)] || []).push(e));
    const namen = Object.keys(gruppen).sort((a, b) => a === "Ohne Raum" ? 1 : b === "Ohne Raum" ? -1 : a.localeCompare(b, "de"));
    const personen = Object.keys(h.states).filter((e) => e.startsWith("person.") && (h.states[e].attributes.device_trackers || []).length);
    const an = (e) => h.states[e]?.state === "on";
    box.innerHTML = `<div class="karte" style="width:1040px;max-width:100%;padding:26px 40px;gap:14px">${this._kopf(4)}
      <h1 style="font-size:28px">Welche Lichter soll ARES kennen?</h1>
      <p style="margin:-6px 0 0;font-size:15px;color:${HE};line-height:1.5">ARES hat ${lichter.length} Lampen und Lichtschalter gefunden. Hak an, welche ARES beobachten soll – es merkt sich, wann du sie einschaltest, und fragt dann, ob es das übernehmen soll. Ohne dein OK schaltet ARES nie ein Licht.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
        <input type="text" data-lsuch placeholder="Suchen, z. B. Küche oder Decke …" value="${esc(this._lSuch || "")}" style="flex:1;min-width:220px">
        <button class="leise k g" data-lalle>Alle gefundenen anhaken</button><button class="leise k" data-lkeine>Keine</button>
        <span style="font-size:13px;color:${MU}"><b style="color:${TX}">${wahl.size}</b> ausgewählt</span></div>
      <div style="display:flex;flex-direction:column;gap:12px;max-height:46vh;overflow:auto;padding-right:4px">
        ${namen.length ? namen.map((g) => `<div class="box" style="padding:12px 14px;display:flex;flex-direction:column;gap:6px">
          <div style="display:flex;justify-content:space-between;align-items:center"><span class="cap">${esc(g)}</span><button data-lgruppe="${esc(g)}" style="background:none;border:0;color:${G};font-size:12px;font-weight:600">${gruppen[g].every((e) => wahl.has(e)) ? "keine" : "alle"}</button></div>
          <div class="zwei" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px">${gruppen[g].map((e) => `<label style="display:flex;align-items:center;gap:10px;background:${K3};border:1px solid ${wahl.has(e) ? "#5a4e3c" : LI};border-radius:10px;padding:8px 10px;cursor:pointer;min-height:44px">
            <input type="checkbox" data-l="${e}" ${wahl.has(e) ? "checked" : ""} style="width:22px;height:22px;accent-color:${G};flex:none">
            <span style="flex:1;min-width:0"><span style="display:block;font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(this._n(e))}</span><span style="font-size:11px;color:${MU2}">${e.startsWith("switch.") ? "Schalter" : "Licht"}${geraet(e).trim() ? " · " + esc(geraet(e).trim()) : ""}</span></span>
            <span style="font-size:12px;color:${an(e) ? "#f2c46a" : MU2}">${an(e) ? "an" : "aus"}</span></label>`).join("")}</div></div>`).join("")
          : `<div class="leer">Nichts gefunden.</div>`}</div>
      <label class="sw" style="font-size:13px;color:${HE}">Auch andere Schalter zeigen (${andere.length}) – z. B. Steckdosen, an denen eine Lampe hängt<input type="checkbox" data-landere ${this._lAndere ? "checked" : ""}></label>
      <div class="box" style="display:flex;flex-direction:column;gap:8px"><div class="cap">Wer wohnt hier? (für „Licht an beim Heimkommen“)</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${personen.length ? personen.map((p) => `<label style="display:flex;align-items:center;gap:8px;background:${K3};border:1px solid ${this._pWahl.has(p) ? "#5a4e3c" : LI};border-radius:10px;padding:8px 12px;min-height:44px;cursor:pointer">
          <input type="checkbox" data-p="${p}" ${this._pWahl.has(p) ? "checked" : ""} style="width:22px;height:22px;accent-color:${G}"><span style="font-weight:600">${esc(this._n(p))}</span><span style="font-size:12px;color:${MU2}">${h.states[p].state === "home" ? "zu Hause" : "weg"}</span></label>`).join("")
          : `<span style="font-size:14px;color:${MU2}">Keine Personen mit Handy gefunden.</span>`}</div></div>
      ${this._fuss(4)}</div>`;
    const neu = () => { this._geaendert = true; this._seite(); };
    box.querySelectorAll("[data-l]").forEach((c) => c.onchange = () => { c.checked ? wahl.add(c.dataset.l) : wahl.delete(c.dataset.l); neu(); });
    box.querySelectorAll("[data-p]").forEach((c) => c.onchange = () => { c.checked ? this._pWahl.add(c.dataset.p) : this._pWahl.delete(c.dataset.p); neu(); });
    box.querySelectorAll("[data-lgruppe]").forEach((b) => b.onclick = () => { const g = gruppen[b.dataset.lgruppe], alle = g.every((e) => wahl.has(e)); g.forEach((e) => alle ? wahl.delete(e) : wahl.add(e)); neu(); });
    box.querySelector("[data-lalle]").onclick = () => { lichter.forEach((e) => wahl.add(e)); neu(); };
    box.querySelector("[data-lkeine]").onclick = () => { wahl.clear(); neu(); };
    box.querySelector("[data-landere]").onchange = (e) => { this._lAndere = e.target.checked; this._seite(); };
    const s = box.querySelector("[data-lsuch]"); s.oninput = () => { this._lSuch = s.value; clearTimeout(this._lst); this._lst = setTimeout(() => { this._seite(); const n = this.shadowRoot.querySelector("[data-lsuch]"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 300); };
    this._schrittEvents(box, async () => {
      const lights = [...wahl], persons = [...this._pWahl];
      if (!this._geaendert && JSON.stringify(lights) === JSON.stringify(this.d.optionen.lights || []) && JSON.stringify(persons) === JSON.stringify(this.d.optionen.persons || [])) return true;
      o.lights = lights; o.persons = persons;
      return this._speichern({ lights, persons });
    });
  }

  /* Schritt 5: Solar – ARES sucht alles selbst */
  _solarFinden() {
    const h = this._h, R = {};
    const ROLLEN = [["pv_leistung", "Solarleistung"], ["wechselrichter_leistung", "Wechselrichter → Haus"], ["akku_soc", "Akku-Ladestand"], ["akku_laden", "Akku lädt"],
      ["akku_entladen", "Akku entlädt"], ["netz_leistung", "Netz (+ Bezug / − Einspeisung)"], ["wechselrichter_heute", "Erzeugt heute"], ["einspeisung_heute", "Eingespeist heute"]];
    ROLLEN.forEach(([k]) => R[k] = []);
    const raus = (e) => { const en = h.entities?.[e]; return en && (["browser_mod", "mobile_app", "ares_smart_home"].includes(en.platform) || en.hidden || en.disabled_by); };
    Object.keys(h.states).filter((e) => e.startsWith("sensor.") && !raus(e)).forEach((e) => {
      const a = h.states[e].attributes, t = (e + " " + (a.friendly_name || "")).toLowerCase(), u = a.unit_of_measurement || "", dc = a.device_class;
      if (/forecast|prognose|gesch(ä|ae)tzt|estimat|vorhersage|predict|auslastung|usage|memory|arbeitsspeicher|speicherplatz|disk|cpu|\bram\b/.test(t)) return;
      if (["unavailable", "unknown"].includes(h.states[e].state)) return;
      const watt = dc === "power" || ["W", "kW"].includes(u), kwh = dc === "energy" || ["kWh", "Wh"].includes(u), proz = u === "%" || dc === "battery";
      const pv = /\bpv\b|_pv|pv_|solar|photovolt|panel|modul|mppt|balkonkraft|string/.test(t), wr = /wechselrichter|inverter|\bwr\b|_wr_|wr_|dtu|hoymiles|opendtu|ahoy|growatt|noah|deye|fronius|sma_|huawei|ecoflow|anker|zendure/.test(t);
      const netz = /netz|grid|bezug|einspeis|smart.?meter|stromz(ä|ae)hler|zaehler|3em|hausanschluss|import|export/.test(t), akku = /akku|batter|speicher|noah|powerstation|\bsoc\b|_soc|soc_|ladestand/.test(t);
      if (watt) {
        if (akku && /entlad|discharg/.test(t)) R.akku_entladen.push(e);
        else if (akku && /lade|charg/.test(t)) R.akku_laden.push(e);
        else if (netz && !pv) R.netz_leistung.push(e);
        else if (pv && !akku && !netz) R.pv_leistung.push(e);
        else if (wr && !akku && !netz && /ac|ausgang|output|leistung|power/.test(t)) R.wechselrichter_leistung.push(e);
      } else if (kwh && /heute|today|daily|tages|_day\b|yield_day/.test(t)) {
        if (/einspeis|export|feed|zur(ü|ue)ck/.test(t)) R.einspeisung_heute.push(e);
        else if (pv || wr) R.wechselrichter_heute.push(e);
      } else if (proz && /\bsoc\b|_soc|soc_|ladestand|state_of_charge|akku|speicher|noah|powerstation|hausbatterie|stromspeicher/.test(t) && !/temp|gesundheit|health|soh/.test(t)) R.akku_soc.push(e);
    });
    // Gesamtwerte nach vorne (z. B. „PV gesamt“, „total“)
    Object.values(R).forEach((l) => l.sort((a, b) => (/gesamt|total|summe|ac\b/.test(b) ? 1 : 0) - (/gesamt|total|summe|ac\b/.test(a) ? 1 : 0)));
    return { ROLLEN, R };
  }
  _sSolar(box) {
    const o = this.entwurf, { ROLLEN, R } = this._solarFinden(), liste = (v) => Array.isArray(v) ? v : v ? [v] : [];
    if (!this._solWahl) {
      this._solWahl = {};
      const hatSchon = ROLLEN.some(([k]) => liste(o[k]).length);
      ROLLEN.forEach(([k]) => {
        // schon eingestellt → so lassen; sonst ARES-Vorschlag: Ladestand alle Akkus, sonst je Rolle der beste Treffer
        const ges = R[k].filter((e) => /gesamt|total|summe/.test(e));
        this._solWahl[k] = new Set(hatSchon ? liste(o[k]) : k === "akku_soc" ? (ges.length ? ges.slice(0, 1) : R[k]) : R[k].slice(0, 1));
      });
    }
    const W = this._solWahl, gefunden = ROLLEN.reduce((n, [k]) => n + R[k].length, 0);
    box.innerHTML = `<div class="karte" style="width:1040px;max-width:100%;padding:26px 40px;gap:14px">${this._kopf(5)}
      <h1 style="font-size:28px">${gefunden ? "Hast du eine Solaranlage?" : "Keine Solaranlage gefunden"}</h1>
      <p style="margin:-6px 0 0;font-size:15px;color:${HE};line-height:1.5">${gefunden ? `ARES hat ${gefunden} passende Sensoren gefunden und die wahrscheinlichsten schon angehakt. Stimmt etwas nicht, nimm das Häkchen weg oder setz es woanders. Keine Anlage? Einfach alle Häkchen weg und „Weiter“.` : "ARES hat keine Sensoren für Solar, Akku oder Netz gefunden. Du kannst diesen Schritt überspringen – später geht das auch unter „Solar“."}</p>
      <div style="display:flex;flex-direction:column;gap:10px;max-height:50vh;overflow:auto;padding-right:4px">
        ${ROLLEN.filter(([k]) => R[k].length || W[k].size).map(([k, n]) => { const l = [...new Set([...R[k], ...W[k]])]; return `<div class="box" style="padding:12px 14px;display:flex;flex-direction:column;gap:6px">
          <div style="display:flex;justify-content:space-between;align-items:center"><span class="cap">${n}</span><span style="font-size:12px;color:${MU2}">${W[k].size} von ${l.length} angehakt</span></div>
          <div class="zwei" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px">${l.map((e) => `<label style="display:flex;align-items:center;gap:10px;background:${K3};border:1px solid ${W[k].has(e) ? "#5a4e3c" : LI};border-radius:10px;padding:8px 10px;cursor:pointer;min-height:44px">
            <input type="checkbox" data-sol="${k}|${e}" ${W[k].has(e) ? "checked" : ""} style="width:22px;height:22px;accent-color:${G};flex:none">
            <span style="flex:1;min-width:0;font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(this._n(e))}</span>
            <span style="font-family:'Space Grotesk';font-weight:700;white-space:nowrap">${this._wert(e)}</span></label>`).join("")}</div></div>`; }).join("")}</div>
      ${gefunden ? `<div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;font-size:14px;color:${HE}">
        <label style="display:flex;align-items:center;gap:8px">Akku-Größe <input type="text" inputmode="decimal" data-solz="akku_kapazitaet" value="${esc(o.akku_kapazitaet ?? "")}" style="width:80px"> kWh</label>
        <label style="display:flex;align-items:center;gap:8px">Strompreis <input type="text" inputmode="decimal" data-solz="strompreis" value="${esc(o.strompreis ?? 0.32)}" style="width:80px"> €/kWh</label>
        <button class="leise k" data-solkeine style="margin-left:auto">Keine Solaranlage</button></div>` : ""}
      ${this._fuss(5)}</div>`;
    box.querySelectorAll("[data-sol]").forEach((c) => c.onchange = () => { const [k, e] = c.dataset.sol.split("|"); c.checked ? W[k].add(e) : W[k].delete(e); this._geaendert = true; this._seite(); });
    box.querySelectorAll("[data-solz]").forEach((i) => i.onchange = () => { const v = parseFloat(String(i.value).replace(",", ".")); o[i.dataset.solz] = isNaN(v) ? null : v; this._geaendert = true; });
    const kk = box.querySelector("[data-solkeine]"); if (kk) kk.onclick = () => { Object.values(W).forEach((s) => s.clear()); this._geaendert = true; this._seite(); };
    this._schrittEvents(box, async () => {
      if (!this._geaendert) return true;
      const teil = {}; ROLLEN.forEach(([k]) => { teil[k] = [...W[k]]; o[k] = teil[k]; });
      ["akku_kapazitaet", "strompreis"].forEach((k) => { if (o[k] != null) teil[k] = o[k]; });
      return this._speichern(teil);
    });
  }

  /* Schritt 6: Benachrichtigungen */
  _s4(box) {
    const o = this.entwurf, sw = (k, n, text) => `<label class="sw"><span>${n}${text ? `<br><span style="font-size:12px;color:${MU2}">${text}</span>` : ""}</span><input type="checkbox" data-sw="${k}" ${(o[k] ?? (k === "wochenbericht" || k === "batterie_melden")) ? "checked" : ""}></label>`;
    box.innerHTML = `<div class="karte" style="width:880px;max-width:100%;padding:30px 44px;gap:16px">${this._kopf(6)}
      <h1 style="font-size:32px">Wie soll ARES Bescheid sagen?</h1>
      <p style="margin:-8px 0 0;font-size:15px;color:${HE};line-height:1.5">ARES meldet sich nur, wenn es etwas gelernt hat oder der Holzkessel Holz braucht. In der Ruhezeit bleibt es still.</p>
      <div class="zwei" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px">
        <div class="box" style="display:flex;flex-direction:column;gap:10px"><span class="cap">Ansage</span>
          <div style="font-size:13px;color:${MU}">Sprachdienst</div>${this._selectFrei("tts", o.tts_entity, 'data-v="tts_entity"', "Kein Sprachdienst")}
          <div style="font-size:13px;color:${MU}">Lautsprecher</div>${this._selectFrei("player", o.media_player, 'data-v="media_player"', "Kein Lautsprecher")}</div>
        <div class="box" style="display:flex;flex-direction:column;gap:4px"><span class="cap">Wann</span>
          ${sw("ansage_vorschlag", "Neuer Vorschlag", "„ARES hat etwas gelernt …“")}
          ${sw("ansage_holz", "Holz nachlegen", "nur bei Holzkessel")}
          ${sw("wochenbericht", "Wochenbericht", "einmal pro Woche eine kurze Zusammenfassung")}
          ${sw("batterie_melden", "Batterie schwach", `ab ${o.batterie_warnen ?? 25} % – einstellbar unter „Läuft alles?“`)}</div></div>
      <div class="box" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span class="cap" style="margin-right:auto">Nachricht ans Handy</span>
        <select data-v="benachrichtigung" style="min-width:260px"><option value="">nur in Home Assistant</option>${(this.d.benachrichtigungen || []).filter((x) => !["notify", "send_message", "persistent_notification"].includes(x)).map((x) => `<option value="${x}" ${x === o.benachrichtigung ? "selected" : ""}>${esc(x.replace(/^mobile_app_/, "Handy: ").replace(/^alexa_media_/, "Alexa: ").replace(/_/g, " "))}</option>`).join("")}</select></div>
      <div class="box" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span class="cap" style="margin-right:auto">Ruhezeit</span>
        <span style="font-size:14px;color:${HE}">von</span><input type="time" data-v="ruhe_von" value="${esc(String(o.ruhe_von || "22:00").slice(0, 5))}">
        <span style="font-size:14px;color:${HE}">bis</span><input type="time" data-v="ruhe_bis" value="${esc(String(o.ruhe_bis || "07:00").slice(0, 5))}"></div>
      <div style="font-size:13px;color:${MU2}">Alle weiteren Einstellungen (Licht, Solar, Sicherheit, Regel-Feinheiten) findest du unter <button data-experte style="background:none;border:0;color:${G};font-size:13px;padding:0;text-decoration:underline">Experten-Einstellungen</button>.</div>
      ${this._fuss(6, "Fertig")}</div>`;
    box.querySelectorAll("[data-sw]").forEach((c) => c.onchange = () => { o[c.dataset.sw] = c.checked; this._geaendert = true; });
    box.querySelectorAll("[data-v]").forEach((c) => c.onchange = () => { o[c.dataset.v] = c.type === "time" && c.value ? c.value + ":00" : c.value; this._geaendert = true; });
    box.querySelector("[data-experte]").onclick = () => { history.pushState(null, "", "/config/integrations/integration/ares_smart_home"); window.dispatchEvent(new CustomEvent("location-changed")); };
    this._schrittEvents(box, async () => {
      if (!this._geaendert) return true;
      const teil = {}; ["tts_entity", "media_player", "ruhe_von", "ruhe_bis", "benachrichtigung"].forEach((k) => teil[k] = o[k] || null);
      ["ansage_vorschlag", "ansage_holz", "wochenbericht", "batterie_melden"].forEach((k) => teil[k] = !!(o[k] ?? (k === "wochenbericht" || k === "batterie_melden")));
      return this._speichern(teil);
    });
  }

  /* ------------------------------------------------------------------ Seite 3: Anlage */
  /* ------------------------------------------------------------------ Heizung → Räume: alles zu einem Raum */
  _offenAktiv() { const nun = new Date().toISOString().slice(0, 16); return (this.d?.offen || []).filter((v) => !(v.warten_bis && v.warten_bis > nun)); }
  _aresKlima(r) { if (!r?.climate) return null; return this._regler().find((e) => (this._h.states[e].attributes.thermostate || []).includes(r.climate)) || null; }
  _raumSig() {
    const rs = this.entwurf?.rooms || [], r = rs[this.raumIdx], k = this._aresKlima(r), a = (k && this._h.states[k]?.attributes) || {};
    const fu = r ? [r.temperature_sensor, ...(r.weitere_fuehler || []), r.window_sensor, ...(r.weitere_fenster || []), r.climate].filter(Boolean).map((e) => this._h.states[e]?.state + (this._h.states[e]?.attributes.current_temperature ?? "")).join() : "";
    const alle = rs.map((x) => { const s = this._h.states[this._aresKlima(x)]; return s ? [s.state, s.attributes.current_temperature, s.attributes.temperature, s.attributes.hvac_action, s.attributes.fenster].join() : ""; }).join("|");
    return [k && this._h.states[k]?.state, a.current_temperature, a.temperature, a.ventil, a.grund, a.preset_mode, a.plan, fu, alle, (this.d?.offen || []).length].join("~");
  }
  _raeumeSeite(box) {
    if (this._finden) return this._findenSeite(box);
    const rs = this.entwurf.rooms;
    if (!rs.length) {
      box.innerHTML = `<div class="karte" style="width:880px;max-width:100%;padding:30px 44px;gap:16px"><h1 style="font-size:30px">Räume</h1>
        <p style="margin:0;font-size:15px;color:${HE};line-height:1.6">Noch kein Raum eingerichtet. ARES sucht deine Thermostate, Fühler und Fenster selbst – danach landest du automatisch hier.</p>
        <button class="gold" data-rfinden style="align-self:flex-start">Geräte automatisch finden</button></div>`;
      box.querySelector("[data-rfinden]").onclick = () => { this.reiter = "raeume"; this._wechsel(); this._findenStart(); };
      return;
    }
    if (this.raumIdx >= rs.length) this.raumIdx = rs.length - 1;
    const r = rs[this.raumIdx], kid = this._aresKlima(r), ks = kid ? this._h.states[kid] : null, a = ks?.attributes || {};
    const z = this.zusatz || {};
    const liste = rs.map((x, i) => {
      const s = this._h.states[this._aresKlima(x)], xa = s?.attributes || {};
      const ic = !s ? "" : xa.fenster ? "🪟" : xa.hvac_action === "heating" ? "🔥" : s.state === "off" ? "⏻" : "✓";
      const vs = (this.d.offen || []).filter((v) => v.daten?.raum === x.id && !(v.warten_bis && v.warten_bis > new Date().toISOString().slice(0, 16))).length;
      return `<button data-rw="${i}" style="text-align:left;display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:50px;border-radius:12px;padding:6px 12px;background:${i === this.raumIdx ? "#2a2318" : K1};border:${i === this.raumIdx ? `2px solid ${G}` : `1px solid ${LI}`};color:${TX}">
        <span style="min-width:0"><b style="font-size:15px">${esc(x.name)}</b><br><span style="font-size:12px;color:${MU}">${xa.current_temperature != null ? `${F(xa.current_temperature)}° · Soll ${F(xa.temperature)}` : !x.ares_regelt ? "nur beobachten" : "–"}</span></span>
        <span style="display:flex;gap:6px;align-items:center">${vs ? `<span style="background:#c0563a;color:#fff;border-radius:999px;padding:1px 7px;font-size:12px">${vs}</span>` : ""}${ic}</span></button>`;
    }).join("");
    const modus = !r.ares_regelt ? "aus" : r.ares_test ? "test" : "an";
    const seg = (attr, items, akt) => `<div role="radiogroup" style="display:inline-flex;flex-wrap:wrap;border:1px solid ${LI};border-radius:12px;overflow:hidden">${items.map(([k, n]) => `<button role="radio" aria-checked="${k === akt}" ${attr}="${k}" style="min-height:34px;padding:6px 11px;border:0;font-size:12.5px;font-weight:600;background:${k === akt ? G : K3};color:${k === akt ? "#1a1408" : HE}">${n}</button>`).join("")}</div>`;
    const hv = ks ? (a.preset_mode === "boost" ? "boost" : ks.state) : "";
    const jetzt = `<div class="karte" style="padding:14px 18px;gap:9px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        ${z.umbenennen ? `<div style="display:flex;gap:8px"><input type="text" data-umname value="${esc(r.name)}" style="font-size:18px;width:260px"><button class="gold k" data-umok>OK</button></div>`
          : `<h1 style="font-size:26px;cursor:pointer" data-um title="Antippen zum Umbenennen">${esc(r.name)} <span style="font-size:13px;color:${MU2};font-family:Inter;font-weight:400">✎</span></h1>`}
        ${seg("data-rmodus", [["aus", "Beobachten"], ["test", "Testen"], ["an", "ARES regelt"]], modus)}</div>
      ${ks ? `<div style="display:grid;grid-template-columns:repeat(3,auto);justify-content:start;gap:8px 26px">
        <div><div class="cap" style="color:${MU}" title="Temperatur, nach der ARES regelt">Ist</div><div style="font-family:'Space Grotesk';font-size:32px;font-weight:700">${F(a.current_temperature)}°</div></div>
        <div><div class="cap" style="color:${MU}">Soll</div><div style="font-family:'Space Grotesk';font-size:32px;font-weight:700">${F(a.temperature)}°</div></div>
        <div><div class="cap" style="color:${MU}">Ventil</div><div style="font-family:'Space Grotesk';font-size:32px;font-weight:700;color:${a.ventil > 0 ? "#ffb08a" : TX}">${a.ventil ?? "–"} %</div></div>
        <div style="grid-column:1/-1;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap"><span class="cap" style="color:${MU}">Was ARES macht</span><span style="font-size:16px;font-weight:700">${esc(a.grund || (a.hvac_action === "heating" ? "Heizt" : "Ruht"))}</span><span style="font-size:13px;color:${MU}">${esc(a.plan || "")}</span></div></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">${seg("data-rhvac", [["auto", "Automatik"], ["heat", "Manuell"], ["off", "Aus"], ["boost", "Boost"]], hv)}${hv === "heat" ? `<span style="display:inline-flex;align-items:center;gap:6px;font-size:13px;color:${MU}" title="Im Manuell-Betrieb hält ARES diese Temperatur fest – ohne Heizzeiten">Fest auf
            <button class="x" data-rsoll="-0.5" aria-label="kälter" style="width:30px;height:30px;min-height:30px">−</button><b style="color:${TX};min-width:48px;text-align:center">${F(a.temperature)}°</b><button class="x" data-rsoll="0.5" aria-label="wärmer" style="width:30px;height:30px;min-height:30px">+</button></span>` : ""}${this._boostStepper()}
          </div>`
        : `<div style="font-size:14px;color:${HE}">Für diesen Raum gibt es noch kein ARES-Thermostat. Stell oben auf „ARES regelt“ oder „Testen“ – dann erscheint es nach dem Speichern.</div>`}</div>`;
    // Vorschläge für diesen Raum
    const nun = new Date().toISOString().slice(0, 16);
    const vor = (this.d.offen || []).filter((v) => v.daten?.raum === r.id);
    const vorschlaege = `<div class="karte" style="padding:13px 18px;gap:8px;border-color:${vor.length ? "#5a4e3c" : LI}">
      <div style="display:flex;justify-content:space-between;align-items:center"><span class="cap">ARES schlägt vor</span><span style="font-size:12px;color:${MU2}">${vor.length ? `${vor.length} für diesen Raum` : "gerade nichts"}</span></div>
      ${this._msg ? `<div class="msg ${this._msg[0]}">${esc(this._msg[1])}</div>` : ""}
      ${vor.length ? vor.map((v) => { const wartet = v.warten_bis && v.warten_bis > nun;
        return `<div class="box" style="display:flex;flex-direction:column;gap:8px;padding:12px 14px;${wartet ? "opacity:.7" : ""}">
          <div>${v.vergleich && v.vergleich.auf_neu != null ? `<div style="font-size:13.5px;font-weight:600">Heizverhalten gelernt – so verändert es sich:</div>${this._vergleich(v)}` : `<div style="font-size:13.5px;font-weight:600;line-height:1.4" title="${esc((v.details || []).join(" · "))}">${esc(v.text || v.titel)}</div>`}
            <div style="font-size:12px;color:${MU2};margin-top:2px">${wartet ? "" : ""}${wartet ? ` · beobachtet weiter bis ${esc(v.warten_bis.slice(8, 10) + "." + v.warten_bis.slice(5, 7) + ".")}` : ""}</div></div>
          ${(() => { const [emp, grund] = this._empfehlung(v);
            const kn = (a, txt, tip) => `<button class="${emp === a ? "gold" : "leise"} k${a === "abwarten" && emp !== a ? " g" : ""}" data-ent="${esc(v.id)}" data-a="${a}"${tip ? ` title="${tip}"` : ""}>${emp === a ? "★ " : ""}${txt}</button>`;
            return `<div style="display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;background:#2a2318;border-radius:8px;padding:7px 10px;font-size:13px"><b style="color:${G}">ARES empfiehlt: ${({ ok: "Annehmen", abwarten: "Weiter beobachten", nein: "Nein" })[emp]}</b><span style="color:${HE}">${esc(grund)}</span></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">${kn("ok", "Annehmen")}${kn("abwarten", "Weiter beobachten", "ARES sammelt noch 3 Tage Messungen und fragt dann noch einmal – mit genaueren Zahlen.")}${kn("nein", "Nein")}</div>`; })()}</div>`; }).join("")
        : `<div style="font-size:14px;color:${MU}">ARES beobachtet weiter. Sobald es etwas Sicheres gelernt hat, steht es hier – nichts wird ohne dein OK geändert.</div>`}
</div>`;
    // Regelung
    const misch = r.fuehler_mischung || "mittel";
    const regelung = `<div class="karte" style="padding:13px 18px;gap:8px">
      <div style="display:flex;justify-content:space-between;align-items:center"><span class="cap">Regelung · wonach regeln</span><span style="font-size:12px;color:${MU2}">nur dieser Raum</span></div>
      ${seg("data-misch", [["mittel", "Mittelwert"], ["raum", "Raumfühler"], ["zusatz", "Thermostat"], ["min", "Kältester"], ["max", "Wärmster"]], misch)}
      <div style="display:flex;gap:14px;flex-wrap:wrap" title="Leer = allgemein (${this._hystAllg()} K). Beispiel Soll 17 °C, 0,2 / 0,3: aus bei 17,2 °C, an bei 16,7 °C.">
        <label style="display:flex;align-items:center;gap:8px;font-size:14px">Über Soll heizen <input type="text" inputmode="decimal" data-hyst="schaltabstand_oben" value="${r.schaltabstand_oben == null ? "" : String(r.schaltabstand_oben).replace(".", ",")}" placeholder="${this._hystAllg()}" style="width:52px"> K</label>
        <label style="display:flex;align-items:center;gap:8px;font-size:14px">Unter Soll anfangen <input type="text" inputmode="decimal" data-hyst="schaltabstand_unten" value="${r.schaltabstand_unten == null ? "" : String(r.schaltabstand_unten).replace(".", ",")}" placeholder="${this._hystAllg()}" style="width:52px"> K</label></div>
      <div style="display:flex;gap:22px;flex-wrap:wrap;font-size:14px">
        <label style="display:flex;align-items:center;gap:8px" title="bekommt Wärme zuerst, wenn sie knapp ist"><input type="checkbox" data-rflag="vorrang" ${r.vorrang ? "checked" : ""}> Vorrang-Raum</label>
        <label style="display:flex;align-items:center;gap:8px"><input type="checkbox" data-rflag="lernen" ${r.lernen !== false ? "checked" : ""}> In diesem Raum lernen</label></div>
      <label style="display:flex;align-items:center;gap:10px;font-size:14px;flex-wrap:wrap" title="Ist dieser Kalender gerade „an“ (z. B. Schulferien), gelten in diesem Raum die Ferien-Programme – auch ohne den Ferien-Schalter.">Eigene Ferien
        <select data-rkal style="min-width:220px"><option value="">– wie das ganze Haus –</option>${Object.keys(this._h.states).filter((e) => e.startsWith("calendar.")).sort().map((e) => `<option value="${e}" ${r.ferien_kalender === e ? "selected" : ""}>${esc(this._n(e))}</option>`).join("")}</select>
        ${r.ferien_kalender ? `<span style="font-size:12px;color:${this._h.states[r.ferien_kalender]?.state === "on" ? "#9fe0a8" : MU2}">${this._h.states[r.ferien_kalender]?.state === "on" ? "gerade Ferien" : "gerade Schule"}</span>` : ""}</label></div>`;
    // Geräte
    const th = [r.climate, ...(r.weitere_thermostate || [])].filter(Boolean);
    const temp = [r.temperature_sensor, ...(r.weitere_fuehler || [])].filter(Boolean), fen = [r.window_sensor, ...(r.weitere_fenster || [])].filter(Boolean);
    const zeile = (e, typ, farbe, attr, i) => `<div class="zeile">${typ ? `<span class="typ" style="background:${farbe};width:auto;padding:3px 8px">${typ}</span>` : ""}<div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600">${esc(this._n(e))}</div><div style="font-size:12px;color:${MU};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e}</div></div>
      <span style="font-family:'Space Grotesk';font-size:16px;font-weight:700">${this._wert(e)}</span><button class="x" ${attr}="${i}" aria-label="entfernen">×</button></div>`;
    const gOffen = !!(z.geraete || z.neuTh || z.neuS || z.loeschen);
    const gKurz = `<div class="karte" style="padding:14px 22px;gap:8px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
      <span style="font-size:14px">🔧 <b>Geräte im Raum:</b> ${th.length} Thermostat${th.length === 1 ? "" : "e"} · ${temp.length} Fühler · ${fen.length} Fenster</span><button class="leise k g" data-gauf>Bearbeiten</button></div></div>`;
    const geraete = !gOffen ? "" : `<div data-gzu style="position:fixed;inset:0;background:rgba(0,0,0,.62);z-index:60;display:flex;align-items:center;justify-content:center;padding:20px">
      <div class="karte" style="padding:20px 26px;gap:12px;width:900px;max-width:96vw;max-height:92vh;overflow:auto;background:${K1}">
      <div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:20px;font-weight:700">Geräte im Raum · ${esc(r.name)}</span><button class="x" data-gx aria-label="schließen">×</button></div>
      <div style="font-size:12px;color:${MU2}">Änderungen werden sofort gespeichert.</div>
      <div class="zwei" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px">
        <div style="display:flex;flex-direction:column;gap:8px"><div style="font-size:13px;color:${MU}">Thermostate (${th.length}) · regeln gemeinsam</div>
          ${th.map((e, i) => zeile(e, "", "", "data-thx", i)).join("")}
          ${z.neuTh ? `<div style="display:flex;gap:6px">${this._select("klima", "", "data-thneu")}<button class="x" data-ab aria-label="abbrechen">×</button></div>` : `<button class="add" data-thadd>+ Thermostat</button>`}</div>
        <div style="display:flex;flex-direction:column;gap:8px"><div style="font-size:13px;color:${MU}">Fühler und Fenster</div>
          ${temp.map((e, i) => zeile(e, i === 0 ? "Raumfühler" : "Thermostat-Fühler", i === 0 ? "#ffb08a" : "#ffd39a", "data-tx", i)).join("")}
          ${fen.map((e, i) => zeile(e, "Fenster", "#9cc4ff", "data-fx", i)).join("")}
          ${z.neuS ? `<div style="display:flex;gap:6px"><select class="rolle" data-styp style="width:130px"><option ${z.neuS === "Temperatur" ? "selected" : ""}>Temperatur</option><option ${z.neuS === "Fenster" ? "selected" : ""}>Fenster</option></select>${this._select(z.neuS === "Fenster" ? "fenster" : "temp", "", "data-sneu")}<button class="x" data-ab aria-label="abbrechen">×</button></div>` : `<button class="add" data-sadd>+ Fühler oder Fenster</button>`}</div></div>
      <div style="font-size:12px;color:${MU2}">Der erste Temperatur-Fühler ist der Raumfühler, alle weiteren zählen als Thermostat-Fühler. Ist ein Fenster offen, gehen alle Thermostate im Raum zu.</div>
      <div style="display:flex;justify-content:space-between;align-items:center">${z.loeschen ? `<button class="leise k" data-rweg style="color:#e59a8c;border-color:#6a3a2e">Wirklich löschen?</button>` : `<button class="leise k" data-rweg>Raum löschen</button>`}<button class="gold k" data-gx>Fertig</button></div></div></div>`;
    box.innerHTML = `<div class="gl" style="display:flex;gap:18px;width:1280px;max-width:100%;align-items:flex-start">
      <div style="width:210px;display:flex;flex-direction:column;gap:8px;flex:none">
        <div style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:${MU2}">Alle Räume
          <div style="display:flex;gap:6px"><button class="leise k" data-alle="auto" style="flex:1;min-height:32px;padding:4px 8px;font-size:12.5px">Automatik</button><button class="leise k" data-alle="heat" style="flex:1;min-height:32px;padding:4px 8px;font-size:12.5px">Manuell</button></div></div>${this._msg && this._msg[1].startsWith("Alle Räume") ? `<div class="msg ${this._msg[0]}" style="font-size:12px">${esc(this._msg[1])}</div>` : ""}${liste}
        ${z.neuRaum ? `<div style="display:flex;gap:6px"><input type="text" data-neuname placeholder="Name" style="flex:1;min-width:0"><button class="gold k" data-neuok>OK</button></div>` : `<button class="add" data-rneu>+ Raum</button>`}
        <button class="leise k g" data-rfinden2 style="margin-top:6px">Geräte automatisch finden</button></div>
      <div class="zwei" style="flex:1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start;min-width:0">
        <div style="display:flex;flex-direction:column;gap:14px;min-width:0">${jetzt}${vorschlaege}</div>
        <div style="display:flex;flex-direction:column;gap:14px;min-width:0">
          <div class="karte" style="padding:13px 18px;gap:8px"><div style="display:flex;justify-content:space-between;align-items:center"><span class="cap">Heizzeiten</span><button class="leise k g" data-hzeiten>Ändern</button></div>${this._heizzeitenKurz(a)}</div>
          ${regelung}${gKurz}</div></div></div>${geraete}`;
    const q = (s) => box.querySelector(s), alle = (s) => box.querySelectorAll(s);
    const speichern = async () => {
      const rooms = this.entwurf.rooms.map((x) => Object.fromEntries(Object.entries(x).filter(([, v]) => !(v === "" || (Array.isArray(v) && !v.length)))));
      const ok = await this._speichern({ rooms }); if (ok) { this._msg = null; this._sig = null; } this._seite(); return ok;
    };
    alle("[data-rw]").forEach((b) => b.onclick = () => { this.raumIdx = +b.dataset.rw; this.zusatz = {}; this._msg = null; this._seite(); });
    alle("[data-rmodus]").forEach((b) => b.onclick = () => { const k = b.dataset.rmodus; r.ares_regelt = k !== "aus"; if (k === "test") r.ares_test = true; else delete r.ares_test; speichern(); });
    alle("[data-rsoll]").forEach((b) => b.onclick = () => { if (!kid) return;
      const t = Math.max(5, Math.min(30, (+a.temperature || 20) + +b.dataset.rsoll)); this._h.callService("climate", "set_temperature", { entity_id: kid, temperature: t }); });
    alle("[data-alle]").forEach((b) => b.onclick = () => {
      const ids = this._regler(); if (!ids.length) return;
      this._h.callService("climate", "set_hvac_mode", { entity_id: ids, hvac_mode: b.dataset.alle });
      this._msg = ["ok", b.dataset.alle === "heat" ? "Alle Räume stehen auf Manuell – ARES hält die jetzige Temperatur, ohne Heizzeiten." : "Alle Räume laufen wieder nach ihren Heizzeiten (Automatik)."]; setTimeout(() => this._seite(), 600); });
    alle("[data-rhvac]").forEach((b) => b.onclick = () => {
      if (!kid) return; const k = b.dataset.rhvac;
      if (k === "boost") this._h.callService("climate", "set_preset_mode", { entity_id: kid, preset_mode: a.preset_mode === "boost" ? "none" : "boost" });
      else this._h.callService("climate", "set_hvac_mode", { entity_id: kid, hvac_mode: k });
    });
    alle("[data-misch]").forEach((b) => b.onclick = () => { r.fuehler_mischung = b.dataset.misch; speichern(); });
    alle("[data-hyst]").forEach((inp) => { inp.onfocus = () => this._tippt = true; inp.onblur = () => this._tippt = false;
      inp.onchange = () => { const k = inp.dataset.hyst, v = inp.value.trim().replace(",", "."); if (v === "") delete r[k]; else { const n = parseFloat(v); if (isNaN(n)) return; r[k] = Math.round(Math.max(0, Math.min(2, n)) * 10) / 10; } this._tippt = false; speichern(); }; });
    alle("[data-rflag]").forEach((c) => c.onchange = () => { r[c.dataset.rflag] = c.checked; speichern(); });
    alle("[data-rkal]").forEach((c) => c.onchange = () => { if (c.value) r.ferien_kalender = c.value; else delete r.ferien_kalender; speichern(); });
    if (q("[data-um]")) q("[data-um]").onclick = () => { this.zusatz = { umbenennen: 1 }; this._seite(); };
    if (q("[data-umok]")) { const ok = () => { const v = q("[data-umname]").value.trim(); if (v) r.name = v; this.zusatz = {}; speichern(); }; q("[data-umok]").onclick = ok; q("[data-umname]").onkeydown = (e) => { if (e.key === "Enter") ok(); }; q("[data-umname]").focus(); this._tippt = true; }
    alle("[data-thx]").forEach((b) => b.onclick = () => { const l = [r.climate, ...(r.weitere_thermostate || [])].filter(Boolean); if (l.length <= 1) { this._msg = ["err", "Ein Raum braucht mindestens ein Thermostat."]; return this._seite(); } l.splice(+b.dataset.thx, 1); r.climate = l[0]; r.weitere_thermostate = l.slice(1); speichern(); });
    alle("[data-tx]").forEach((b) => b.onclick = () => { const l = [r.temperature_sensor, ...(r.weitere_fuehler || [])].filter(Boolean); l.splice(+b.dataset.tx, 1); r.temperature_sensor = l[0] || ""; r.weitere_fuehler = l.slice(1); speichern(); });
    alle("[data-fx]").forEach((b) => b.onclick = () => { const l = [r.window_sensor, ...(r.weitere_fenster || [])].filter(Boolean); l.splice(+b.dataset.fx, 1); r.window_sensor = l[0] || ""; r.weitere_fenster = l.slice(1); speichern(); });
    if (q("[data-thadd]")) q("[data-thadd]").onclick = () => { this.zusatz = { geraete: 1, neuTh: 1 }; this._seite(); };
    if (q("[data-sadd]")) q("[data-sadd]").onclick = () => { this.zusatz = { geraete: 1, neuS: "Temperatur" }; this._seite(); };
    alle("[data-ab]").forEach((b) => b.onclick = () => { this.zusatz = { geraete: 1 }; this._tippt = false; this._seite(); });
    if (q("[data-gauf]")) q("[data-gauf]").onclick = () => { this.zusatz = { geraete: 1 }; this._seite(); };
    alle("[data-gx]").forEach((b) => b.onclick = () => { this.zusatz = {}; this._tippt = false; this._seite(); });
    if (q("[data-gzu]")) q("[data-gzu]").onclick = (e) => { if (e.target === e.currentTarget) { this.zusatz = {}; this._tippt = false; this._seite(); } };
    if (q("[data-styp]")) q("[data-styp]").onchange = (e) => { this.zusatz = { geraete: 1, neuS: e.target.value }; this._seite(); };
    alle("select").forEach((el) => { el.addEventListener("focus", () => this._tippt = true); el.addEventListener("blur", () => this._tippt = false); });
    if (q("[data-thneu]")) q("[data-thneu]").onchange = (e) => { const v = e.target.value; if (!v) return; if (!r.climate) r.climate = v; else if (r.climate !== v) r.weitere_thermostate = [...new Set([...(r.weitere_thermostate || []), v])]; this.zusatz = { geraete: 1 }; this._tippt = false; speichern(); };
    if (q("[data-sneu]")) q("[data-sneu]").onchange = (e) => { const v = e.target.value; if (!v) return;
      if (this.zusatz.neuS === "Fenster") { if (!r.window_sensor) r.window_sensor = v; else if (r.window_sensor !== v) r.weitere_fenster = [...new Set([...(r.weitere_fenster || []), v])]; }
      else { if (!r.temperature_sensor) r.temperature_sensor = v; else if (r.temperature_sensor !== v) r.weitere_fuehler = [...new Set([...(r.weitere_fuehler || []), v])]; }
      this.zusatz = { geraete: 1 }; this._tippt = false; speichern(); };
    if (q("[data-rweg]")) q("[data-rweg]").onclick = () => { if (!this.zusatz.loeschen) { this.zusatz = { geraete: 1, loeschen: 1 }; return this._seite(); } rs.splice(this.raumIdx, 1); this.raumIdx = 0; this.zusatz = {}; speichern(); };
    if (q("[data-rneu]")) q("[data-rneu]").onclick = () => { this.zusatz = { neuRaum: 1 }; this._seite(); setTimeout(() => { this.shadowRoot.querySelector("[data-neuname]")?.focus(); this._tippt = true; }, 30); };
    if (q("[data-neuok]")) { const anlegen = () => { const n = q("[data-neuname]").value.trim(); if (!n) return; let id = slug(n), i = 2; while (rs.some((x) => x.id === id)) id = `${slug(n)}_${i++}`;
      rs.push({ id, name: n, fuehler_mischung: "mittel" }); this.raumIdx = rs.length - 1; this.zusatz = { geraete: 1, neuTh: 1 }; this._tippt = false; this._msg = ["ok", "Raum angelegt – wähle jetzt das Thermostat."]; this._seite(); };
      q("[data-neuok]").onclick = anlegen; q("[data-neuname]").onkeydown = (e) => { if (e.key === "Enter") anlegen(); }; }
    if (q("[data-rfinden2]")) q("[data-rfinden2]").onclick = () => { this.reiter = "raeume"; this._wechsel(); this._findenStart(); };
    this._boostEvents(box);
    if (q("[data-hzeiten]")) q("[data-hzeiten]").onclick = () => { this._hpEntity = kid; this.reiter = "heiztabelle"; this._wechsel(); };
    this._entEvents(box);
  }
  _dauerTxt(h) {
    if (h == null || !isFinite(h)) return "?";
    let m = Math.max(10, Math.round(h * 6) * 10); const st = Math.floor(m / 60); m -= st * 60;
    return st ? `${st} Std${m ? ` ${m} Min` : ""}` : `${m} Min`;
  }
  _vergleich(v) {
    const x = v.vergleich; if (!x || x.auf_neu == null) return "";
    const max = Math.max(x.auf_alt || 0, x.auf_neu || 0, x.ab_alt || 0, x.ab_neu || 0, 0.5);
    const bal = (lab, alt, neu) => `<div style="display:flex;flex-direction:column;gap:3px"><div style="font-size:12.5px;color:${HE}">${lab}</div>
      <div style="display:grid;grid-template-columns:52px 1fr auto;gap:8px;align-items:center;font-size:11.5px"><span style="color:${MU2}">bisher</span><div style="height:10px;border-radius:5px;background:#4a4238;width:${Math.max(4, (alt || 0) / max * 100)}%"></div><span style="color:${MU2}">${this._dauerTxt(alt)}</span>
      <span style="color:${G}">gelernt</span><div style="height:10px;border-radius:5px;background:${G};width:${Math.max(4, (neu || 0) / max * 100)}%"></div><span style="color:${G};font-weight:600">${this._dauerTxt(neu)}</span></div></div>`;
    const n = +x.messungen || 0, ziel = 300, p = Math.min(1, n / ziel), U = 2 * Math.PI * 26;
    const ring = `<div style="display:flex;flex-direction:column;align-items:center;gap:2px;flex:none" title="Ab ${ziel} Messungen kennt ARES einen Raum gut."><svg width="68" height="68" viewBox="0 0 68 68"><circle cx="34" cy="34" r="26" stroke="#2a2420" stroke-width="7" fill="none"/><circle cx="34" cy="34" r="26" stroke="${p >= 1 ? "#9fe0a8" : G}" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="${(U * p).toFixed(1)} ${U.toFixed(1)}" transform="rotate(-90 34 34)"/><text x="34" y="38" text-anchor="middle" fill="${TX}" font-size="14" font-weight="700">${n}</text></svg><span style="font-size:11px;color:${MU2}">Messungen</span></div>`;
    // Wie schnell es bei welchem Vorlauf warm wird – mit Außentemperatur gerechnet (Raum 20 °C, Ventil offen)
    const g = x.auf_neu > 0 ? 1 / (x.auf_neu * 35) : 0, l = x.ab_neu > 0 ? 1 / (x.ab_neu * 20) : 0, o = this.d?.optionen || {};
    const num = (e) => { const v = parseFloat(this._h.states[e]?.state); return isNaN(v) ? null : v; };
    const vl = num(o.flow_sensor), au = num(o.outdoor_sensor) ?? 0;
    const dauer = (vor) => { const r = g * (vor - 20) - l * (20 - au); return r > 0.02 ? this._dauerTxt(1 / r) : "wird nicht warm"; };
    const vorl = `<div style="font-size:12px;color:${HE};background:#1f1b23;border-radius:8px;padding:7px 10px;margin-top:2px;line-height:1.5">Bei ${F(au)} °C draußen dauert 1 Grad wärmer: <b style="color:${TX}">${dauer(50)}</b> mit 50 °C Vorlauf · <b style="color:${TX}">${dauer(70)}</b> mit 70 °C${vl != null ? ` · jetzt (${Math.round(vl)} °C): <b style="color:${G}">${dauer(vl)}</b>` : ""}</div>`;
    return `<div style="display:flex;gap:14px;align-items:center;margin:4px 0">${ring}<div style="flex:1;display:flex;flex-direction:column;gap:8px;min-width:0">${bal("1 Grad wärmer (Heizung voll)", x.auf_alt, x.auf_neu)}${bal("1 Grad kühler (0 °C draußen)", x.ab_alt, x.ab_neu)}${g && this._empfehlung(v)[0] === "ok" ? vorl : ""}</div></div>`;
  }
  _empfehlung(v) {
    const m = { annehmen: "ok", beobachten: "abwarten", nein: "nein" };
    if (v.empfehlung && m[v.empfehlung]) return [m[v.empfehlung], v.empfehlung_grund || ""];
    const s = +v.sicherheit || 0;
    return s >= 80 ? ["ok", `ARES ist sich zu ${s} % sicher.`] : ["abwarten", `ARES ist sich erst zu ${s} % sicher.`];
  }
  _heizzeitenKurz(a) {
    const hp = a.heizplan, prog = (hp?.programme || []).find((p) => p.id === a.programm_id) || (hp?.programme || [])[0];
    if (!prog) return `<div style="font-size:14px;color:${MU}">Noch keine Heizzeiten – unter „Ändern“ einstellen.</div>`;
    const tag = (new Date().getDay() + 6) % 7, T = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
    const balken = (d) => { const sl = prog.tage?.[d] || []; return `<div style="display:flex;height:28px;border-radius:8px;overflow:hidden;font-size:11px;font-weight:700">${sl.map((s) => { const w = this._m2(s.bis === "24:00" ? "24:00" : s.bis) - this._m2(s.von); const warm = s.t > (prog.uebrig ?? 17);
      return `<div title="${s.von}–${s.bis} ${s.t} °C" style="flex:${Math.max(1, w)};display:flex;align-items:center;justify-content:center;background:${warm ? "#c98a3a" : K3};color:${warm ? "#1a1408" : HE}">${w >= 120 ? F(s.t, 0) + "°" : ""}</div>`; }).join("")}</div>`; };
    return `<div style="font-size:13px;color:${MU}">${esc(prog.name || "Programm")}${a.naechster_wechsel ? ` · nächster Wechsel ${esc(a.naechster_wechsel)}` : ""}</div>
      ${[tag, (tag + 1) % 7].map((d, i) => `<div style="display:flex;align-items:center;gap:8px"><span style="width:52px;font-size:12px;color:${i ? MU2 : TX}">${i ? "morgen" : "heute"}</span><div style="flex:1">${balken(d)}</div></div>`).join("")}
      <div style="display:flex;justify-content:space-between;font-size:11px;color:${MU2};padding-left:60px"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>`;
  }
  _anlage(box) {
    const d = this.d, o = d.optionen, art = this._artVon(o.waermeerzeuger || d.erzeuger), holz = d.holz || {}, an = d.anlage || {};
    const werte = [];
    const mit = (n, e) => { if (e && this._st(e)) { const v = parseFloat(this._st(e).state); werte.push({ l: n, v: this._wert(e), c: farbe(v) }); } };
    mit("Kessel", o.boiler_sensor); mit("Vorlauf", o.flow_sensor); mit("Puffer oben", o.puffer_oben_sensor); mit("Puffer Mitte", o.puffer_mitte_sensor); mit("Puffer unten", o.puffer_unten_sensor);
    (o.anlage_fuehler || []).forEach((e) => mit((o.anlage_rollen || {})[e] || this._n(e), e));
    mit("Außen", o.outdoor_sensor);
    if (an.starts_heute != null) werte.push({ l: "Starts heute", v: String(an.starts_heute), c: an.taktet ? "#e59a8c" : TX }, { l: "Laufzeit heute", v: F((an.laufzeit_heute_min || 0) / 60) + " h", c: TX });
    const rst = Object.values(d.raum_status || {}).filter((r) => r.ist != null && r.soll != null), nh = rst.filter((r) => r.ist < r.soll - 0.2).length;
    if (rst.length) werte.push({ l: "Räume unter Soll", v: `${nh} / ${rst.length}`, c: TX });
    const zustand = holz.text || (an.art ? (an.laeuft ? "Läuft" : "Aus") + (an.taktet ? " · taktet!" : "") : art.id === "keine" ? "Nur Thermostate – ARES regelt die Räume" : "Noch keine Kesselwerte");
    const ok = holz.status ? !["nachlegen", "unbekannt"].includes(holz.status) : !an.taktet;
    const hinweis = holz.restzeit_min != null ? `Die Wärme reicht noch ca. ${Math.floor(holz.restzeit_min / 60)} h ${holz.restzeit_min % 60} min.${holz.brenndauer_h ? ` Ein Abbrand reicht ca. ${F(holz.brenndauer_h)} Stunden.` : ""}${holz.k_grenze ? ` Nachlegen bei Kessel ${F(holz.k_grenze, 0)} °C.` : ""}`
      : an.taktet ? "Der Wärmeerzeuger startet zu oft. ARES fasst Heizzeiten zusammen, damit er seltener taktet." : "ARES sammelt noch Werte. Nach ein paar Tagen steht hier, wie lange die Wärme reicht.";
    const offen = d.offen || [], zuletzt = (d.verlauf || []).filter((v) => v.ergebnis === "freigegeben" && !v.rueckgaengig).slice(0, 2);
    box.innerHTML = `<div class="zwei" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;width:1200px;max-width:100%">
      <div class="karte" style="padding:28px 30px;gap:18px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h1 style="font-size:26px">Wärmequelle</h1>
          <div style="display:flex;gap:6px;flex-wrap:wrap">${ARTEN.filter((a) => a.id !== "keine" || art.id === "keine").map((a) => `<button class="pill ${a.id === art.id ? "on" : ""}" data-zuart="${a.id}" title="In der Einrichtung ändern">${a.kurz}</button>`).join("")}</div></div>
        <div class="box" style="display:flex;align-items:center;gap:12px"><span style="width:12px;height:12px;border-radius:50%;background:${ok ? "#9fe0a8" : "#e59a8c"};flex:none"></span><span style="font-size:16px;font-weight:600">${esc(zustand)}</span></div>
        ${werte.length ? `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">${werte.map((w) => `<div class="box"><div style="font-size:12px;color:${MU}">${esc(w.l)}</div><div style="font-family:'Space Grotesk';font-size:28px;font-weight:700;margin-top:4px;color:${w.c}">${esc(w.v)}</div></div>`).join("")}</div>`
          : `<div class="box" style="color:${HE};display:flex;align-items:center;gap:10px;flex-wrap:wrap">Noch keine Fühler eingetragen. <button class="leise k g" data-zuart="${art.id}">Fühler eintragen</button></div>`}
        <div class="box" style="font-size:14px;line-height:1.5;color:${HE}">${esc(hinweis)}</div>
        <div style="font-size:12px;color:${MU2}">Fehlende Fühler werden ausgeblendet – ARES zeigt nur, was es messen kann.</div></div>
      <div class="karte" style="padding:28px 30px;gap:16px">
        <div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-size:26px">ARES fragt nach</h2>
          ${offen.length ? `<span style="background:#c0563a;color:#fff;border-radius:999px;padding:4px 12px;font-size:13px;font-weight:700">${offen.length} offen</span>` : ""}</div>
        <div style="font-size:14px;color:${MU};margin-top:-6px">ARES lernt mit, ändert aber nichts ohne dein OK.</div>
        ${this._msg ? `<div class="msg ${this._msg[0]}">${esc(this._msg[1])}</div>` : ""}
        ${offen.slice(0, 3).map((v) => `<div class="box" style="padding:16px 18px;display:flex;flex-direction:column;gap:10px">
          <div class="cap" style="letter-spacing:1.2px">${esc(this._raumName(v.daten?.raum) || v.titel)} · gelernt</div>
          <div style="font-size:15px;line-height:1.45">${esc(v.text)}</div>
          <div style="display:flex;gap:10px"><button class="gold k" data-ent="${esc(v.id)}" data-a="ok">Übernehmen</button><button class="leise k" data-ent="${esc(v.id)}" data-a="nein">Nein danke</button></div></div>`).join("")}
        ${zuletzt.map((v) => `<div class="box" style="padding:16px 18px;display:flex;flex-direction:column;gap:10px"><div class="cap" style="letter-spacing:1.2px">Übernommen · ${esc(v.wann)}</div><div style="font-size:15px;line-height:1.45">${esc(v.text || v.titel)}</div></div>`).join("")}
        ${!offen.length && !zuletzt.length ? `<div class="leer">Gerade nichts offen – ARES fragt, sobald es etwas gelernt hat.</div>` : ""}
        ${offen.length || zuletzt.length ? `<button class="leise k g" data-zugelernt style="align-self:flex-start">Alles ansehen, was ARES gelernt hat →</button>` : ""}</div></div>`;
    this._entEvents(box);
    box.querySelectorAll("[data-zuart]").forEach((b) => b.onclick = () => { this.reiter = "e1"; this._wechsel(); });
    const zg = box.querySelector("[data-zugelernt]"); if (zg) zg.onclick = () => { this.reiter = "gelernt"; this._wechsel(); };
  }
  _raumName(rid) { if (!rid) return ""; const r = (this.d.optionen.rooms || []).find((x) => x.id === rid); return r ? r.name : (this.d.raum_status?.[rid]?.name || rid); }
  _entEvents(box) {
    box.querySelectorAll("[data-ent]").forEach((b) => b.onclick = () => {
      if (b.dataset.sicher && !b.dataset.bestaetigt) { b.dataset.bestaetigt = "1"; b.textContent = b.dataset.sicher; return; }
      b.disabled = true; this._entscheiden(b.dataset.ent, b.dataset.a);
    });
  }

  /* ------------------------------------------------------------------ Übersicht („Heute“) */
  _regler() { return Object.keys(this._h.states).filter((e) => e.startsWith("climate.") && this._h.states[e].attributes.heizplan); }
  _heuteZeiten(st) {
    const a = st.attributes, plan = a.heizplan; if (!plan) return null;
    const p = plan.programme.find((x) => x.id === a.programm_id) || plan.programme[0]; if (!p) return null;
    let d = (new Date().getDay() + 6) % 7;
    for (let i = 0; i < 7; i++) { const v = p.tage[String(d)]; if (v !== "=") return { p, z: v || [] }; d = (d + 6) % 7; }
    return { p, z: [] };
  }
  _extras() { return !!(this.d?.optionen || {}).zeige_licht_pv_strom; }
  _gruppen() {
    if (this._extras()) return GRUPPEN;
    return GRUPPEN.filter(([g]) => !EXTRA_GRUPPEN.includes(g)).map(([g, n, l]) => [g, n, l.filter(([k]) => !EXTRA_REITER.includes(k))]);
  }
  _sichtbar() { return this._extras() ? SICHTBAR_ALLE : SICHTBAR_ALLE.filter((x) => x !== 4 && x !== 5); }
  _boostMin() { const v = parseFloat((this.d?.optionen || {}).reg_boost_minuten); return isNaN(v) ? 15 : v; }
  _boostStepper() {
    return `<span style="display:inline-flex;align-items:center;gap:6px;font-size:13px;color:${MU}" title="Wie lange Boost die Thermostate ganz aufmacht – gilt für alle Räume">Boost-Dauer
      <button class="x" data-boostmin="-5" aria-label="kürzer" style="width:30px;height:30px;min-height:30px">−</button>
      <b style="color:${TX};min-width:54px;text-align:center">${this._boostMin()} Min</b>
      <button class="x" data-boostmin="5" aria-label="länger" style="width:30px;height:30px;min-height:30px">+</button></span>`;
  }
  _boostEvents(box) {
    box.querySelectorAll("[data-boostmin]").forEach((b) => b.onclick = async () => {
      const v = Math.max(5, Math.min(60, this._boostMin() + +b.dataset.boostmin));
      await this._speichern({ reg_boost_minuten: v }); this._seite();
    });
  }
  _hinweisFenster(d, an, holz) {
    const zeile = (icon, titel, text, extra = "") => `<div style="display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid ${LI}"><span style="font-size:20px;line-height:1">${icon}</span><div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:700">${titel}</div><div style="font-size:13px;color:${HE};margin-top:2px;line-height:1.45">${text}</div>${extra}</div></div>`;
    const teile = [];
    (d.offen || []).forEach((v) => {
      const [emp, grund] = this._empfehlung(v), raum = this._raumName(v.daten?.raum) || v.titel;
      const kn = (a, t) => `<button class="${emp === a ? "gold" : "leise"} k" data-ent="${esc(v.id)}" data-a="${a}">${emp === a ? "★ " : ""}${t}</button>`;
      teile.push(zeile("💡", `${esc(raum)}: Vorschlag`, `<b style="color:${G}">ARES empfiehlt: ${({ ok: "Annehmen", abwarten: "Weiter beobachten", nein: "Nein" })[emp]}</b> – ${esc(grund)}`,
        `${this._vergleich(v) || `<div style="font-size:13px;margin-top:6px">${esc(v.text || "")}</div>`}<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${kn("ok", "Annehmen")}${kn("abwarten", "Weiter beobachten")}${kn("nein", "Nein")}</div>`));
    });
    Object.values(d.raum_status || {}).forEach((r) => { if (r.fenster) teile.push(zeile("🪟", `${esc(r.name)}: Fenster offen`, r.fenster_vermutet ? "ARES vermutet ein offenes Fenster (die Temperatur ist plötzlich gefallen). Solange heizt ARES dort nicht." : "Solange das Fenster offen ist, heizt ARES dort nicht und lernt auch nichts.")); });
    if (an.taktet) teile.push(zeile("🔁", "Wärmeerzeuger taktet", "Er schaltet sehr oft ein und aus. Das kostet Energie und Verschleiß – unter Heizung → Wärmequelle & Anlage siehst du die Werte."));
    if (holz.status === "nachlegen") teile.push(zeile("🪵", "Holz nachlegen", "Der Puffer ist fast leer. Leg Holz nach, sonst werden die Räume bald kühler."));
    if (!d.aktiv) teile.push(zeile("⏸", "Automatik ist pausiert", "ARES schaltet gerade nichts.", `<button class="gold k" data-hdauto style="margin-top:8px">Automatik wieder einschalten</button>`));
    return `<div data-hdzu style="position:fixed;inset:0;background:rgba(0,0,0,.62);z-index:60;display:flex;align-items:center;justify-content:center;padding:20px">
      <div class="karte" style="padding:20px 26px;gap:4px;width:760px;max-width:96vw;max-height:90vh;overflow:auto;background:${K1}">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span style="font-size:20px;font-weight:700">${teile.length} Hinweis${teile.length === 1 ? "" : "e"}</span><button class="x" data-hdzu aria-label="schließen">×</button></div>
        ${this._msg ? `<div class="msg ${this._msg[0]}">${esc(this._msg[1])}</div>` : ""}
        ${teile.join("") || `<div style="color:${MU};padding:12px 0">Alles erledigt ✓</div>`}
        <div style="display:flex;justify-content:flex-end;margin-top:10px"><button class="gold k" data-hdzu>Fertig</button></div></div></div>`;
  }
  _heute(box) {
    const d = this.d, o = d.optionen, h = this._h, jetzt = new Date(), std = jetzt.getHours(), jm = std * 60 + jetzt.getMinutes();
    const gruss = std < 11 ? "Guten Morgen" : std < 17 ? "Guten Tag" : std < 22 ? "Guten Abend" : "Gute Nacht";
    const datum = jetzt.toLocaleDateString("de-AT", { weekday: "long", day: "numeric", month: "long" });
    const regler = this._regler(), holz = d.holz || {}, an = d.anlage || {};
    // Kacheln
    const wetter = Object.keys(h.states).find((e) => e.startsWith("weather."));
    const WT = { sunny: "sonnig", "clear-night": "klar", cloudy: "bewölkt", partlycloudy: "teils bewölkt", rainy: "Regen", pouring: "starker Regen", snowy: "Schnee", "snowy-rainy": "Schneeregen", fog: "Nebel", windy: "windig", lightning: "Gewitter", "lightning-rainy": "Gewitter" };
    const draussen = o.outdoor_sensor ? this._wert(o.outdoor_sensor) : wetter ? F(h.states[wetter].attributes.temperature) + "°" : "–";
    const pers = Object.entries(d.anwesenheit || {}).filter(([pid]) => (h.states[pid]?.attributes.device_trackers || []).length).map(([, p]) => p), da = pers.filter((p) => p.zu_hause);
    const waerme = holz.status ? ({ voll: ["voll", "#9fe0a8"], ok: ["genug", "#9fe0a8"], heizt: ["heizt auf", "#ffd39a"], bald: ["bald leer", "#ffd39a"], nachlegen: ["nachlegen", "#e59a8c"] }[holz.status] || ["–", TX])
      : an.art ? [an.laeuft ? "läuft" : "aus", an.taktet ? "#e59a8c" : TX] : ["–", TX];
    const waermeSub = holz.restzeit_min != null ? `reicht ~${Math.round(holz.restzeit_min / 60)} h` : o.puffer_oben_sensor ? `Puffer ${this._wert(o.puffer_oben_sensor)}` : o.boiler_sensor ? `Kessel ${this._wert(o.boiler_sensor)}` : "";
    const hinweise = [];
    Object.values(d.raum_status || {}).forEach((r) => { if (r.fenster) hinweise.push(`${r.name}: Fenster offen`); });
    if (an.taktet) hinweise.push("Wärmeerzeuger taktet");
    if (holz.status === "nachlegen") hinweise.push("Holz nachlegen");
    if ((d.offen || []).length) hinweise.push(`${d.offen.length} Vorschlag${d.offen.length > 1 ? "e warten" : " wartet"}`);
    if (!d.aktiv) hinweise.push("Automatik ist pausiert");
    const kachel = (l, v, sub, c = TX, rot = false, knopf = "") => `<div style="background:${rot ? "#2a1a18" : K1};border:1px solid ${rot ? "#6a3a2e" : LI};border-radius:16px;padding:16px 18px;min-width:0">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span style="font-size:12px;color:${rot ? "#e59a8c" : MU}">${l}</span>${knopf}</div><div style="font-family:'Space Grotesk';font-size:30px;font-weight:700;margin-top:4px;color:${c};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(v)}</div>
      <div style="font-size:13px;color:${rot ? "#e8c4bb" : HE};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(sub)}</div></div>`;
    // Heizplan heute als Zeitleiste
    const jetztP = jm / 1440 * 100;
    const spalten = this.clientWidth < 900 ? "120px 1fr 245px" : "170px 1fr 270px";
    const zeilen = regler.map((e) => {
      const st = h.states[e], a = st.attributes, r = this._heuteZeiten(st), name = (a.friendly_name || e).replace(/^ARES /, "");
      const segs = []; let pos = 0;
      if (r) [...r.z].sort((x, y) => this._m2(x.von) - this._m2(y.von)).forEach((z) => {
        const v = this._m2(z.von), b = Math.min(1440, this._m2(z.bis === "00:00" ? "24:00" : z.bis));
        if (v > pos) segs.push([pos, v, r.p.uebrig, false]); segs.push([v, b, z.t, true]); pos = Math.max(pos, b); });
      if (r && pos < 1440) segs.push([pos, 1440, r.p.uebrig, false]);
      // warm = höher als die niedrigste Temperatur des Tages (CCU-Programme haben oft nur Zeitfenster mit Temperaturen)
      const minT = Math.min(...segs.map((x) => +x[2]).filter((x) => !isNaN(x)));
      segs.forEach((x) => { x[3] = +x[2] >= minT + 0.5; });
      const balken = segs.map(([v, b, t, warm]) => `<div title="${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}–${String(Math.floor(b / 60)).padStart(2, "0")}:${String(b % 60).padStart(2, "0")} · ${F(t)}°" style="position:absolute;top:0;bottom:0;left:${v / 14.4}%;width:${(b - v) / 14.4}%;background:${warm ? "#ffb08a" : "#9cc4ff"};opacity:${b <= jm ? .45 : .9};border-right:1px solid #1a171e;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:#1a1408;overflow:hidden;white-space:nowrap">${(b - v) >= 90 ? F(t) + "°" : ""}</div>`).join("");
      const ist = a.current_temperature, soll = a.soll_wirksam ?? a.temperature;
      const [txt, fg, bg] = a.hvac_action === "heating" ? ["Heizt", "#ffb08a", "#3a2414"] : st.state === "off" ? ["Aus", MU2, K3] : ist != null && soll != null && ist >= soll ? ["Warm", "#9fe0a8", "#18241b"] : ["Pause", "#9cc4ff", "#1d2a33"];
      const [mTxt, mFg, mBg, mTip] = this._modus(st);
      return `<div style="display:grid;grid-template-columns:${spalten};gap:12px;align-items:center;padding:3px 0">
        <button data-zuraum="${esc(e)}" style="background:none;border:0;padding:0;text-align:left;color:${TX};font-size:14px;font-weight:600;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(name)}</button>
        <div style="position:relative;height:24px;border-radius:6px;overflow:hidden;background:#2a2420">${r ? balken : ""}<div style="position:absolute;left:${jetztP}%;top:0;bottom:0;width:2px;background:#fff;box-shadow:0 0 4px #000"></div></div>
        <div style="display:flex;align-items:center;gap:8px;justify-content:flex-end;font-size:13px;white-space:nowrap"><span>${ist != null ? F(ist) + "°" : "–"}<span style="color:${MU2}"> / ${soll != null ? F(soll) + "°" : "–"}</span></span><span style="font-size:11.5px;font-weight:700;padding:3px 8px;border-radius:6px;color:${fg};background:${bg};min-width:48px;text-align:center">${txt}</span><span data-modus="${mTxt}" title="${esc(mTip)}" style="font-size:11.5px;font-weight:700;padding:3px 0;border-radius:6px;color:${mFg};background:${mBg};width:80px;flex:none;text-align:center">${mTxt}</span></div></div>`;
    });
    // Nur heute
    const nhIdx = Math.min(this.nhRaum || 0, Math.max(0, regler.length - 1)), nhSt = regler.length ? h.states[regler[nhIdx]] : null;
    if (this.nhT == null && nhSt) this.nhT = Math.round(((nhSt.attributes.temperature || 20) + 1) * 2) / 2;
    const nhAktiv = nhSt?.attributes.nur_heute;
    box.innerHTML = `<div style="width:1200px;max-width:100%;display:flex;flex-direction:column;gap:20px">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap">
        <div><div style="font-size:14px;color:${MU}">${esc(datum)}</div><h1 style="margin-top:4px;font-size:34px">${gruss}</h1></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button data-ferien style="display:flex;align-items:center;gap:10px;background:${d.optionen && h.states["switch.ares_smart_home_ferien"]?.state === "on" ? "#14202a" : K1};border:1px solid ${h.states["switch.ares_smart_home_ferien"]?.state === "on" ? "#2e4a5e" : LI};color:${TX};border-radius:14px;padding:12px 18px;font-size:15px;font-weight:600;min-height:52px">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9cc4ff" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 12h13M12 5l7 7-7 7"></path></svg>Ferien ${h.states["switch.ares_smart_home_ferien"]?.state === "on" ? "an" : "aus"}</button>
          ${regler.length ? `<button data-boost style="display:flex;align-items:center;gap:10px;background:${K1};border:1px solid ${LI};color:${TX};border-radius:14px;padding:12px 18px;font-size:15px;font-weight:600;min-height:52px">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffb08a" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2"></path></svg>Boost alle · ${this._boostMin()} Min</button>${this._boostStepper()}` : ""}</div></div>
      ${this._msg ? `<div class="msg ${this._msg[0]}">${esc(this._msg[1])}</div>` : ""}
      <div class="vier" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px">
        ${kachel("Draußen", draussen, wetter && !["unknown", "unavailable"].includes(h.states[wetter].state) ? (WT[h.states[wetter].state] || h.states[wetter].state) : "")}
        ${kachel("Zuhause", pers.length ? `${da.length} ${da.length === 1 ? "Person" : "Personen"}` : "–", pers.length ? (da.length === pers.length ? "alle da" : da.length ? da.map((p) => p.name).join(", ") : "niemand da") + (d.urlaub ? " · Urlaub" : "") : "keine Personen eingerichtet")}
        ${kachel("Wärme", waerme[0], waermeSub, waerme[1])}
        ${hinweise.length ? kachel("Achtung", (() => { const n = hinweise.length - ((d.offen || []).length ? 1 : 0) + (d.offen || []).length; return `${n} Hinweis${n > 1 ? "e" : ""}`; })(), hinweise.join(" · "), "#e59a8c", true, `<button data-hdetails style="background:#3a2420;border:1px solid #6a3a2e;color:#f0c2b6;border-radius:8px;padding:4px 10px;font-size:12px;font-weight:600;cursor:pointer">Details ›</button>`) : kachel("Hinweise", "alles gut", "ARES passt auf", "#9fe0a8")}</div>
      <div class="karte" style="padding:18px 22px;gap:6px;border-radius:18px">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><span class="cap">Heizplan heute</span><span style="font-size:12px;color:${MU2}"><span style="color:#ffb08a">■</span> Heizzeit (warm) &nbsp; <span style="color:#9cc4ff">■</span> abgesenkt &nbsp; <b style="color:${TX}">│</b> jetzt ${String(std).padStart(2, "0")}:${String(jetzt.getMinutes()).padStart(2, "0")}</span></div>
        ${zeilen.length ? `<div style="display:grid;grid-template-columns:${spalten};gap:12px;font-size:11px;color:${MU2}"><span></span><span style="display:flex;justify-content:space-between"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></span><span></span></div>${zeilen.join("")}`
          : `<div style="color:${MU2};font-size:14px;line-height:1.5;padding:8px 0">Heute plant ARES noch nichts. Sobald ein Raum „ARES regelt“ eingeschaltet hat, steht hier sein Heizplan.</div>`}</div>
      <div>
          <div style="background:#14202a;border:1px solid #2e4a5e;border-radius:18px;padding:20px 22px;display:flex;flex-direction:column;gap:10px">
            <div class="cap" style="color:#9cc4ff">${d.urlaub ? "Urlaub läuft" : "Wenn alle weg sind"}</div>
            <div style="font-size:15px;color:#c9d6e2;line-height:1.5">${d.urlaub ? "Alle sind länger weg – ARES spart, bis jemand heimkommt, und heizt dann wieder normal." : `ARES merkt selbst, wenn alle länger als ${o.urlaub_ab_stunden ?? 24} Stunden weg sind, und schaltet dann auf Urlaub. Kommt jemand heim, läuft alles wieder normal.`}</div>
            <div style="font-size:13px;color:#a9bccb">${pers.length ? pers.map((p) => `${esc(p.name)}: ${p.zu_hause ? "zu Hause" : "weg"}`).join(" · ") : "Personen kannst du in den Experten-Einstellungen auswählen."}</div></div></div></div>${this._hdOffen ? this._hinweisFenster(d, an, holz) : ""}`;
    const q = (s) => box.querySelector(s);
    q("[data-ferien]").onclick = () => h.callService("switch", "toggle", { entity_id: "switch.ares_smart_home_ferien" }).then(() => setTimeout(() => this._seite(), 600));
    if (q("[data-boost]")) q("[data-boost]").onclick = async () => { await h.callService("climate", "set_preset_mode", { entity_id: regler, preset_mode: "boost" }); this._msg = ["ok", "Boost für alle geregelten Räume läuft."]; this._seite(); };
    if (q("[data-nhraum]")) q("[data-nhraum]").onchange = (e) => { this.nhRaum = +e.target.value; this.nhT = null; this._seite(); };
    box.querySelectorAll("[data-nht]").forEach((b) => b.onclick = () => { this.nhT = Math.max(5, Math.min(30, this.nhT + +b.dataset.nht)); this._seite(); });
    if (q("[data-nhbis]")) q("[data-nhbis]").onchange = (e) => { this.nhBis = e.target.value; };
    if (q("[data-nhsetzen]")) q("[data-nhsetzen]").onclick = async () => {
      try { await h.callService("ares_smart_home", "nur_heute", { entity_id: regler[nhIdx], temperatur: this.nhT, bis: this.nhBis || "22:00" }); this._msg = ["ok", "Für heute gesetzt ✓"]; } catch (e) { this._msg = ["err", e.message || String(e)]; }
      setTimeout(() => this._seite(), 500);
    };
    if (q("[data-nhende]")) q("[data-nhende]").onclick = async () => { await h.callService("ares_smart_home", "nur_heute_beenden", { entity_id: regler[nhIdx] }); setTimeout(() => this._seite(), 500); };
    this._boostEvents(box);
    if (q("[data-hdetails]")) q("[data-hdetails]").onclick = () => { this._hdOffen = true; this._seite(); };
    box.querySelectorAll("[data-hdzu]").forEach((b) => b.onclick = (e) => { if (e.target === e.currentTarget) { this._hdOffen = false; this._seite(); } });
    if (q("[data-hdauto]")) q("[data-hdauto]").onclick = () => h.callService("switch", "turn_on", { entity_id: "switch.ares_smart_home_automatik" }).then(() => setTimeout(() => this._laden().then(() => this._seite()), 600));
    this._entEvents(box);
    box.querySelectorAll("[data-zuraum]").forEach((b) => b.onclick = () => {
      const th = h.states[b.dataset.zuraum]?.attributes.thermostate || [];
      const i = (this.entwurf?.rooms || []).findIndex((r) => th.includes(r.climate)); if (i >= 0) this.raumIdx = i;
      this.reiter = "raeume"; this._wechsel(); });
  }
  _m2(s) { const [a, b] = String(s).split(":").map(Number); return a * 60 + (b || 0); }

  /* ------------------------------------------------------------------ Licht */
  _lichtSeite(box) {
    const d = this.d, o = d.optionen, h = this._h;
    const lichter = (o.lights || []).filter((e) => h.states[e] && h.entities?.[e]?.platform !== "browser_mod");
    const zeit = (s) => { const t = new Date(s.last_changed); return t.toDateString() === new Date().toDateString() ? t.toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" }) : t.toLocaleDateString("de-AT", { day: "2-digit", month: "2-digit" }); };
    const offen = (d.offen || []).filter((v) => ["licht", "zeit"].includes(v.quelle));
    const regeln = (d.regeln || []).filter((r) => r.art !== "vorheizen");
    const pname = (p) => (d.anwesenheit || {})[p]?.name || p;
    const szenen = Object.keys(h.states).filter((e) => e.startsWith("scene.")).slice(0, 8);
    const sw = (k, n, std) => `<label class="sw" style="min-height:44px">${n}<input type="checkbox" data-opt="${k}" ${(o[k] ?? std) ? "checked" : ""}></label>`;
    box.innerHTML = `<div class="gl" style="display:flex;gap:24px;width:1200px;max-width:100%">
      <div style="flex:1;display:flex;flex-direction:column;gap:16px;min-width:0">
        <div><h1 style="font-size:32px">Licht</h1><div style="font-size:14px;color:${MU};margin-top:4px">ARES merkt sich, wann du welches Licht einschaltest – und fragt, ob es das übernehmen soll. Antippen schaltet um.</div></div>
        ${this._msg ? `<div class="msg ${this._msg[0]}">${esc(this._msg[1])}</div>` : ""}
        ${lichter.length ? `<div class="drei" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">${lichter.map((e) => {
          const s = h.states[e], an = s.state === "on", hell = s.attributes.brightness != null ? Math.round(s.attributes.brightness / 2.55) : null;
          return `<button data-licht="${e}" style="text-align:left;background:${an ? "#2a2414" : K1};border:1px solid ${an ? "#6a5a2e" : LI};border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:6px;color:${TX};min-height:72px">
            <div style="display:flex;justify-content:space-between;gap:8px;width:100%"><span style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(this._n(e))}</span><span style="font-size:12px;color:${an ? "#f2c46a" : MU2};white-space:nowrap">${an ? "an" + (hell != null ? ` · ${hell} %` : "") : "aus"}</span></div>
            <div style="font-size:12px;color:${HE}">seit ${zeit(s)}</div></button>`;
        }).join("")}</div>` : `<div class="box" style="color:${HE};display:flex;align-items:center;gap:10px;flex-wrap:wrap">Noch keine Lichter ausgewählt. <button class="gold k" data-zulicht>Lichter auswählen</button></div>`}
        <div class="karte" style="padding:18px 20px;gap:10px;border-radius:18px"><div class="cap">ARES hat bemerkt</div>
          ${offen.length ? offen.map((v) => `<div style="background:${K2};border-radius:12px;padding:12px 14px;display:flex;align-items:center;gap:14px;flex-wrap:wrap">
            <div style="flex:1;min-width:200px"><div style="font-size:15px;font-weight:600">${esc(v.titel)}</div><div style="font-size:12px;color:${MU2}">${esc(v.text)}</div></div>
            <button class="gold k" data-ent="${esc(v.id)}" data-a="ok">Übernehmen</button><button class="leise k" data-ent="${esc(v.id)}" data-a="nein">Nein</button></div>`).join("")
            : `<div style="font-size:14px;color:${MU2}">Noch nichts – ARES braucht ein paar Tage, um deine Gewohnheiten zu sehen.</div>`}</div>
        ${regeln.length ? `<div class="karte" style="padding:18px 20px;gap:10px;border-radius:18px"><div class="cap">Läuft schon</div>
          ${regeln.map((r) => `<div style="background:${K2};border-radius:12px;padding:12px 14px;display:flex;align-items:center;gap:14px">
            <div style="flex:1;font-size:15px">${r.art === "ankunft" ? `${esc(this._n(r.licht))} an, wenn ${esc(pname(r.person))} heimkommt (wenn dunkel)` : `${esc(this._n(r.licht))} um ${esc(r.uhrzeit)} (${r.wann === "frei" ? "freie Tage" : "werktags"})`}</div>
            <button class="leise k" data-regelweg="${esc(r.art)}|${esc(r.schluessel)}">Entfernen</button></div>`).join("")}</div>` : ""}</div>
      <div style="width:340px;display:flex;flex-direction:column;gap:14px;flex:none">
        <div class="karte" style="padding:18px 20px;gap:2px;border-radius:18px"><div class="cap" style="margin-bottom:4px">Regeln</div>
          ${sw("light_automation", "Freigegebene Regeln ausführen", false)}
          ${sw("nur_wenn_jemand_da", "Nur wenn jemand zu Hause ist", true)}
          ${sw("anwesenheit_simulieren", "Anwesenheit simulieren (Urlaub)", false)}
          ${sw("licht_lernen", "Licht beim Heimkommen lernen", true)}
          ${sw("zeit_lernen", "Feste Uhrzeiten lernen", true)}</div>
        <div class="karte" style="padding:18px 20px;gap:10px;border-radius:18px"><div class="cap">Szenen</div>
          ${szenen.length ? `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">${szenen.map((e) => `<button data-szene="${e}" style="background:${K3};border:1px solid ${LI};color:${TX};border-radius:12px;min-height:52px;font-size:14px;font-weight:600;padding:6px 8px">${esc(this._n(e))}</button>`).join("")}</div>` : `<div style="font-size:13px;color:${MU2}">Noch keine Szenen.</div>`}
          <button class="add" data-neuszene style="min-height:44px">+ Szene</button></div></div></div>`;
    box.querySelectorAll("[data-licht]").forEach((b) => b.onclick = () => h.callService("homeassistant", "toggle", { entity_id: b.dataset.licht }).then(() => setTimeout(() => this._seite(), 500)));
    box.querySelectorAll("[data-szene]").forEach((b) => b.onclick = async () => { await h.callService("scene", "turn_on", { entity_id: b.dataset.szene }); this._msg = ["ok", `„${this._n(b.dataset.szene)}“ eingeschaltet`]; this._seite(); });
    box.querySelectorAll("[data-opt]").forEach((c) => c.onchange = async () => { await this._speichern({ [c.dataset.opt]: c.checked }); this._seite(); });
    box.querySelectorAll("[data-regelweg]").forEach((b) => b.onclick = async () => {
      if (!b.dataset.ok) { b.dataset.ok = "1"; b.textContent = "Sicher?"; return; }
      const [art, ...rest] = b.dataset.regelweg.split("|");
      await h.callService("ares_smart_home", "regel_entfernen", { art, schluessel: rest.join("|") }); await this._laden(); this._seite();
    });
    const nav = (p) => { history.pushState(null, "", p); window.dispatchEvent(new CustomEvent("location-changed")); };
    const ns = box.querySelector("[data-neuszene]"); if (ns) ns.onclick = () => nav("/config/scene/edit/new");
    const ex = box.querySelector("[data-experte]"); if (ex) ex.onclick = () => nav("/config/integrations/integration/ares_smart_home");
    const zl = box.querySelector("[data-zulicht]"); if (zl) zl.onclick = () => { this.reiter = "e4"; this._wechsel(); };
    this._entEvents(box);
  }

  /* ------------------------------------------------------------------ Ereignisse */
  _ereignisse(box) {
    const alle = this.d.protokoll || [];
    const ART = { heizung: ["Heizung", "temp", "#ffb08a"], komfort: ["Heizung", "temp", "#ffb08a"], schutz: ["Heizung", "temp", "#ffb08a"], fenster: ["Fenster", "x", "#9cc4ff"],
      licht: ["Licht", "licht", "#f2c46a"], holz: ["Holz", "holz", "#ffb08a"], anwesenheit: ["Anwesenheit", "ok", "#9fe0a8"], freigabe: ["Freigaben", "ok", G],
      vorschlag: ["Freigaben", "zeit", G], batterie: ["Batterien", "x", "#f2c46a"], ansage: ["Sonstiges", "zeit", MU], bericht: ["Sonstiges", "zeit", MU] };
    const gruppe = (e) => (ART[e.art] || ["Sonstiges"])[0];
    const F_ = ["Alle", "Heizung", "Fenster", "Licht", "Holz", "Anwesenheit", "Freigaben", "Batterien", "Sonstiges"].filter((f) => f === "Alle" || alle.some((e) => gruppe(e) === f));
    if (!F_.includes(this.eFilter)) this.eFilter = "Alle";
    const list = alle.filter((e) => this.eFilter === "Alle" || gruppe(e) === this.eFilter).slice(0, 80);
    const heute = new Date().toDateString(), gestern = new Date(Date.now() - 864e5).toDateString();
    let tag = "", html = "";
    list.forEach((e) => {
      const t = new Date(e.ts), ds = t.toDateString(), name = ds === heute ? "Heute" : ds === gestern ? "Gestern" : t.toLocaleDateString("de-AT", { weekday: "long", day: "numeric", month: "long" });
      if (name !== tag) { tag = name; html += `<div class="cap" style="margin-top:${html ? 10 : 0}px">${esc(name)}</div>`; }
      const [, ic, c] = ART[e.art] || ["", "zeit", MU];
      html += `<div style="display:flex;align-items:center;gap:14px;padding:10px 0;border-bottom:1px solid #2a2530">
        <span style="font-family:'Space Grotesk';font-weight:700;width:52px;color:${MU2}">${t.toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" })}</span>
        <div style="width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:${K3};color:${c};flex:none">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[ic]}"></path></svg></div>
        <div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:600">${esc(e.titel)}</div>${e.text ? `<div style="font-size:13px;color:${MU}">${esc(e.text)}</div>` : ""}</div></div>`;
    });
    box.innerHTML = `<div class="gl" style="display:flex;gap:24px;width:1200px;max-width:100%;align-items:flex-start">
      <div style="width:300px;display:flex;flex-direction:column;gap:12px;flex:none">
        <h1 style="font-size:28px;margin-bottom:4px">Ereignisse</h1>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.5;color:${MU}">Alles, was ARES bemerkt und getan hat – die letzten 150 Einträge.</p>
        ${F_.map((f) => { const n = f === "Alle" ? alle.length : alle.filter((e) => gruppe(e) === f).length; return `<button data-ef="${f}" style="display:flex;align-items:center;gap:10px;min-height:52px;border-radius:14px;padding:10px 16px;font-size:15px;font-weight:600;background:${f === this.eFilter ? "#2a2318" : K1};color:${TX};border:${f === this.eFilter ? `2px solid ${G}` : `1px solid ${LI}`}">
          <span style="flex:1;text-align:left">${f}</span><span style="min-width:28px;text-align:center;border-radius:999px;padding:3px 8px;font-size:13px;font-weight:700;background:#2a2530;color:${HE}">${n}</span></button>`; }).join("")}</div>
      <div class="karte" style="flex:1;padding:22px 26px;gap:0;min-width:0">${html || `<div class="leer">Noch keine Ereignisse.</div>`}</div></div>`;
    box.querySelectorAll("[data-ef]").forEach((b) => b.onclick = () => { this.eFilter = b.dataset.ef; this._seite(); });
  }

  /* ------------------------------------------------------------------ Solar */
  _solar(box) {
    const d = this.d, o = d.optionen, h = this._h, fl = h.states["sensor.ares_smart_home_energiefluss"];
    const ROLLEN = [["pv_leistung", "Solarleistung", "power"], ["akku_soc", "Akku-Ladestand", "battery"], ["akku_laden", "Akku lädt", "power"], ["akku_entladen", "Akku entlädt", "power"],
      ["wechselrichter_leistung", "Wechselrichter → Haus", "power"], ["netz_leistung", "Netz (+ Bezug / − Einspeisung)", "power"], ["wechselrichter_heute", "Erzeugt heute", "energy"], ["einspeisung_heute", "Eingespeist heute", "energy"]];
    const liste = (v) => Array.isArray(v) ? v : v ? [v] : [];
    if (!this._sRows) { this._sRows = []; ROLLEN.forEach(([k]) => liste(o[k]).forEach((e) => this._sRows.push({ k, e }))); }
    const eingerichtet = !!fl, zeigeSetup = this._sSetup || !eingerichtet;
    const kw = (w) => w == null || isNaN(w) ? "–" : Math.abs(w) < 1000 ? `${Math.round(w)} W` : `${F(w / 1000)} kW`;
    let haupt = "";
    if (eingerichtet) {
      const w = fl.attributes, soc = w.akku_soc, akkuW = (w.laden_w || 0) - (w.entladen_w || 0), ein = (w.netz_w || 0) < -20;
      const kreis = (bg, rand, icon, label, wert, farbe) => `<div style="display:flex;flex-direction:column;align-items:center;gap:6px"><div style="width:76px;height:76px;border-radius:50%;background:${bg};border:2px solid ${rand};display:flex;align-items:center;justify-content:center">
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="${rand}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icon}"></path></svg></div>
        <span style="font-size:13px;color:${MU}">${label}</span><span style="font-family:'Space Grotesk';font-size:24px;font-weight:700;color:${farbe}">${wert}</span></div>`;
      const tipps = [];
      if (ein && -w.netz_w > 300) tipps.push(["Jetzt ist ein guter Zeitpunkt für Waschmaschine oder Geschirrspüler", `Gerade ${kw(-w.netz_w)} gehen ins Netz.`]);
      if (soc != null && soc <= (o.akku_min_soc ?? 10) + 5) tipps.push(["Akku fast leer", "Größere Geräte lieber später einschalten, wenn wieder Sonne da ist."]);
      if (w.netzbezug && soc != null && soc > (o.akku_min_soc ?? 10) + 10 && (w.entladen_w || 0) < 20) tipps.push(["Strom kommt aus dem Netz, obwohl der Akku Ladung hat", "Prüfe, ob der Akku entladen darf (z. B. Zeitplan oder Nulleinspeisung)."]);
      if (!o.akku_kapazitaet && liste(o.akku_soc).length) tipps.push(["Akku-Größe fehlt", "Trage unten die Kapazität ein – dann rechnet ARES aus, wie lange der Akku reicht."]);
      const heute = (k) => liste(o[k]).reduce((s, e) => { const v = parseFloat(h.states[e]?.state); return isNaN(v) ? s : s + (h.states[e].attributes.unit_of_measurement === "Wh" ? v / 1000 : v); }, 0);
      const erzeugt = liste(o.wechselrichter_heute).length ? heute("wechselrichter_heute") : null, eing = liste(o.einspeisung_heute).length ? heute("einspeisung_heute") : null;
      const selbst = erzeugt ? Math.round(Math.max(0, erzeugt - (eing || 0)) / erzeugt * 100) : null;
      const kachel = (l, v, sub, c = TX) => `<div class="karte" style="padding:16px 18px;border-radius:16px"><div style="font-size:12px;color:${MU}">${l}</div><div style="font-family:'Space Grotesk';font-size:28px;font-weight:700;margin-top:4px;color:${c}">${v}</div><div style="font-size:13px;color:${HE}">${sub}</div></div>`;
      haupt = `
      <div class="zwei" style="display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:18px">
        <div class="karte" style="padding:22px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:center;justify-items:center;border-radius:18px">
          ${kreis("#2a2414", "#f2c46a", "M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4", "Sonne", kw(w.sonne_w), "#f2c46a")}
          <div style="font-size:24px;color:#5a4e3c">→</div>
          ${kreis(K3, G, "M3 11l9-7 9 7M5 10v10h14V10", "Haus", kw(w.haus_w), TX)}
          ${soc != null || w.laden_w || w.entladen_w ? kreis("#18241b", "#9fe0a8", "M7 6h10v14H7zM10 3h4v3h-4M12 10l-2 4h4l-2 4", `Akku${soc != null ? ` ${soc} %` : ""}`, (akkuW > 0 ? "+" : akkuW < 0 ? "−" : "") + kw(Math.abs(akkuW)), "#9fe0a8") : "<div></div>"}
          <div style="font-size:13px;color:${MU2};text-align:center;line-height:1.4">${esc(w.text || "")}</div>
          ${kreis("#14202a", "#9cc4ff", "M12 2l-5 20M12 2l5 20M8 9h8M7 14h10", "Netz", ((w.netz_w || 0) < 0 ? "−" : "") + kw(Math.abs(w.netz_w || 0)), "#9cc4ff")}</div>
        <div class="karte" style="padding:20px 22px;gap:10px;border-radius:18px"><div class="cap">ARES empfiehlt</div>
          ${tipps.length ? tipps.map(([t, s]) => `<div style="background:${K2};border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:6px"><div style="font-size:15px;font-weight:600">${esc(t)}</div><div style="font-size:13px;color:${MU}">${esc(s)}</div></div>`).join("")
            : `<div style="background:${K2};border-radius:12px;padding:12px 14px;font-size:14px;color:${HE}">Gerade nichts zu tun – alles läuft.</div>`}</div></div>
      <div class="vier" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px">
        ${kachel("Heute erzeugt", erzeugt != null ? `${F(erzeugt)} kWh` : "–", erzeugt != null ? "" : "Sensor „Erzeugt heute“ fehlt", "#f2c46a")}
        ${kachel("Selbst verbraucht", selbst != null ? `${selbst} %` : "–", selbst != null ? "Rest ins Netz" : "braucht „Eingespeist heute“")}
        ${kachel("Gespart heute", w.ersparnis_heute != null ? `${F(w.ersparnis_heute, 2)} €` : "–", `bei ${F(o.strompreis ?? 0.32, 2)} €/kWh`, "#9fe0a8")}
        ${kachel("Akku reicht", w.akku_nutzbar_kwh > 0.05 ? esc(w.akku_reichweite_text) : "–", w.akku_nutzbar_kwh > 0.05 ? `bei ca. ${kw(w.akku_reichweite_bei_w)}` : o.akku_kapazitaet ? "Akku leer" : "Akku-Größe eintragen")}</div>`;
    }
    const setup = `<div class="karte" style="padding:22px 26px;gap:12px;border-radius:18px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><span class="cap">${eingerichtet ? "Sensoren" : "Solar einrichten"}</span><span style="font-size:12px;color:${MU2}">Geht mit Wechselrichter, Akku, Balkonkraftwerk, Smart Meter · mehrere pro Art möglich</span></div>
      <div class="zwei" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">${this._sRows.map((r, i) => `<div style="display:flex;align-items:center;gap:6px">
        <select class="rolle" data-srolle="${i}" style="width:190px">${ROLLEN.map(([k, n]) => `<option value="${k}" ${k === r.k ? "selected" : ""}>${n}</option>`).join("")}</select>
        ${this._selectFrei(ROLLEN.find((x) => x[0] === r.k)[2], r.e, `data-se="${i}" style="flex:1;min-width:0"`, "Sensor wählen …")}
        <button class="x" data-sxx="${i}" aria-label="entfernen">×</button></div>`).join("")}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="add" data-sneu style="flex:1">+ Sensor hinzufügen</button><button class="gold k" data-ssuch>Automatisch suchen</button></div>
      <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;font-size:14px;color:${HE}">
        <label style="display:flex;align-items:center;gap:8px">Akku-Größe <input type="text" inputmode="decimal" data-sz="akku_kapazitaet" value="${esc(o.akku_kapazitaet ?? "")}" style="width:80px"> kWh</label>
        <label style="display:flex;align-items:center;gap:8px">Strompreis <input type="text" inputmode="decimal" data-sz="strompreis" value="${esc(o.strompreis ?? 0.32)}" style="width:80px"> €/kWh</label>
        <button class="gold k" data-ssave style="margin-left:auto">Speichern</button></div></div>`;
    box.innerHTML = `<div style="width:1200px;max-width:100%;display:flex;flex-direction:column;gap:18px">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap">
        <div><h1 style="font-size:32px">Solar</h1><div style="font-size:14px;color:${MU};margin-top:4px">Was die Sonne bringt, wohin der Strom geht – und was ARES daraus macht.</div></div>
        ${eingerichtet && (fl.attributes.netz_w || 0) < -20 ? `<span style="background:#18241b;border:1px solid #2e5a38;color:#9fe0a8;border-radius:999px;padding:8px 14px;font-size:14px;font-weight:600">Gerade Überschuss: ${kw(-fl.attributes.netz_w)}</span>` : ""}
        ${eingerichtet ? `<button class="leise k g" data-ssetup>${zeigeSetup ? "Sensoren ausblenden" : "Sensoren ändern"}</button>` : ""}</div>
      ${this._msg ? `<div class="msg ${this._msg[0]}">${esc(this._msg[1])}</div>` : ""}
      ${!eingerichtet ? `<div class="box" style="color:${HE};font-size:15px;line-height:1.5">Noch kein Solar eingerichtet. Wähle unten mindestens die Solarleistung oder den Netz-Zähler – mehr Sensoren machen die Anzeige genauer.</div>` : ""}
      ${haupt}${zeigeSetup ? setup : ""}</div>`;
    const q = (s) => box.querySelector(s), sync = () => box.querySelectorAll("[data-se]").forEach((s) => { this._sRows[+s.dataset.se].e = s.value; });
    if (q("[data-ssetup]")) q("[data-ssetup]").onclick = () => { this._sSetup = !zeigeSetup; this._seite(); };
    box.querySelectorAll("[data-srolle]").forEach((s) => s.onchange = () => { sync(); this._sRows[+s.dataset.srolle].k = s.value; this._seite(); });
    box.querySelectorAll("[data-sxx]").forEach((b) => b.onclick = () => { sync(); this._sRows.splice(+b.dataset.sxx, 1); this._seite(); });
    if (q("[data-sneu]")) q("[data-sneu]").onclick = () => { sync(); this._sRows.push({ k: this._sRows.length ? "akku_soc" : "pv_leistung", e: "" }); this._seite(); };
    if (q("[data-ssuch]")) q("[data-ssuch]").onclick = () => { if (this.entwurf) Object.assign(this.entwurf, kopie(this.d.optionen)); this.reiter = "e5"; this._wechsel(); };
    box.querySelectorAll("input,select").forEach((el) => { el.addEventListener("focus", () => this._tippt = true); el.addEventListener("blur", () => this._tippt = false); });
    if (q("[data-ssave]")) q("[data-ssave]").onclick = async () => {
      sync();
      const teil = {}; ROLLEN.forEach(([k]) => teil[k] = [...new Set(this._sRows.filter((r) => r.k === k && r.e).map((r) => r.e))]);
      box.querySelectorAll("[data-sz]").forEach((i) => { const v = parseFloat(String(i.value).replace(",", ".")); teil[i.dataset.sz] = isNaN(v) ? null : v; });
      if (await this._speichern(teil)) { this._msg = ["ok", "Gespeichert ✓ – ARES rechnet ab jetzt mit diesen Sensoren."]; this._sSetup = false; }
      this._sRows = null; setTimeout(() => this._seite(), 1500); this._seite();
    };
  }

  /* ------------------------------------------------------------------ Geräte automatisch finden (Schritt 2) */
  async _findenStart() {
    this._finden = { laedt: true }; this._seite();
    try {
      const r = await this._h.callWS({ type: "ares_smart_home/finden" });
      const alt = this.entwurf.rooms || [];
      r.rooms.forEach((x) => { x._an = true; const a = alt.find((y) => y.climate === x.climate); if (a) { x._alt = a; } });
      this._finden = { r, lichter: true };
    } catch (e) { this._finden = null; this._msg = ["err", "Suche fehlgeschlagen: " + (e.message || e)]; }
    this._seite();
  }
  _findenSeite(box) {
    const f = this._finden;
    if (f.laedt) { box.innerHTML = `<div class="karte" style="width:1040px;max-width:100%;padding:30px 40px;gap:16px"><div style="display:flex;align-items:center;gap:14px"><div class="logo" style="width:44px;height:44px;font-size:20px">A</div><div><div style="font-family:'Space Grotesk';font-weight:700;font-size:20px">Geräte automatisch finden</div><div style="font-size:13px;color:${MU}">Heizung → Räume</div></div></div><div class="leer">ARES schaut sich dein Zuhause an …</div></div>`; return; }
    const rs = f.r.rooms, n = rs.filter((x) => x._an).length;
    const info = (x) => {
      const t = [x.climate, ...(x.weitere_thermostate || [])].filter(Boolean).length, fu = [x.temperature_sensor, ...(x.weitere_fuehler || [])].filter(Boolean).length, fe = [x.window_sensor, ...(x.weitere_fenster || [])].filter(Boolean).length;
      const txt = `${t} Thermostat${t > 1 ? "e" : ""}${fu ? ` · ${fu} Temperaturfühler` : " (misst selbst)"}${fe ? ` · ${fe} Fenster` : ""}`;
      const badge = fu && fe ? ["vollständig", "#9fe0a8", "#18241b"] : !fu ? ["kein Raumfühler", "#f2c46a", "#2a2414"] : ["kein Fenster", "#f2c46a", "#2a2414"];
      return [txt, badge];
    };
    box.innerHTML = `<div class="karte" style="width:1040px;max-width:100%;padding:30px 40px;gap:16px;position:relative"><div style="display:flex;align-items:center;gap:14px"><div class="logo" style="width:44px;height:44px;font-size:20px">A</div><div><div style="font-family:'Space Grotesk';font-weight:700;font-size:20px">Geräte automatisch finden</div><div style="font-size:13px;color:${MU}">Heizung → Räume</div></div></div>
      <div style="display:flex;align-items:center;gap:12px"><h1 style="font-size:28px">ARES hat ${rs.length} ${rs.length === 1 ? "Raum" : "Räume"} gefunden</h1>
        <button data-hilfe aria-label="Hilfe" style="width:32px;height:32px;border-radius:50%;border:1px solid ${G};background:#2a2318;color:${G};font-weight:700;font-size:15px">?</button></div>
      ${f.hilfe ? `<div role="tooltip" style="background:${TX};color:#1a1408;border-radius:14px;padding:14px 16px;font-size:13px;line-height:1.45;max-width:520px">
        <div style="font-weight:700;margin-bottom:4px">Wie findet ARES die Räume?</div>ARES schaut, welche Thermostate und Fühler du in Home Assistant einem Bereich zugeordnet hast. Fehlt etwas, ordne das Gerät in Home Assistant einem Bereich zu oder füge es danach unter „Einzeln prüfen“ von Hand hinzu. Thermostate hinter Better Thermostat & Co. zählt ARES nur einmal.</div>` : ""}
      <p style="margin:-6px 0 0;font-size:14px;color:${HE}">Aus deinen Bereichen in Home Assistant. Stimmt alles? Häkchen weg = ARES übernimmt für diesen Raum nichts Neues. Schon vorhandene Räume bleiben immer erhalten – samt „ARES regelt“ und Heizzeiten. Löschen geht nur unter Heizung → Räume.</p>
      <div style="display:flex;flex-direction:column;gap:8px">${rs.map((x, i) => { const [txt, b] = info(x); return `
        <label style="display:flex;align-items:center;gap:14px;background:${K2};border:1px solid ${LI};border-radius:12px;padding:10px 14px;cursor:pointer;${x._an ? "" : "opacity:.6"}">
          <input type="checkbox" data-fr="${i}" ${x._an ? "checked" : ""} aria-label="${esc(x.name)}" style="width:22px;height:22px;accent-color:${G};flex:none">
          <span style="width:180px;font-weight:600;flex:none">${esc(x.name)}</span><span style="flex:1;font-size:13px;color:${HE}">${txt}${x._alt ? " · schon eingerichtet" : ""}</span>
          <span style="font-size:12px;color:${b[1]};background:${b[2]};border-radius:6px;padding:4px 8px;white-space:nowrap">${b[0]}</span></label>`; }).join("")}</div>
      ${f.r.lights.length || f.r.persons.length ? `<label class="sw box" style="padding:10px 14px"><span>Auch Lichter und Personen neu übernehmen<br><span style="font-size:12px;color:${MU2}">${f.r.lights.length} Lichter · ${f.r.persons.length} Personen gefunden – ersetzt die bisherige Auswahl</span></span><input type="checkbox" data-flicht ${f.lichter ? "checked" : ""}></label>` : ""}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:4px">
        <button data-fab style="background:transparent;color:${G};border:1px dashed #5a4e3c;border-radius:12px;padding:12px 18px;font-size:14px;font-weight:600;min-height:48px">Abbrechen</button>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="leise" data-fein>Einzeln prüfen</button><button class="gold" data-fok>Passt so, weiter zur Heizung</button></div></div></div>`;
    box.querySelector("[data-hilfe]").onclick = () => { f.hilfe = !f.hilfe; this._seite(); };
    box.querySelectorAll("[data-fr]").forEach((c) => c.onchange = () => { rs[+c.dataset.fr]._an = c.checked; this._seite(); });
    const fl = box.querySelector("[data-flicht]"); if (fl) fl.onchange = () => { f.lichter = fl.checked; };
    box.querySelector("[data-fab]").onclick = () => { this._finden = null; this._seite(); };
    const uebernehmen = async (weiter) => {
      // vorhandene Räume werden hier nie gelöscht (nur über „Raum löschen“) – abgewählte bleiben, wie sie sind
      const vorhanden = kopie(this.d.optionen.rooms || []);
      const geaendert = new Map(); const dazu = [];
      rs.filter((x) => x._an).forEach((x) => { const { _an, _alt, ...rest } = x;
        if (_alt) geaendert.set(_alt.id, { ..._alt, ...rest, id: _alt.id, name: _alt.name, ares_regelt: _alt.ares_regelt, ares_test: _alt.ares_test, fuehler_mischung: _alt.fuehler_mischung || "mittel" });
        else dazu.push({ ...rest, fuehler_mischung: "mittel" }); });
      const neu = [...vorhanden.map((r) => { const g = geaendert.get(r.id); if (!g) return r; Object.keys(g).forEach((k) => g[k] === undefined && delete g[k]); return g; }), ...dazu];
      const ids = new Set(); neu.forEach((r) => { let id = r.id, k = 2; while (ids.has(id)) id = `${r.id}_${k++}`; r.id = id; ids.add(id); });
      const teil = { rooms: neu };
      if (f.lichter && (f.r.lights.length || f.r.persons.length)) { teil.lights = f.r.lights; teil.persons = f.r.persons; }
      if (await this._speichern(teil)) { this.entwurf.rooms = kopie(neu); if (teil.lights) { this.entwurf.lights = teil.lights; this.entwurf.persons = teil.persons; } this._finden = null; this.raumIdx = 0; if (weiter) { this.reiter = "raeume"; this._wechsel(); this._msg = ["ok", "Übernommen ✓ – hier stellst du jetzt jeden Raum ein."]; this._seite(); } else this._seite(); }
    };
    box.querySelector("[data-fok]").onclick = () => uebernehmen(true);
    box.querySelector("[data-fein]").onclick = () => uebernehmen(false);
  }

  /* ------------------------------------------------------------------ Testmodus */
  _test(box) {
    const d = this.d, o = d.optionen, t = d.test || {}, h = this._h;
    const testRaeume = (o.rooms || []).filter((r) => r.ares_regelt && (o.testmodus || r.ares_test)), an = !!o.testmodus || testRaeume.length > 0;
    const tag = an && o.testmodus_seit ? Math.floor((Date.now() - new Date(o.testmodus_seit + "T00:00:00")) / 864e5) + 1 : 0;
    const regler = this._regler();
    const LILA = "#b8b0ff";
    if (!an) {
      box.innerHTML = `<div class="karte" style="width:880px;max-width:100%;padding:30px 44px;gap:16px">
        <div style="display:flex;align-items:center;gap:16px"><div style="width:48px;height:48px;border-radius:12px;background:#2a2640;display:flex;align-items:center;justify-content:center;flex:none"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${LILA}" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"></path><path d="M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6"></path></svg></div>
          <h1 style="font-size:30px">Erst mal nur zuschauen?</h1></div>
        <p style="margin:0;font-size:15px;color:${HE};line-height:1.6">Im Testmodus rechnet ARES für alle Räume mit „ARES regelt“ mit, <b style="color:${TX}">schaltet aber nichts</b>. Deine Thermostate laufen wie bisher (z. B. über die CCU). Hier siehst du dann jeden Tag: So war es wirklich – so hätte ARES es gemacht.</p>
        <div class="box" style="font-size:14px;color:${HE}">${regler.length ? `Im Test wären: <b style="color:${TX}">${regler.map((e) => esc((h.states[e].attributes.friendly_name || e).replace(/^ARES /, ""))).join(", ")}</b>` : "Noch kein Raum hat „ARES regelt“. Schalte es in Einrichten → Räume ein – im Testmodus passiert dabei trotzdem nichts an den Thermostaten."}</div>
        ${this._msg ? `<div class="msg ${this._msg[0]}">${esc(this._msg[1])}</div>` : ""}
        <button class="gold" data-tstart style="align-self:flex-start;background:${LILA};color:#16132a">Testmodus starten (7 Tage)</button></div>`;
      box.querySelector("[data-tstart]").onclick = async () => { const heute = new Date().toISOString().slice(0, 10); if (await this._speichern({ testmodus: true, testmodus_seit: heute })) { this._msg = ["ok", "Testmodus läuft – ARES schaltet ab jetzt nichts mehr selbst."]; setTimeout(() => this._laden().then(() => this._seite()), 2500); } this._seite(); };
      return;
    }
    const heute = new Date().toDateString(), log = (t.log || []).filter((x) => new Date(x.ts).toDateString() === heute);
    const raeume = ["Alle", ...new Set((t.log || []).map((x) => x.name))]; if (!raeume.includes(this.tFilter)) this.tFilter = "Alle";
    const zeigen = log.filter((x) => this.tFilter === "Alle" || x.name === this.tFilter).slice(-40).reverse();
    const anders = log.filter((x) => typeof x.wert === "number" && typeof x.wirklich === "number" && Math.abs(x.wert - x.wirklich) >= 0.5).length;
    const fmt = (x, v) => x.dienst === "set_temperature" ? `${F(v)}°` : x.dienst === "set_value" ? `${F(v, 0)} %` : x.dienst === "set_hvac_mode" ? ({ heat: "Heizen", off: "Aus", auto: "Auto" }[v] || v) : String(v);
    const kachel = (l, v, sub, c = TX) => `<div class="karte" style="padding:16px 18px;border-radius:16px"><div style="font-size:12px;color:${MU}">${l}</div><div style="font-family:'Space Grotesk';font-size:30px;font-weight:700;margin-top:4px;color:${c}">${v}</div><div style="font-size:13px;color:${HE}">${sub}</div></div>`;
    box.innerHTML = `<div style="width:1200px;max-width:100%;display:flex;flex-direction:column;gap:18px">
      <div style="display:flex;align-items:center;gap:16px;background:#1d1a2a;border:1px solid #4a4370;border-radius:16px;padding:16px 20px;flex-wrap:wrap">
        <div style="width:48px;height:48px;border-radius:12px;background:#2a2640;display:flex;align-items:center;justify-content:center;flex:none"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${LILA}" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"></path><path d="M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6"></path></svg></div>
        <div style="flex:1;min-width:220px"><div style="font-family:'Space Grotesk';font-size:22px;font-weight:700">Testmodus${o.testmodus ? ` · Tag ${Math.min(tag, 99)} ${tag <= 7 ? "von 7" : "– Test abgeschlossen"}` : ` · ${testRaeume.map((r) => r.name).join(", ")}`}</div><div style="font-size:14px;color:#c9c3e8;margin-top:2px">ARES denkt nur mit und schaltet nichts. Du siehst, was es gemacht hätte.</div></div>
        <div style="width:220px;height:8px;border-radius:4px;background:#2a2640;overflow:hidden"><div style="width:${Math.min(100, Math.round(tag / 7 * 100))}%;height:100%;background:${LILA}"></div></div>
        <button data-tscharf style="background:${LILA};color:#16132a;border:0;border-radius:12px;padding:12px 20px;font-size:15px;font-weight:700;min-height:48px">${this._tSicher ? "Sicher? ARES schaltet dann wirklich" : "Jetzt scharf schalten"}</button></div>
      ${this._msg ? `<div class="msg ${this._msg[0]}">${esc(this._msg[1])}</div>` : ""}
      <div class="drei" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px">
        ${kachel("ARES hätte geschaltet", `${t.anzahl || 0}×`, `seit ${o.testmodus_seit ? new Date(o.testmodus_seit).toLocaleDateString("de-AT", { day: "numeric", month: "long" }) : "–"}`)}
        ${kachel("Heute anders als wirklich", `${anders}×`, "mindestens 0,5° Unterschied", anders ? "#ffd39a" : "#9fe0a8")}
        ${kachel("Räume im Test", String(testRaeume.length), testRaeume.length ? testRaeume.map((r) => r.name).join(", ") : "keiner")}</div>
      <div class="karte" style="padding:20px 22px;gap:6px;border-radius:18px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:10px;flex-wrap:wrap"><span class="cap">Heute: so war es – so hätte ARES gemacht</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap">${raeume.map((n) => `<button data-tf="${esc(n)}" style="min-height:36px;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:600;background:${n === this.tFilter ? G : K3};color:${n === this.tFilter ? "#1a1408" : HE};border:1px solid ${n === this.tFilter ? G : LI}">${esc(n)}</button>`).join("")}</div></div>
        <div style="display:grid;grid-template-columns:70px 160px minmax(0,1fr) minmax(0,1fr);gap:12px;font-size:12px;color:${MU2};padding:0 12px"><span>Zeit</span><span>Gerät</span><span>Wirklich eingestellt</span><span>ARES hätte …</span></div>
        ${zeigen.length ? zeigen.map((x) => `<div style="display:grid;grid-template-columns:70px 160px minmax(0,1fr) minmax(0,1fr);gap:12px;align-items:center;background:${K2};border-radius:10px;padding:10px 12px;font-size:14px">
          <span style="font-family:'Space Grotesk';font-weight:700">${new Date(x.ts).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" })}</span>
          <span style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.name)} · ${esc(this._n(x.entity))}</span>
          <span style="color:${HE}">${x.wirklich == null ? "–" : fmt(x, x.wirklich)}</span>
          <span style="color:${x.wirklich === x.wert ? "#9fe0a8" : LILA}">${x.wirklich === x.wert ? "nichts anders gemacht ✓" : `${fmt(x, x.wert)}${x.grund ? ` – ${esc(x.grund)}` : ""}`}</span></div>`).join("")
          : `<div class="leer">Heute noch nichts – ARES schreibt hier auf, sobald es etwas anders gemacht hätte.</div>`}</div></div>`;
    box.querySelector("[data-tscharf]").onclick = async () => {
      if (!this._tSicher) { this._tSicher = true; return this._seite(); }
      this._tSicher = false; if (await this._speichern({ testmodus: false, rooms: (o.rooms || []).map((r) => { const { ares_test, ...x } = r; return x; }) })) this._msg = ["ok", "ARES regelt jetzt wirklich. Den Testmodus kannst du hier jederzeit wieder starten."];
      setTimeout(() => this._laden().then(() => this._seite()), 2500); this._seite();
    };
    box.querySelectorAll("[data-tf]").forEach((b) => b.onclick = () => { this.tFilter = b.dataset.tf; this._seite(); });
  }

  /* ------------------------------------------------------------------ Deine Woche mit ARES */
  _wocheLaden() {
    if (this._wLaedt && this._wLaedtOff === (this.wOff || 0)) return this._wLaedt;
    this._wLaedtOff = this.wOff || 0;
    this._wLaedt = this._wocheLadenEcht().finally(() => { this._wLaedt = null; });
    return this._wLaedt;
  }
  async _wocheLadenEcht() {
    const h = this._h, o = this.d.optionen, off = this.wOff || 0;
    const ende = new Date(); ende.setHours(0, 0, 0, 0); ende.setDate(ende.getDate() + 1 - off * 7); const start = new Date(ende - 7 * 864e5);
    const rooms = o.rooms || [], climates = rooms.map((r) => r.climate).filter(Boolean), fenster = rooms.flatMap((r) => [r.window_sensor, ...(r.weitere_fenster || [])]).filter(Boolean);
    const out = { start, ende, stunden: {}, abw: [], fenster: 0, kalt: null };
    try {
      const ids = [...climates, ...fenster, ...(o.outdoor_sensor ? [o.outdoor_sensor] : [])];
      if (!ids.length) { this._woche = { ...out, off }; return; }
      const r = await h.callWS({ type: "history/history_during_period", start_time: start.toISOString(), end_time: ende.toISOString(), entity_ids: ids, minimal_response: false, no_attributes: false, significant_changes_only: false });
      climates.forEach((c) => {
        const L = r[c] || [], raum = rooms.find((x) => x.climate === c); let s = 0;
        for (let i = 0; i < L.length; i++) {
          const a = L[i].a || {}, t0 = (L[i].lu || L[i].lc) * 1000, t1 = i + 1 < L.length ? (L[i + 1].lu || L[i + 1].lc) * 1000 : Math.min(Date.now(), ende.getTime());
          if (a.hvac_action === "heating") s += (t1 - t0) / 36e5;
          if (typeof a.current_temperature === "number" && typeof a.temperature === "number" && a.temperature >= 16) out.abw.push(Math.abs(a.current_temperature - a.temperature));
        }
        out.stunden[raum.name] = Math.round(s);
      });
      fenster.forEach((e) => { const L = r[e] || []; for (let i = 1; i < L.length; i++) if (L[i].s === "on" && L[i - 1].s !== "on") out.fenster++; });
      if (o.outdoor_sensor && r[o.outdoor_sensor]) {
        const tage = {}; r[o.outdoor_sensor].forEach((x) => { const v = parseFloat(x.s); if (isNaN(v)) return; const k = new Date((x.lu || x.lc) * 1000).toDateString(); tage[k] = Math.min(tage[k] ?? 99, v); });
        const k = Object.entries(tage).sort((a, b) => a[1] - b[1])[0]; if (k) out.kalt = { tag: new Date(k[0]), t: k[1] };
      }
    } catch (e) { out.fehler = e.message || e.code || JSON.stringify(e); }
    this._woche = { ...out, off };
  }
  _wocheSeite(box) {
    const d = this.d, o = d.optionen, off = this.wOff || 0;
    if (!this._woche || this._woche.off !== off) { box.innerHTML = `<div class="leer">Rechnet die Woche zusammen …</div>`; this._wocheLaden().then(() => { if (this.reiter === "woche") this._seite(); }); return; }
    const w = this._woche, fmt = (x) => x.toLocaleDateString("de-AT", { day: "numeric", month: "long" });
    const holzW = (d.holz_events || []).filter((ts) => ts * 1000 >= w.start && ts * 1000 < w.ende).length, holzV = (d.holz_events || []).filter((ts) => ts * 1000 >= w.start - 7 * 864e5 && ts * 1000 < w.start).length;
    const gelernt = (d.verlauf || []).filter((v) => v.ergebnis === "freigegeben").length, warten = (d.offen || []).length;
    const abw = w.abw.length ? w.abw.reduce((a, b) => a + b, 0) / w.abw.length : null;
    const st = Object.entries(w.stunden).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), max = st.length ? st[0][1] : 1;
    const auff = [];
    if (d.bericht?.text && !off) auff.push(d.bericht.text);
    (d.gelernt || []).forEach((g) => auff.push(g.text));
    (d.batterien || []).filter((b) => b.stufe > 0).slice(0, 3).forEach((b) => auff.push(`${b.name}: Batterie ${b.schwach ? "schwach" : Math.round(b.wert) + " %"} – bald tauschen.`));
    const kachel = (l, v, sub, c = HE) => `<div class="karte" style="padding:16px 18px;border-radius:16px"><div style="font-size:12px;color:${MU}">${l}</div><div style="font-family:'Space Grotesk';font-size:30px;font-weight:700;margin-top:4px">${v}</div><div style="font-size:13px;color:${c}">${sub}</div></div>`;
    const bis = new Date(w.ende - 864e5);
    box.innerHTML = `<div style="width:1200px;max-width:100%;display:flex;flex-direction:column;gap:18px">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px">
        <div><div style="font-size:14px;color:${MU}">${fmt(w.start)} – ${fmt(bis)}</div><h1 style="margin-top:4px;font-size:32px">Deine Woche mit ARES</h1></div>
        <div style="display:flex;gap:8px"><button class="x" data-woff="1" aria-label="Woche davor" style="color:${TX};background:${K1}">‹</button><button class="x" data-woff="-1" aria-label="Woche danach" ${off ? "" : "disabled"} style="background:${K1};color:${off ? TX : MU2}">›</button></div></div>
      ${w.fehler ? `<div class="msg err">Verlauf nicht lesbar: ${esc(w.fehler)}</div>` : ""}
      <div class="vier" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px">
        ${kachel("Holz verheizt", `${holzW} ${holzW === 1 ? "Abbrand" : "Abbrände"}`, holzV ? `${holzW <= holzV ? holzV - holzW + " weniger" : holzW - holzV + " mehr"} als die Woche davor` : "Nachlegen wird gezählt", holzW <= holzV ? "#9fe0a8" : HE)}
        ${kachel(this._regler().length && !o.testmodus ? "Wie genau geregelt" : "Abstand zum Soll", abw != null ? `± ${F(abw)}°` : "–", "im Schnitt, wenn geheizt werden sollte")}
        ${kachel("Fenster offen", `${w.fenster}×`, this._regler().length && !o.testmodus ? "Heizung jedes Mal zu" : "so oft wurde gelüftet")}
        ${kachel("Gelernt", `${gelernt} ${gelernt === 1 ? "Ding" : "Dinge"}`, warten ? `${warten} warten auf dich` : "nichts offen", warten ? G : HE)}</div>
      <div class="zwei" style="display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:18px">
        <div class="karte" style="padding:20px 22px;gap:12px;border-radius:18px"><div class="cap">Heizstunden pro Raum</div>
          ${st.length ? st.slice(0, 9).map(([n, v]) => `<div style="display:flex;align-items:center;gap:12px"><span style="width:140px;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(n)}</span><div style="flex:1;height:22px;background:${K2};border-radius:6px"><div style="width:${Math.max(3, v / max * 100)}%;height:100%;background:#ff8a4a;border-radius:6px"></div></div><span style="width:52px;text-align:right;font-family:'Space Grotesk';font-weight:700">${v} h</span></div>`).join("")
            : `<div style="font-size:14px;color:${MU2}">Deine Thermostate melden nicht, wann sie heizen – darum keine Heizstunden.</div>`}
          ${w.kalt ? `<div style="margin-top:auto;font-size:13px;color:${MU}">Kältester Tag: ${w.kalt.tag.toLocaleDateString("de-AT", { weekday: "long" })}, ${F(w.kalt.t)}° draußen.</div>` : ""}</div>
        <div class="karte" style="padding:20px 22px;gap:12px;border-radius:18px"><div class="cap">Das ist aufgefallen</div>
          ${auff.length ? auff.slice(0, 5).map((t) => `<div style="background:${K2};border-radius:12px;padding:12px 14px;font-size:14px;line-height:1.45">${esc(t)}</div>`).join("") : `<div style="font-size:14px;color:${MU2}">Diese Woche nichts Besonderes.</div>`}
          <label class="sw" style="margin-top:auto">Wochenbericht jeden Sonntag ${esc(String(o.wochenbericht_zeit || "18:00").slice(0, 5))} Uhr<input type="checkbox" data-opt="wochenbericht" ${(o.wochenbericht ?? true) ? "checked" : ""}></label></div></div></div>`;
    box.querySelectorAll("[data-woff]").forEach((b) => b.onclick = () => { this.wOff = Math.max(0, off + +b.dataset.woff); this._seite(); });
    box.querySelectorAll("[data-opt]").forEach((c) => c.onchange = async () => { await this._speichern({ [c.dataset.opt]: c.checked }); this._seite(); });
  }

  /* ------------------------------------------------------------------ Probleme („Läuft alles?“) */
  _weg(k) { try { const m = JSON.parse(localStorage.getItem("ares_probleme_weg") || "{}"); return m[k] && m[k] > Date.now(); } catch (e) { return false; } }
  _wegSetzen(k, tage) { try { const m = JSON.parse(localStorage.getItem("ares_probleme_weg") || "{}"); m[k] = Date.now() + tage * 864e5; localStorage.setItem("ares_probleme_weg", JSON.stringify(m)); } catch (e) { this._wegMem = { ...(this._wegMem || {}), [k]: 1 }; } }
  _probleme(box) {
    const d = this.d, o = d.optionen, h = this._h, P = [], ok = [];
    const schlecht = (e) => !h.states[e] || ["unavailable", "unknown"].includes(h.states[e].state);
    const rooms = o.rooms || [];
    const th = rooms.flatMap((r) => [r.climate, ...(r.weitere_thermostate || [])]).filter(Boolean), fu = rooms.flatMap((r) => [r.temperature_sensor, ...(r.weitere_fuehler || [])]).filter(Boolean),
      fe = rooms.flatMap((r) => [r.window_sensor, ...(r.weitere_fenster || [])]).filter(Boolean);
    const raumVon = (e) => rooms.find((r) => [r.climate, ...(r.weitere_thermostate || []), r.temperature_sensor, ...(r.weitere_fuehler || []), r.window_sensor, ...(r.weitere_fenster || [])].includes(e))?.name || "";
    th.filter(schlecht).forEach((e) => P.push({ k: "off|" + e, s: 2, ort: `${raumVon(e)} · Thermostat`, t: `${this._n(e)} ist nicht erreichbar`, x: "Batterie leer, Funk weg oder Gerät ausgefallen. Solange es fehlt, kann ARES diesen Heizkörper nicht stellen." }));
    fu.filter(schlecht).forEach((e) => P.push({ k: "off|" + e, s: 2, ort: `${raumVon(e)} · Fühler`, t: `${this._n(e)} meldet keinen Wert`, x: "ARES nimmt solange die anderen Fühler oder den Wert im Thermostat." }));
    fe.filter(schlecht).forEach((e) => P.push({ k: "off|" + e, s: 1, ort: `${raumVon(e)} · Fenster`, t: `${this._n(e)} meldet nichts`, x: "Offene Fenster werden in diesem Raum gerade nicht erkannt." }));
    const anlage = [["Kessel", o.boiler_sensor], ["Vorlauf", o.flow_sensor], ["Puffer oben", o.puffer_oben_sensor], ["Puffer Mitte", o.puffer_mitte_sensor], ["Puffer unten", o.puffer_unten_sensor], ...(o.anlage_fuehler || []).map((e) => [(o.anlage_rollen || {})[e] || "Fühler", e])].filter(([, e]) => e);
    anlage.filter(([, e]) => schlecht(e)).forEach(([n, e]) => P.push({ k: "off|" + e, s: 2, ort: `Heizraum · ${n}`, t: `${this._n(e)} meldet keinen Wert`, x: "Ist der ESP online und der Fühler richtig eingesteckt?" }));
    const v = (e) => e && !schlecht(e) ? parseFloat(h.states[e].state) : NaN, pm = v(o.puffer_mitte_sensor), pu = v(o.puffer_unten_sensor), po = v(o.puffer_oben_sensor);
    if (!isNaN(pu) && !isNaN(pm) && pu > pm + 5) P.push({ k: "puffer_u", s: 1, ort: "Heizraum · Puffer unten", t: `Puffer unten wärmer als die Mitte (${F(pu)}° / ${F(pm)}°)`, x: "Sind die Fühler vertauscht? Unten sollte es am kühlsten sein." });
    if (!isNaN(po) && !isNaN(pm) && pm > po + 5) P.push({ k: "puffer_o", s: 1, ort: "Heizraum · Puffer oben", t: `Puffer oben kühler als die Mitte (${F(po)}° / ${F(pm)}°)`, x: "Liegt der Fühler nur außen an oder ist er vertauscht?" });
    Object.entries(d.raum_status || {}).forEach(([rid, r]) => { if (r.ventil != null && r.ventil >= 90 && r.ist != null && r.soll != null && r.ist < r.soll - 0.8) P.push({ k: "kalt|" + rid, s: 2, ort: r.name, t: `Wird nicht warm: ${F(r.ist)}° statt ${F(r.soll)}°`, x: "Ventil steht ganz auf. Vielleicht klemmt der Ventilstift, der Heizkörper braucht Entlüften oder es kommt zu wenig Wärme an." }); });
    if (d.anlage?.taktet) P.push({ k: "takt", s: 2, ort: "Wärmeerzeuger", t: `Taktet: ${d.anlage.starts_stunde} Starts in der letzten Stunde`, x: "Zu viele kurze Starts kosten Strom und Lebensdauer. Heizkurve, Hysterese oder Mindestlaufzeit prüfen." });
    if (d.holz?.status === "nachlegen") P.push({ k: "holz", s: 1, ort: "Holzkessel", t: "Holz nachlegen", x: d.holz.text || "" });
    // Batterien im ganzen Haus (Grenzen einstellbar)
    const bats = d.batterien || [];
    bats.filter((b) => b.stufe > 0).forEach((b) => P.push({ k: "bat|" + b.entity, s: b.stufe, ort: `${raumVon(b.entity) || "Batterie"} · Batterie`,
      t: `${b.name}: ${b.schwach ? "schwach" : Math.round(b.wert) + " %"}`, x: b.stufe === 2 ? "Bitte bald tauschen – sonst fällt das Gerät aus." : "Bald tauschen." }));
    if (!d.aktiv) P.push({ k: "pause", s: 1, ort: "ARES", t: "Automatik ist pausiert", x: "ARES schaltet gerade nichts. Unter Einrichten → Räume kannst du sie wieder einschalten." });
    const offen = P.filter((p) => !this._weg(p.k) && !(this._wegMem || {})[p.k]).sort((a, b) => b.s - a.s);
    const wichtig = offen.filter((p) => p.s === 2).length, bald = offen.length - wichtig;
    ok.push(`${th.filter((e) => !schlecht(e)).length} Thermostate erreichbar`, `${fu.filter((e) => !schlecht(e)).length} Temperaturfühler melden`, `${fe.filter((e) => !schlecht(e)).length} Fensterkontakte`);
    if (anlage.length) ok.push(`${anlage.filter(([, e]) => !schlecht(e)).length} von ${anlage.length} Anlagen-Fühlern`);
    if (this._regler().length) ok.push(`${this._regler().length} Heiztabellen aktiv`);
    ok.push(d.aktiv ? "Automatik an" : "Automatik pausiert");
    if (o.testmodus) ok.push("Testmodus läuft");
    const farbe = (s) => s === 2 ? ["#e59a8c", "#6a3a2e"] : ["#f2c46a", "#5e4e24"];
    box.innerHTML = `<div style="width:1200px;max-width:100%;display:flex;flex-direction:column;gap:16px">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap">
        <div><h1 style="font-size:32px">Läuft alles?</h1><div style="font-size:14px;color:${MU};margin-top:4px">ARES prüft Thermostate, Fühler und Kessel rund um die Uhr.</div></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          ${wichtig ? `<span style="background:#2a1a18;border:1px solid #6a3a2e;color:#e59a8c;border-radius:999px;padding:8px 14px;font-size:14px;font-weight:600">${wichtig} wichtig</span>` : ""}
          ${bald ? `<span style="background:#2a2414;border:1px solid #5e4e24;color:#f2c46a;border-radius:999px;padding:8px 14px;font-size:14px;font-weight:600">${bald} bald</span>` : ""}
          <span style="background:#18241b;border:1px solid #2e5a38;color:#9fe0a8;border-radius:999px;padding:8px 14px;font-size:14px;font-weight:600">${th.length + fu.length + fe.length + anlage.length - P.filter((p) => p.k.startsWith("off|")).length} in Ordnung</span></div></div>
      ${offen.map((p) => `<div class="karte" style="border-color:${farbe(p.s)[1]};border-radius:16px;padding:16px 18px;flex-direction:row;gap:16px;align-items:center;flex-wrap:wrap">
        <span style="width:12px;height:12px;border-radius:50%;background:${farbe(p.s)[0]};flex-shrink:0"></span>
        <div style="flex:1;min-width:240px"><div style="font-size:12px;letter-spacing:1px;color:${farbe(p.s)[0]};font-weight:600;text-transform:uppercase">${esc(p.ort)}</div><div style="font-size:16px;font-weight:600;margin-top:3px">${esc(p.t)}</div><div style="font-size:13px;color:${MU};margin-top:3px">${esc(p.x)}</div></div>
        <div style="display:flex;gap:8px"><button class="leise k" data-pweg="${esc(p.k)}" data-tage="7">Erinnern in 1 Woche</button><button class="leise k" data-pweg="${esc(p.k)}" data-tage="1">Erledigt</button></div></div>`).join("")}
      ${offen.length ? "" : `<div class="karte" style="padding:18px 20px;flex-direction:row;gap:14px;align-items:center;border-color:#2e5a38;border-radius:16px"><span style="width:12px;height:12px;border-radius:50%;background:#9fe0a8"></span><div style="font-size:16px;font-weight:600">Alles läuft – gerade nichts zu tun.</div></div>`}
      <div class="karte" style="padding:16px 18px;gap:12px;border-radius:16px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><span class="cap">Batterien (${bats.length})</span>
          <button class="leise k g" data-ballen>${this._bAlle ? "Weniger zeigen" : "Alle zeigen"}</button></div>
        <div class="vier" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">${(this._bAlle ? bats : bats.slice(0, 8)).map((b) => `<div style="background:${K2};border-radius:8px;padding:8px 10px;display:flex;justify-content:space-between;gap:8px;font-size:13px">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:${HE}">${esc(b.name)}</span><b style="color:${b.stufe === 2 ? "#e59a8c" : b.stufe === 1 ? "#f2c46a" : "#9fe0a8"};white-space:nowrap">${b.schwach ? "schwach" : b.wert == null ? "ok" : Math.round(b.wert) + " %"}</b></div>`).join("")}</div>
        <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;font-size:14px;color:${HE};border-top:1px solid #2a2530;padding-top:12px">
          <label style="display:flex;align-items:center;gap:6px">Warnen ab <button class="x" style="width:36px;height:36px" data-bset="batterie_warnen|-5">−</button><b style="color:${TX}">${o.batterie_warnen ?? 25} %</b><button class="x" style="width:36px;height:36px" data-bset="batterie_warnen|5">+</button></label>
          <label style="display:flex;align-items:center;gap:6px">Wichtig ab <button class="x" style="width:36px;height:36px" data-bset="batterie_kritisch|-5">−</button><b style="color:${TX}">${o.batterie_kritisch ?? 10} %</b><button class="x" style="width:36px;height:36px" data-bset="batterie_kritisch|5">+</button></label>
          <label class="sw" style="gap:8px">Alle Geräte im Haus<input type="checkbox" data-bopt="batterie_alle" ${(o.batterie_alle ?? true) ? "checked" : ""}></label>
          <label class="sw" style="gap:8px">Nachricht schicken<input type="checkbox" data-bopt="batterie_melden" ${(o.batterie_melden ?? true) ? "checked" : ""}></label>
          <label style="display:flex;align-items:center;gap:8px">an <select data-bziel style="max-width:260px"><option value="">Home-Assistant-Benachrichtigung</option>${(d.benachrichtigungen || []).filter((x) => !["notify", "send_message", "persistent_notification"].includes(x)).map((x) => `<option value="${x}" ${x === o.benachrichtigung ? "selected" : ""}>${esc(x.replace(/^mobile_app_/, "Handy: ").replace(/^alexa_media_/, "Alexa: ").replace(/_/g, " "))}</option>`).join("")}</select></label>
          <span style="font-size:12px;color:${MU2};flex-basis:100%">ARES meldet jede Batterie einmal, wenn sie unter die Grenze fällt – nicht in der Ruhezeit (${esc(String(o.ruhe_von || "22:00").slice(0, 5))}–${esc(String(o.ruhe_bis || "07:00").slice(0, 5))} Uhr). Hausakkus (Solar) zählen nicht.</span></div></div>
      <div class="karte" style="padding:16px 18px;gap:10px;border-radius:16px"><div class="cap">Alles in Ordnung</div>
        <div class="vier" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;font-size:13px;color:${HE}">${ok.map((t) => `<span style="background:${K2};border-radius:8px;padding:8px 10px">✓ ${esc(t)}</span>`).join("")}</div></div></div>`;
    box.querySelectorAll("[data-pweg]").forEach((b) => b.onclick = () => { this._wegSetzen(b.dataset.pweg, +b.dataset.tage); this._seite(); });
    const ba = box.querySelector("[data-ballen]"); if (ba) ba.onclick = () => { this._bAlle = !this._bAlle; this._seite(); };
    box.querySelectorAll("[data-bset]").forEach((b) => b.onclick = async () => {
      const [k, dd] = b.dataset.bset.split("|"), std = k === "batterie_warnen" ? 25 : 10;
      let v = Math.max(5, Math.min(60, (o[k] ?? std) + +dd));
      if (k === "batterie_kritisch") v = Math.min(v, (o.batterie_warnen ?? 25) - 5); else v = Math.max(v, (o.batterie_kritisch ?? 10) + 5);
      await this._speichern({ [k]: v }); setTimeout(() => this._laden().then(() => this._seite()), 2000); this._seite();
    });
    box.querySelectorAll("[data-bopt]").forEach((c) => c.onchange = async () => { await this._speichern({ [c.dataset.bopt]: c.checked }); setTimeout(() => this._laden().then(() => this._seite()), 2000); });
    const bz = box.querySelector("[data-bziel]"); if (bz) bz.onchange = async () => { await this._speichern({ benachrichtigung: bz.value || null }); this._seite(); };
  }

  /* ------------------------------------------------------------------ Strom: heizen, wenn Strom günstig ist */
  _stromSeite(box) {
    const d = this.d, o = d.optionen, h = this._h, preise = d.strom?.preise || [], jetzt = new Date().getHours();
    const bekannt = preise.filter((p) => p != null), mx = bekannt.length ? Math.max(...bekannt) : 1, mn = bekannt.length ? Math.min(...bekannt) : 0;
    const n = Math.max(1, Math.round(bekannt.length * 0.25)), sort = [...bekannt].sort((a, b) => a - b);
    const art = (p) => p == null || bekannt.length < 6 ? "" : p <= sort[n - 1] ? "günstig" : p >= sort[sort.length - n] ? "teuer" : "";
    const pv = h.states["sensor.ares_smart_home_energiefluss"];
    const sensoren = Object.keys(h.states).filter((e) => { const a = h.states[e].attributes; return e.startsWith("sensor.") && (["raw_today", "today", "prices_today", "data", "prices"].some((k) => Array.isArray(a[k])) || /€|ct|EUR/.test(a.unit_of_measurement || "") && /kwh/i.test(a.unit_of_measurement || "")); });
    const sp = o.strom_preis_sensor;
    box.innerHTML = `<div style="width:1200px;max-width:100%;display:flex;flex-direction:column;gap:18px">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap">
        <div><h1 style="font-size:32px">Heizen, wenn Strom günstig ist</h1><div style="font-size:14px;color:${MU};margin-top:4px">Für Wärmepumpen und Strom-Heizungen: ARES schiebt Wärme in günstige Stunden – ohne dass es kalt wird.</div></div>
        <label class="sw" style="font-size:16px;font-weight:600;gap:10px">An <input type="checkbox" data-opt="strom_an" ${o.strom_an ? "checked" : ""}></label></div>
      ${this._msg ? `<div class="msg ${this._msg[0]}">${esc(this._msg[1])}</div>` : ""}
      ${["holz", "puffer"].includes(o.waermeerzeuger || d.erzeuger) ? `<div class="box" style="color:${HE};font-size:14px">Du heizt mit Holz – das lohnt sich vor allem mit Wärmepumpe oder Heizstab. Ausprobieren geht trotzdem.</div>` : ""}
      <div class="karte" style="padding:20px 22px;gap:12px;border-radius:18px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><span class="cap">Heute: Strompreis</span><span style="font-size:12px;color:${MU2}"><span style="color:#9fe0a8">■</span> günstig – ARES heizt +${F(o.strom_plus ?? 0.5)}° · <span style="color:#e59a8c">■</span> teuer – ARES heizt −${F(o.strom_minus ?? 0.5)}°</span></div>
        ${bekannt.length ? `<div style="display:flex;align-items:flex-end;gap:4px;height:180px">${preise.map((p, i) => `<div title="${i}:00 · ${p == null ? "?" : F(p, 3)}" style="flex:1;height:${p == null ? 2 : Math.max(4, (p - Math.min(0, mn)) / ((mx - Math.min(0, mn)) || 1) * 100)}%;border-radius:4px 4px 0 0;background:${art(p) === "günstig" ? "#9fe0a8" : art(p) === "teuer" ? "#e59a8c" : "#5a4e3c"};${i === jetzt ? `outline:2px solid ${TX}` : ""}"></div>`).join("")}</div>
          <div style="display:flex;justify-content:space-between;font-size:12px;color:${MU2}"><span>0</span><span>6</span><span>12</span><span>18</span><span>24 Uhr</span></div>`
          : `<div style="font-size:14px;color:${MU2}">${sp ? "Der gewählte Sensor liefert keine Stundenpreise für heute." : "Noch keine Preisquelle gewählt."}</div>`}</div>
      <div class="drei" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px">
        <div class="karte" style="padding:16px 18px;border-radius:16px"><div style="font-size:12px;color:${MU}">Jetzt</div><div style="font-family:'Space Grotesk';font-size:30px;font-weight:700;margin-top:4px;color:${art(preise[jetzt]) === "günstig" ? "#9fe0a8" : art(preise[jetzt]) === "teuer" ? "#e59a8c" : TX}">${art(preise[jetzt]) || (preise[jetzt] != null ? "normal" : "–")}</div><div style="font-size:13px;color:${HE}">${preise[jetzt] != null ? `${F(preise[jetzt], 3)} ${esc(h.states[sp]?.attributes.unit_of_measurement || "")}` : ""}</div></div>
        <div class="karte" style="padding:16px 18px;border-radius:16px"><div style="font-size:12px;color:${MU}">Sonnenstrom gerade</div><div style="font-family:'Space Grotesk';font-size:30px;font-weight:700;margin-top:4px;color:#f2c46a">${pv ? (pv.attributes.sonne_w < 1000 ? pv.attributes.sonne_w + " W" : F(pv.attributes.sonne_w / 1000) + " kW") : "–"}</div><div style="font-size:13px;color:${HE}">${pv ? esc(pv.attributes.text || "") : "Solar nicht eingerichtet"}</div></div>
        <div class="karte" style="padding:16px 18px;border-radius:16px"><div style="font-size:12px;color:${MU}">Komfort</div><div style="font-family:'Space Grotesk';font-size:30px;font-weight:700;margin-top:4px">nie unter Soll −${F(o.strom_minus ?? 0.5)}°</div><div style="font-size:13px;color:${HE}">einstellbar</div></div></div>
      <div class="box" style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;font-size:14px;color:${HE}">
        <label style="display:flex;align-items:center;gap:8px">Preisquelle ${this._selectFrei("alle", sp, 'data-sv="strom_preis_sensor" style="max-width:320px"', "wählen …").replace(/<option value="([^"]+)"/g, (m, e) => sensoren.includes(e) || e === sp ? m : `<option hidden value="${e}"`)}</label>
        <label style="display:flex;align-items:center;gap:6px">Vorheizen höchstens <button class="x" style="width:36px;height:36px" data-sd="strom_plus|-0.5">−</button><b style="color:${TX}">+${F(o.strom_plus ?? 0.5)}°</b><button class="x" style="width:36px;height:36px" data-sd="strom_plus|0.5">+</button></label>
        <label style="display:flex;align-items:center;gap:6px">Teure Stunden höchstens <button class="x" style="width:36px;height:36px" data-sd="strom_minus|-0.5">−</button><b style="color:${TX}">−${F(o.strom_minus ?? 0.5)}°</b><button class="x" style="width:36px;height:36px" data-sd="strom_minus|0.5">+</button></label>
        <span style="font-size:12px;color:${MU2};flex-basis:100%">Geht mit Tibber, Nordpool, EPEX Spot, aWATTar und allen Sensoren, die die Stundenpreise von heute mitliefern.</span></div></div>`;
    box.querySelectorAll("[data-opt]").forEach((c) => c.onchange = async () => { await this._speichern({ [c.dataset.opt]: c.checked }); await this._laden(); this._seite(); });
    box.querySelectorAll("[data-sv]").forEach((c) => c.onchange = async () => { await this._speichern({ [c.dataset.sv]: c.value || null }); setTimeout(() => this._laden().then(() => this._seite()), 2000); this._seite(); });
    box.querySelectorAll("[data-sd]").forEach((b) => b.onclick = async () => { const [k, dd] = b.dataset.sd.split("|"); const v = Math.max(0, Math.min(2, (o[k] ?? 0.5) + +dd)); await this._speichern({ [k]: v }); this._seite(); });
  }

  /* ------------------------------------------------------------------ Teilen */
  _teilen(box) {
    const h = this._h, regler = this._regler(), progs = [];
    regler.forEach((e) => (h.states[e].attributes.heizplan?.programme || []).forEach((p) => progs.push({ e, p, raum: (h.states[e].attributes.friendly_name || e).replace(/^ARES /, "") })));
    const wahl = progs[this.shIdx || 0];
    const code = (p, name) => "ARES-PROG:" + btoa(unescape(encodeURIComponent(JSON.stringify({ v: 1, n: name || p.name, w: p.wann, u: p.uebrig, t: p.tage }))));
    box.innerHTML = `<div class="zwei" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;width:1200px;max-width:100%">
      <div class="karte" style="padding:28px 30px;gap:16px">
        <h1 style="font-size:28px">Programme teilen</h1>
        <p style="margin:-6px 0 0;font-size:14px;color:${MU};line-height:1.5">Gib ein Wochenprogramm als Vorlage weiter oder übernimm eines von jemand anderem. Raumnamen und Geräte werden nicht mitgeschickt – nur Zeiten und Temperaturen.</p>
        ${this._msg ? `<div class="msg ${this._msg[0]}">${esc(this._msg[1])}</div>` : ""}
        <div class="box" style="display:flex;flex-direction:column;gap:10px"><div class="cap">Mein Programm weitergeben</div>
          ${progs.length ? `<label style="display:flex;flex-direction:column;gap:6px;font-size:13px;color:${MU}">Programm<select data-shp>${progs.map((x, i) => `<option value="${i}" ${i === (this.shIdx || 0) ? "selected" : ""}>${esc(x.p.name)} (${esc(x.raum)})</option>`).join("")}</select></label>
            <label style="display:flex;flex-direction:column;gap:6px;font-size:13px;color:${MU}">Name für andere<input type="text" data-shn value="${esc(this.shName ?? wahl.p.name)}"></label>
            <textarea readonly data-shcode style="background:${K3};color:${HE};border:1px solid ${LI};border-radius:8px;padding:10px;font-family:monospace;font-size:12px;height:70px;resize:none">${esc(code(wahl.p, this.shName))}</textarea>
            <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="gold k" data-shcopy>Code kopieren</button><button class="leise k g" data-shforum>homeassistant-community.at öffnen</button></div>`
            : `<div style="font-size:14px;color:${MU2}">Noch kein Programm da – erst bei einem Raum „ARES regelt“ einschalten.</div>`}</div></div>
      <div class="karte" style="padding:28px 30px;gap:16px">
        <h2 style="font-size:24px">Programm übernehmen</h2>
        <div class="box" style="display:flex;flex-direction:column;gap:10px"><div class="cap">Code einfügen</div>
          <textarea data-shin placeholder="ARES-PROG:…" style="background:${K3};color:${TX};border:1px solid ${LI};border-radius:8px;padding:10px;font-family:monospace;font-size:12px;height:90px;resize:vertical">${esc(this.shIn || "")}</textarea>
          ${regler.length ? `<label style="display:flex;flex-direction:column;gap:6px;font-size:13px;color:${MU}">Für welchen Raum?<select data-shz>${regler.map((e, i) => `<option value="${i}">${esc((h.states[e].attributes.friendly_name || e).replace(/^ARES /, ""))}</option>`).join("")}</select></label>
            <button class="gold k" data-shimp style="align-self:flex-start">Als neues Programm übernehmen</button>` : `<div style="font-size:14px;color:${MU2}">Erst bei einem Raum „ARES regelt“ einschalten.</div>`}</div>
        <div style="font-size:13px;color:${MU2};line-height:1.5">Das übernommene Programm kommt zusätzlich dazu und gilt erst „nur von Hand“. Du entscheidest in der Heiztabelle, wann es gelten soll.</div></div></div>`;
    const q = (s) => box.querySelector(s);
    if (q("[data-shp]")) q("[data-shp]").onchange = (e) => { this.shIdx = +e.target.value; this.shName = null; this._seite(); };
    if (q("[data-shn]")) q("[data-shn]").oninput = (e) => { this.shName = e.target.value; q("[data-shcode]").value = code(wahl.p, this.shName); };
    if (q("[data-shcopy]")) q("[data-shcopy]").onclick = async () => { const t = q("[data-shcode]"); try { await navigator.clipboard.writeText(t.value); this._msg = ["ok", "Code kopiert ✓"]; } catch (e) { t.select(); this._msg = ["ok", "Code markiert – jetzt mit Strg+C kopieren."]; } this._seite(); };
    if (q("[data-shforum]")) q("[data-shforum]").onclick = () => window.open("https://homeassistant-community.at", "_blank", "noopener");
    if (q("[data-shin]")) q("[data-shin]").oninput = (e) => { this.shIn = e.target.value; };
    if (q("[data-shimp]")) q("[data-shimp]").onclick = async () => {
      try {
        const roh = (this.shIn || "").trim().replace(/^ARES-PROG:/, ""), x = JSON.parse(decodeURIComponent(escape(atob(roh))));
        if (!x.t || typeof x.t !== "object") throw new Error("kein Programm");
        const e = regler[+q("[data-shz]").value], plan = kopie(h.states[e].attributes.heizplan);
        if (plan.programme.length >= 8) throw new Error("Dieser Raum hat schon 8 Programme");
        plan.programme.push({ id: "p" + Date.now().toString(36), name: String(x.n || "Übernommen").slice(0, 30), wann: "manuell", uebrig: Number(x.u) || 17, tage: x.t });
        await h.callService("ares_smart_home", "heizplan_setzen", { entity_id: e, plan });
        this._msg = ["ok", `„${x.n}“ übernommen ✓ – du findest es in der Heiztabelle.`]; this.shIn = "";
      } catch (err) { this._msg = ["err", "Der Code passt nicht: " + (err.message || err)]; }
      this._seite();
    };
  }

  /* ------------------------------------------------------------------ Lernt noch */
  _lerntNoch(box) {
    const d = this.d, o = d.optionen, h = this._h, tage = o.komfort_tage ?? 3;
    const SLOT = (k) => { const [art, std] = String(k).split("_"); const s = parseInt(std, 10); return `${art === "frei" ? "freie Tage" : "werktags"}${isNaN(s) ? "" : ` ${String(s).padStart(2, "0")}–${String(s + (o.komfort_block_h ?? 2)).padStart(2, "0")} Uhr`}`; };
    const raeume = (d.wissen || []).map((w) => {
      const sens = h.states[`sensor.ares_smart_home_raum_${w.raum}`], gem = sens?.attributes.komfort_gemerkt || {};
      return { ...w, gemerkt: Object.entries(gem) };
    }).sort((a, b) => (a.fortschritt ?? 0) - (b.fortschritt ?? 0));
    const holzN = (d.holz_events || []).length;
    const balken = (p, c = G) => `<div style="flex:1;height:10px;background:${K2};border-radius:5px;overflow:hidden"><div style="width:${Math.max(2, Math.min(100, p))}%;height:100%;background:${c}"></div></div>`;
    box.innerHTML = `<div style="width:1200px;max-width:100%;display:flex;flex-direction:column;gap:18px">
      <div><h1 style="font-size:32px">Was ARES noch lernt</h1><div style="font-size:14px;color:${MU};margin-top:4px">ARES braucht ein paar Tage, bis es dein Haus kennt. Hier siehst du, wie weit es ist – fertig Gelerntes findest du unter „Gelernt“.</div></div>
      <div class="zwei" style="display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:18px">
        <div class="karte" style="padding:20px 22px;gap:12px;border-radius:18px"><div class="cap">Wie schnell wird jeder Raum warm?</div>
          ${raeume.length ? raeume.map((r) => `<div style="display:flex;align-items:center;gap:12px"><span style="width:160px;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.name)}</span>
            ${balken(r.fortschritt ?? 0, (r.fortschritt ?? 0) >= 100 ? "#9fe0a8" : G)}<span style="width:120px;text-align:right;font-size:13px;color:${(r.fortschritt ?? 0) >= 100 ? "#9fe0a8" : HE}">${(r.fortschritt ?? 0) >= 100 ? "fertig ✓" : `${r.fortschritt ?? 0} % · ${r.lernschritte} Messungen`}</span></div>`).join("")
            : `<div style="font-size:14px;color:${MU2}">Noch keine Räume eingerichtet.</div>`}
          <div style="font-size:12px;color:${MU2};margin-top:4px">ARES misst bei jedem Aufheizen und Abkühlen mit. Ab 100 % schlägt es dir vor, die Werte zu übernehmen.</div></div>
        <div style="display:flex;flex-direction:column;gap:18px">
          <div class="karte" style="padding:20px 22px;gap:10px;border-radius:18px"><div class="cap">Deine Handänderungen</div>
            ${raeume.some((r) => r.gemerkt.length) ? raeume.filter((r) => r.gemerkt.length).flatMap((r) => r.gemerkt.map(([slot, n]) => `<div style="background:${K2};border-radius:10px;padding:10px 12px;display:flex;align-items:center;gap:10px">
              <div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600">${esc(r.name)}</div><div style="font-size:12px;color:${MU2}">${SLOT(slot)}</div></div>
              <span style="font-size:13px;color:${HE};white-space:nowrap">${Math.min(n, tage)} von ${tage} Tagen</span></div>`)).join("")
              : `<div style="font-size:14px;color:${MU2};line-height:1.5">Noch nichts gemerkt. Drehst du an ${tage} Tagen zur gleichen Zeit von Hand, fragt ARES, ob es das übernehmen soll.</div>`}</div>
          ${["holz", "puffer"].includes(o.waermeerzeuger || d.erzeuger) ? `<div class="karte" style="padding:20px 22px;gap:10px;border-radius:18px"><div class="cap">Holzkessel</div>
            <div style="display:flex;align-items:center;gap:12px">${balken(Math.min(100, holzN / 5 * 100), holzN >= 5 ? "#9fe0a8" : G)}<span style="font-size:13px;color:${HE};white-space:nowrap">${holzN} von 5 Abbränden</span></div>
            <div style="font-size:12px;color:${MU2}">Danach weiß ARES, wann du nachlegen musst und wie lange eine Ladung reicht.</div></div>` : ""}
          <div class="karte" style="padding:20px 22px;gap:8px;border-radius:18px"><div class="cap">Licht</div>
            <div style="font-size:14px;color:${HE};line-height:1.5">${(o.lights || []).length ? `ARES beobachtet ${(o.lights || []).length} Lichter. Nach ${o.zeit_tage ?? 4} Tagen mit gleichem Muster fragt es nach.` : "Noch keine Lichter ausgewählt."}</div></div></div></div></div>`;
  }

  /* ------------------------------------------------------------------ Seite 4: Gelernt */
  _gelernt(box) {
    const d = this.d, o = d.optionen;
    const wartet = (d.offen || []).map((v) => ({ v, id: v.id, raum: this._raumName(v.daten?.raum) || v.titel, wann: (v.erstellt ? "seit " + v.erstellt.slice(0, 6) : "") + (v.warten_bis && v.warten_bis > new Date().toISOString().slice(0, 16) ? ` · beobachtet weiter bis ${v.warten_bis.slice(8, 10)}.${v.warten_bis.slice(5, 7)}.` : ""), q: v.quelle, text: v.text, grund: (v.details || []).join(" · ") || (v.sicherheit ? `Sicherheit ${v.sicherheit} %` : "") }));
    const uebernommen = (d.verlauf || []).filter((v) => v.ergebnis === "freigegeben").map((v) => ({ id: v.id, raum: this._raumName(v.raum) || v.titel, wann: v.wann, q: v.quelle, text: v.text || v.titel, grund: v.rueckgaengig ? `Rückgängig gemacht am ${v.rueckgaengig}` : "", kann: !!v.vorschlag && !v.rueckgaengig, weg: !!v.rueckgaengig }));
    const abgelehnt = (d.abgelehnt || []).map((v) => ({ id: v.id, raum: this._raumName(v.daten?.raum) || v.titel, wann: v.abgelehnt_am || "", q: v.quelle, text: v.text || v.titel, grund: "Abgelehnt.", kann: !!v.daten && !!v.text }));
    const wissen = (d.wissen || []).map((w) => ({ id: "raum:" + w.raum, raum: w.name, wann: `aus ${w.lernschritte} Messungen`, q: "heizung",
      text: `Wird 1 °C wärmer in ${w.aufheizen > 0 ? Math.round(60 / w.aufheizen) : "?"} min · kühlt ${F(w.auskuehlen)} °C/h aus.`, grund: `Genauigkeit: ${w.lernschritte >= 20 ? "gut" : w.lernschritte >= 6 ? "mittel" : "lernt noch"}${w.uebernommen ? " · übernommen" : ""}` }));
    (d.gelernt || []).filter((g) => g.art === "holz").forEach((g) => wissen.push({ id: "holz", raum: "Holzkessel", wann: "", q: "holz", text: g.text, grund: "" }));
    const T = [
      { n: "Wartet auf dich", t: "Wartet auf dich", u: "Neue Vorschläge – entscheide in Ruhe.", bg: "#2a2318", fg: G, L: wartet },
      { n: "Übernommen", t: "Übernommen", u: "Läuft schon. Tippe „Rückgängig“, wenn es dir doch nicht passt.", bg: "#18241b", fg: "#9fe0a8", L: uebernommen },
      { n: "Abgelehnt", t: "Abgelehnt", u: "ARES fragt das nicht noch einmal – außer du holst es zurück.", bg: "#2a1a18", fg: "#e59a8c", L: abgelehnt },
      { n: "Was ARES weiß", t: "Was ARES über dein Haus weiß", u: "Messwerte, aus denen ARES rechnet. Mit „Neu lernen“ fängt ARES für diesen Raum von vorne an.", bg: K3, fg: "#9cc4ff", L: wissen },
    ];
    const t = T[this.gTab], raeume = ["Alle", ...new Set(t.L.map((e) => e.raum).filter(Boolean))];
    if (!raeume.includes(this.gFilter)) this.gFilter = "Alle";
    const list = t.L.filter((e) => this.gFilter === "Alle" || e.raum === this.gFilter);
    const knopf = (e) => {
      if (this.gTab === 0) { const [emp] = this._empfehlung(e.v || e); const kn = (a, txt, g = "") => `<button class="${emp === a ? "gold" : "leise"} k${emp === a ? "" : g}" data-ent="${esc(e.id)}" data-a="${a}">${emp === a ? "★ " : ""}${txt}</button>`;
        return kn("ok", "Übernehmen") + kn("abwarten", "Weiter beobachten", " g") + kn("nein", "Nein danke"); }
      if (this.gTab === 1) return e.kann ? `<button class="leise k g" data-ent="${esc(e.id)}" data-a="rueckgaengig">Rückgängig</button>` : "";
      if (this.gTab === 2) return `<button class="leise k" data-ent="${esc(e.id)}" data-a="loeschen" data-sicher="Sicher löschen?">Löschen</button>${e.kann ? `<button class="leise k g" data-ent="${esc(e.id)}" data-a="doch">Doch übernehmen</button>` : ""}`;
      return e.id.startsWith("raum:") ? `<button class="leise k g" data-lernen="${esc(e.id)}">Neu lernen</button>` : "";
    };
    const sw = (k, n, std) => `<label class="sw">${n}<input type="checkbox" data-opt="${k}" ${(o[k] ?? std) ? "checked" : ""}></label>`;
    box.innerHTML = `<div class="gl" style="display:flex;gap:24px;width:1200px;max-width:100%;align-items:stretch">
      <div style="width:300px;display:flex;flex-direction:column;gap:12px;flex:none">
        <h1 style="font-size:28px;margin-bottom:4px">ARES lernt</h1>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.5;color:${MU}">ARES beobachtet, was du von Hand änderst, und macht daraus Vorschläge. Nichts wird ohne dein OK geändert – und alles lässt sich rückgängig machen.</p>
        ${T.map((r, i) => `<button data-gtab="${i}" style="display:flex;align-items:center;gap:10px;min-height:52px;border-radius:14px;padding:10px 16px;font-size:15px;font-weight:600;background:${i === this.gTab ? "#2a2318" : K1};color:${TX};border:${i === this.gTab ? `2px solid ${G}` : `1px solid ${LI}`}">
          <span style="flex:1;text-align:left">${r.n}</span><span style="min-width:28px;text-align:center;border-radius:999px;padding:3px 8px;font-size:13px;font-weight:700;${i === 0 && r.L.length ? "background:#c0563a;color:#fff" : `background:#2a2530;color:${HE}`}">${r.L.length}</span></button>`).join("")}
        <div style="margin-top:auto;background:${K1};border:1px solid ${LI};border-radius:14px;padding:14px 16px;display:flex;flex-direction:column;gap:6px">
          <div class="cap">Lernen</div>
          ${sw("komfort_an", "Vorschläge machen", true)}
          <label class="sw">Erst nach gleichen Tagen <span style="display:flex;align-items:center;gap:6px"><button class="x" style="width:36px;height:36px" data-tage="-1" aria-label="weniger">−</button><b>${o.komfort_tage ?? 3}</b><button class="x" style="width:36px;height:36px" data-tage="1" aria-label="mehr">+</button></span></label>
          ${sw("frueher_starten", "Heizzeit früher starten", true)}
          ${sw("ansage_vorschlag", "Ansage bei neuem Vorschlag", false)}</div></div>
      <div class="karte" style="flex:1;padding:26px 30px;gap:14px;min-width:0">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <div><h2 style="font-size:24px">${t.t}</h2><div style="font-size:13px;color:${MU};margin-top:4px">${t.u}</div></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${raeume.map((n) => `<button data-gf="${esc(n)}" style="min-height:36px;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:600;background:${n === this.gFilter ? G : K3};color:${n === this.gFilter ? "#1a1408" : HE};border:1px solid ${n === this.gFilter ? G : LI}">${esc(n)}</button>`).join("")}</div></div>
        ${this._msg ? `<div class="msg ${this._msg[0]}">${esc(this._msg[1])}</div>` : ""}
        ${list.map((e) => `<div class="box" style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;${e.weg ? "opacity:.55" : ""}">
          <div style="width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;flex-shrink:0;background:${t.bg};color:${t.fg}">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[this.gTab === 2 ? "x" : this.gTab === 1 ? (e.q === "holz" ? "holz" : "ok") : QUELLE_ICON[e.q] || "zeit"]}"></path></svg></div>
          <div style="flex:1;min-width:200px"><div style="display:flex;gap:8px;align-items:baseline;flex-wrap:wrap"><span class="cap" style="letter-spacing:1px">${esc(e.raum)}</span><span style="font-size:12px;color:${MU2}">${esc(e.wann)}</span></div>
            ${this.gTab === 0 && e.v && e.v.vergleich && e.v.vergleich.auf_neu != null ? `<div style="font-size:15px;margin:3px 0 4px">Heizverhalten gelernt – so verändert es sich:</div><div style="max-width:620px">${this._vergleich(e.v)}</div>` : `<div style="font-size:15px;line-height:1.4;margin-top:3px">${esc(e.text)}</div>${e.grund ? `<div style="font-size:12px;color:${MU2};margin-top:3px">${esc(e.grund)}</div>` : ""}`}
            ${this.gTab === 0 ? (() => { const [emp, grund] = this._empfehlung(e.v || e); return `<div style="margin-top:8px;background:#2a2318;border-radius:8px;padding:7px 10px;font-size:13px"><b style="color:${G}">ARES empfiehlt: ${({ ok: "Übernehmen", abwarten: "Weiter beobachten", nein: "Nein" })[emp]}</b> <span style="color:${HE}">– ${esc(grund)}</span></div>`; })() : ""}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;${this.gTab === 0 ? "flex-basis:100%;justify-content:flex-end" : "flex-shrink:0"}">${knopf(e)}</div></div>`).join("")}
        ${list.length ? "" : `<div style="flex:1;display:flex;align-items:center;justify-content:center;color:${MU2};font-size:15px;min-height:200px">Hier ist gerade nichts.</div>`}</div></div>`;
    box.querySelectorAll("[data-gtab]").forEach((b) => b.onclick = () => { this.gTab = +b.dataset.gtab; this.gFilter = "Alle"; this._msg = null; this._seite(); });
    box.querySelectorAll("[data-gf]").forEach((b) => b.onclick = () => { this.gFilter = b.dataset.gf; this._seite(); });
    box.querySelectorAll("[data-opt]").forEach((c) => c.onchange = async () => { await this._speichern({ [c.dataset.opt]: c.checked }); this._seite(); });
    box.querySelectorAll("[data-tage]").forEach((b) => b.onclick = async () => { const n = Math.max(2, Math.min(7, (o.komfort_tage ?? 3) + +b.dataset.tage)); await this._speichern({ komfort_tage: n }); this._seite(); });
    box.querySelectorAll("[data-lernen]").forEach((b) => b.onclick = async () => {
      if (!b.dataset.ok) { b.dataset.ok = "1"; b.textContent = "Sicher? Alles für diesen Raum vergessen"; return; }
      b.disabled = true;
      try { await this._h.callWS({ type: "ares_smart_home/neu_lernen", was: b.dataset.lernen }); this._msg = ["ok", "ARES lernt diesen Raum neu."]; } catch (e) { this._msg = ["err", e.message || String(e)]; }
      await this._laden(); this._seite();
    });
    this._entEvents(box);
  }
}
if (!customElements.get("ares-panel")) customElements.define("ares-panel", AresPanel);
})();
