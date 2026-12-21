/* ARES Smart Home – eigene Seite in der Seitenleiste (wie „HM Gerätekonfiguration“)
 * Reiter: Übersicht · Heiztabelle · Vorschläge · Anlage · Licht · Ereignisse · Einrichtung
 */
(() => {
const BASIS = "/ares_smart_home";
const T = {
  de: { titel: "ARES Smart Home", uebersicht: "Übersicht", heiztabelle: "Heiztabelle", vorschlaege: "Vorschläge & Gelernt", anlage: "Anlage",
    licht: "Licht & Anwesenheit", ereignisse: "Ereignisse", einrichten: "ARES einrichten", raeume: "Räume", weiter: "Weiter", zurueck: "Zurück zum Menü", gespeichert: "Gespeichert – ARES übernimmt die Änderungen.", fehler: "Fehler", laedt: "Lädt …", abbrechen: "Abbrechen", regelt: "ARES regelt", beobachtet: "nur beobachten",
    bearbeiten: "Räume, Heizung und Fühler bearbeiten", bearbeiten2: "Öffnet den Einrichtungs-Assistenten von ARES", geraete: "Geräte und Werte ansehen",
    pause: "Automatik", aktiv: "aktiv", pausiert: "pausiert", ferien: "Ferien", an: "an", aus: "aus", suchen: "Räume suchen …", version: "Version",
    keine: "Noch keine Räume eingerichtet.", sortieren: "Sortieren nach:", name: "Name", temp: "Temperatur", status: "Status",
    heizt: "heizt", erreicht: "erreicht", fenster: "Fenster offen", soll: "Soll" },
  en: { titel: "ARES Smart Home", uebersicht: "Overview", heiztabelle: "Heating schedule", vorschlaege: "Suggestions & learned", anlage: "System",
    licht: "Lights & presence", ereignisse: "Events", einrichten: "Set up ARES", raeume: "Rooms", weiter: "Next", zurueck: "Back to menu", gespeichert: "Saved – ARES applies the changes.", fehler: "Error", laedt: "Loading …", abbrechen: "Cancel", regelt: "ARES controls", beobachtet: "observe only",
    bearbeiten: "Edit rooms, heating and sensors", bearbeiten2: "Opens the ARES setup assistant", geraete: "Show devices and values",
    pause: "Automation", aktiv: "active", pausiert: "paused", ferien: "School holidays", an: "on", aus: "off", suchen: "Search rooms …", version: "Version",
    keine: "No rooms set up yet.", sortieren: "Sort by:", name: "Name", temp: "Temperature", status: "Status",
    heizt: "heating", erreicht: "reached", fenster: "window open", soll: "Target" },
};
const REITER = [["einrichten", "mdi:cog"], ["raeume", "mdi:radiator"], ["heiztabelle", "mdi:calendar-clock"], ["anlage", "mdi:fire"],
  ["vorschlaege", "mdi:lightbulb-on-outline"], ["uebersicht", "mdi:view-dashboard"], ["licht", "mdi:home-account"], ["ereignisse", "mdi:history"]];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const F = (v) => (v == null || isNaN(v)) ? "–" : Number(v).toLocaleString("de-AT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

let geladen = null;
const laden = () => geladen || (geladen = Promise.all(["ares-card.js", "ares-heizplan-card.js"].map((d) =>
  customElements.get(d.replace(".js", "")) ? null : import(`${BASIS}/${d}`).catch(() => null))));

class AresPanel extends HTMLElement {
  constructor() { super(); this.reiter = (location.hash || "").slice(1) || "einrichten"; this.sort = "name"; this.such = ""; }
  set narrow(v) { this._narrow = v; const m = this.shadowRoot?.querySelector("ha-menu-button"); if (m) m.narrow = v; }
  set panel(p) { this._panel = p; }
  set hass(h) {
    const erst = !this._h; this._h = h;
    this.t = (h.language || "de").startsWith("de") ? T.de : T.en;
    if (erst) { laden().then(() => this.render()); this.render(); return; }
    const m = this.shadowRoot.querySelector("ha-menu-button"); if (m) m.hass = h;
    if (this._karte) this._karte.hass = h;
    if (this.reiter === "raeume") {
      const key = JSON.stringify(this._regler().map((e) => h.states[e].last_updated)) + this._schalter("pause") + this._schalter("ferien");
      if (key !== this._key) { this._key = key; this._inhalt(); }
    }
  }
  _regler() { return Object.keys(this._h.states).filter((e) => e.startsWith("climate.") && this._h.states[e].attributes.heizplan); }
  _schalter(art) {
    const id = Object.keys(this._h.states).find((e) => e.startsWith("switch.ares_smart_home_") && e.includes(art === "pause" ? "automatik" : "ferien"));
    return id ? [id, this._h.states[id].state] : [null, null];
  }

  render() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const t = this.t;
    this.shadowRoot.innerHTML = `<style>
      :host{display:block;height:100%;background:var(--primary-background-color);color:var(--primary-text-color);font-family:var(--ha-font-family-body,Roboto,sans-serif)}
      .kopf{position:sticky;top:0;z-index:2;background:var(--app-header-background-color,var(--primary-background-color));color:var(--app-header-text-color,var(--primary-text-color));border-bottom:1px solid var(--divider-color)}
      .zeile{display:flex;align-items:center;height:56px;padding:0 4px;gap:8px}
      .zeile h1{font-size:20px;font-weight:400;margin:0 0 0 8px;flex:1}
      .ver{font-size:12px;color:var(--secondary-text-color);padding-right:16px}
      .tabs{display:flex;overflow-x:auto;padding:0 8px;scrollbar-width:none}
      .tab{background:none;border:0;color:var(--secondary-text-color);font:inherit;font-size:14px;font-weight:500;padding:12px 16px;cursor:pointer;border-bottom:2px solid transparent;white-space:nowrap;display:flex;gap:6px;align-items:center}
      .tab ha-icon{--mdc-icon-size:18px}
      .tab.on{color:var(--primary-color);border-bottom-color:var(--primary-color)}
      .inhalt{padding:16px;max-width:1400px;margin:0 auto;box-sizing:border-box}
      .such{width:100%;box-sizing:border-box;background:var(--card-background-color);color:var(--primary-text-color);border:0;border-bottom:1px solid var(--divider-color);border-radius:6px 6px 0 0;padding:16px;font:inherit;margin-bottom:12px}
      .sort{display:flex;gap:8px;align-items:center;font-size:13px;color:var(--secondary-text-color);margin-bottom:12px;flex-wrap:wrap}
      .chip{border:1px solid var(--divider-color);background:none;color:var(--primary-text-color);border-radius:16px;padding:6px 14px;font:inherit;font-size:13px;cursor:pointer}
      .chip.on{border-color:var(--primary-color);color:var(--primary-color)}
      .gruppe{background:var(--card-background-color);border-radius:12px;border:1px solid var(--divider-color);margin-bottom:16px;overflow:hidden}
      .gtitel{font-size:12px;font-weight:600;letter-spacing:.5px;text-transform:uppercase;color:var(--secondary-text-color);padding:12px 16px;border-bottom:1px solid var(--divider-color)}
      .reihe{display:flex;align-items:center;gap:14px;padding:10px 16px;border-bottom:1px solid var(--divider-color);cursor:pointer;min-height:48px}
      .reihe:last-child{border-bottom:0}.reihe:hover{background:var(--secondary-background-color)}
      .reihe ha-icon{color:var(--secondary-text-color)}
      .txt{flex:1;min-width:0}.txt b{display:block;font-weight:500}.txt span{font-size:13px;color:var(--secondary-text-color)}
      .rechts{text-align:right;font-size:13px;color:var(--secondary-text-color)}.rechts b{display:block;font-size:16px;color:var(--primary-text-color)}
      .punkt{width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;flex:none}
      .pfeil{color:var(--secondary-text-color);font-size:20px}
      .leer{padding:16px;color:var(--secondary-text-color)}
      .schritt{background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:12px;padding:20px;max-width:760px}
      .schritt h2{margin:0 0 8px;font-size:20px;font-weight:500}.beschr{color:var(--secondary-text-color);margin-bottom:16px;line-height:1.5}
      .knoepfe{display:flex;gap:8px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap}
      .knopf{background:var(--primary-color);color:var(--text-primary-color,#fff);border:0;border-radius:18px;padding:10px 20px;font:inherit;font-weight:500;cursor:pointer}
      .knopf.zwei{background:none;color:var(--primary-color);border:1px solid var(--divider-color)}
      .ok{background:rgba(67,160,71,.15);color:var(--success-color,#43a047);border-radius:8px;padding:10px 14px;margin-bottom:12px}
      .err{background:rgba(219,68,55,.12);color:var(--error-color,#db4437);border-radius:8px;padding:10px 14px;margin-bottom:12px}
    </style>
    <div class="kopf"><div class="zeile"><ha-menu-button></ha-menu-button><h1>${t.titel}</h1><span class="ver">${t.version} ${esc(this._version())}</span></div>
      <div class="tabs">${REITER.map(([k, i]) => `<button class="tab ${k === this.reiter ? "on" : ""}" data-r="${k}"><ha-icon icon="${i}"></ha-icon>${t[k]}</button>`).join("")}</div></div>
    <div class="inhalt" id="inhalt"></div>`;
    const m = this.shadowRoot.querySelector("ha-menu-button"); m.hass = this._h; m.narrow = this._narrow;
    this.shadowRoot.querySelectorAll("[data-r]").forEach((b) => b.onclick = () => { if (this._flow && b.dataset.r !== "einrichten") { this._h.callApi("DELETE", `config/config_entries/options/flow/${this._flow}`).catch(() => {}); this._flow = null; } this.reiter = b.dataset.r; history.replaceState(null, "", "#" + this.reiter); this.render(); });
    this._inhalt();
  }
  _version() { const s = Object.values(this._h.states).find((x) => x.entity_id.startsWith("sensor.ares_smart_home_") && x.attributes.version); return s ? s.attributes.version : "1.1"; }

  _inhalt() {
    const box = this.shadowRoot.getElementById("inhalt"); if (!box) return;
    this._karte = null; box.innerHTML = "";
    const ansicht = { uebersicht: "zentrale", vorschlaege: "vorschlaege", anlage: "holz", licht: "licht", ereignisse: "ereignisse" }[this.reiter];
    if (ansicht) return this._kartenEinsatz(box, "ares-card", { ansicht, stil: "champagner", spalten: "auto" });
    if (this.reiter === "heiztabelle") return this._kartenEinsatz(box, "ares-heizplan-card", {});
    if (this.reiter === "einrichten") return this._assistent(box);
    this._einrichtung(box);
  }
  _kartenEinsatz(box, tag, cfg) {
    if (!customElements.get(tag)) { box.innerHTML = `<div class="leer">…</div>`; customElements.whenDefined(tag).then(() => this._inhalt()); return; }
    const k = document.createElement(tag); k.setConfig(cfg); k.hass = this._h; box.appendChild(k); this._karte = k;
  }

  /* ---------------- Seite 1: ARES einrichten – der Assistent direkt in der Seite */
  async _ha_form() {
    if (customElements.get("ha-form")) return;
    try { const h = await window.loadCardHelpers(); const c = await h.createCardElement({ type: "entities", entities: [] }); await c.constructor.getConfigElement(); } catch (e) { /* egal */ }
    await Promise.race([customElements.whenDefined("ha-form"), new Promise((r) => setTimeout(r, 4000))]);
  }
  _eintrag() { return this._eintrag_id; }
  async _assistent(box, eingabe) {
    const h = this._h, t = this.t;
    box.innerHTML = `<div class="leer">${t.laedt}</div>`;
    try {
      if (!this._lok) this._lok = await h.loadBackendTranslation("options", "ares_smart_home").catch(() => h.localize);
      await this._ha_form();
      if (!this._eintrag_id) {
        const e = (await h.callWS({ type: "config_entries/get", domain: "ares_smart_home" }))[0];
        if (!e) { box.innerHTML = `<div class="schritt"><h2>${t.einrichten}</h2><div class="beschr">ARES Smart Home ist noch nicht hinzugefügt.</div><div class="knoepfe"><button class="knopf" id="neu">ARES hinzufügen</button></div></div>`;
          box.querySelector("#neu").onclick = () => { history.pushState(null, "", "/config/integrations/dashboard/add?domain=ares_smart_home"); window.dispatchEvent(new CustomEvent("location-changed")); }; return; }
        this._eintrag_id = e.entry_id;
      }
      let res;
      if (!this._flow) { res = await h.callApi("POST", "config/config_entries/options/flow", { handler: this._eintrag_id, show_advanced_options: true }); this._flow = res.flow_id; }
      else res = await h.callApi("POST", `config/config_entries/options/flow/${this._flow}`, eingabe || {});
      this._schritt(box, res);
    } catch (err) {
      this._flow = null;
      box.innerHTML = `<div class="err">${t.fehler}: ${esc(err.message || err.body?.message || err)}</div><div class="knoepfe"><button class="knopf" id="nochmal">${t.zurueck}</button></div>`;
      box.querySelector("#nochmal").onclick = () => this._assistent(box);
    }
  }
  _txt(step, teil, ph) {
    let s = this._lok(`component.ares_smart_home.options.step.${step}.${teil}`) || "";
    Object.entries(ph || {}).forEach(([k, v]) => { s = s.split(`{${k}}`).join(v); });
    return s;
  }
  _schritt(box, r) {
    const t = this.t, step = r.step_id, ph = r.description_placeholders || {};
    if (r.type === "create_entry" || r.type === "abort") {
      this._flow = null;
      box.innerHTML = `<div class="ok">✓ ${t.gespeichert}</div>`;
      setTimeout(() => this._assistent(box), 1200); return;
    }
    const titel = this._txt(step, "title", ph) || step, beschr = this._txt(step, "description", ph);
    if (r.type === "menu") {
      const opts = Array.isArray(r.menu_options) ? r.menu_options : Object.keys(r.menu_options);
      const icon = { erkennen: "mdi:magnify-scan", raeume: "mdi:floor-plan", heizung: "mdi:radiator", holz: "mdi:fire", regelung: "mdi:tune-variant", energie: "mdi:solar-power",
        licht: "mdi:lightbulb-group", ansagen: "mdi:bullhorn", allgemein: "mdi:shield-home", regeln: "mdi:format-list-checks", wissen: "mdi:brain", fertig: "mdi:content-save",
        raum_neu: "mdi:plus", raum_waehlen: "mdi:pencil", raum_weg: "mdi:delete-outline", init: "mdi:arrow-left" };
      box.innerHTML = `<div class="gruppe"><div class="gtitel">${esc(titel)}</div>${beschr ? `<div class="leer" style="padding:12px 16px 4px">${esc(beschr)}</div>` : ""}
        ${opts.map((o) => `<div class="reihe" data-menu="${o}"><ha-icon icon="${icon[o] || "mdi:chevron-right-circle-outline"}"></ha-icon><div class="txt"><b>${esc(this._txt(step, "menu_options." + o) || o)}</b></div><span class="pfeil">›</span></div>`).join("")}</div>`;
      box.querySelectorAll("[data-menu]").forEach((el) => el.onclick = () => this._assistent(box, { next_step_id: el.dataset.menu }));
      return;
    }
    // Formular
    box.innerHTML = `<div class="schritt"><h2>${esc(titel)}</h2>${beschr ? `<div class="beschr"></div>` : ""}${Object.keys(r.errors || {}).length ? `<div class="err">${esc(Object.entries(r.errors).map(([k, v]) => this._lok(`component.ares_smart_home.options.error.${v}`) || v).join(" · "))}</div>` : ""}
      <div id="form"></div><div class="knoepfe"><button class="knopf zwei" id="ab">${t.abbrechen}</button><button class="knopf" id="los">${t.weiter}</button></div></div>`;
    if (beschr) { const b = box.querySelector(".beschr"); if (customElements.get("ha-markdown")) { const m = document.createElement("ha-markdown"); m.content = beschr; m.breaks = true; b.appendChild(m); } else b.textContent = beschr; }
    const daten = {};
    (r.data_schema || []).forEach((f) => { const v = f.description?.suggested_value ?? f.default; if (v !== undefined) daten[f.name] = v; });
    const form = document.createElement("ha-form");
    form.hass = this._h; form.schema = r.data_schema || []; form.data = daten; form.error = r.errors || {};
    form.computeLabel = (f) => this._txt(step, `data.${f.name}`) || f.name;
    form.computeHelper = (f) => this._txt(step, `data_description.${f.name}`);
    form.addEventListener("value-changed", (e) => { form.data = e.detail.value; });
    box.querySelector("#form").appendChild(form);
    box.querySelector("#los").onclick = () => this._assistent(box, form.data);
    box.querySelector("#ab").onclick = async () => { try { await this._h.callApi("DELETE", `config/config_entries/options/flow/${this._flow}`); } catch (e) { /* egal */ } this._flow = null; this._assistent(box); };
  }

  _einrichtung(box) {
    const h = this._h, t = this.t;
    let regler = this._regler().map((e) => h.states[e]);
    const rs = Object.keys(h.states).filter((e) => e.startsWith("sensor.ares_smart_home_raum_")).map((e) => h.states[e]);
    if (this.such) regler = regler.filter((s) => s.attributes.friendly_name.toLowerCase().includes(this.such.toLowerCase()));
    const key = { name: (s) => s.attributes.friendly_name, temp: (s) => -(s.attributes.current_temperature ?? -99), status: (s) => (s.attributes.hvac_action === "heating" ? 0 : 1) };
    regler.sort((a, b) => { const x = key[this.sort](a), y = key[this.sort](b); return x < y ? -1 : x > y ? 1 : 0; });
    const [pid, pst] = this._schalter("pause"), [fid, fst] = this._schalter("ferien");
    const reihe = (icon, titel, sub, rechts, data, farbe) => `<div class="reihe" ${data}><ha-icon icon="${icon}"></ha-icon><div class="txt"><b>${esc(titel)}</b><span>${esc(sub)}</span></div>${rechts}<span class="pfeil">›</span></div>`;
    const punkt = (ok) => `<span class="punkt" style="background:${ok ? "var(--success-color,#43a047)" : "var(--disabled-color,#888)"}">${ok ? "✓" : "–"}</span>`;
    box.innerHTML = `
      <div class="gruppe"><div class="gtitel">ARES</div>
        ${reihe("mdi:cog-outline", t.bearbeiten, t.bearbeiten2, "", 'data-reiter="einrichten"')}
        ${reihe("mdi:devices", t.geraete, "", "", 'data-geh="/config/devices/dashboard?historyBack=1&domain=ares_smart_home"')}
        ${pid ? reihe("mdi:robot-outline", t.pause, pst === "on" ? t.aktiv : t.pausiert, punkt(pst === "on"), `data-schalt="${pid}"`) : ""}
        ${fid ? reihe("mdi:beach", t.ferien, fst === "on" ? t.an : t.aus, punkt(fst === "on"), `data-schalt="${fid}"`) : ""}
      </div>
      <input class="such" placeholder="${t.suchen}" value="${esc(this.such)}">
      <div class="sort">${t.sortieren}${["name", "temp", "status"].map((k) => `<button class="chip ${this.sort === k ? "on" : ""}" data-sort="${k}">${t[k]}</button>`).join("")}</div>
      <div class="gruppe"><div class="gtitel">${t.raeume} · ${t.regelt}</div>
        ${regler.length ? regler.map((s) => {
          const a = s.attributes, an = a.hvac_action === "heating";
          return reihe(a.fenster ? "mdi:window-open-variant" : "mdi:radiator", a.friendly_name, `${t.soll} ${F(a.temperature)}° · ${a.programm || ""} · ${(a.thermostate || []).length || 1} Thermostat(e)`,
            `<div class="rechts"><b>${F(a.current_temperature)}°</b>${a.fenster ? t.fenster : an ? t.heizt : t.erreicht}</div>`, `data-mehr="${s.entity_id}"`);
        }).join("") : `<div class="leer">${t.keine}</div>`}
      </div>
      ${rs.length ? `<div class="gruppe"><div class="gtitel">${t.raeume} · ${t.beobachtet}</div>${rs.filter((s) => !regler.some((r) => r.attributes.friendly_name.endsWith(s.attributes.friendly_name?.replace(/^ARES Smart Home /, "")))).map((s) =>
          reihe("mdi:thermometer", (s.attributes.friendly_name || "").replace(/^ARES Smart Home (Raum )?/, ""), "", `<div class="rechts"><b>${esc(s.state)}</b></div>`, `data-mehr="${s.entity_id}"`)).join("")}</div>` : ""}`;
    const r = this.shadowRoot;
    r.querySelectorAll("[data-geh]").forEach((el) => el.onclick = () => { history.pushState(null, "", el.dataset.geh); window.dispatchEvent(new CustomEvent("location-changed")); });
    r.querySelectorAll("[data-reiter]").forEach((el) => el.onclick = () => { this.reiter = el.dataset.reiter; history.replaceState(null, "", "#" + this.reiter); this.render(); });
    r.querySelectorAll("[data-schalt]").forEach((el) => el.onclick = () => h.callService("switch", "toggle", { entity_id: el.dataset.schalt }));
    r.querySelectorAll("[data-mehr]").forEach((el) => el.onclick = () => this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: el.dataset.mehr }, bubbles: true, composed: true })));
    r.querySelectorAll("[data-sort]").forEach((el) => el.onclick = () => { this.sort = el.dataset.sort; this._inhalt(); });
    const s = r.querySelector(".such"); s.oninput = () => { this.such = s.value; clearTimeout(this._st); this._st = setTimeout(() => { this._inhalt(); const n = this.shadowRoot.querySelector(".such"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
  }
}
if (!customElements.get("ares-panel")) customElements.define("ares-panel", AresPanel);
})();
