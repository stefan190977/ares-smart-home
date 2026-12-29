/* ARES Raum-Karte – schlanke Heizungskarte für einen ARES-Raum.
 *
 *   type: custom:ares-raum-card
 *   entity: climate.ares_wohnzimmer
 *   name: Wohnzimmer        # optional
 *
 * Zeigt Ist, Soll (−/+), einen Satz zum Wichtigsten, was ARES gerade regelt
 * und wie lange es dauert, und die Knöpfe Auto · Manuell · Boost · Aus.
 * Fenster und Luftfeuchte erscheinen nur, wenn sie wichtig sind.
 */
const EN = (h) => ((h && (h.locale?.language || h.language)) || "de").startsWith("en");
const T = {
  de: { soll: "Soll", heizt: "heizt", warmIn: "warm in ca.", um: "um", warm: "warm", pause: "Pause", aus: "aus", fenster: "Fenster offen – pausiert", vermutet: "gelüftet? – pausiert", boost: "Boost läuft", lueften: "lüften", plus1: "+1 °C braucht ca.", auto: "Auto", manuell: "Manuell", boostK: "Boost", ausK: "Aus", fehlt: "Entität nicht gefunden", naechst: "ab", test: "Testmodus – ARES rechnet nur mit" },
  en: { soll: "Target", heizt: "heating", warmIn: "warm in approx.", um: "at", warm: "warm", pause: "Idle", aus: "off", fenster: "Window open – paused", vermutet: "aired? – paused", boost: "Boost running", lueften: "air out", plus1: "+1 °C takes approx.", auto: "Auto", manuell: "Manual", boostK: "Boost", ausK: "Off", fehlt: "Entity not found", naechst: "from", test: "Test mode – ARES only simulates" },
};
const F = (v, d = 1) => (v == null || isNaN(v) ? "–" : Number(v).toLocaleString("de-AT", { minimumFractionDigits: d, maximumFractionDigits: d }));
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Welches Programm läuft gerade? Rückgabe: Symbol, Name, warum, Farbe
const laeuft = (st, en) => {
  const a = st.attributes, L = (d, e) => (en ? e : d);
  if (st.state === "off") return { i: "⏻", n: L("Aus", "Off"), w: "", f: "#a89c86" };
  if (a.preset_mode === "boost") return { i: "🚀", n: "Boost", w: "", f: "#ffb08a" };
  if (st.state === "heat") return { i: "✋", n: L("Manuell", "Manual"), w: L("kein Programm", "no program"), f: "#a0c8eb" };
  if (a.nur_heute) return { i: "📌", n: L("Nur heute", "Only today"), w: `${L("bis", "until")} ${a.nur_heute.bis}`, f: "#e3c98f" };
  const plan = a.heizplan || {}, p = (plan.programme || []).find((x) => x.id === a.programm_id), tag = new Date().getDay();
  const hand = plan.aktiv && plan.aktiv !== "auto", wann = p && p.wann;
  const w = hand ? L("von Hand gewählt", "chosen by hand") : wann === "urlaub" ? L("alle weg", "everyone away")
    : a.ferien ? L("Ferien", "Holidays") : wann === "frei" ? (tag === 0 || tag === 6 ? L("Wochenende", "Weekend") : L("Feiertag", "Public holiday"))
    : wann === "werktags" ? L("Werktag", "Workday") : "";
  return { i: a.ferien && !hand ? "🏖️" : "📅", n: String(a.programm || "–").trim(), w, f: a.ferien && !hand ? "#8fd3c8" : "#e3c98f" };
};

class AresRaumCard extends HTMLElement {
  setConfig(c) {
    if (!c || !c.entity) throw new Error("entity: climate.ares_… fehlt");
    this._c = c;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
  }
  getCardSize() { return 3; }
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((x) => x.startsWith("climate.ares_"));
    return { entity: e || "climate.ares_wohnzimmer" };
  }
  set hass(h) {
    this._h = h;
    const st = h.states[this._c.entity];
    const sig = st ? JSON.stringify([st.state, st.attributes, st.last_updated]) : "x";
    if (sig === this._sig) return;
    this._sig = sig;
    this._render();
  }
  _dauer(min) {
    if (min == null || isNaN(min)) return "";
    const m = Math.max(1, Math.round(min));
    return m >= 90 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} Min` : `${m} Min`;
  }
  _render() {
    const h = this._h, t = T[EN(h) ? "en" : "de"], st = h.states[this._c.entity];
    if (!st) { this.shadowRoot.innerHTML = `<ha-card style="padding:16px">${t.fehlt}: ${esc(this._c.entity)}</ha-card>`; return; }
    const a = st.attributes;
    const name = this._c.name || (a.friendly_name || "").replace(/^ARES /, "");
    const ist = a.current_temperature, soll = a.soll_wirksam ?? a.temperature, hv = st.state;
    const boost = a.preset_mode === "boost", heizt = a.hvac_action === "heating";
    const fe = a.current_humidity;
    // ein Satz zum Wichtigsten
    let satz, farbe;
    if (a.fenster) { satz = `🪟 ${t.fenster}`; farbe = "#ff8a73"; }
    else if (boost) { satz = `🚀 ${t.boost}`; farbe = "#ffb08a"; }
    else if (hv === "off") { satz = `⏻ ${t.aus}`; farbe = "#8f8676"; }
    else if (heizt) {
      const w = a.warm_in_min;
      satz = `🔥 ${t.heizt}` + (w > 0 ? ` · ${t.warmIn} <b>${this._dauer(w)}</b> · ${t.um} ${new Date(Date.now() + w * 60000).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" })}` : "");
      farbe = "#ffb08a";
    } else if (ist != null && soll != null && ist >= soll) { satz = `✓ ${t.warm}`; farbe = "#9fe0a8"; }
    else if (a.warm_in_min > 0) { satz = `${t.pause} · ${t.warmIn} <b>${this._dauer(a.warm_in_min)}</b>`; farbe = "#9cc4ff"; }
    else { satz = t.pause; farbe = "#9cc4ff"; }
    // wie schnell der Raum warm wird (gelernt)
    const p1 = a.plus_1k_min;
    const zeit = !heizt && hv !== "off" && p1 > 0 ? `<div class="zeit">⏱ ${t.plus1} <b>${this._dauer(p1)}</b></div>` : "";
    // was ARES gerade regelt
    const komma = (x) => String(x || "").replace(/(\d)\.(\d)/g, "$1,$2");
    const regel = komma(a.grund);
    const jl = laeuft(st, EN(h)), plan = `${jl.i} ${jl.n}`;
    const bis = hv === "auto" && !boost ? (a.nur_heute ? jl.w : a.naechster_wechsel ? `${EN(h) ? "until" : "bis"} ${a.naechster_wechsel}` : "") : "";
    const knopf = (k, txt, on) => `<button class="m${on ? " on" : ""}" data-m="${k}">${txt}</button>`;
    const hinweise = [
      a.fenster ? `<span class="chip rot">🪟</span>` : "",
      fe != null && fe > 65 ? `<span class="chip gelb">💧 ${Math.round(fe)} %<span class="lt"> · ${t.lueften}</span></span>` : "",
    ].join("");
    this.shadowRoot.innerHTML = `<style>
      :host{display:block;height:100%}
      ha-card{container-type:inline-size;overflow:hidden;height:100%;box-sizing:border-box;display:flex;flex-direction:column;padding:14px 16px;border-radius:18px;background:var(--ares-card-bg,rgba(26,23,30,.92));border:1px solid ${a.fenster ? "#6a3a2e" : "rgba(227,201,143,.25)"};color:#f3ecdf;font-family:Inter,system-ui,sans-serif}
      .kopf{display:flex;justify-content:space-between;align-items:center;gap:8px}
      .name{font-weight:700;font-size:16px;cursor:pointer;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .chip{font-size:12px;font-weight:600;padding:2px 8px;border-radius:7px;white-space:nowrap}.rot{background:#3a2414;color:#ffb08a}.gelb{background:#2e2614;color:#f2c46a}
      .werte{display:flex;align-items:center;gap:8px;margin:6px 0 2px;flex-wrap:nowrap}
      .ist{font-size:clamp(26px,15cqw,40px);font-weight:700;line-height:1;margin-right:auto}
      .sg{display:flex;align-items:center;gap:6px;white-space:nowrap}.mu{color:#8f8676;font-size:13px}
      .pm{width:28px;height:28px;border-radius:8px;border:1px solid #3a3228;background:none;color:#e3c98f;font-size:16px;cursor:pointer;padding:0}
      .soll{font-size:18px;font-weight:700;min-width:52px;text-align:center}
      .satz{font-size:13.5px;margin-top:4px}
      .regel{font-size:12px;color:#e3c98f;margin-top:8px;padding:6px 9px;border-radius:9px;background:rgba(0,0,0,.25);line-height:1.45}
      .plan{display:flex;flex-wrap:wrap;height:1.45em;overflow:hidden;justify-content:space-between;column-gap:8px;font-weight:600}.plan span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.plan i{font-style:normal;font-weight:400;color:#a89c86;white-space:nowrap}
      @container (max-width:250px){.sg .mu,.chip .lt{display:none}.sg{gap:4px}.pm{width:24px;height:24px}.m{font-size:11.5px}}
      .zeit{font-size:12px;color:#c9bfae;margin-top:3px}
      .knoepfe{display:flex;gap:6px;margin-top:auto;padding-top:10px}
      .m{flex:1;border:1px solid #3a3228;border-radius:10px;padding:7px 0;font-size:12.5px;background:none;color:#f3ecdf;cursor:pointer}
      .m.on{background:#e3c98f;color:#1a1408;border-color:#e3c98f;font-weight:700}
    </style>
    <ha-card>
      <div class="kopf"><span class="name" data-nav title="In ARES öffnen">${esc(name)}</span><span>${hinweise}</span></div>
      <div class="werte"><span class="ist">${F(ist)}°</span><span class="sg"><span class="mu">${t.soll}</span>
        <button class="pm" data-t="-0.5">−</button><span class="soll">${F(soll)}°</span><button class="pm" data-t="0.5">+</button></span></div>
      <div class="satz" style="color:${farbe}">${satz}</div>
      ${zeit}
      ${regel || plan ? `<div class="regel">${regel ? `<div>🤖 ARES · ${esc(regel)}</div>` : ""}${plan ? `<div class="plan" style="color:${jl.f}"><span>${esc(plan)}</span><i>${esc(bis)}</i></div>` : ""}</div>` : ""}
      ${a.testmodus ? `<div class="mu" style="margin-top:4px">🧪 ${t.test}</div>` : ""}
      <div class="knoepfe">${knopf("auto", t.auto, hv === "auto" && !boost)}${knopf("heat", t.manuell, hv === "heat" && !boost)}${knopf("boost", t.boostK, boost)}${knopf("off", t.ausK, hv === "off")}</div>
    </ha-card>`;
    const r = this.shadowRoot, e = this._c.entity;
    r.querySelectorAll("[data-t]").forEach((b) => b.onclick = (ev) => {
      ev.stopPropagation();
      const v = Math.max(5, Math.min(30, (+a.temperature || 20) + +b.dataset.t));
      h.callService("climate", "set_temperature", { entity_id: e, temperature: v });
    });
    r.querySelectorAll("[data-m]").forEach((b) => b.onclick = (ev) => {
      ev.stopPropagation();
      const k = b.dataset.m;
      if (k === "boost") h.callService("climate", "set_preset_mode", { entity_id: e, preset_mode: boost ? "none" : "boost" });
      else { if (boost) h.callService("climate", "set_preset_mode", { entity_id: e, preset_mode: "none" }); h.callService("climate", "set_hvac_mode", { entity_id: e, hvac_mode: k }); }
    });
    const n = r.querySelector("[data-nav]");
    if (n) n.onclick = () => { history.pushState(null, "", "/ares#raeume"); window.dispatchEvent(new CustomEvent("location-changed")); };
  }
}
if (!customElements.get("ares-raum-card")) customElements.define("ares-raum-card", AresRaumCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "ares-raum-card"))
  window.customCards.push({ type: "ares-raum-card", name: "ARES Raum-Karte", description: "Schlanke Heizungskarte für einen ARES-Raum", preview: true });
