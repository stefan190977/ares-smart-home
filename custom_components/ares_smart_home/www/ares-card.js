/* ARES Smart Home – Karte
 * Eine Karte für alles: Status, Vorschläge (mit Freigabe), Räume, Holz, Licht & Anwesenheit, Anlagen-Schema.
 * Keine weiteren HACS-Karten nötig.
 */
const ARES_VERSION = "0.2.0";
const E = (id) => `sensor.ares_smart_home_${id}`;

const CSS = `
:host{--a:#e3c98f;--tx:#f3e3bd;--mu:#cdb98e;--ok:#5fcf7a;--rot:#e0675a;--bg1:rgba(34,26,16,.82);--bg2:rgba(10,8,6,.9);--rand:rgba(232,204,140,.6);display:block}
:host([stil=ha]){--a:var(--primary-color);--tx:var(--primary-text-color);--mu:var(--secondary-text-color);--bg1:var(--card-background-color);--bg2:var(--card-background-color);--rand:var(--divider-color)}
ha-card{background:linear-gradient(150deg,var(--bg1),var(--bg2));border:1.5px solid var(--rand);border-radius:18px;color:var(--tx);padding:14px 16px;font-family:Inter,"Segoe UI",Roboto,sans-serif;overflow:hidden;box-sizing:border-box;height:100%}
.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
.box{background:rgba(0,0,0,.22);border:1px solid rgba(203,178,124,.22);border-radius:14px;padding:12px 14px;min-width:0}
.cap{font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:var(--mu);font-weight:700;margin:0 0 10px;display:flex;justify-content:space-between;align-items:center;gap:8px}
.row{display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:4px 0;border-top:1px solid rgba(203,178,124,.12);align-items:center}
.row:first-of-type{border-top:none}
.mu{color:var(--mu)} .gr{color:var(--ok)} .rt{color:var(--rot)} .b{font-weight:700}
.big{font-size:30px;font-weight:300;line-height:1}
.chip{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;font-size:12.5px;font-weight:700;background:rgba(12,10,8,.78);border:1px solid var(--rand)}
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
.head .n{font-family:Lora,Georgia,serif;font-size:24px;letter-spacing:.18em}
.leer{font-size:13px;color:var(--mu)}
svg text{font-family:Inter,"Segoe UI",Roboto,sans-serif}
@keyframes rot{to{transform:rotate(360deg)}}
.r1{transform-origin:50px 50px;animation:rot 40s linear infinite}.r2{transform-origin:50px 50px;animation:rot 18s linear infinite reverse}
@keyframes fl{from{stroke-dashoffset:26}to{stroke-dashoffset:0}}.fl{animation:fl 1s linear infinite}.fl.off{animation:none;opacity:.25}
@keyframes pr{to{transform:rotate(360deg)}}.pr{animation:pr 1.1s linear infinite;transform-box:fill-box;transform-origin:center}.pr.off{animation:none}
@keyframes fk{from{transform:scaleY(.86)}to{transform:scaleY(1.12)}}.fk{animation:fk .5s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:50% 100%}
@keyframes gl{from{opacity:.55}to{opacity:1}}.gl{animation:gl 2.2s ease-in-out infinite alternate}
`;

const fmt = (v, d = 1) => (v === null || v === undefined || isNaN(v)) ? "–" : Number(v).toLocaleString("de-AT", { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const minTxt = (m) => m === null || m === undefined ? "schafft es nicht" : m === 0 ? "warm" : m > 180 ? `über ${Math.round(m / 60)} h` : `${m} min`;

class AresCard extends HTMLElement {
  static getConfigForm() {
    return {
      schema: [
        { name: "ansicht", selector: { select: { mode: "dropdown", options: [
          { value: "alles", label: "Alles" }, { value: "vorschlaege", label: "Vorschläge" },
          { value: "raeume", label: "Räume" }, { value: "holz", label: "Holz-Assistent" },
          { value: "licht", label: "Licht & Anwesenheit" }, { value: "anlage", label: "Heizungsanlage (Schema)" },
        ] } } },
        { name: "titel", selector: { text: {} } },
        { name: "stil", selector: { select: { mode: "dropdown", options: [
          { value: "champagner", label: "Champagner (dunkel, gold)" }, { value: "ha", label: "Home-Assistant-Design" }] } } },
        { name: "anlage", selector: { object: {} } },
      ],
      computeLabel: (s) => ({ ansicht: "Ansicht", titel: "Titel", stil: "Stil", anlage: "Anlage-Bausteine (nur für Schema)" }[s.name]),
    };
  }

  static getStubConfig() { return { ansicht: "alles" }; }

  setConfig(config) {
    this._cfg = { ansicht: "alles", stil: "champagner", ...config };
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card><div id="c"></div></ha-card>`;
      this.shadowRoot.addEventListener("click", (e) => this._click(e));
    }
    this.setAttribute("stil", this._cfg.stil);
    this._last = null;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const ids = [E("status"), E("vorschlaege"), E("holz"), E("anwesenheit")];
    const sig = Object.keys(hass.states).filter((k) => k.startsWith("sensor.ares_smart_home_") || (this._cfg?.ansicht === "anlage"))
      .map((k) => hass.states[k]?.last_updated).join("|") + ids.length;
    if (sig === this._last) return;
    this._last = sig;
    this._render();
  }

  getCardSize() { return this._cfg?.ansicht === "alles" ? 12 : 5; }

  _s(id) { return this._hass?.states[id]; }

  _click(e) {
    const b = e.target.closest("button[data-a]");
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
    const v = this._cfg.ansicht;
    const teile = {
      vorschlaege: () => this._vorschlaege(), raeume: () => this._raeume(), holz: () => this._holz(),
      licht: () => this._licht(), anlage: () => this._anlage(),
    };
    if (v !== "alles") { c.innerHTML = (this._cfg.titel ? `<div class="cap">${esc(this._cfg.titel)}</div>` : "") + (teile[v] ? teile[v]() : ""); return; }
    const boxen = [this._vorschlaege(), this._raeume(), this._s(E("holz")) ? this._holz() : "", this._s(E("anwesenheit")) ? this._licht() : ""].filter(Boolean);
    c.innerHTML = this._kopf(st) + `<div class="grid">${boxen.map((b) => `<div class="box">${b}</div>`).join("")}</div>`;
  }

  _kopf(st) {
    const a = st.attributes || {};
    const n = a.offene_vorschlaege || 0;
    return `<div class="head"><svg viewBox="0 0 100 100" width="62" height="62">
      <g class="r1"><circle cx="50" cy="50" r="46" fill="none" stroke="#e3c98f" stroke-opacity=".35" stroke-dasharray="3 7"/><circle cx="96" cy="50" r="2" fill="#e3c98f"/></g>
      <g class="r2"><circle cx="50" cy="50" r="36" fill="none" stroke="#e3c98f" stroke-width="2.2" stroke-dasharray="60 16 12 16 26 16" stroke-linecap="round"/></g>
      <circle cx="50" cy="50" r="15" fill="rgba(227,201,143,.16)" stroke="#e3c98f"/><circle cx="50" cy="50" r="3" fill="#fff"/></svg>
      <div style="flex:1;min-width:0"><div class="n">${esc(this._cfg.titel || "ARES")}</div>
      <div class="mu" style="font-size:12.5px">${n ? `<span class="rt b">${n} Vorschl${n === 1 ? "ag wartet" : "äge warten"} auf dich</span>` : "lernt dein Zuhause kennen"} · ${a.lernschritte || 0} Lernschritte · ${a.raeume || 0} Räume · ${a.licht_regeln || 0} Licht-Regeln</div></div></div>`;
  }

  _vorschlaege() {
    const s = this._s(E("vorschlaege"));
    const a = s?.attributes || {};
    const offen = a.offen || [];
    let h = `<div class="cap"><span>Wartet auf Freigabe (${offen.length})</span>${offen.length > 1 ? `<button data-a="alle" class="ok">Alle freigeben</button>` : ""}</div>`;
    if (!offen.length) h += `<div class="leer">Gerade nichts offen – ARES fragt, sobald es etwas gelernt hat.</div>`;
    for (const v of offen) {
      h += `<div class="vs"><div class="t">${esc(v.titel)}</div><div class="x">${esc(v.text)}</div>
        ${(v.details || []).map((d) => `<div class="d">• ${esc(d)}</div>`).join("")}
        <div class="d">seit ${esc(v.erstellt)}</div>
        <div class="k"><button class="ok" data-a="ok" data-id="${esc(v.id)}">✓ Freigeben</button><button class="no" data-a="no" data-id="${esc(v.id)}">✕ Ablehnen</button></div></div>`;
    }
    const ver = a.verlauf || [];
    if (ver.length) h += `<div class="cap" style="margin-top:10px">Zuletzt entschieden</div>` + ver.slice(0, 5).map((x) =>
      `<div class="row"><span class="mu">${esc(x.wann)} ${esc(x.titel)}</span><span class="${x.ergebnis === "freigegeben" ? "gr" : "rt"}">${esc(x.ergebnis)}</span></div>`).join("");
    return h;
  }

  _raeume() {
    const rs = Object.keys(this._hass.states).filter((k) => k.startsWith(E("raum_"))).map((k) => this._hass.states[k]);
    let h = `<div class="cap">Räume</div>`;
    if (!rs.length) return h + `<div class="leer">Noch keine Räume – unter „Konfigurieren“ hinzufügen.</div>`;
    for (const s of rs) {
      const a = s.attributes;
      const ventil = a.ventil;
      h += `<div class="row" style="display:block"><div style="display:flex;justify-content:space-between;gap:8px">
        <span class="b">${esc(a.name)}${a.fenster ? ` <span class="rt">· Fenster offen</span>` : ""}</span>
        <span><span class="b" style="font-size:15px">${fmt(a.ist)}°</span> <span class="mu">/ ${fmt(a.soll)}°</span></span></div>
        <div style="display:flex;justify-content:space-between;font-size:12px" class="mu"><span>${a.trend_k_h != null ? (a.trend_k_h >= 0 ? "↑ " : "↓ ") + fmt(Math.abs(a.trend_k_h)) + " K/h · " : ""}${a.ist == null || a.soll == null ? "noch keine Daten" : s.state === "0" ? "warm" : "warm in " + minTxt(a.warm_in_min)}</span>
        <span>${a.lernschritte || 0} Lernschritte</span></div>
        ${ventil != null ? `<div class="bar"><i style="width:${Math.max(0, Math.min(100, ventil))}%"></i></div>` : ""}</div>`;
    }
    return h;
  }

  _holz() {
    const s = this._s(E("holz"));
    if (!s) return `<div class="leer">Kein Holzkessel eingerichtet.</div>`;
    const a = s.attributes;
    const rot = ["nachlegen", "bald"].includes(s.state);
    const rest = a.restzeit_min != null ? (a.restzeit_min >= 60 ? `${Math.floor(a.restzeit_min / 60)} h ${String(a.restzeit_min % 60).padStart(2, "0")} min` : `${a.restzeit_min} min`) : null;
    let h = `<div class="cap"><span>Holz-Assistent</span><button data-a="info" data-id="${E("holz")}">Details</button></div>
      <div class="${rot ? "rt" : ""}" style="font-size:22px;font-weight:700;margin-bottom:8px">${esc(a.text || s.state)}${rest ? ` · noch ${rest}` : ""}</div>
      <div style="display:flex;gap:24px;margin-bottom:8px"><div><div class="mu" style="font-size:12px">Kessel</div><div class="big">${fmt(a.kessel, 0)}°</div></div>
      <div><div class="mu" style="font-size:12px">Vorlauf</div><div class="big">${fmt(a.vorlauf, 0)}°</div></div></div>
      <div class="row"><span class="mu">Nachlegen bei</span><span>Kessel ${fmt(a.k_grenze, 0)}° / Vorlauf ${fmt(a.v_grenze, 0)}°</span></div>
      <div class="row"><span class="mu">Eine Ladung reicht</span><span>${a.brenndauer_h != null ? fmt(a.brenndauer_h) + " h" : "wird gelernt"}</span></div>
      <div class="row"><span class="mu">Nachlegevorgänge erkannt</span><span>${a.nachlegen_gesamt || 0}</span></div>`;
    for (const n of (a.letzte_nachlegen || []).slice(0, 3)) h += `<div class="row"><span class="mu">Nachgelegt ${esc(n.zeit)}</span><span>Kessel ${fmt(n.kessel, 0)}° · Vorlauf ${fmt(n.vorlauf, 0)}°</span></div>`;
    return h;
  }

  _licht() {
    const an = this._s(E("anwesenheit"));
    const vs = this._s(E("vorschlaege"))?.attributes || {};
    let h = `<div class="cap">Wer ist zu Hause</div>`;
    const p = an?.attributes?.personen || {};
    if (!Object.keys(p).length) h += `<div class="leer">Keine Personen eingerichtet.</div>`;
    h += `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">` + Object.values(p).map((x) =>
      `<span class="chip"><span class="dot ${x.zu_hause ? "" : "off"}"></span>${esc(x.name)}</span>`).join("") + `</div>`;
    for (const x of Object.values(p)) {
      h += `<div class="row"><span class="b">${esc(x.name)}</span><span class="mu">kommt heim: werktags ${esc(x.heim_werktags)} · frei ${esc(x.heim_frei)}</span></div>`;
      if (x.erstes_licht) h += `<div class="row"><span class="mu">&nbsp;&nbsp;Schaltet zuerst ein</span><span>${esc(x.erstes_licht)}</span></div>`;
    }
    const ra = vs.regeln_ankunft || [], rz = vs.regeln_zeit || [];
    h += `<div class="cap" style="margin-top:10px">Licht-Regeln (freigegeben)</div>`;
    if (!ra.length && !rz.length) h += `<div class="leer">Noch keine – ARES beobachtet, welche Lichter ihr beim Heimkommen und zu festen Zeiten einschaltet.</div>`;
    const nm = (id) => this._s(id)?.attributes?.friendly_name || id;
    for (const r of ra) h += `<div class="row"><span>Wenn ${esc(nm(r.person))} heimkommt → ${esc(nm(r.licht))}</span><button class="no" data-a="weg" data-art="ankunft" data-k="${esc(r.schluessel)}">✕</button></div>`;
    for (const r of rz) h += `<div class="row"><span>${esc(nm(r.licht))} ${r.art === "frei" ? "frei" : "werktags"} ${esc(r.uhrzeit)} (wenn dunkel)</span><button class="no" data-a="weg" data-art="zeit" data-k="${esc(r.schluessel)}">✕</button></div>`;
    return h;
  }

  /* --------------------------------------------------------------- Anlagen-Schema (Baukasten)
   * anlage:
   *   - typ: holzkessel | gastherme | waermepumpe | laddomat | pumpe | puffer | heizkoerper | fussboden | warmwasser
   *     name: "Holzkessel"            (optional)
   *     temperatur: sensor.xyz        (optional, Hauptwert)
   *     laeuft: binary_sensor/switch  (optional – an = Flamme/Pumpe läuft; sonst aus Temperatur geschätzt)
   */
  _anlage() {
    const teile = this._cfg.anlage || [{ typ: "holzkessel" }, { typ: "laddomat" }, { typ: "pumpe" }, { typ: "heizkoerper" }, { typ: "warmwasser" }];
    const n = teile.length;
    const W = 1000, H = 420, step = W / n;
    const val = (e) => { const s = e && this._s(e); const f = s ? parseFloat(s.state) : NaN; return isNaN(f) ? null : f; };
    const QUELLEN = ["holzkessel", "gastherme", "waermepumpe"];
    const eigen = (t) => { if (t.laeuft) { const s = this._s(t.laeuft); return s ? ["on", "heat", "heating", "true"].includes(s.state) : false; } const v = val(t.temperatur); return v === null ? null : v > 40; };
    const any = teile.some((t) => QUELLEN.includes(t.typ) && eigen(t) === true);
    const on = (t) => { const e = eigen(t); if (e !== null) return e; return QUELLEN.includes(t.typ) ? false : any; };
    let defs = `<defs>
      <linearGradient id="st" x1="0" x2="1"><stop offset="0" stop-color="#3b3631"/><stop offset=".38" stop-color="#ece6da"/><stop offset="1" stop-color="#25221e"/></linearGradient>
      <linearGradient id="an" x1="0" x2="1"><stop offset="0" stop-color="#15171a"/><stop offset=".3" stop-color="#5a6068"/><stop offset="1" stop-color="#0e0f11"/></linearGradient>
      <linearGradient id="wh" x1="0" x2="1"><stop offset="0" stop-color="#8a857d"/><stop offset=".4" stop-color="#fff"/><stop offset="1" stop-color="#6d685f"/></linearGradient>
      <linearGradient id="sr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff3d1f"/><stop offset=".5" stop-color="#f2b347"/><stop offset="1" stop-color="#1f56ad"/></linearGradient>
      <radialGradient id="fi" cx=".5" cy=".85" r=".9"><stop offset="0" stop-color="#fff6c8"/><stop offset=".3" stop-color="#ffc04a"/><stop offset=".6" stop-color="#ef5a1e"/><stop offset="1" stop-color="#1a0602"/></radialGradient>
      <radialGradient id="gw" r=".5"><stop offset="0" stop-color="#ff6a3a" stop-opacity=".5"/><stop offset="1" stop-color="#ff6a3a" stop-opacity="0"/></radialGradient>
      <filter id="ds"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-opacity=".6"/></filter></defs>`;
    const pipe = (y, col, light, flow) => `<path d="M${step / 2} ${y} H${W - step / 2}" stroke="#2a2724" stroke-width="22" fill="none"/>
      <path d="M${step / 2} ${y} H${W - step / 2}" stroke="${col}" stroke-width="10" fill="none"/>
      <path d="M${step / 2} ${y} H${W - step / 2}" stroke="${light}" stroke-width="3" stroke-dasharray="10 16" fill="none" class="fl ${flow ? "" : "off"}"/>`;
    let body = pipe(120, "#c8381c", "#ffd8b8", any) + pipe(330, "#1f5bb0", "#d6eaff", any);
    teile.forEach((t, i) => {
      const x = step * i + step / 2;
      const v = val(t.temperatur);
      const lauf = on(t);
      const name = esc(t.name || { holzkessel: "Holzkessel", gastherme: "Gastherme", waermepumpe: "Wärmepumpe", laddomat: "Laddomat", pumpe: "Pumpe", puffer: "Puffer", heizkoerper: "Heizkörper", fussboden: "Fußbodenheizung", warmwasser: "Warmwasser" }[t.typ] || t.typ);
      body += `<path d="M${x} 120 V150 M${x} 300 V330" stroke="#2a2724" stroke-width="12"/>`;
      body += this._baustein(t.typ, x, lauf);
      body += `<text x="${x}" y="388" text-anchor="middle" fill="#cdb98e" font-size="13" font-weight="700" letter-spacing="1.5">${name.toUpperCase()}</text>`;
      if (v !== null) body += `<text x="${x}" y="412" text-anchor="middle" fill="#f3e3bd" font-size="18">${fmt(v)}°</text>`;
    });
    return `<svg viewBox="0 0 ${W} ${H + 10}" width="100%" style="display:block">${defs}${body}</svg>`;
  }

  _baustein(typ, x, an) {
    const L = x - 55, T = 150;
    switch (typ) {
      case "holzkessel": return `<g filter="url(#ds)"><rect x="${L}" y="${T}" width="110" height="150" rx="6" fill="url(#an)"/>
        <rect x="${L + 18}" y="${T + 40}" width="74" height="54" rx="6" fill="url(#fi)" opacity="${an ? 1 : .3}" class="${an ? "gl" : ""}"/>
        ${an ? `<path class="fk" d="M${x - 25} ${T + 92} Q${x - 18} ${T + 60} ${x - 5} ${T + 52} Q${x} ${T + 70} ${x + 8} ${T + 72} Q${x + 14} ${T + 55} ${x + 24} ${T + 50} Q${x + 30} ${T + 75} ${x + 28} ${T + 92}Z" fill="#ffb02e"/>` : ""}
        <rect x="${L + 6}" y="${T + 8}" width="98" height="22" rx="4" fill="#0d0f11"/></g>${an ? `<ellipse cx="${x}" cy="${T + 70}" rx="80" ry="60" fill="url(#gw)"/>` : ""}`;
      case "gastherme": return `<g filter="url(#ds)"><rect x="${L + 15}" y="${T}" width="80" height="120" rx="10" fill="url(#wh)"/>
        <rect x="${L + 28}" y="${T + 18}" width="54" height="24" rx="4" fill="#0d1216"/><text x="${x}" y="${T + 35}" text-anchor="middle" fill="${an ? "#7dffb0" : "#6a7680"}" font-size="11" font-weight="700">${an ? "HEIZT" : "AUS"}</text></g>`;
      case "waermepumpe": return `<g filter="url(#ds)"><rect x="${L}" y="${T + 20}" width="110" height="110" rx="10" fill="url(#wh)"/>
        <circle cx="${x}" cy="${T + 75}" r="36" fill="#2a2e33"/><g class="pr ${an ? "" : "off"}" fill="#cfd6de"><path d="M${x} ${T + 75} L${x} ${T + 45} Q${x + 18} ${T + 55} ${x + 8} ${T + 75}Z"/><path d="M${x} ${T + 75} L${x + 26} ${T + 90} Q${x + 8} ${T + 100} ${x - 4} ${T + 82}Z"/><path d="M${x} ${T + 75} L${x - 26} ${T + 90} Q${x - 24} ${T + 68} ${x - 8} ${T + 70}Z"/></g></g>`;
      case "laddomat": return `<g filter="url(#ds)"><rect x="${L + 10}" y="${T}" width="90" height="150" rx="10" fill="#141416"/>
        ${[0, 1, 2].map((k) => `<circle cx="${L + 30 + k * 25}" cy="${T + 25}" r="10" fill="#f4efe4" stroke="${["#e24b4a", "#ef9f27", "#378add"][k]}" stroke-width="2"/>`).join("")}
        ${this._pumpe(x + 15, T + 85, an)}<text x="${x}" y="${T + 140}" text-anchor="middle" fill="#d2bf94" font-size="9" letter-spacing="2" font-weight="700">LADDOMAT</text></g>`;
      case "pumpe": return `<g filter="url(#ds)"><rect x="${x - 28}" y="${T + 50}" width="56" height="50" rx="8" fill="url(#st)"/>${this._pumpe(x, T + 75, an)}</g>`;
      case "puffer": return `<g filter="url(#ds)"><rect x="${L + 15}" y="${T - 20}" width="80" height="190" rx="36" fill="url(#wh)"/>
        <rect x="${L + 28}" y="${T}" width="54" height="150" rx="24" fill="url(#sr)" opacity=".9"/></g>`;
      case "heizkoerper": return `<g filter="url(#ds)"><rect x="${L + 5}" y="${T + 20}" width="100" height="110" rx="4" fill="#f1ede5"/>
        ${[0, 1, 2, 3, 4, 5, 6].map((k) => `<rect x="${L + 12 + k * 13}" y="${T + 26}" width="7" height="98" rx="3.5" fill="#000" opacity=".09"/>`).join("")}
        ${an ? `<g class="gl"><rect x="${L + 5}" y="${T + 20}" width="100" height="110" rx="4" fill="#ff6a3a" opacity=".25"/></g>` : ""}</g>`;
      case "fussboden": return `<g filter="url(#ds)"><rect x="${L}" y="${T + 90}" width="110" height="40" rx="4" fill="#3a2e22"/>
        <path d="M${L + 8} ${T + 100} H${L + 102} V${T + 110} H${L + 8} V${T + 120} H${L + 102}" stroke="${an ? "#ff8a5a" : "#6a645c"}" stroke-width="4" fill="none" class="${an ? "gl" : ""}"/></g>`;
      case "warmwasser": return `<g filter="url(#ds)"><rect x="${L + 20}" y="${T - 20}" width="70" height="190" rx="12" fill="url(#wh)"/>
        <rect x="${L + 32}" y="${T + 10}" width="46" height="130" rx="18" fill="url(#sr)" opacity=".85"/></g>`;
      default: return `<rect x="${L}" y="${T}" width="110" height="150" rx="10" fill="#2a2119" stroke="#e3c98f"/>`;
    }
  }

  _pumpe(x, y, an) {
    return `<circle cx="${x}" cy="${y}" r="18" fill="#1d2024"/><circle cx="${x}" cy="${y}" r="14" fill="none" stroke="${an ? "#5fcf7a" : "#5a5048"}" stroke-width="2"/>
      <g class="pr ${an ? "" : "off"}" fill="#cfd6de"><path d="M${x} ${y} L${x} ${y - 11} Q${x + 7} ${y - 7} ${x + 4} ${y}Z"/><path d="M${x} ${y} L${x + 10} ${y + 6} Q${x + 3} ${y + 10} ${x - 2} ${y + 4}Z"/><path d="M${x} ${y} L${x - 10} ${y + 6} Q${x - 9} ${y - 2} ${x - 3} ${y - 2}Z"/></g>`;
  }
}

if (!customElements.get("ares-card")) {
  customElements.define("ares-card", AresCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "ares-card", name: "ARES Smart Home", description: "Was ARES lernt – mit Freigabe, Räumen, Holz, Licht und Anlagen-Schema", preview: true });
  console.info(`%c ARES-Karte ${ARES_VERSION} `, "background:#e3c98f;color:#1a140e;font-weight:700");
}
