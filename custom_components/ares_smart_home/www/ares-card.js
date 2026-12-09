/* ARES Smart Home – card
 * One card for everything: status, suggestions (with approval), rooms, wood boiler, lights & presence.
 * Fully configurable in the visual editor. German and English, following the Home Assistant language.
 * No other HACS cards needed.
 */
const ARES_VERSION = "1.0.0-beta.1";
const E = (id) => `sensor.ares_smart_home_${id}`;

/* ------------------------------------------------------------------ Texte / texts */
const TXT = {
  de: {
    nicht_eingerichtet: "ARES Smart Home ist noch nicht eingerichtet. Einstellungen → Geräte &amp; Dienste → Integration hinzufügen → „ARES Smart Home“.",
    warten1: "Vorschlag wartet auf dich", warten: "Vorschläge warten auf dich", lernt: "lernt dein Zuhause kennen",
    lernschritte: "Lernschritte", Lernschritte: "Lernschritte", Warm_in: "Warm in", raeume_n: "Räume", regeln_n: "Regeln", weiss: "weiß", urlaub: "Urlaubsmodus",
    wartet: "Wartet auf Freigabe", alle: "Alle freigeben", alle_frage: "Alle offenen Vorschläge freigeben?",
    nichts_offen: "Gerade nichts offen – ARES fragt, sobald es etwas gelernt hat.", seit: "seit",
    freigeben: "✓ Freigeben", ablehnen: "✕ Ablehnen", sicher: "Sicherheit", zuletzt: "Zuletzt entschieden",
    freigegeben: "freigegeben", abgelehnt: "abgelehnt",
    raeume: "Räume", keine_raeume: "Noch keine Räume – unter „Konfigurieren“ hinzufügen.", fenster_offen: "Fenster offen",
    fenster_vermutet: "Fenster offen?", keine_daten: "noch keine Daten", warm: "warm", warm_in: "warm in",
    schafft_nicht: "schafft es nicht", ueber: "über", vorheizen: "Vorheizen",
    werktags: "werktags", frei: "frei", bis: "bis",
    holz: "Holz-Assistent", details: "Details", kein_holz: "Kein Holzkessel eingerichtet.", noch: "noch",
    kessel: "Kessel", vorlauf: "Vorlauf", nachlegen_bei: "Nachlegen bei", ladung: "Eine Ladung reicht",
    wird_gelernt: "wird gelernt", erkannt: "Nachlegevorgänge erkannt", nachgelegt: "Nachgelegt",
    zuhause: "Wer ist zu Hause", keine_personen: "Keine Personen eingerichtet.", kommt_heim: "kommt heim",
    zuerst: "Schaltet zuerst ein", licht_regeln: "Freigegebene Regeln",
    keine_regeln: "Noch keine – ARES beobachtet, welche Lichter ihr beim Heimkommen und zu festen Zeiten einschaltet.",
    wenn: "Wenn", heimkommt: "heimkommt", wenn_dunkel: "wenn dunkel", bericht: "Wochenbericht",
    untertitel: "Lernt dein Zuhause kennen · fragt immer zuerst", online: "Aktiv", ereignisse: "Ereignisse", zurueck: "Zurück zu ARES",
    vorschlaege_btn: "Vorschläge", vorschlag_1: "Vorschlag", heizregler: "ARES Heizregler", heizt: "heizt", ruht: "ruht", gelernt: "Gelernt",
    protokoll: "Letzte Ereignisse", alle_f: "Alle", f_heizung: "Heizung", f_licht: "Licht", f_fenster: "Fenster", f_holz: "Holz",
    f_anwesenheit: "Anwesenheit", f_freigabe: "Freigaben", heute: "Heute", gestern: "Gestern", keine_ereignisse: "Noch keine Ereignisse.",
    heizung_raum: "Heizung je Raum", aufheizen: "Aufheizen (aktiv → neu gelernt)", auskuehlen: "Auskühlen (aktiv → neu gelernt)",
    freigegeben_q: "Freigegeben", ja: "ja", startwerte: "Startwerte", komfort: "Komfort (deine Handänderungen)",
    uebernommen: "Übernommen", gemerkt: "Gemerkt (noch nicht genug)", noch_nichts: "noch nichts", lernfortschritt: "Lernfortschritt",
    pausiert: "Automatik pausiert", fortsetzen: "Fortsetzen", pausieren: "Pausieren", puffer: "Pufferspeicher", oben: "Oben", unten: "Unten", leer_unter: "Leer unter",
    puffer_status: { unbekannt: "Pufferwert fehlt", nachlegen: "Puffer leer", voll: "Puffer voll", heizt: "Wird geladen", bald: "Bald leer", ok: "Reicht noch" },
    erzeuger: { waermepumpe: "Wärmepumpe", kessel: "Heizkessel" }, e_status: { laeuft: "läuft", aus: "aus", taktet: "taktet!", unbekannt: "unbekannt" },
    starts_heute: "Starts heute", starts_stunde: "Starts letzte Stunde", laufzeit_heute: "Laufzeit heute", mittel_lauf: "Ø Laufzeit",
    takt_hinweis: "Taktet – zu viele kurze Starts. Das kostet Strom und Lebensdauer. Heizkurve, Hysterese oder Mindestlaufzeit prüfen.",
    holz_status: { unbekannt: "Kesselwert fehlt", nachlegen: "Jetzt nachlegen", voll: "Kessel voll", heizt: "Kessel heizt auf", bald: "Bald nachlegen", ok: "Reicht noch" },
  },
  en: {
    nicht_eingerichtet: "ARES Smart Home is not set up yet. Settings → Devices &amp; services → Add integration → “ARES Smart Home”.",
    warten1: "suggestion is waiting for you", warten: "suggestions are waiting for you", lernt: "is getting to know your home",
    lernschritte: "learning steps", Lernschritte: "Learning steps", Warm_in: "Warm in", raeume_n: "rooms", regeln_n: "rules", weiss: "knows", urlaub: "Holiday mode",
    wartet: "Waiting for approval", alle: "Approve all", alle_frage: "Approve all open suggestions?",
    nichts_offen: "Nothing open right now – ARES asks as soon as it has learned something.", seit: "since",
    freigeben: "✓ Approve", ablehnen: "✕ Reject", sicher: "Confidence", zuletzt: "Recently decided",
    freigegeben: "approved", abgelehnt: "rejected",
    raeume: "Rooms", keine_raeume: "No rooms yet – add them under “Configure”.", fenster_offen: "window open",
    fenster_vermutet: "window open?", keine_daten: "no data yet", warm: "warm", warm_in: "warm in",
    schafft_nicht: "can't reach it", ueber: "over", vorheizen: "Pre-heat",
    werktags: "workdays", frei: "days off", bis: "by",
    holz: "Wood boiler assistant", details: "Details", kein_holz: "No wood boiler set up.", noch: "",
    kessel: "Boiler", vorlauf: "Flow", nachlegen_bei: "Add wood at", ladung: "One load lasts",
    wird_gelernt: "learning", erkannt: "Refills detected", nachgelegt: "Refilled",
    zuhause: "Who's home", keine_personen: "No people set up.", kommt_heim: "comes home",
    zuerst: "Switches on first", licht_regeln: "Approved rules",
    keine_regeln: "None yet – ARES watches which lights you switch on when you get home and at fixed times.",
    wenn: "When", heimkommt: "comes home", wenn_dunkel: "if dark", bericht: "Weekly report",
    untertitel: "Learns your home · always asks first", online: "Active", ereignisse: "Events", zurueck: "Back to ARES",
    vorschlaege_btn: "Suggestions", vorschlag_1: "Suggestion", heizregler: "ARES heating", heizt: "heating", ruht: "idle", gelernt: "Learned",
    protokoll: "Recent events", alle_f: "All", f_heizung: "Heating", f_licht: "Lights", f_fenster: "Windows", f_holz: "Wood",
    f_anwesenheit: "Presence", f_freigabe: "Approvals", heute: "Today", gestern: "Yesterday", keine_ereignisse: "No events yet.",
    heizung_raum: "Heating per room", aufheizen: "Heat-up (active → newly learned)", auskuehlen: "Cool-down (active → newly learned)",
    freigegeben_q: "Approved", ja: "yes", startwerte: "defaults", komfort: "Comfort (your manual changes)",
    uebernommen: "Applied", gemerkt: "Noted (not enough yet)", noch_nichts: "nothing yet", lernfortschritt: "Learning progress",
    pausiert: "Automation paused", fortsetzen: "Resume", pausieren: "Pause", puffer: "Buffer tank", oben: "Top", unten: "Bottom", leer_unter: "Empty below",
    puffer_status: { unbekannt: "No buffer value", nachlegen: "Buffer empty", voll: "Buffer full", heizt: "Charging", bald: "Empty soon", ok: "Enough for now" },
    erzeuger: { waermepumpe: "Heat pump", kessel: "Boiler" }, e_status: { laeuft: "running", aus: "off", taktet: "short-cycling!", unbekannt: "unknown" },
    starts_heute: "Starts today", starts_stunde: "Starts last hour", laufzeit_heute: "Runtime today", mittel_lauf: "Avg. runtime",
    takt_hinweis: "Short-cycling – too many short starts. This costs energy and lifetime. Check heating curve, hysteresis or minimum runtime.",
    holz_status: { unbekannt: "No boiler value", nachlegen: "Add wood now", voll: "Boiler full", heizt: "Boiler heating up", bald: "Add wood soon", ok: "Enough for now" },
  },
};
const sprache = (hass) => ((hass?.locale?.language || hass?.language || navigator.language || "de").toLowerCase().startsWith("de") ? "de" : "en");

const CSS = `
:host{--a:#e3c98f;--tx:#f3e3bd;--mu:#cdb98e;--ok:#5fcf7a;--rot:#e0675a;--bg1:rgba(34,26,16,.82);--bg2:rgba(10,8,6,.9);--rand:rgba(232,204,140,.6);display:block}
:host([stil=ha]){--a:var(--primary-color);--tx:var(--primary-text-color);--mu:var(--secondary-text-color);--bg1:var(--card-background-color);--bg2:var(--card-background-color);--rand:var(--divider-color)}
:host([stil=ha]) ha-card{border-width:1px}
:host([stil=ha]) .box{background:var(--secondary-background-color,rgba(127,127,127,.08));border-color:var(--divider-color)}
:host([stil=ha]) .vs{background:var(--card-background-color);border-color:var(--divider-color)}
:host([stil=ha]) .chip{background:var(--card-background-color);border-color:var(--divider-color)}
:host([stil=ha]) button{background:var(--card-background-color);border-color:var(--divider-color)}
:host([stil=ha]) .row{border-top-color:var(--divider-color)}
:host([transparent]) ha-card{background:none;border:none;box-shadow:none}
:host([kompakt]) ha-card{padding:10px 12px} :host([kompakt]) .grid{gap:8px} :host([kompakt]) .box{padding:9px 11px}
ha-card{background:linear-gradient(150deg,var(--bg1),var(--bg2));border:1.5px solid var(--rand);border-radius:18px;color:var(--tx);padding:14px 16px;font-family:Inter,"Segoe UI",Roboto,sans-serif;overflow:hidden;box-sizing:border-box;height:100%}
.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
.grid.s1{grid-template-columns:1fr}.grid.s2{grid-template-columns:repeat(2,minmax(0,1fr))}.grid.s3{grid-template-columns:repeat(3,minmax(0,1fr))}
.box{background:rgba(0,0,0,.22);border:1px solid rgba(203,178,124,.22);border-radius:14px;padding:12px 14px;min-width:0}
.cap{font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:var(--mu);font-weight:700;margin:0 0 10px;display:flex;justify-content:space-between;align-items:center;gap:8px}
.row{display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:4px 0;border-top:1px solid rgba(203,178,124,.12);align-items:center}
.row:first-of-type{border-top:none}
.mu{color:var(--mu)} .gr{color:var(--ok)} .rt{color:var(--rot)} .b{font-weight:700}
.big{font-size:30px;font-weight:300;line-height:1}
.chip{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;font-size:12.5px;font-weight:700;background:rgba(12,10,8,.78);border:1px solid var(--rand)}
.chip img{width:22px;height:22px;border-radius:50%;object-fit:cover;margin-left:-6px}
.chip.weg img{filter:grayscale(1);opacity:.6}
.dot{width:9px;height:9px;border-radius:50%;background:var(--ok);box-shadow:0 0 8px var(--ok);flex:none}
.dot.off{background:#6b6150;box-shadow:none}
button{font:inherit;font-size:12.5px;font-weight:700;border-radius:10px;padding:6px 12px;cursor:pointer;background:rgba(20,16,10,.7);color:var(--tx);border:1px solid var(--rand)}
button.ok{border-color:var(--ok);color:var(--ok)} button.no{border-color:var(--rot);color:var(--rot)}
button:active{transform:scale(.97)}
.vs{border:1px solid var(--rand);border-radius:12px;padding:10px 12px;margin-bottom:8px;background:rgba(34,26,16,.6)}
.vs .t{font-weight:700;font-size:14px} .vs .x{font-size:12.5px;color:var(--tx);margin:4px 0 6px;line-height:1.35}
.vs .d{font-size:11.5px;color:var(--mu)} .vs .k{display:flex;gap:8px;margin-top:8px;align-items:center}
.si{margin-left:auto;display:flex;align-items:center;gap:6px;font-size:11px;color:var(--mu)}
.si .bar{width:54px;margin:0}.si .bar i{background:var(--ok)}
.bar{height:5px;border-radius:3px;background:rgba(227,201,143,.18);overflow:hidden;margin-top:4px}.bar i{display:block;height:100%;background:#ff8a5a}
.head{display:flex;align-items:center;gap:14px;margin-bottom:12px}
.head .n{font-family:Lora,Georgia,serif;font-size:24px;letter-spacing:.18em;color:var(--a)}
.head .logo circle{stroke:var(--a)} .head .logo .f{fill:var(--a);stroke:none}
.ring{position:relative;width:46px;height:46px;flex:none}.ring svg{transform:rotate(-90deg)}
.ring span{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11px;font-weight:700;line-height:1.05}
.ring small{font-size:8px;font-weight:600;color:var(--mu);text-transform:uppercase;letter-spacing:.06em}
.badge{display:inline-block;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:700;border:1px solid var(--a);color:var(--a);margin-left:6px}
.extra{display:flex;flex-wrap:wrap;gap:6px;margin:-4px 0 12px}
.extra .chip{cursor:pointer;font-weight:600}.extra ha-icon{--mdc-icon-size:16px;color:var(--a)}
.ber{font-size:12.5px;line-height:1.4;margin:-4px 0 12px;padding:8px 12px;border-radius:12px;border:1px dashed var(--rand)}
.leer{font-size:13px;color:var(--mu)}
:host([bild]) ha-card{background:linear-gradient(150deg,rgba(20,15,10,.72),rgba(8,6,4,.86)),var(--bild) center/cover}
.z{display:grid;gap:12px;grid-template-columns:1.15fr 1fr 1fr;grid-template-areas:var(--za);min-height:100%}
:host([seite]) ha-card{min-height:calc(100vh - var(--header-height, 56px) - 8px);display:flex;flex-direction:column}
:host([seite]) #c{flex:1;display:flex;flex-direction:column}:host([seite]) #c>.z,:host([seite]) #c>.ev{flex:1}
.z>.box{min-height:0}.z .a-vs{grid-area:vs}.z .a-hero{grid-area:hero}.z .a-heiz{grid-area:heiz}.z .a-gel{grid-area:gel}.z .a-holz{grid-area:holz}.z .a-wer{grid-area:wer}
.ev{display:grid;gap:12px;grid-template-columns:1.25fr 1fr 1fr;align-items:start}
@media (max-width:900px){.z{grid-template-columns:1fr;grid-template-rows:none!important;grid-template-areas:"hero" "vs" "heiz" "gel" "holz" "wer"!important}.ev{grid-template-columns:1fr}}
.hero{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:6px;padding:18px 10px;height:100%;box-sizing:border-box}
.hero .n{font-family:Lora,Georgia,serif;font-size:34px;letter-spacing:.3em;color:var(--a);margin-top:4px;padding-left:.3em}
.hero .logo circle{stroke:var(--a)}.hero .logo .f{fill:var(--a);stroke:none}
.chips{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:6px}
.knopf{display:flex;gap:8px;justify-content:center;margin-top:10px;flex-wrap:wrap}
.pill{display:inline-block;padding:1px 9px;border-radius:999px;font-size:11px;font-weight:700;border:1px solid currentColor}
.fl{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}.fl button{border-radius:999px;padding:5px 14px}.fl button.on{background:var(--a);color:#1a140e;border-color:var(--a)}
.tag{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--a);font-weight:700;margin:10px 0 4px}
.pe{display:flex;gap:10px;padding:7px 0;border-top:1px solid rgba(203,178,124,.12);font-size:13px}
.pe .pt{width:9px;height:9px;border-radius:50%;margin-top:5px;flex:none;background:var(--a)}
.pe .pz{margin-left:auto;color:var(--mu);font-size:12px;white-space:nowrap}
.pt.heizung,.pt.komfort{background:#ff8a5a}.pt.licht{background:#f2d36b}.pt.fenster{background:#6fb7ff}.pt.holz{background:#e0675a}
.pt.anwesenheit{background:var(--ok)}.pt.freigabe,.pt.vorschlag{background:#c59bff}.pt.bericht,.pt.ansage{background:var(--mu)}
@keyframes rot{to{transform:rotate(360deg)}}
.r1{transform-origin:50px 50px;animation:rot 40s linear infinite}.r2{transform-origin:50px 50px;animation:rot 18s linear infinite reverse}
`;

const fmtZahl = (lang) => (v, d = 1) => (v === null || v === undefined || isNaN(v)) ? "–" : Number(v).toLocaleString(lang === "de" ? "de-AT" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* Standardwerte: alles an, damit die Karte ohne Einstellungen alles zeigt / defaults: everything on */
const STANDARD = {
  ansicht: "alles", stil: "champagner", spalten: "auto", kompakt: false, transparent: false,
  kopf: true, kopf_zahlen: true, fortschritt: true, extra: [], bericht: true,
  vorschlaege: true, sicherheit: true, verlauf: true, verlauf_anzahl: 5, alle_freigeben: true,
  raeume: true, raum_auswahl: [], ventil: true, trend: true, lernschritte: true, fenster: true,
  holz: true, holz_grenzen: true, holz_verlauf: 3,
  anwesenheit: true, fotos: true, heimkommen: true, erstes_licht: true, licht_regeln: true,
};

const LABEL = {
  de: {
    sprache: "Sprache (Automatisch = wie ARES)", hintergrund: "Hintergrundbild (URL, optional)", titel: "Titel", stil: "Stil", ansicht: "Ansicht", spalten: "Spalten", kompakt: "Kompakt (weniger Abstand)", transparent: "Ohne Hintergrund",
    akzent: "Akzentfarbe (leer = Stil-Farbe)", kopf: "Kopfzeile mit ARES-Logo", kopf_zahlen: "Lernschritte, Räume und Regeln in der Kopfzeile",
    fortschritt: "Lernfortschritt als Ring", extra: "Zusätzliche Werte in der Kopfzeile", bericht: "Letzten Wochenbericht zeigen",
    vorschlaege: "Offene Vorschläge", sicherheit: "Sicherheit je Vorschlag", alle_freigeben: "Knopf „Alle freigeben“", verlauf: "Zuletzt entschieden", verlauf_anzahl: "Einträge im Verlauf",
    raeume: "Räume anzeigen", raum_auswahl: "Nur diese Räume (leer = alle)", trend: "Aufheiz-Trend (K/h)", ventil: "Ventilöffnung als Balken",
    lernschritte: "Lernfortschritt je Raum", fenster: "Hinweis „Fenster offen“",
    holz: "Holz-Assistent anzeigen", holz_grenzen: "Nachlege-Grenzen und Brenndauer", holz_verlauf: "Letzte Nachlegevorgänge",
    anwesenheit: "Wer ist zu Hause", fotos: "Personenfotos", heimkommen: "Typische Heimkommzeiten", erstes_licht: "Welches Licht zuerst angeht",
    licht_regeln: "Freigegebene Regeln (Licht, Vorheizen)",
  },
  en: {
    sprache: "Language (Automatic = like ARES)", hintergrund: "Background image (URL, optional)", titel: "Title", stil: "Style", ansicht: "View", spalten: "Columns", kompakt: "Compact (less spacing)", transparent: "No background",
    akzent: "Accent colour (empty = style colour)", kopf: "Header with ARES logo", kopf_zahlen: "Learning steps, rooms and rules in the header",
    fortschritt: "Learning progress ring", extra: "Extra values in the header", bericht: "Show last weekly report",
    vorschlaege: "Open suggestions", sicherheit: "Confidence per suggestion", alle_freigeben: "“Approve all” button", verlauf: "Recently decided", verlauf_anzahl: "History entries",
    raeume: "Show rooms", raum_auswahl: "Only these rooms (empty = all)", trend: "Heat-up trend (K/h)", ventil: "Valve opening bar",
    lernschritte: "Learning progress per room", fenster: "“Window open” hint",
    holz: "Show wood boiler assistant", holz_grenzen: "Refill thresholds and burn time", holz_verlauf: "Latest refills",
    anwesenheit: "Who's home", fotos: "Profile pictures", heimkommen: "Typical arrival times", erstes_licht: "Which light goes on first",
    licht_regeln: "Approved rules (lights, pre-heating)",
  },
};
const HILFE = {
  de: { hintergrund: "z. B. /local/haus.jpg – ein Foto aus deinem www-Ordner", extra: "Beliebige Entitäten, z. B. Außentemperatur, Strompreis oder Warmwasser. Ein Tipp öffnet die Details.",
    raum_auswahl: "ARES-Raumsensoren (sensor.ares_smart_home_raum_…)", ansicht: "„Alles“ zeigt alle Bereiche, die du unten einschaltest." },
  en: { hintergrund: "e.g. /local/house.jpg – a photo from your www folder", extra: "Any entities, e.g. outdoor temperature, energy price or hot water. Tap to open details.",
    raum_auswahl: "ARES room sensors (sensor.ares_smart_home_raum_…)", ansicht: "“Everything” shows all sections you switch on below." },
};
const BEREICH = {
  de: ["Allgemein", "Kopfzeile", "Vorschläge & Freigabe", "Räume & Heizung", "Holz-Assistent", "Licht & Anwesenheit"],
  en: ["General", "Header", "Suggestions & approval", "Rooms & heating", "Wood boiler assistant", "Lights & presence"],
};
const OPTIONEN = {
  de: { zentrale: "ARES-Zentrale (ganze Seite)", ereignisse: "Ereignisse & Wissen (ganze Seite)", alles: "Alles", vorschlaege: "Nur Vorschläge", raeume: "Nur Räume", holz: "Nur Holz-Assistent", licht: "Nur Licht & Anwesenheit",
    champagner: "Champagner (dunkel, gold)", ha: "Home-Assistant-Design", auto: "Automatisch", de: "Deutsch", en: "English" },
  en: { zentrale: "ARES hub (full page)", ereignisse: "Events & knowledge (full page)", alles: "Everything", vorschlaege: "Suggestions only", raeume: "Rooms only", holz: "Wood boiler only", licht: "Lights & presence only",
    champagner: "Champagne (dark, gold)", ha: "Home Assistant style", auto: "Automatic", de: "Deutsch", en: "English" },
};

const bool = (name) => ({ name, selector: { boolean: {} } });
const bereich = (title, icon, schema, expanded = false) => ({ type: "expandable", name: "", flatten: true, title, icon, expanded, schema });
const editorSprache = () => sprache(document.querySelector("home-assistant")?.hass);

class AresCard extends HTMLElement {
  static getConfigForm() {
    const l = editorSprache();
    const o = OPTIONEN[l];
    const B = BEREICH[l];
    const opt = (vals) => vals.map((v) => ({ value: v, label: o[v] ?? v }));
    return {
      schema: [
        bereich(B[0], "mdi:cog-outline", [
          { name: "titel", selector: { text: {} } },
          { name: "sprache", selector: { select: { mode: "dropdown", options: opt(["auto", "de", "en"]) } } },
          { name: "ansicht", selector: { select: { mode: "dropdown", options: opt(["alles", "zentrale", "ereignisse", "vorschlaege", "raeume", "holz", "licht"]) } } },
          { type: "grid", name: "", flatten: true, schema: [
            { name: "stil", selector: { select: { mode: "dropdown", options: opt(["champagner", "ha"]) } } },
            { name: "spalten", selector: { select: { mode: "dropdown", options: opt(["auto", "1", "2", "3"]) } } },
          ] },
          { name: "akzent", selector: { ui_color: { include_none: true } } },
          { type: "grid", name: "", flatten: true, schema: [bool("kompakt"), bool("transparent")] },
          { name: "hintergrund", selector: { text: {} } },
        ], true),
        bereich(B[1], "mdi:page-layout-header", [
          { type: "grid", name: "", flatten: true, schema: [bool("kopf"), bool("fortschritt"), bool("kopf_zahlen"), bool("bericht")] },
          { name: "extra", selector: { entity: { multiple: true } } },
        ]),
        bereich(B[2], "mdi:check-decagram-outline", [
          { type: "grid", name: "", flatten: true, schema: [bool("vorschlaege"), bool("sicherheit"), bool("alle_freigeben"), bool("verlauf")] },
          { name: "verlauf_anzahl", selector: { number: { min: 0, max: 20, mode: "box" } } },
        ]),
        bereich(B[3], "mdi:thermostat", [
          bool("raeume"),
          { name: "raum_auswahl", selector: { entity: { multiple: true, integration: "ares_smart_home", domain: "sensor" } } },
          { type: "grid", name: "", flatten: true, schema: [bool("trend"), bool("ventil"), bool("lernschritte"), bool("fenster")] },
        ]),
        bereich(B[4], "mdi:fire", [
          bool("holz"), bool("holz_grenzen"),
          { name: "holz_verlauf", selector: { number: { min: 0, max: 10, mode: "box" } } },
        ]),
        bereich(B[5], "mdi:home-account", [
          bool("anwesenheit"),
          { type: "grid", name: "", flatten: true, schema: [bool("fotos"), bool("heimkommen"), bool("erstes_licht"), bool("licht_regeln")] },
        ]),
      ],
      computeLabel: (s) => LABEL[l][s.name],
      computeHelper: (s) => HILFE[l][s.name],
    };
  }

  static getStubConfig() { return { ansicht: "alles", stil: "champagner", spalten: "auto" }; }

  setConfig(config) {
    this._cfg = { ...STANDARD, ...config };
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card><div id="c"></div></ha-card>`;
      this.shadowRoot.addEventListener("click", (e) => this._click(e));
    }
    this.setAttribute("stil", this._cfg.stil);
    this.toggleAttribute("kompakt", !!this._cfg.kompakt);
    this.toggleAttribute("transparent", !!this._cfg.transparent);
    this.toggleAttribute("bild", !!this._cfg.hintergrund);
    this.toggleAttribute("seite", ["zentrale", "ereignisse"].includes(this._cfg.ansicht));
    const bild = String(this._cfg.hintergrund || "").trim();
    // nur eigene Bilder oder http(s) – keine Skripte, keine CSS-Tricks
    if (bild && /^(\/|https?:\/\/)[^\s"'()\\<>]+$/.test(bild)) this.style.setProperty("--bild", `url("${bild}")`);
    else this.style.removeProperty("--bild");
    this.toggleAttribute("bild", !!bild && /^(\/|https?:\/\/)[^\s"'()\\<>]+$/.test(bild));
    const ak = this._cfg.akzent;
    if (Array.isArray(ak) && ak.length === 3) this.style.setProperty("--a", `rgb(${ak.join(",")})`);
    else if (typeof ak === "string" && ak && ak !== "none" && ak !== "state") this.style.setProperty("--a", ak.startsWith("#") ? ak : `var(--${ak}-color, ${ak})`);
    else this.style.removeProperty("--a");
    this._last = null;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const st0 = hass.states[E("status")]?.attributes?.sprache;
    this._l = ["de", "en"].includes(this._cfg?.sprache) ? this._cfg.sprache : (st0 || sprache(hass));
    this._t = TXT[this._l];
    this._fmt = fmtZahl(this._l);
    const extra = this._cfg?.extra || [];
    const pers = Object.keys(hass.states).filter((k) => k.startsWith("person."));
    const sig = this._l + (this._filter || "") + Object.keys(hass.states).filter((k) => k.startsWith("sensor.ares_smart_home_")).concat(extra, pers)
      .map((k) => hass.states[k]?.last_updated).join("|");
    if (sig === this._last) return;
    this._last = sig;
    this._render();
  }

  getCardSize() { return this._cfg?.ansicht === "alles" ? 12 : 5; }

  getGridOptions() { return this._cfg?.ansicht === "alles" ? { columns: 12, min_columns: 6 } : { columns: 6, min_columns: 3 }; }

  _s(id) { return this._hass?.states[id]; }

  _click(e) {
    const b = e.target.closest("[data-a]");
    if (!b || !this._hass) return;
    const a = b.dataset.a;
    if (a === "ok" || a === "no") this._hass.callService("ares_smart_home", "freigabe", { id: b.dataset.id, ok: a === "ok" });
    if (a === "alle" && confirm(this._t.alle_frage)) this._hass.callService("ares_smart_home", "freigabe", { id: "alle", ok: true });
    if (a === "weg") this._hass.callService("ares_smart_home", "regel_entfernen", { art: b.dataset.art, schluessel: b.dataset.k });
    if (a === "automatik") { this._hass.callService("switch", b.dataset.an === "1" ? "turn_on" : "turn_off", { entity_id: "switch.ares_smart_home_automatik" }); return; }
    if (a === "filter") { this._filter = b.dataset.f; this._last = null; this._render(); return; }
    if (a === "nav") {
      const ziel = b.dataset.ziel;
      const pfad = ziel.startsWith("/") ? ziel : window.location.pathname.replace(/\/[^/]*$/, "/" + ziel);
      history.pushState(null, "", pfad);
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
      return;
    }
    if (a === "info") { const ev = new Event("hass-more-info", { bubbles: true, composed: true }); ev.detail = { entityId: b.dataset.id }; this.dispatchEvent(ev); }
  }

  _minTxt(m) {
    const t = this._t;
    return m === null || m === undefined ? t.schafft_nicht : m === 0 ? t.warm : m > 180 ? `${t.ueber} ${Math.round(m / 60)} h` : `${m} min`;
  }

  _art(a) { return a === "frei" ? this._t.frei : this._t.werktags; }

  _render() {
    if (!this.shadowRoot || !this._hass || !this._cfg) return;
    const t = this._t;
    const c = this.shadowRoot.getElementById("c");
    const st = this._s(E("status"));
    if (!st) { c.innerHTML = `<div class="leer">${t.nicht_eingerichtet}</div>`; return; }
    const cfg = this._cfg;
    const v = cfg.ansicht;
    const teile = { vorschlaege: () => this._vorschlaege(), raeume: () => this._raeume(), holz: () => this._holz(), licht: () => this._licht() };
    if (v === "zentrale") { c.innerHTML = this._zentrale(st); return; }
    if (v === "ereignisse") { c.innerHTML = this._ereignisse(st); return; }
    if (v !== "alles") { c.innerHTML = (cfg.titel ? `<div class="cap">${esc(cfg.titel)}</div>` : "") + (teile[v] ? teile[v]() : ""); return; }
    const boxen = [
      cfg.vorschlaege || cfg.verlauf ? this._vorschlaege() : "",
      cfg.raeume ? this._raeume() : "",
      cfg.holz && this._s(E("holz")) ? this._holz() : "",
      cfg.holz && this._s(E("erzeuger")) ? this._erzeuger() : "",
      (cfg.anwesenheit || cfg.licht_regeln) && this._s(E("anwesenheit")) ? this._licht() : "",
    ].filter(Boolean);
    const sp = cfg.spalten && cfg.spalten !== "auto" ? ` s${cfg.spalten}` : "";
    const ber = cfg.bericht && st.attributes?.wochenbericht ? `<div class="ber"><span class="b">${t.bericht}</span> <span class="mu">${esc(st.attributes.wochenbericht_datum || "")}</span><br>${esc(st.attributes.wochenbericht)}</div>` : "";
    c.innerHTML = (cfg.kopf ? this._kopf(st) : "") + this._extra() + ber + `<div class="grid${sp}">${boxen.map((b) => `<div class="box">${b}</div>`).join("")}</div>`;
  }

  _ring(p, gross = true) {
    const r = gross ? 19 : 13, s = gross ? 46 : 32, u = 2 * Math.PI * r;
    return `<div class="ring" style="width:${s}px;height:${s}px"><svg width="${s}" height="${s}"><circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="rgba(227,201,143,.18)" stroke-width="4"/>
      <circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="var(--a)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(u * p / 100).toFixed(1)} ${u.toFixed(1)}"/></svg>
      <span>${p}%${gross ? `<small>${this._t.weiss}</small>` : ""}</span></div>`;
  }

  _kopf(st) {
    const t = this._t;
    const a = st.attributes || {};
    const n = a.offene_vorschlaege || 0;
    const regeln = (a.licht_regeln || 0) + (a.vorheiz_regeln || 0);
    const zahlen = this._cfg.kopf_zahlen ? ` · ${a.lernschritte || 0} ${t.lernschritte} · ${a.raeume || 0} ${t.raeume_n} · ${regeln} ${t.regeln_n}` : "";
    return `<div class="head"><svg class="logo" viewBox="0 0 100 100" width="62" height="62">
      <g class="r1"><circle cx="50" cy="50" r="46" fill="none" stroke-opacity=".35" stroke-dasharray="3 7"/><circle class="f" cx="96" cy="50" r="2"/></g>
      <g class="r2"><circle cx="50" cy="50" r="36" fill="none" stroke-width="2.2" stroke-dasharray="60 16 12 16 26 16" stroke-linecap="round"/></g>
      <circle cx="50" cy="50" r="15" fill="rgba(227,201,143,.16)"/><circle cx="50" cy="50" r="3" fill="#fff" style="stroke:none"/></svg>
      <div style="flex:1;min-width:0"><div class="n">${esc(this._cfg.titel || "ARES")}${a.urlaub ? `<span class="badge">✈ ${t.urlaub}</span>` : ""}${a.automatik === false ? `<span class="badge" style="color:var(--rot);border-color:var(--rot)">⏸ ${t.pausiert}</span>` : ""}</div>
      <div class="mu" style="font-size:12.5px">${n ? `<span class="rt b">${n} ${n === 1 ? t.warten1 : t.warten}</span>` : t.lernt}${zahlen}</div></div>
      ${this._cfg.fortschritt && a.raeume ? this._ring(a.fortschritt || 0) : ""}</div>`;
  }

  _extra() {
    const ids = (this._cfg.extra || []).filter((id) => this._s(id));
    if (!ids.length) return "";
    return `<div class="extra">` + ids.map((id) => {
      const s = this._s(id); const a = s.attributes || {};
      const num = parseFloat(s.state);
      const wert = isNaN(num) ? (this._hass.formatEntityState ? this._hass.formatEntityState(s) : s.state) : `${this._fmt(num, Math.abs(num) < 10 ? 1 : 0)}${a.unit_of_measurement ? " " + a.unit_of_measurement : ""}`;
      return `<span class="chip" data-a="info" data-id="${esc(id)}">${a.icon ? `<ha-icon icon="${esc(a.icon)}"></ha-icon>` : ""}<span class="mu">${esc(a.friendly_name || id)}</span> ${esc(wert)}</span>`;
    }).join("") + `</div>`;
  }

  _vorschlaege() {
    const t = this._t, cfg = this._cfg;
    const a = this._s(E("vorschlaege"))?.attributes || {};
    const offen = a.offen || [];
    let h = "";
    if (cfg.vorschlaege || cfg.ansicht === "vorschlaege") {
      h += `<div class="cap"><span>${t.wartet} (${offen.length})</span>${offen.length > 1 && cfg.alle_freigeben ? `<button data-a="alle" class="ok">${t.alle}</button>` : ""}</div>`;
      if (!offen.length) h += `<div class="leer">${t.nichts_offen}</div>`;
      for (const v of offen) {
        const si = cfg.sicherheit && v.sicherheit ? `<span class="si">${t.sicher}<span class="bar"><i style="width:${Math.max(4, Math.min(100, v.sicherheit))}%"></i></span>${v.sicherheit}%</span>` : "";
        h += `<div class="vs"><div class="t">${esc(v.titel)}</div><div class="x">${esc(v.text)}</div>
          ${(v.details || []).map((d) => `<div class="d">• ${esc(d)}</div>`).join("")}
          <div class="d">${t.seit} ${esc(v.erstellt)}</div>
          <div class="k"><button class="ok" data-a="ok" data-id="${esc(v.id)}">${t.freigeben}</button><button class="no" data-a="no" data-id="${esc(v.id)}">${t.ablehnen}</button>${si}</div></div>`;
      }
    }
    const ver = a.verlauf || [];
    const anz = Number(cfg.verlauf_anzahl ?? 5);
    if (cfg.verlauf && ver.length && anz > 0) h += `<div class="cap" style="margin-top:10px">${t.zuletzt}</div>` + ver.slice(0, anz).map((x) =>
      `<div class="row"><span class="mu">${esc(x.wann)} ${esc(x.titel)}</span><span class="${x.ergebnis === "freigegeben" ? "gr" : "rt"}">${esc(x.ergebnis === "freigegeben" ? t.freigegeben : t.abgelehnt)}</span></div>`).join("");
    return h;
  }

  _raeume() {
    const t = this._t, cfg = this._cfg, f = this._fmt;
    const wahl = cfg.raum_auswahl || [];
    let ids = Object.keys(this._hass.states).filter((k) => k.startsWith(E("raum_")));
    if (wahl.length) ids = wahl.filter((k) => this._s(k));
    let h = `<div class="cap">${t.raeume}</div>`;
    if (!ids.length) return h + `<div class="leer">${t.keine_raeume}</div>`;
    for (const s of ids.map((k) => this._hass.states[k])) {
      const a = s.attributes;
      const trend = cfg.trend && a.trend_k_h != null ? (a.trend_k_h >= 0 ? "↑ " : "↓ ") + f(Math.abs(a.trend_k_h)) + " K/h · " : "";
      const fen = cfg.fenster && a.fenster ? ` <span class="rt">· ${a.fenster_vermutet ? t.fenster_vermutet : t.fenster_offen}</span>` : "";
      const vh = Object.entries(a.vorheizen || {}).map(([art, z]) => `🔥 ${t.vorheizen} ${this._art(art)} ${t.bis} ${esc(z)}`).join(" · ");
      h += `<div class="row" style="display:flex;gap:10px">${cfg.lernschritte ? this._ring(a.fortschritt || 0, false) : ""}<div style="flex:1;min-width:0">
        <div style="display:flex;justify-content:space-between;gap:8px"><span class="b">${esc(a.name)}${fen}</span>
        <span><span class="b" style="font-size:15px">${f(a.ist)}°</span> <span class="mu">/ ${f(a.soll)}°</span></span></div>
        <div style="font-size:12px" class="mu">${trend}${a.ist == null || a.soll == null ? t.keine_daten : s.state === "0" ? t.warm : t.warm_in + " " + this._minTxt(a.warm_in_min)}</div>
        ${vh ? `<div style="font-size:11.5px;color:var(--a)">${vh}</div>` : ""}
        ${cfg.ventil && a.ventil != null ? `<div class="bar"><i style="width:${Math.max(0, Math.min(100, a.ventil))}%"></i></div>` : ""}</div></div>`;
    }
    return h;
  }

  _holz() {
    const t = this._t, cfg = this._cfg, f = this._fmt;
    const s = this._s(E("holz"));
    if (!s) return `<div class="leer">${t.kein_holz}</div>`;
    const a = s.attributes;
    const rot = ["nachlegen", "bald"].includes(s.state);
    if (a.art === "puffer") {
      const rest = a.restzeit_min != null ? (a.restzeit_min >= 60 ? `${Math.floor(a.restzeit_min / 60)} h ${String(a.restzeit_min % 60).padStart(2, "0")} min` : `${a.restzeit_min} min`) : null;
      return `<div class="cap"><span>🛢 ${t.puffer}</span><button data-a="info" data-id="${E("holz")}">${t.details}</button></div>
        <div class="${rot ? "rt" : ""}" style="font-size:22px;font-weight:700;margin-bottom:8px">${esc(t.puffer_status[s.state] || s.state)}${rest ? ` · ${t.noch} ${rest}` : ""}</div>
        <div style="display:flex;gap:24px;margin-bottom:8px"><div><div class="mu" style="font-size:12px">${t.oben}</div><div class="big">${f(a.kessel, 0)}°</div></div>
        ${a.vorlauf != null ? `<div><div class="mu" style="font-size:12px">${t.unten}</div><div class="big">${f(a.vorlauf, 0)}°</div></div>` : ""}</div>
        <div class="row"><span class="mu">${t.leer_unter}</span><span>${f(a.k_grenze, 0)}°</span></div>`;
    }
    const rest = a.restzeit_min != null ? (a.restzeit_min >= 60 ? `${Math.floor(a.restzeit_min / 60)} h ${String(a.restzeit_min % 60).padStart(2, "0")} min` : `${a.restzeit_min} min`) : null;
    let h = `<div class="cap"><span>${t.holz}</span><button data-a="info" data-id="${E("holz")}">${t.details}</button></div>
      <div class="${rot ? "rt" : ""}" style="font-size:22px;font-weight:700;margin-bottom:8px">${esc(t.holz_status[s.state] || a.text || s.state)}${rest ? ` · ${t.noch} ${rest}` : ""}</div>
      <div style="display:flex;gap:24px;margin-bottom:8px"><div><div class="mu" style="font-size:12px">${t.kessel}</div><div class="big">${f(a.kessel, 0)}°</div></div>
      <div><div class="mu" style="font-size:12px">${t.vorlauf}</div><div class="big">${f(a.vorlauf, 0)}°</div></div></div>`;
    if (cfg.holz_grenzen) h += `<div class="row"><span class="mu">${t.nachlegen_bei}</span><span>${t.kessel} ${f(a.k_grenze, 0)}° / ${t.vorlauf} ${f(a.v_grenze, 0)}°</span></div>
      <div class="row"><span class="mu">${t.ladung}</span><span>${a.brenndauer_h != null ? f(a.brenndauer_h) + " h" : t.wird_gelernt}</span></div>
      <div class="row"><span class="mu">${t.erkannt}</span><span>${a.nachlegen_gesamt || 0}</span></div>`;
    for (const n of (a.letzte_nachlegen || []).slice(0, Number(cfg.holz_verlauf ?? 3))) h += `<div class="row"><span class="mu">${t.nachgelegt} ${esc(n.zeit)}</span><span>${t.kessel} ${f(n.kessel, 0)}° · ${t.vorlauf} ${f(n.vorlauf, 0)}°</span></div>`;
    return h;
  }

  _erzeuger() {
    const t = this._t, s = this._s(E("erzeuger"));
    if (!s) return "";
    const a = s.attributes;
    const farbe = s.state === "taktet" ? "var(--rot)" : s.state === "laeuft" ? "#ff8a5a" : "var(--mu)";
    const h = (m) => m == null ? "–" : m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`;
    return `<div class="cap"><span>♨ ${esc(t.erzeuger[a.art] || t.erzeuger.kessel)}</span><span class="pill" style="color:${farbe}">${esc(t.e_status[s.state] || s.state)}</span></div>
      ${s.state === "taktet" ? `<div class="rt" style="font-size:12.5px;margin-bottom:8px">${t.takt_hinweis}</div>` : ""}
      <div class="row"><span class="mu">${t.starts_heute}</span><span>${a.starts_heute ?? "–"}</span></div>
      <div class="row"><span class="mu">${t.starts_stunde}</span><span class="${a.starts_stunde > a.max_starts_stunde ? "rt" : ""}">${a.starts_stunde ?? "–"} / max ${a.max_starts_stunde ?? "–"}</span></div>
      <div class="row"><span class="mu">${t.laufzeit_heute}</span><span>${h(a.laufzeit_heute_min)}</span></div>
      <div class="row"><span class="mu">${t.mittel_lauf}</span><span>${h(a.mittlere_laufzeit_min)}</span></div>`;
  }

  _licht() {
    const t = this._t, cfg = this._cfg;
    const an = this._s(E("anwesenheit"));
    const vs = this._s(E("vorschlaege"))?.attributes || {};
    let h = "";
    if (cfg.anwesenheit || cfg.ansicht === "licht") {
      h += `<div class="cap">${t.zuhause}</div>`;
      const p = an?.attributes?.personen || {};
      if (!Object.keys(p).length) h += `<div class="leer">${t.keine_personen}</div>`;
      h += `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">` + Object.entries(p).map(([id, x]) => {
        const bild = cfg.fotos ? this._s(id)?.attributes?.entity_picture : null;
        return `<span class="chip ${x.zu_hause ? "" : "weg"}">${bild ? `<img src="${esc(bild)}" alt="">` : ""}<span class="dot ${x.zu_hause ? "" : "off"}"></span>${esc(x.name)}</span>`;
      }).join("") + `</div>`;
      for (const x of Object.values(p)) {
        if (cfg.heimkommen) h += `<div class="row"><span class="b">${esc(x.name)}</span><span class="mu">${t.kommt_heim}: ${t.werktags} ${esc(x.heim_werktags)} · ${t.frei} ${esc(x.heim_frei)}</span></div>`;
        if (cfg.erstes_licht && x.erstes_licht) h += `<div class="row"><span class="mu">${cfg.heimkommen ? "&nbsp;&nbsp;" : esc(x.name) + " · "}${t.zuerst}</span><span>${esc(x.erstes_licht)}</span></div>`;
      }
    }
    if (cfg.licht_regeln || cfg.ansicht === "licht") {
      const ra = vs.regeln_ankunft || [], rz = vs.regeln_zeit || [], rv = vs.regeln_vorheizen || [];
      h += `<div class="cap" style="margin-top:10px">${t.licht_regeln}</div>`;
      if (!ra.length && !rz.length && !rv.length) h += `<div class="leer">${t.keine_regeln}</div>`;
      const nm = (id) => this._s(id)?.attributes?.friendly_name || id;
      const x = (art, k) => `<button class="no" data-a="weg" data-art="${art}" data-k="${esc(k)}">✕</button>`;
      for (const r of ra) h += `<div class="row"><span>💡 ${t.wenn} ${esc(nm(r.person))} ${t.heimkommt} → ${esc(nm(r.licht))}</span>${x("ankunft", r.schluessel)}</div>`;
      for (const r of rz) h += `<div class="row"><span>💡 ${esc(nm(r.licht))} ${this._art(r.art)} ${esc(r.uhrzeit)} (${t.wenn_dunkel})</span>${x("zeit", r.schluessel)}</div>`;
      for (const r of rv) h += `<div class="row"><span>🔥 ${esc(r.name || r.raum)} ${this._art(r.art)} ${t.bis} ${esc(r.uhrzeit)} → ${this._fmt(r.ziel)} °C</span>${x("vorheizen", r.schluessel)}</div>`;
    }
    return h;
  }
}

/* ------------------------------------------------------------------ Seiten / full pages */
Object.assign(AresCard.prototype, {
  _logo(gr) {
    return `<svg class="logo" viewBox="0 0 100 100" width="${gr}" height="${gr}">
      <g class="r1"><circle cx="50" cy="50" r="46" fill="none" stroke-opacity=".35" stroke-dasharray="3 7"/><circle class="f" cx="96" cy="50" r="2"/></g>
      <g class="r2"><circle cx="50" cy="50" r="36" fill="none" stroke-width="2.2" stroke-dasharray="60 16 12 16 26 16" stroke-linecap="round"/></g>
      <circle cx="50" cy="50" r="15" fill="rgba(227,201,143,.16)"/><circle cx="50" cy="50" r="3" fill="#fff" style="stroke:none"/></svg>`;
  },

  _zentrale(st) {
    const t = this._t, a = st.attributes || {}, cfg = this._cfg;
    const n = a.offene_vorschlaege || 0;
    const holz = this._s(E("holz"));
    const chips = [
      a.automatik === false ? `<span class="chip rt">⏸ ${t.pausiert}</span>` : `<span class="chip"><span class="dot"></span>${a.urlaub ? "✈ " + t.urlaub : t.online}</span>`,
      n ? `<span class="chip rt">● ${n} ${n === 1 ? t.vorschlag_1 : t.vorschlaege_btn}</span>` : "",
      holz ? `<span class="chip"><span class="dot ${["nachlegen", "bald"].includes(holz.state) ? "off" : ""}"></span>${esc((holz.attributes.art === "puffer" ? t.puffer_status : t.holz_status)[holz.state] || holz.state)}</span>` : "",
      this._s(E("erzeuger")) ? `<span class="chip ${this._s(E("erzeuger")).state === "taktet" ? "rt" : ""}">♨ ${esc(t.erzeuger[this._s(E("erzeuger")).attributes.art] || "")} ${esc(t.e_status[this._s(E("erzeuger")).state] || "")}</span>` : "",
      ...(a.fenster_vermutet || []).map((r) => `<span class="chip rt">${esc(r)}: ${t.fenster_vermutet}</span>`),
    ].join("");
    const pv = (a.protokoll || []).length;
    const hero = `<div class="hero">${this._logo(150)}<div class="n">${esc(cfg.titel || "ARES")}</div>
      <div class="mu" style="font-size:13px">${t.untertitel}</div>
      <div class="mu" style="font-size:12px">${a.lernschritte || 0} ${t.lernschritte} · ${a.raeume || 0} ${t.raeume_n} · ${(a.licht_regeln || 0) + (a.vorheiz_regeln || 0)} ${t.regeln_n}</div>
      <div class="chips">${chips}</div>
      ${a.raeume ? `<div style="display:flex;align-items:center;gap:10px;margin-top:10px">${this._ring(a.fortschritt || 0)}<span class="mu" style="font-size:12px">${t.lernfortschritt}</span></div>` : ""}
      <div class="knopf"><button data-a="nav" data-ziel="${esc(cfg.ereignisse_pfad || "ereignisse")}">☰ ${t.ereignisse}${pv ? ` (${pv})` : ""}</button>
      ${this._s("switch.ares_smart_home_automatik") ? `<button data-a="automatik" data-an="${a.automatik === false ? "1" : "0"}" class="${a.automatik === false ? "ok" : ""}">${a.automatik === false ? "▶ " + t.fortsetzen : "⏸ " + t.pausieren}</button>` : ""}</div></div>`;
    const heiz = this._heizregler();
    const gel = `<div class="cap">${t.gelernt}</div>` + ((a.gelernt || []).map((g) => `<div class="row"><span>${{ holz: "🌲", heizung: "🔥", komfort: "🛋", licht: "💡", vorheizen: "⏱" }[g.art] || "•"} ${esc(g.text)}</span></div>`).join("") || `<div class="leer">${t.noch_nichts}</div>`)
      + (a.wochenbericht ? `<div class="cap" style="margin-top:12px">${t.bericht}</div><div style="font-size:12.5px;line-height:1.4">${esc(a.wochenbericht)}</div>` : "")
      + `<div class="cap" style="margin-top:12px">${t.protokoll}</div>` + this._protokoll((a.protokoll || []).slice(0, 5), false);
    const vsBox = n ? `<div class="box a-vs">${this._vorschlaege()}</div>` : "";
    const erz = this._s(E("erzeuger"));
    const waerme = holz || erz;
    const zeilen = waerme ? '"hero heiz gel" "hero holz wer"' : '"hero heiz gel" "hero wer gel"';
    const bereiche = (n ? '"vs vs vs" ' : "") + zeilen;
    return `<div class="z" style='--za:${bereiche};grid-template-rows:${n ? "auto " : ""}1fr 1fr'>${vsBox}
      <div class="box a-hero">${hero}</div><div class="box a-heiz">${heiz}</div><div class="box a-gel">${gel}</div>
      ${waerme ? `<div class="box a-holz">${holz ? this._holz() : ""}${holz && erz ? '<div style="margin-top:14px"></div>' : ""}${erz ? this._erzeuger() : ""}</div>` : ""}<div class="box a-wer">${this._licht()}</div></div>`;
  },

  _heizregler() {
    const t = this._t, f = this._fmt;
    const ids = Object.keys(this._hass.states).filter((k) => k.startsWith(E("raum_")));
    let h = `<div class="cap">${t.heizregler}</div>`;
    if (!ids.length) return h + `<div class="leer">${t.keine_raeume}</div>`;
    for (const k of ids) {
      const a = this._s(k).attributes;
      const heizt = a.ventil != null ? a.ventil > 5 : (a.ist != null && a.soll != null && a.ist < a.soll - 0.2);
      const vh = Object.entries(a.vorheizen || {}).map(([art, z]) => `${t.vorheizen} ${this._art(art)} ${t.bis} ${esc(z)}`).join(" · ");
      const info = a.fenster ? `<span class="rt">${a.fenster_vermutet ? t.fenster_vermutet : t.fenster_offen}</span>`
        : vh || (a.ist != null && a.soll != null && a.ist < a.soll ? `${t.warm_in} ${this._minTxt(a.warm_in_min)}` : t.warm);
      h += `<div class="row" style="align-items:flex-start"><div><div class="b" style="font-size:15px">${esc(a.name)}</div><div class="mu" style="font-size:12px">${info}</div></div>
        <div style="text-align:right"><span class="b" style="font-size:16px;color:var(--a)">${f(a.ist)}°</span> <span class="mu">/ ${f(a.soll)}°</span><br>
        <span class="pill" style="color:${heizt ? "#ff8a5a" : "var(--ok)"}">${heizt ? t.heizt : t.ruht}</span></div></div>`;
    }
    return h;
  },

  _tag(ts) {
    const d = new Date(ts), h = new Date();
    const g = new Date(); g.setDate(h.getDate() - 1);
    const same = (x, y) => x.toDateString() === y.toDateString();
    const datum = d.toLocaleDateString(this._l === "de" ? "de-AT" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
    return same(d, h) ? `${this._t.heute} · ${datum}` : same(d, g) ? `${this._t.gestern} · ${datum}` : datum;
  },

  _protokoll(liste, tage = true) {
    if (!liste.length) return `<div class="leer">${this._t.keine_ereignisse}</div>`;
    let h = "", tag = "";
    for (const e of liste) {
      const tg = this._tag(e.ts);
      if (tage && tg !== tag) { h += `<div class="tag">${esc(tg)}</div>`; tag = tg; }
      const zeit = new Date(e.ts).toLocaleTimeString(this._l === "de" ? "de-AT" : "en-GB", { hour: "2-digit", minute: "2-digit" });
      h += `<div class="pe"><span class="pt ${esc(e.art)}"></span><div style="min-width:0"><div class="b">${esc(e.titel)}</div>${e.text ? `<div class="mu" style="font-size:12px">${esc(e.text)}</div>` : ""}</div><span class="pz">${tage ? "" : esc(tg.split(" · ")[0]) + " "}${zeit}</span></div>`;
    }
    return h;
  },

  _ereignisse(st) {
    const t = this._t, f = this._fmt, a = st.attributes || {};
    const fil = this._filter || "alle";
    const gruppen = { alle: null, heizung: ["heizung", "komfort"], licht: ["licht"], fenster: ["fenster"], holz: ["holz"], anwesenheit: ["anwesenheit"], freigabe: ["freigabe", "vorschlag"] };
    const nam = { alle: t.alle_f, heizung: t.f_heizung, licht: t.f_licht, fenster: t.f_fenster, holz: t.f_holz, anwesenheit: t.f_anwesenheit, freigabe: t.f_freigabe };
    const liste = (a.protokoll || []).filter((e) => !gruppen[fil] || gruppen[fil].includes(e.art));
    const links = `<div class="cap"><span>${t.protokoll} · ${liste.length}</span><button data-a="nav" data-ziel="${esc(this._cfg.zurueck_pfad || "ares")}">← ${t.zurueck}</button></div>
      <div class="fl">${Object.keys(gruppen).map((g) => `<button data-a="filter" data-f="${g}" class="${g === fil ? "on" : ""}">${nam[g]}</button>`).join("")}</div>
      ${this._protokoll(liste)}`;
    let mitte = this._vorschlaege() + `<div class="cap" style="margin-top:14px">${t.heizung_raum}</div>`;
    const raeume = Object.keys(this._hass.states).filter((k) => k.startsWith(E("raum_"))).map((k) => this._s(k).attributes);
    if (!raeume.length) mitte += `<div class="leer">${t.keine_raeume}</div>`;
    for (const r of raeume) {
      mitte += `<div class="tag">${esc(r.name)}</div>
        <div class="row"><span class="mu">${t.aufheizen}</span><span>${f((r.aufheizen_aktiv || 0) * 100, 2)} → ${f((r.aufheizen_gelernt || 0) * 100, 2)}</span></div>
        <div class="row"><span class="mu">${t.auskuehlen}</span><span>${f((r.auskuehlen_aktiv || 0) * 100, 2)} → ${f((r.auskuehlen_gelernt || 0) * 100, 2)}</span></div>
        <div class="row"><span class="mu">${t.Lernschritte}</span><span>${r.lernschritte || 0} (${r.fortschritt || 0} %)</span></div>
        <div class="row"><span class="mu">${t.Warm_in}</span><span>${this._minTxt(r.warm_in_min)}</span></div>
        <div class="row"><span class="mu">${t.freigegeben_q}</span><span>${r.freigegeben ? t.ja : t.startwerte}</span></div>`;
    }
    let rechts = `<div class="cap">${t.komfort}</div>`;
    const kom = raeume.flatMap((r) => (r.komfort_details || []).map((k) => ({ ...k, raum: r.name })));
    const slot = (s) => { const [art, z] = s.split("|"); return `${this._art(art)} ${String(z || "").replace("-", "–")}`; };
    const ueb = kom.filter((k) => k.offset), gem = kom.filter((k) => !k.offset && k.werte?.length);
    rechts += `<div class="row"><span class="mu">${t.uebernommen}</span><span>${ueb.length ? "" : t.noch_nichts}</span></div>`
      + ueb.map((k) => `<div class="row"><span>${esc(k.raum)} ${slot(k.slot)}</span><span class="gr">${k.offset > 0 ? "+" : ""}${f(k.offset)} °C</span></div>`).join("")
      + `<div class="row"><span class="mu">${t.gemerkt}</span><span></span></div>`
      + gem.map((k) => `<div class="row"><span>${esc(k.raum)} ${slot(k.slot)}</span><span class="mu">${k.werte.map((x) => (x > 0 ? "+" : "") + f(x)).join(", ")} °C</span></div>`).join("");
    if (this._s(E("holz"))) rechts += `<div style="margin-top:14px"></div>` + this._holz();
    if (this._s(E("erzeuger"))) rechts += `<div style="margin-top:14px"></div>` + this._erzeuger();
    rechts += `<div style="margin-top:14px"></div>` + this._licht();
    return `<div class="ev"><div class="box">${links}</div><div class="box">${mitte}</div><div class="box">${rechts}</div></div>`;
  },
});

/* ------------------------------------------------------------------ Fertiges Dashboard / ready-made dashboard
 * Dashboard anlegen → „Neu von Grund auf“ → ⋮ → Raw-Konfigurationseditor:
 *   strategy:
 *     type: custom:ares
 */
class AresStrategie {
  static async generate(config, hass) {
    const en = sprache(hass) === "en";
    const basis = { type: "custom:ares-card", stil: config.stil || "champagner", hintergrund: config.hintergrund, extra: config.extra };
    Object.keys(basis).forEach((k) => basis[k] === undefined && delete basis[k]);
    return {
      title: "ARES",
      views: [
        { title: "ARES", path: "ares", icon: "mdi:atom", type: "panel",
          cards: [{ ...basis, ansicht: "zentrale", ereignisse_pfad: "ereignisse" }] },
        { title: en ? "Events" : "Ereignisse", path: "ereignisse", icon: "mdi:timeline-clock-outline", type: "panel",
          cards: [{ ...basis, ansicht: "ereignisse", zurueck_pfad: "ares" }] },
      ],
    };
  }
}
if (!customElements.get("ll-strategy-dashboard-ares")) customElements.define("ll-strategy-dashboard-ares", AresStrategie);

if (!customElements.get("ares-card")) {
  customElements.define("ares-card", AresCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "ares-card", name: "ARES Smart Home", description: "What ARES learns – suggestions with approval, rooms, wood boiler, lights & presence", preview: true, documentationURL: "https://github.com/stefan190977/ares-smart-home" });
  console.info(`%c ARES ${ARES_VERSION} `, "background:#e3c98f;color:#1a140e;font-weight:700");
}
