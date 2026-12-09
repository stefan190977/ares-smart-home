/* ARES Smart Home – Karte
 * Eine Karte für alles: Status, Vorschläge (mit Freigabe), Räume, Holz, Licht & Anwesenheit.
 * Alles im grafischen Editor einstellbar. Keine weiteren HACS-Karten nötig.
 */
const ARES_VERSION = "0.3.0";
const E = (id) => `sensor.ares_smart_home_${id}`;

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
.vs .d{font-size:11.5px;color:var(--mu)} .vs .k{display:flex;gap:8px;margin-top:8px}
.bar{height:5px;border-radius:3px;background:rgba(227,201,143,.18);overflow:hidden;margin-top:4px}.bar i{display:block;height:100%;background:#ff8a5a}
.head{display:flex;align-items:center;gap:14px;margin-bottom:12px}
.head .n{font-family:Lora,Georgia,serif;font-size:24px;letter-spacing:.18em;color:var(--a)}
.head .logo circle{stroke:var(--a)} .head .logo .f{fill:var(--a);stroke:none}
.extra{display:flex;flex-wrap:wrap;gap:6px;margin:-4px 0 12px}
.extra .chip{cursor:pointer;font-weight:600}.extra ha-icon{--mdc-icon-size:16px;color:var(--a)}
.leer{font-size:13px;color:var(--mu)}
@keyframes rot{to{transform:rotate(360deg)}}
.r1{transform-origin:50px 50px;animation:rot 40s linear infinite}.r2{transform-origin:50px 50px;animation:rot 18s linear infinite reverse}
`;

const fmt = (v, d = 1) => (v === null || v === undefined || isNaN(v)) ? "–" : Number(v).toLocaleString("de-AT", { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const minTxt = (m) => m === null || m === undefined ? "schafft es nicht" : m === 0 ? "warm" : m > 180 ? `über ${Math.round(m / 60)} h` : `${m} min`;

/* Standardwerte: alles an, damit die Karte ohne Einstellungen alles zeigt */
const STANDARD = {
  ansicht: "alles", stil: "champagner", spalten: "auto", kompakt: false, transparent: false,
  kopf: true, kopf_zahlen: true, extra: [],
  vorschlaege: true, verlauf: true, verlauf_anzahl: 5, alle_freigeben: true,
  raeume: true, raum_auswahl: [], ventil: true, trend: true, lernschritte: true, fenster: true,
  holz: true, holz_grenzen: true, holz_verlauf: 3,
  anwesenheit: true, fotos: true, heimkommen: true, erstes_licht: true, licht_regeln: true,
};

const LABEL = {
  titel: "Titel", stil: "Stil", ansicht: "Ansicht", spalten: "Spalten", kompakt: "Kompakt (weniger Abstand)", transparent: "Ohne Hintergrund",
  akzent: "Akzentfarbe (leer = Stil-Farbe)", kopf: "Kopfzeile mit ARES-Logo", kopf_zahlen: "Lernschritte, Räume und Regeln in der Kopfzeile",
  extra: "Zusätzliche Werte in der Kopfzeile",
  vorschlaege: "Offene Vorschläge", alle_freigeben: "Knopf „Alle freigeben“", verlauf: "Zuletzt entschieden", verlauf_anzahl: "Einträge im Verlauf",
  raeume: "Räume anzeigen", raum_auswahl: "Nur diese Räume (leer = alle)", trend: "Aufheiz-Trend (K/h)", ventil: "Ventilöffnung als Balken",
  lernschritte: "Lernschritte je Raum", fenster: "Hinweis „Fenster offen“",
  holz: "Holz-Assistent anzeigen", holz_grenzen: "Nachlege-Grenzen und Brenndauer", holz_verlauf: "Letzte Nachlegevorgänge",
  anwesenheit: "Wer ist zu Hause", fotos: "Personenfotos", heimkommen: "Typische Heimkommzeiten", erstes_licht: "Welches Licht zuerst angeht",
  licht_regeln: "Freigegebene Licht-Regeln",
};
const HILFE = {
  extra: "Beliebige Entitäten, z. B. Außentemperatur, Strompreis oder Warmwasser. Ein Tipp öffnet die Details.",
  raum_auswahl: "ARES-Raumsensoren (sensor.ares_smart_home_raum_…)",
  ansicht: "„Alles“ zeigt alle Bereiche, die du unten einschaltest.",
};

const bool = (name) => ({ name, selector: { boolean: {} } });
const bereich = (title, icon, schema, expanded = false) => ({ type: "expandable", name: "", flatten: true, title, icon, expanded, schema });

class AresCard extends HTMLElement {
  static getConfigForm() {
    return {
      schema: [
        bereich("Allgemein", "mdi:cog-outline", [
          { name: "titel", selector: { text: {} } },
          { name: "ansicht", selector: { select: { mode: "dropdown", options: [
            { value: "alles", label: "Alles" }, { value: "vorschlaege", label: "Nur Vorschläge" },
            { value: "raeume", label: "Nur Räume" }, { value: "holz", label: "Nur Holz-Assistent" },
            { value: "licht", label: "Nur Licht & Anwesenheit" }] } } },
          { type: "grid", name: "", flatten: true, schema: [
            { name: "stil", selector: { select: { mode: "dropdown", options: [
              { value: "champagner", label: "Champagner (dunkel, gold)" }, { value: "ha", label: "Home-Assistant-Design" }] } } },
            { name: "spalten", selector: { select: { mode: "dropdown", options: [
              { value: "auto", label: "Automatisch" }, { value: "1", label: "1" }, { value: "2", label: "2" }, { value: "3", label: "3" }] } } },
          ] },
          { name: "akzent", selector: { ui_color: { include_none: true } } },
          { type: "grid", name: "", flatten: true, schema: [bool("kompakt"), bool("transparent")] },
        ], true),
        bereich("Kopfzeile", "mdi:page-layout-header", [
          bool("kopf"), bool("kopf_zahlen"),
          { name: "extra", selector: { entity: { multiple: true } } },
        ]),
        bereich("Vorschläge & Freigabe", "mdi:check-decagram-outline", [
          bool("vorschlaege"), bool("alle_freigeben"), bool("verlauf"),
          { name: "verlauf_anzahl", selector: { number: { min: 0, max: 20, mode: "box" } } },
        ]),
        bereich("Räume & Heizung", "mdi:thermostat", [
          bool("raeume"),
          { name: "raum_auswahl", selector: { entity: { multiple: true, integration: "ares_smart_home", domain: "sensor" } } },
          { type: "grid", name: "", flatten: true, schema: [bool("trend"), bool("ventil"), bool("lernschritte"), bool("fenster")] },
        ]),
        bereich("Holz-Assistent", "mdi:fire", [
          bool("holz"), bool("holz_grenzen"),
          { name: "holz_verlauf", selector: { number: { min: 0, max: 10, mode: "box" } } },
        ]),
        bereich("Licht & Anwesenheit", "mdi:home-account", [
          bool("anwesenheit"),
          { type: "grid", name: "", flatten: true, schema: [bool("fotos"), bool("heimkommen"), bool("erstes_licht"), bool("licht_regeln")] },
        ]),
      ],
      computeLabel: (s) => LABEL[s.name],
      computeHelper: (s) => HILFE[s.name],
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
    const ak = this._cfg.akzent;
    if (Array.isArray(ak) && ak.length === 3) this.style.setProperty("--a", `rgb(${ak.join(",")})`);
    else if (typeof ak === "string" && ak && ak !== "none" && ak !== "state") this.style.setProperty("--a", ak.startsWith("#") ? ak : `var(--${ak}-color, ${ak})`);
    else this.style.removeProperty("--a");
    this._last = null;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const extra = this._cfg?.extra || [];
    const pers = Object.keys(hass.states).filter((k) => k.startsWith("person."));
    const sig = Object.keys(hass.states).filter((k) => k.startsWith("sensor.ares_smart_home_")).concat(extra, pers)
      .map((k) => hass.states[k]?.last_updated).join("|");
    if (sig === this._last) return;
    this._last = sig;
    this._render();
  }

  getCardSize() { return this._cfg?.ansicht === "alles" ? 12 : 5; }

  _s(id) { return this._hass?.states[id]; }

  _click(e) {
    const b = e.target.closest("[data-a]");
    if (!b || !this._hass) return;
    const a = b.dataset.a;
    if (a === "ok" || a === "no") this._hass.callService("ares_smart_home", "freigabe", { id: b.dataset.id, ok: a === "ok" });
    if (a === "alle" && confirm("Alle offenen Vorschläge freigeben?")) this._hass.callService("ares_smart_home", "freigabe", { id: "alle", ok: true });
    if (a === "weg") this._hass.callService("ares_smart_home", "regel_entfernen", { art: b.dataset.art, schluessel: b.dataset.k });
    if (a === "info") { const ev = new Event("hass-more-info", { bubbles: true, composed: true }); ev.detail = { entityId: b.dataset.id }; this.dispatchEvent(ev); }
  }

  _render() {
    if (!this.shadowRoot || !this._hass || !this._cfg) return;
    const c = this.shadowRoot.getElementById("c");
    const st = this._s(E("status"));
    if (!st) {
      c.innerHTML = `<div class="leer">ARES Smart Home ist noch nicht eingerichtet. Einstellungen → Geräte &amp; Dienste → Integration hinzufügen → „ARES Smart Home“.</div>`;
      return;
    }
    const cfg = this._cfg;
    const v = cfg.ansicht;
    const teile = {
      vorschlaege: () => this._vorschlaege(), raeume: () => this._raeume(), holz: () => this._holz(), licht: () => this._licht(),
    };
    if (v !== "alles") { c.innerHTML = (cfg.titel ? `<div class="cap">${esc(cfg.titel)}</div>` : "") + (teile[v] ? teile[v]() : ""); return; }
    const boxen = [
      cfg.vorschlaege || cfg.verlauf ? this._vorschlaege() : "",
      cfg.raeume ? this._raeume() : "",
      cfg.holz && this._s(E("holz")) ? this._holz() : "",
      (cfg.anwesenheit || cfg.licht_regeln) && this._s(E("anwesenheit")) ? this._licht() : "",
    ].filter(Boolean);
    const sp = cfg.spalten && cfg.spalten !== "auto" ? ` s${cfg.spalten}` : "";
    c.innerHTML = (cfg.kopf ? this._kopf(st) : "") + this._extra() + `<div class="grid${sp}">${boxen.map((b) => `<div class="box">${b}</div>`).join("")}</div>`;
  }

  _kopf(st) {
    const a = st.attributes || {};
    const n = a.offene_vorschlaege || 0;
    const zahlen = this._cfg.kopf_zahlen ? ` · ${a.lernschritte || 0} Lernschritte · ${a.raeume || 0} Räume · ${a.licht_regeln || 0} Licht-Regeln` : "";
    return `<div class="head"><svg class="logo" viewBox="0 0 100 100" width="62" height="62">
      <g class="r1"><circle cx="50" cy="50" r="46" fill="none" stroke-opacity=".35" stroke-dasharray="3 7"/><circle class="f" cx="96" cy="50" r="2"/></g>
      <g class="r2"><circle cx="50" cy="50" r="36" fill="none" stroke-width="2.2" stroke-dasharray="60 16 12 16 26 16" stroke-linecap="round"/></g>
      <circle cx="50" cy="50" r="15" fill="rgba(227,201,143,.16)"/><circle cx="50" cy="50" r="3" fill="#fff" style="stroke:none"/></svg>
      <div style="flex:1;min-width:0"><div class="n">${esc(this._cfg.titel || "ARES")}</div>
      <div class="mu" style="font-size:12.5px">${n ? `<span class="rt b">${n} Vorschl${n === 1 ? "ag wartet" : "äge warten"} auf dich</span>` : "lernt dein Zuhause kennen"}${zahlen}</div></div></div>`;
  }

  _extra() {
    const ids = (this._cfg.extra || []).filter((id) => this._s(id));
    if (!ids.length) return "";
    return `<div class="extra">` + ids.map((id) => {
      const s = this._s(id); const a = s.attributes || {};
      const num = parseFloat(s.state);
      const wert = isNaN(num) ? (this._hass.formatEntityState ? this._hass.formatEntityState(s) : s.state) : `${fmt(num, Math.abs(num) < 10 ? 1 : 0)}${a.unit_of_measurement ? " " + a.unit_of_measurement : ""}`;
      return `<span class="chip" data-a="info" data-id="${esc(id)}">${a.icon ? `<ha-icon icon="${esc(a.icon)}"></ha-icon>` : ""}<span class="mu">${esc(a.friendly_name || id)}</span> ${esc(wert)}</span>`;
    }).join("") + `</div>`;
  }

  _vorschlaege() {
    const cfg = this._cfg;
    const s = this._s(E("vorschlaege"));
    const a = s?.attributes || {};
    const offen = a.offen || [];
    let h = "";
    if (cfg.vorschlaege || cfg.ansicht === "vorschlaege") {
      h += `<div class="cap"><span>Wartet auf Freigabe (${offen.length})</span>${offen.length > 1 && cfg.alle_freigeben ? `<button data-a="alle" class="ok">Alle freigeben</button>` : ""}</div>`;
      if (!offen.length) h += `<div class="leer">Gerade nichts offen – ARES fragt, sobald es etwas gelernt hat.</div>`;
      for (const v of offen) {
        h += `<div class="vs"><div class="t">${esc(v.titel)}</div><div class="x">${esc(v.text)}</div>
          ${(v.details || []).map((d) => `<div class="d">• ${esc(d)}</div>`).join("")}
          <div class="d">seit ${esc(v.erstellt)}</div>
          <div class="k"><button class="ok" data-a="ok" data-id="${esc(v.id)}">✓ Freigeben</button><button class="no" data-a="no" data-id="${esc(v.id)}">✕ Ablehnen</button></div></div>`;
      }
    }
    const ver = a.verlauf || [];
    const anz = Number(cfg.verlauf_anzahl ?? 5);
    if (cfg.verlauf && ver.length && anz > 0) h += `<div class="cap" style="margin-top:10px">Zuletzt entschieden</div>` + ver.slice(0, anz).map((x) =>
      `<div class="row"><span class="mu">${esc(x.wann)} ${esc(x.titel)}</span><span class="${x.ergebnis === "freigegeben" ? "gr" : "rt"}">${esc(x.ergebnis)}</span></div>`).join("");
    return h;
  }

  _raeume() {
    const cfg = this._cfg;
    const wahl = cfg.raum_auswahl || [];
    let ids = Object.keys(this._hass.states).filter((k) => k.startsWith(E("raum_")));
    if (wahl.length) ids = wahl.filter((k) => this._s(k));
    const rs = ids.map((k) => this._hass.states[k]);
    let h = `<div class="cap">Räume</div>`;
    if (!rs.length) return h + `<div class="leer">Noch keine Räume – unter „Konfigurieren“ hinzufügen.</div>`;
    for (const s of rs) {
      const a = s.attributes;
      const ventil = a.ventil;
      const trend = cfg.trend && a.trend_k_h != null ? (a.trend_k_h >= 0 ? "↑ " : "↓ ") + fmt(Math.abs(a.trend_k_h)) + " K/h · " : "";
      h += `<div class="row" style="display:block"><div style="display:flex;justify-content:space-between;gap:8px">
        <span class="b">${esc(a.name)}${cfg.fenster && a.fenster ? ` <span class="rt">· Fenster offen</span>` : ""}</span>
        <span><span class="b" style="font-size:15px">${fmt(a.ist)}°</span> <span class="mu">/ ${fmt(a.soll)}°</span></span></div>
        <div style="display:flex;justify-content:space-between;font-size:12px" class="mu"><span>${trend}${a.ist == null || a.soll == null ? "noch keine Daten" : s.state === "0" ? "warm" : "warm in " + minTxt(a.warm_in_min)}</span>
        ${cfg.lernschritte ? `<span>${a.lernschritte || 0} Lernschritte</span>` : ""}</div>
        ${cfg.ventil && ventil != null ? `<div class="bar"><i style="width:${Math.max(0, Math.min(100, ventil))}%"></i></div>` : ""}</div>`;
    }
    return h;
  }

  _holz() {
    const cfg = this._cfg;
    const s = this._s(E("holz"));
    if (!s) return `<div class="leer">Kein Holzkessel eingerichtet.</div>`;
    const a = s.attributes;
    const rot = ["nachlegen", "bald"].includes(s.state);
    const rest = a.restzeit_min != null ? (a.restzeit_min >= 60 ? `${Math.floor(a.restzeit_min / 60)} h ${String(a.restzeit_min % 60).padStart(2, "0")} min` : `${a.restzeit_min} min`) : null;
    let h = `<div class="cap"><span>Holz-Assistent</span><button data-a="info" data-id="${E("holz")}">Details</button></div>
      <div class="${rot ? "rt" : ""}" style="font-size:22px;font-weight:700;margin-bottom:8px">${esc(a.text || s.state)}${rest ? ` · noch ${rest}` : ""}</div>
      <div style="display:flex;gap:24px;margin-bottom:8px"><div><div class="mu" style="font-size:12px">Kessel</div><div class="big">${fmt(a.kessel, 0)}°</div></div>
      <div><div class="mu" style="font-size:12px">Vorlauf</div><div class="big">${fmt(a.vorlauf, 0)}°</div></div></div>`;
    if (cfg.holz_grenzen) h += `<div class="row"><span class="mu">Nachlegen bei</span><span>Kessel ${fmt(a.k_grenze, 0)}° / Vorlauf ${fmt(a.v_grenze, 0)}°</span></div>
      <div class="row"><span class="mu">Eine Ladung reicht</span><span>${a.brenndauer_h != null ? fmt(a.brenndauer_h) + " h" : "wird gelernt"}</span></div>
      <div class="row"><span class="mu">Nachlegevorgänge erkannt</span><span>${a.nachlegen_gesamt || 0}</span></div>`;
    for (const n of (a.letzte_nachlegen || []).slice(0, Number(cfg.holz_verlauf ?? 3))) h += `<div class="row"><span class="mu">Nachgelegt ${esc(n.zeit)}</span><span>Kessel ${fmt(n.kessel, 0)}° · Vorlauf ${fmt(n.vorlauf, 0)}°</span></div>`;
    return h;
  }

  _licht() {
    const cfg = this._cfg;
    const an = this._s(E("anwesenheit"));
    const vs = this._s(E("vorschlaege"))?.attributes || {};
    let h = "";
    if (cfg.anwesenheit || cfg.ansicht === "licht") {
      h += `<div class="cap">Wer ist zu Hause</div>`;
      const p = an?.attributes?.personen || {};
      if (!Object.keys(p).length) h += `<div class="leer">Keine Personen eingerichtet.</div>`;
      h += `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">` + Object.entries(p).map(([id, x]) => {
        const bild = cfg.fotos ? this._s(id)?.attributes?.entity_picture : null;
        return `<span class="chip ${x.zu_hause ? "" : "weg"}">${bild ? `<img src="${esc(bild)}" alt="">` : ""}<span class="dot ${x.zu_hause ? "" : "off"}"></span>${esc(x.name)}</span>`;
      }).join("") + `</div>`;
      for (const x of Object.values(p)) {
        if (cfg.heimkommen) h += `<div class="row"><span class="b">${esc(x.name)}</span><span class="mu">kommt heim: werktags ${esc(x.heim_werktags)} · frei ${esc(x.heim_frei)}</span></div>`;
        if (cfg.erstes_licht && x.erstes_licht) h += `<div class="row"><span class="mu">${cfg.heimkommen ? "&nbsp;&nbsp;" : esc(x.name) + " · "}Schaltet zuerst ein</span><span>${esc(x.erstes_licht)}</span></div>`;
      }
    }
    if (cfg.licht_regeln || cfg.ansicht === "licht") {
      const ra = vs.regeln_ankunft || [], rz = vs.regeln_zeit || [];
      h += `<div class="cap" style="margin-top:10px">Licht-Regeln (freigegeben)</div>`;
      if (!ra.length && !rz.length) h += `<div class="leer">Noch keine – ARES beobachtet, welche Lichter ihr beim Heimkommen und zu festen Zeiten einschaltet.</div>`;
      const nm = (id) => this._s(id)?.attributes?.friendly_name || id;
      for (const r of ra) h += `<div class="row"><span>Wenn ${esc(nm(r.person))} heimkommt → ${esc(nm(r.licht))}</span><button class="no" data-a="weg" data-art="ankunft" data-k="${esc(r.schluessel)}">✕</button></div>`;
      for (const r of rz) h += `<div class="row"><span>${esc(nm(r.licht))} ${r.art === "frei" ? "frei" : "werktags"} ${esc(r.uhrzeit)} (wenn dunkel)</span><button class="no" data-a="weg" data-art="zeit" data-k="${esc(r.schluessel)}">✕</button></div>`;
    }
    return h;
  }
}

if (!customElements.get("ares-card")) {
  customElements.define("ares-card", AresCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "ares-card", name: "ARES Smart Home", description: "Was ARES lernt – mit Freigabe, Räumen, Holz, Licht und Anwesenheit", preview: true });
  console.info(`%c ARES-Karte ${ARES_VERSION} `, "background:#e3c98f;color:#1a140e;font-weight:700");
}
