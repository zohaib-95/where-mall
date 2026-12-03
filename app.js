/* Where Mall — interface : écrans, carte interactive, navigation */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (s, o = {}) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");

  /* ---------- État ---------- */
  const DEFAULT = { lang: "fr", screen: "home", mall: "forum", stops: [], q: "", time: 60, budget: 100, maxStores: 4, visit: 10,
    needs: [], none: true, contrast: false, size: 0, voice: false, vibrate: false, start: { type: "entry" }, end: "none", navStep: 0, mapFloor: null,
    acc: { first: "", email: "", age: 1 }, me: null, meSrc: null, mq: "", car: null, exp: [], navStart: null, items: {} };
  let S = { ...DEFAULT };
  try { S = { ...DEFAULT, ...JSON.parse(localStorage.getItem("whereMall2") || "{}") }; } catch (e) {}
  if (!WM_I18N[S.lang]) S.lang = "fr";
  const WESTFIELD = ["forum", "quatre", "lpd"];
  if (!WESTFIELD.includes(S.mall)) S.mall = "forum";
  if (!MALLS[S.mall]) S.mall = "forum";
  let PLAN = null, picking = false, lastSpoken = "";
  const save = () => { try { localStorage.setItem("whereMall2", JSON.stringify(S)); } catch (e) {} };
  const T = () => WM_I18N[S.lang];
  const t = (k, o) => fmt(T()[k] ?? k, o);
  const mall = () => WM.getMall(S.mall);
  const hasPlan = () => mall().floors.length > 0;
  const hasStores = () => mall().stores.length > 0;
  const catLabel = k => CATS[k][S.lang];
  const floorLabel = f => t("floor", { f });

  /* ---------- Icônes ---------- */
  const IC = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>', pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8"/>', access: '<circle cx="12" cy="4.5" r="1.6"/><path d="M5 8.5h14M12 8.5v6M8.5 21l3.5-7 3.5 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    back: '<path d="M15 5l-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="m5 12 5 5 9-10"/>', up: '<path d="m6 15 6-6 6 6"/>',
    vol: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9a4 4 0 0 1 0 6"/>', contrast: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16a8 8 0 0 0 0-16z" fill="currentColor"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', euro: '<path d="M17 6.5A6 6 0 1 0 17 17.5M5 10h8M5 14h8"/>', bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>', tl: '<path d="M9 14 4 9l5-5"/><path d="M4 9h9a6 6 0 0 1 6 6v5"/>', tr: '<path d="m15 14 5-5-5-5"/><path d="M20 9h-9a6 6 0 0 0-6 6v5"/>',
    car: '<path d="M5 16V11l2-5h10l2 5v5"/><path d="M3 16h18v3H3z"/><circle cx="7.5" cy="16" r="1.5"/><circle cx="16.5" cy="16" r="1.5"/>', bike: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9l3 7M14 6h3"/>', bus: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M8 21v-3M16 21v-3"/><circle cx="8.5" cy="14.5" r="1"/><circle cx="15.5" cy="14.5" r="1"/>',
    walk: '<circle cx="13" cy="4" r="1.6"/><path d="M10 21l2-6 3 3v3M9 12l2-4 4 2 2 3M11 8l-3 3"/>', globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 2.5 14.5 0 17M12 3.5c-2.5 2.5-2.5 14.5 0 17"/>'
  };
  const TABS = ["account", "geo", "mall", "needs", "plan", "nav"], TAB_IC = ["user", "target", "pin", "search", "route", "map"];
  const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;

  /* ---------- Synthèse vocale / vibrations ---------- */
  const voiceOn = () => !!S.voice;
  function speak(text, force) {
    if (!force && !voiceOn()) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = { fr: "fr-FR", en: "en-GB", es: "es-ES" }[S.lang]; speechSynthesis.speak(u); lastSpoken = text; } catch (e) {}
  }
  function buzz() { if (S.vibrate || S.needs.includes("deaf")) try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch (e) {} }

  /* ---------- Squelette ---------- */
  function applyBody() {
    document.body.classList.toggle("contrast", !!S.contrast);
    document.body.classList.toggle("large", S.size === 1);
    document.body.classList.toggle("xlarge", S.size === 2);
    document.documentElement.lang = S.lang;
  }
  function topbar() {
    const idx = { account: 0, geo: 1, mall: 2, needs: 3, plan: 4, nav: 5 }[S.screen];
    const ini = (S.acc.first || "?").trim().charAt(0).toUpperCase() || "?";
    return `<header class="top">
      <button class="brand" data-act="home" aria-label="${t("home")}"><img src="logo.png" alt="" onerror="this.onerror=null;this.src='Where%20Mall.png'"><span><b>Where Mall</b><small>${S.screen === "home" ? esc(t("tagline")) : esc(mall().name)}</small></span></button>
      <div class="top-act">
        <label class="pill sel">${ic("globe")}<select data-act="langSel" aria-label="${esc(t("langT"))}">${[["fr", "FR"], ["en", "EN"], ["es", "ES"]].map(([v, l]) => `<option value="${v}" ${S.lang === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <button class="pill ${S.contrast ? "on" : ""}" data-act="contrast" aria-pressed="${!!S.contrast}" aria-label="${t("contrast")}">${ic("contrast")}<span class="hide-s">${t("contrast")}</span></button>
        ${S.acc.first ? `<button class="avatar" data-act="goto" data-to="profile" aria-label="${esc(t("profileT"))}">${esc(ini)}</button>` : ""}
      </div>
    </header>
    ${idx !== undefined ? `<nav class="tabs" aria-label="${esc(T().steps.join(", "))}">${T().steps.map((s, i) => { const to = TABS[i]; const ok = i <= idx || to === "geo" || (i <= 3 && S.acc.first) || (i >= 4 && PLAN && S.stops.length && hasPlan()); return `<button data-act="goto" data-to="${to}" class="${i === idx ? "cur" : i < idx ? "done" : ""}" ${ok ? "" : "disabled"} ${i === idx ? 'aria-current="page"' : ""}>${ic(TAB_IC[i])}<span>${esc(s)}</span></button>`; }).join("")}</nav>` : ""}`;
  }
  function render() {
    applyBody(); save();
    const v = { home: vHome, geo: vGeo, account: vAccount, mall: vMall, needs: vNeeds, plan: vPlan, nav: vNav, profile: vProfile }[S.screen] || vHome;
    if (typeof WM_OSM !== "undefined") WM_OSM.destroy();
    if (typeof WM_STREET !== "undefined") WM_STREET.destroy();
    $("#app").innerHTML = topbar() + `<main class="screen s-${S.screen}">${v()}</main>`;
    if (S.screen === "geo" && S.gpsOn) mountStreet();
    if (S.screen === "nav") { const mm = mapMode(); if (mm === "osm") { mountOsm(); bindDest(); } else if (mm === "street") { mountStreet(); bindDest(); } else mountMap(); announceStep(false); }
    if (S.screen === "needs") bindSearch();
  }
  function go(screen) { S.screen = screen; render(); window.scrollTo(0, 0); const h = $("main h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } }

  /* ---------- Étape 1 : accueil ---------- */
  function vHome() {
    return `<section class="welcome">
      <img class="biglogo" src="logo.png" alt="Logo Where Mall" onerror="this.onerror=null;this.src='Where%20Mall.png'">
      ${S.acc.first ? `<p class="hello">${esc(t("hello", { n: S.acc.first }))}</p>` : ""}
      <h1 class="appname">Where Mall</h1>
      <p class="slogan">${esc(t("slogan"))}</p>
      <p class="func">${esc(t("heroP"))}</p>
      <div class="hero-cta"><button class="btn big" data-act="startFlow">${esc(t("start"))}</button><button class="btn ghost big" data-act="goto" data-to="geo">${ic("compass")} ${esc(t("svOpen"))}</button>${S.stops.length ? `<button class="btn ghost big" data-act="resume">${esc(t("resume"))}</button>` : ""}</div>
    </section>
    <section class="feats">
      <div class="feat">${ic("search")}<p><b>${esc(t("fT1"))}</b>${esc(t("f1"))}</p></div>
      <div class="feat">${ic("route")}<p><b>${esc(t("fT2"))}</b>${esc(t("f2"))}</p></div>
      <div class="feat">${ic("access")}<p><b>${esc(t("fT3"))}</b>${esc(t("f3"))}</p></div>
      <div class="feat">${ic("clock")}<p><b>${esc(t("fT4"))}</b>${esc(t("f4"))}</p></div>
    </section>`;
  }

  /* ---------- Page 2 : localisation ---------- */
  function vGeo() {
    if (!S.gpsOn) return `<section class="geo-page">
      <div class="geo-art" aria-hidden="true"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="92" fill="var(--soft)"/><circle cx="100" cy="100" r="62" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5 7" opacity=".6"/><path d="M100 156s-34-30-34-58a34 34 0 0 1 68 0c0 28-34 58-34 58z" fill="var(--accent)"/><circle cx="100" cy="96" r="13" fill="var(--paper)"/></svg></div>
      <h1>${esc(t("geoT"))}</h1>
      <p class="lead">${esc(t("geoD"))}</p>
      <ul class="why-list"><li>${ic("pin")}${esc(t("geoW1"))}</li><li>${ic("route")}${esc(t("geoW2"))}</li><li>${ic("check")}${esc(t("geoW3"))}</li></ul>
      <div class="geo-cta"><button class="btn big" data-act="gpsOn">${ic("target")} ${esc(t("geoBtn"))}</button><button class="btn ghost big" data-act="goto" data-to="mall">${esc(t("geoSkip"))}</button></div>
      <p class="note tiny">${esc(t("geoPriv"))}</p>
    </section>`;
    return `<section class="street-page">
      <div class="sv-head"><h1>${esc(t("svT"))}</h1><p class="lead">${esc(t("svD"))}</p></div>
      ${streetBlock()}
      <div class="sv-side">
        <h2>${ic("pin")} ${esc(t("svMalls"))}</h2>
        <div id="svmalls" class="sv-list">${svMallRows()}</div>
        ${locMsg === t("locFail") || svGps === "denied" || svGps === "off" ? `<div class="field city"><label for="city">${esc(t("cityPick"))}</label><select id="city" data-act="city"><option value="">—</option>${CITIES.map((c, i) => `<option value="${i}" ${S.cityI === i ? "selected" : ""}>${esc(c[0])}</option>`).join("")}</select></div>` : ""}
        <div class="bar"><button class="btn ghost" data-act="goto" data-to="account">${esc(t("back"))}</button><button class="btn" data-act="goto" data-to="mall">${esc(t("next"))}</button></div>
        <p class="note tiny">${esc(t("geoPriv"))}</p>
        <button class="btn ghost sm" data-act="gpsOff">${ic("x")} ${esc(t("gpsStop"))}</button>
      </div>
    </section>`;
  }

  /* ---------- Carte GPS de la rue (street.js) ---------- */
  let svGps = "wait", svInfo = null, svLastList = 0;
  const svSpeed = () => S.needs.includes("wheel") ? 1.0 : (S.needs.includes("senior") || S.needs.includes("walk")) ? 0.9 : 1.3;
  const SVM = { foot: ["walk", "modeFoot", "svWalk"], bike: ["bike", "modeBike", "svBikeT"], car: ["car", "modeCar", "svCarT"] };
  const svMode = () => SVM[S.svMode] ? S.svMode : "foot";
  const svMin = km_ => Math.max(1, Math.round(km_ * 1000 / ({ foot: svSpeed(), bike: 4.2, car: 7 }[svMode()]) / 60));
  const indoorOk = id => WESTFIELD.includes(id);
  const svTarget = () => { const id = S.screen === "nav" ? S.mall : S.svTarget; return id && MALLS[id] ? { id, name: MALLS[id].name, lat: MALLS[id].lat, lon: MALLS[id].lon } : null; };
  function svMallRows() {
    const tg = svTarget();
    let ids = Object.keys(MALLS).sort((a, b) => S.me ? km(S.me, MALLS[a]) - km(S.me, MALLS[b]) : indoorOk(b) - indoorOk(a));
    ids = [...new Set([...WESTFIELD, ...ids.slice(0, 6), ...(tg ? [tg.id] : [])])].sort((a, b) => S.me ? km(S.me, MALLS[a]) - km(S.me, MALLS[b]) : indoorOk(b) - indoorOk(a));
    return ids.map(id => { const m = MALLS[id], d = S.me ? km(S.me, m) : null, on = tg && tg.id === id, max = { foot: 8, bike: 30, car: 900 }[svMode()];
      return `<div class="sv-row ${on ? "sel" : ""}"><span class="mall-ic">${ic("pin")}</span><span class="mall-t"><b>${esc(m.name)}</b><small>${esc(m.city)}${d != null ? " · " + t("kmAway", { d: d < 10 ? d.toFixed(1) : Math.round(d) }) : ""}${d != null && d < max ? " · " + t(SVM[svMode()][2], { n: svMin(d) }) : ""}</small><span class="tag ${indoorOk(id) ? "ok" : ""}">${esc(t(indoorOk(id) ? "svIndoorYes" : "svIndoorNo"))}</span></span>
        <button class="btn sm ${on ? "ghost" : ""}" data-act="${on ? "svStop" : "svGo"}" data-id="${id}" aria-pressed="${!!on}">${on ? esc(t("svStop")) : ic(SVM[svMode()][0]) + " " + esc(t("svGo"))}</button></div>`; }).join("");
  }
  function streetBlock() {
    return `<div class="sv-modes" role="radiogroup" aria-label="${esc(t("svModeT"))}">${Object.keys(SVM).map(m => `<button role="radio" aria-checked="${svMode() === m}" class="${svMode() === m ? "on" : ""}" data-act="svMode" data-m="${m}">${ic(SVM[m][0])} ${esc(t(SVM[m][1]))}</button>`).join("")}<button data-act="svTransit">${ic("bus")} ${esc(t("modeTransit"))} ↗</button></div>
    <div class="sv-wrap">
      <div id="sv" class="sv-map" role="region" aria-label="${esc(t("svMap"))}"><div class="sv-loading">${ic("globe")}<p>${esc(t("svLoading"))}</p></div></div>
      <div id="svtop" class="sv-top" aria-live="polite" hidden></div>
      <div class="sv-ctl">
        <button class="icb" data-act="svRecenter" aria-label="${esc(t("svRecenter"))}" title="${esc(t("svRecenter"))}">${ic("target")}</button>
        <button class="icb sv-3d" data-act="sv3d" aria-label="${esc(t("sv3d"))}" title="${esc(t("sv3d"))}"><b id="sv3dl">${S.sv2d ? "2D" : "3D"}</b></button>
        <button class="icb" data-act="svCompass" aria-label="${esc(t("svCompass"))}" title="${esc(t("svCompass"))}">${ic("compass")}</button>
      </div>
      <div id="svbot" class="sv-bot" role="status"><p class="sv-gps">${esc(t("svGpsWait"))}</p></div>
    </div>
    <p class="note tiny">${esc(t("svNote"))}</p>`;
  }
  const KIND_IC = { left: "tl", "slight left": "tl", "sharp left": "tl", right: "tr", "slight right": "tr", "sharp right": "tr", uturn: "back", arrive: "pin" };
  function svPaint(i) {
    svInfo = i; svGps = i.gps;
    const top = $("#svtop"), bot = $("#svbot"); if (!top || !bot) return;
    const rc = $("[data-act=svRecenter]"); if (rc) rc.classList.toggle("on", !i.follow);
    const l3 = $("#sv3dl"); if (l3) l3.textContent = i.is3d ? "3D" : "2D";
    const cp = $("[data-act=svCompass]"); if (cp) cp.classList.toggle("on", !!i.compass);
    if (i.arrived && i.target) {
      top.hidden = false; top.className = "sv-top done";
      top.innerHTML = `<span class="sv-turn">${ic("check")}</span><div><p class="big">${esc(t("svArrived", { m: i.target.name }))}</p>${indoorOk(i.target.id) ? `<button class="btn sm" data-act="svIndoor">${esc(t("svIndoor"))}</button>` : `<small>${esc(t("svNoIndoor"))}</small>`}</div>`;
    } else if (i.route) {
      top.hidden = false; top.className = "sv-top";
      top.innerHTML = `<span class="sv-turn">${ic(KIND_IC[i.route.kind] || "up")}</span><div><p class="big">${esc(i.route.text)}</p>${i.route.straight ? `<small>${esc(t("svStraight"))}</small>` : ""}</div>`;
    } else if (i.routing) { top.hidden = false; top.className = "sv-top"; top.innerHTML = `<span class="sv-turn">${ic("route")}</span><div><p class="big">${esc(t("svRouting"))}</p></div>`; }
    else top.hidden = true;
    const gpsTxt = i.gps === "ok" ? t("svGpsOk", { m: i.me && i.me.acc ? Math.round(i.me.acc) : "?" }) : i.gps === "denied" ? t("svGpsDenied") : i.gps === "off" ? t("svGpsOff") : t("svGpsWait");
    let html = `<p class="sv-gps ${i.gps === "ok" ? "ok" : i.gps === "wait" ? "" : "warn"}"><i></i>${esc(i.sim ? t("svSimOn") : gpsTxt)}</p>`;
    if (i.route && !i.arrived) {
      const min = Math.max(1, Math.round(i.mode !== "foot" && i.route.remS ? i.route.remS / 60 : i.route.rem / svSpeed() / 60));
      html += `<div class="sv-eta"><b>${esc(min >= 60 ? Math.floor(min / 60) + " h " + String(min % 60).padStart(2, "0") : min + " min")}</b><span>${esc(i.route.remTxt)} · ${esc(i.target.name)}</span></div>`;
      html += `<div class="sv-acts"><button class="btn sm ${i.sim ? "ghost" : ""}" data-act="${i.sim ? "svSimStop" : "svSim"}">${ic(i.sim ? "x" : SVM[i.mode] ? SVM[i.mode][0] : "walk")} ${esc(i.sim ? t("svSimStop") : t("svSim"))}</button>${S.screen === "geo" ? `<button class="btn sm ghost" data-act="svStop">${esc(t("svStop"))}</button>` : ""}</div>`;
    } else if (!i.target && i.ready) html += `<p class="sv-hint">${esc(t("svPick"))}</p>`;
    if (i.far && i.target && !i.arrived) html += `<p class="sv-hint">${esc(t("svFar"))} <a class="link" href="https://www.google.com/maps/dir/?api=1&amp;destination=${i.target.lat},${i.target.lon}&amp;travelmode=transit" target="_blank" rel="noopener">${esc(t("svTransit"))} ↗</a></p>`;
    bot.innerHTML = html;
  }
  function mountStreet() {
    const el = $("#sv"); if (!el || typeof WM_STREET === "undefined") return;
    WM_STREET.mount(el, {
      lang: S.lang, me: S.me, mode: svMode(), center: S.me || { lat: MALLS[S.mall].lat, lon: MALLS[S.mall].lon }, is3d: !S.sv2d, target: svTarget(),
      malls: (S.screen === "nav" ? WESTFIELD : Object.keys(MALLS)).map(id => ({ id, name: MALLS[id].name, lat: MALLS[id].lat, lon: MALLS[id].lon, lite: !indoorOk(id) })),
      speak: txt => speak(txt), buzz,
      onInfo: svPaint,
      onPos: (lat, lon) => { S.me = { lat, lon }; S.meSrc = "gps"; locMsg = "";
        if (Date.now() - svLastList > 8000) { svLastList = Date.now(); save(); const r = $("#svmalls"); if (r) r.innerHTML = svMallRows(); } },
      onPick: id => svGo(id),
      onArrive: () => buzz(),
      onError: kind => { const m = $("#sv"); if (m) m.innerHTML = `<div class="osm-fail">${ic("globe")}<p>${esc(t(kind === "webgl" ? "svFailGl" : "svFail"))}</p>${svTarget() ? `<a class="btn sm" href="https://www.google.com/maps/dir/?api=1&amp;destination=${svTarget().lat},${svTarget().lon}&amp;travelmode=walking" target="_blank" rel="noopener">${esc(t("svGmaps"))} ↗</a>` : ""}</div>`; }
    });
  }
  function svGo(id) {
    if (S.screen === "nav") { if (id !== S.mall) return; }
    else { S.svTarget = id; if (!S.stops.length && indoorOk(id)) setMall(id); }
    save(); WM_STREET.setTarget(svTarget());
    const r = $("#svmalls"); if (r) r.innerHTML = svMallRows();
  }

  function miniMap() {
    return `<svg viewBox="0 0 320 220"><rect x="6" y="6" width="308" height="208" rx="26" fill="#3A2A82"/>
      <path d="M40 110H280M90 40V180M230 40V180" stroke="#4B3A99" stroke-width="22" stroke-linecap="round"/>
      ${[[30, 50], [110, 50], [30, 140], [110, 140], [170, 50], [250, 50], [170, 140], [250, 140]].map(([x, y], i) => `<rect x="${x}" y="${y}" width="46" height="34" rx="8" fill="${i === 6 ? "#B9A3F7" : "#FBFAFE"}" opacity="${i === 6 ? 1 : .9}"/>`).join("")}
      <path class="route" d="M40 110H230V150H216" fill="none" stroke="#B9A3F7" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="40" cy="110" r="9" fill="#FBFAFE"/><circle cx="40" cy="110" r="4" fill="#6D3FD8"/></svg>`;
  }

  /* ---------- Étape 1 : compte ---------- */
  let accErr = {};
  const LANGS = [["fr", "Français"], ["en", "English"], ["es", "Español"], ["de", "Deutsch"], ["ar", "العربية"], ["ja", "日本語"]];
  function prefsBlock() {
    return `<div class="field"><span class="lbl">${esc(t("size"))}</span><div class="seg" role="group" aria-label="${esc(t("size"))}">${T().sizes.map((z, i) => `<button type="button" data-act="size" data-i="${i}" aria-pressed="${S.size === i}">${esc(z)}</button>`).join("")}</div></div>
      <div class="toggles">${["voice", "vibrate", "contrast"].map(k => `<label class="tog"><span>${esc(t(k))}</span><input type="checkbox" class="sw" data-act="disp" data-k="${k}" ${S[k] ? "checked" : ""}></label>`).join("")}</div>`;
  }
  function needsBlock() {
    return `<div class="opts"><label class="opt"><input type="checkbox" data-act="none" ${S.none ? "checked" : ""}><span><b>${esc(t("none"))}</b><small>${esc(t("noneD"))}</small></span></label>
      ${["wheel", "blind", "deaf", "senior", "walk"].map(k => `<label class="opt"><input type="checkbox" data-act="need" data-k="${k}" ${S.needs.includes(k) ? "checked" : ""}><span><b>${esc(t(k))}</b><small>${esc(t(k + "D"))}</small></span></label>`).join("")}</div>`;
  }
  function accFields() {
    return `<div class="field"><label for="first">${esc(t("first"))}</label><input id="first" autocomplete="given-name" value="${esc(S.acc.first)}" aria-describedby="eFirst" aria-invalid="${!!accErr.first}"><p class="err" id="eFirst" role="alert">${esc(accErr.first || "")}</p></div>
      <div class="field"><label for="email">${esc(t("email"))} <small>(${esc(t("emailOpt"))})</small></label><input id="email" type="email" autocomplete="email" value="${esc(S.acc.email)}" aria-describedby="eEmail" aria-invalid="${!!accErr.email}"><p class="err" id="eEmail" role="alert">${esc(accErr.email || "")}</p></div>
      <div class="field"><label for="age">${esc(t("age"))}</label><select id="age" data-act="age">${T().ages.map((a, i) => `<option value="${i}" ${S.acc.age === i ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></div>`;
  }
  function vAccount() {
    return `<h1>${esc(t("accT"))}</h1><p class="lead">${esc(t("accD"))}</p>
    <form id="accForm" class="cols" novalidate>
      <div class="col-main">
        <section class="panel"><h2>${ic("globe")} ${esc(t("langT"))}</h2><div class="langs" role="radiogroup" aria-label="${esc(t("langT"))}">${LANGS.map(([c, n]) => { const ok = !!WM_I18N[c]; return `<button type="button" role="radio" class="langb ${S.lang === c ? "on" : ""}" aria-checked="${S.lang === c}" ${ok ? `data-act="setLang" data-l="${c}"` : "disabled"}><b>${c.toUpperCase()}</b><span>${esc(n)}${ok ? "" : `<small>${esc(t("soon"))}</small>`}</span></button>`; }).join("")}</div></section>
        <section class="panel"><h2>${ic("pin")} ${esc(t("accT"))}</h2>${accFields()}<p class="note tiny">${esc(t("localNote"))}</p></section>
      </div>
      <aside class="col-side"><section class="panel"><h2>${ic("access")} ${esc(t("s4"))}</h2>${needsBlock()}<p class="sub">${esc(t("display"))}</p>${prefsBlock()}</section></aside>
    </form>
    <div class="bar sticky"><button class="btn ghost" data-act="home">${esc(t("back"))}</button><button class="btn" type="submit" form="accForm">${esc(t("next"))}</button></div>`;
  }
  function readAcc() { const f = $("#first"), e = $("#email"); if (f) S.acc.first = f.value.trim(); if (e) S.acc.email = e.value.trim(); }
  function validAcc() {
    readAcc(); accErr = {};
    if (!S.acc.first) accErr.first = t("errFirst");
    if (S.acc.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(S.acc.email)) accErr.email = t("errEmail");
    return !accErr.first && !accErr.email;
  }

  /* ---------- Étape 2 : centre ---------- */
  let locMsg = "";
  const km = (a, m) => { const r = x => x * Math.PI / 180, dl = r(m.lat - a.lat), dn = r(m.lon - a.lon); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(m.lat)) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  function storesByLevel(id) {
    const m = WM.getMall(id); const groups = {};
    m.stores.forEach(s => { const k = s.known ? String(s.f) : "?"; (groups[k] = groups[k] || []).push(s); });
    const keys = Object.keys(groups).sort((a, b) => a === "?" ? 1 : b === "?" ? -1 : b - a);
    return keys.map(k => `<div class="lvl"><h3>${k === "?" ? esc(t("lvlNA")) : floorLabel(k)} <small>(${groups[k].length})</small></h3><ul>${groups[k].sort((a, b) => a.name.localeCompare(b.name, "fr")).map(s => `<li><span class="mini" style="--c:${CATS[s.cat].color}"></span><b>${esc(s.name)}</b><small>${esc(catLabel(s.cat))}${s.zone ? " · Zone " + esc(s.zone) : ""}</small></li>`).join("")}</ul></div>`).join("");
  }
  function mallRows() {
    const q = WM.norm(S.mq);
    const ids = WESTFIELD.filter(id => !q || WM.norm(MALLS[id].name + " " + MALLS[id].city + " " + MALLS[id].stores.map(s => s[0]).join(" ")).includes(q));
    ids.sort((a, b) => S.me ? km(S.me, MALLS[a]) - km(S.me, MALLS[b]) : (MALLS[b].stores.length > 0) - (MALLS[a].stores.length > 0));
    return ids.map(id => { const m = MALLS[id]; const d = S.me ? km(S.me, m) : null; const real = m.stores.length > 0;
      return `<article class="mallbox ${S.mall === id ? "sel" : ""}"><button class="mallc ${S.mall === id ? "sel" : ""}" data-act="pickMall" data-id="${id}" aria-pressed="${S.mall === id}">
        <span class="mall-ic">${ic("pin")}</span><span class="mall-t"><b>${esc(m.name)}</b><small>${esc(m.city)} · ${t("nStores", { n: m.stores.length })} · ${m.floors.length} ${esc(t("levels"))}${d != null ? " · " + t("kmAway", { d: d < 10 ? d.toFixed(1) : Math.round(d) }) : ""}</small></span><span class="tick">${S.mall === id ? ic("check") : ""}</span></button>
        <details ${S.mall === id ? "open" : ""}><summary>${esc(t("allStores", { n: m.stores.length }))}</summary><div class="lvls">${storesByLevel(id)}</div></details></article>`; }).join("") || `<p class="empty">${esc(t("noRes"))}</p>`;
  }
  function vMall() {
    return `<h1>${esc(t("mallT"))}</h1><p class="lead">${esc(t("mallD"))}</p>
      <div class="mall-tools"><label class="sbar small mq">${ic("search")}<input id="mq" value="${esc(S.mq)}" placeholder="${esc(t("mallSearch"))}" aria-label="${esc(t("mallSearch"))}"></label>
      <button class="btn ghost" data-act="locate">${ic("target")} ${esc(t("near"))}</button></div>
      ${locMsg ? `<p class="note" role="status">${esc(locMsg)}</p>` : ""}
      <div class="malls" id="mrows">${mallRows()}</div>
      <div class="bar sticky"><button class="btn ghost" data-act="goto" data-to="geo">${esc(t("back"))}</button><button class="btn" data-act="goto" data-to="needs">${esc(t("next"))}</button></div>`;
  }
  function setMall(id) { if (S.mall !== id) { S.mall = id; S.stops = []; S.start = { type: "entry" }; S.items = {}; S.exp = []; S.mapFloor = null; PLAN = null; } }
  function locate() {
    locMsg = t("locating"); render();
    const fail = () => { locMsg = t("locFail"); render(); };
    try {
      if (!navigator.geolocation) return fail();
      navigator.geolocation.getCurrentPosition(p => {
        S.me = { lat: p.coords.latitude, lon: p.coords.longitude }; S.meSrc = "gps";
        const best = WESTFIELD.slice().sort((a, b) => km(S.me, MALLS[a]) - km(S.me, MALLS[b]))[0];
        setMall(best); locMsg = t("locOk", { m: MALLS[best].name, d: km(S.me, MALLS[best]).toFixed(1) }); render();
      }, fail, { timeout: 8000, maximumAge: 600000 });
    } catch (e) { fail(); }
  }

  /* ---------- Étape 3 : besoins ---------- */
  const POPULAR = { fr: ["Nike Air Max", "Pantalon", "Parfum", "iPhone", "Toilettes", "Restaurant", "Pharmacie", "Console"], en: ["Nike Air Max", "Trousers", "Perfume", "iPhone", "Toilets", "Food court", "Pharmacy", "Console"], es: ["Nike Air Max", "Pantalón", "Perfume", "iPhone", "Aseos", "Restaurante", "Farmacia", "Consola"] };
  const hasStop = st => S.stops.some(x => x.type === st.type && (x.name || x.kind) === (st.name || st.kind));
  function stopLabel(st) { return st.type === "store" ? st.name : SERVICES[st.kind][S.lang]; }
  function results() {
    const r = WM.search(mall(), S.q, S.lang);
    if (!S.q.trim()) return "";
    const why = w => w.map(x => { const [k, v] = x.split(":"); return k === "brand" ? t("whyBrand", { b: BRANDS[v].label }) : k === "tag" ? t("whyTag", { w: v }) : t("whyCat", { c: catLabel(v) }); }).join(" · ");
    let h = "";
    r.services.forEach(k => { const st = { type: "svc", kind: k }; if (k === "lift") return; h += `<div class="res svc"><span class="dot">${esc(SERVICES[k].glyph)}</span><span class="res-t"><b>${esc(SERVICES[k][S.lang])}</b><small>${t("svcFound")}</small></span><button class="btn sm ${hasStop(st) ? "ghost" : ""}" data-act="toggleStop" data-type="svc" data-k="${k}">${hasStop(st) ? ic("check") + " " + t("added") : t("addSvc")}</button></div>`; });
    if (r.brands.length) h += `<p class="note">${esc(t("brandNote"))}</p>`;
    if (r.stores.length) h += `<p class="count">${t("nRes", { n: r.stores.length })}</p>` + r.stores.slice(0, 24).map(({ s, why: w }) => { const st = { type: "store", name: s.name }; return `<div class="res"><span class="dot" style="--c:${CATS[s.cat].color}">${esc(s.name[0])}</span><span class="res-t"><b>${esc(s.name)}</b><small>${esc(catLabel(s.cat))} · ${s.known ? floorLabel(s.f) + " · Zone " + esc(s.zone) : esc(t("lvlNA"))}</small>${w.length ? `<small class="why">${esc(why(w))}</small>` : ""}${s.known ? "" : `<small>${esc(t("askInfo"))}</small>`}</span>${s.known ? `<button class="btn sm ${hasStop(st) ? "ghost" : ""}" data-act="toggleStop" data-type="store" data-k="${esc(s.name)}" aria-pressed="${hasStop(st)}">${hasStop(st) ? ic("check") + " " + t("added") : t("add")}</button>` : ""}</div>`; }).join("");
    if (!r.stores.length && !r.services.length) h += `<p class="empty">${esc(t("noRes"))}</p>`;
    return h;
  }
  function vNeeds() {
    const m = mall();
    if (!hasStores()) return `<h1>${esc(t("needsT"))}</h1><p class="note warn">${esc(m.name)} : ${esc(t("noShopsYet"))}</p><div class="bar"><button class="btn" data-act="goto" data-to="mall">${esc(t("back"))}</button></div>`;
    const needKeys = ["wheel", "blind", "deaf", "senior", "walk"];
    return `<h1>${esc(t("needsT"))}</h1>
    ${hasPlan() ? "" : `<p class="note warn">${esc(t("noPlanYet"))}</p>`}
    <div class="cols">
    <div class="col-main">
      <section class="panel"><h2>${ic("search")} ${esc(t("s1"))}</h2>
        <form class="sbar" id="sform" role="search"><input id="q" autocomplete="off" value="${esc(S.q)}" placeholder="${esc(t("searchPh"))}" aria-label="${esc(t("searchPh"))}" aria-autocomplete="list" aria-controls="sugg"><button class="btn" type="submit">${esc(t("searchBtn"))}</button><ul id="sugg" class="sugg" role="listbox" hidden></ul></form>
        <p class="sub">${esc(t("popular"))}</p><div class="chips">${POPULAR[S.lang].map(p => `<button class="chip" data-act="quick" data-q="${esc(p)}">${esc(p)}</button>`).join("")}</div>
        <div id="results" aria-live="polite">${results()}</div>
      </section>
      ${hasPlan() ? `<section class="panel"><h2>${ic("pin")} ${esc(t("s2"))}</h2><div class="chips">${["wc", "food", "atm", "info"].map(k => { const st = { type: "svc", kind: k }; return `<button class="chip ${hasStop(st) ? "on" : ""}" aria-pressed="${hasStop(st)}" data-act="toggleStop" data-type="svc" data-k="${k}">${hasStop(st) ? ic("check") : ic("plus")} ${esc(SERVICES[k][S.lang])}</button>`; }).join("")}</div></section>` : ""}
      <section class="panel"><h2>${ic("access")} ${esc(t("s4"))}</h2>
        <div class="opts">
          <label class="opt"><input type="checkbox" data-act="none" ${S.none ? "checked" : ""}><span><b>${esc(t("none"))}</b><small>${esc(t("noneD"))}</small></span></label>
          ${needKeys.map(k => `<label class="opt"><input type="checkbox" data-act="need" data-k="${k}" ${S.needs.includes(k) ? "checked" : ""}><span><b>${esc(t(k))}</b><small>${esc(t(k + "D"))}</small></span></label>`).join("")}
        </div>
        <p class="sub">${esc(t("display"))}</p>
        ${prefsBlock()}
      </section>
    </div>
    <aside class="col-side">
      <section class="panel"><h2>${ic("bag")} ${t("myStops", { n: S.stops.length })}</h2>
        ${S.stops.length ? `<p class="sub">${esc(t("prioHint"))}</p><ol class="stops">${S.stops.map((st, i) => `<li><span class="st-n">${i + 1}</span><span class="st-t"><b>${esc(stopLabel(st))}</b>${st.type === "store" ? `<small>${floorLabel(m.stores.find(s => s.name === st.name)?.f)}</small><label class="spend">${esc(t("spend"))} <input type="number" min="0" step="1" inputmode="numeric" value="${Number(st.spend) || 0}" data-act="spend" data-i="${i}" aria-label="${esc(t("spend"))} ${esc(st.name)}"> €</label>` : `<small>${esc(t("s2"))}</small>`}</span>
          <span class="st-a">${i > 0 ? `<button class="icb" data-act="up" data-i="${i}" aria-label="${esc(t("up"))}">${ic("up")}</button>` : ""}<button class="icb" data-act="rm" data-i="${i}" aria-label="${esc(t("remove"))} ${esc(stopLabel(st))}">${ic("x")}</button></span></li>`).join("")}</ol>` : `<p class="empty">${esc(t("noStops"))}</p>`}
      </section>
      <section class="panel"><h2>${ic("clock")} ${esc(t("s3"))}</h2>
        <div class="field"><label for="time">${esc(t("time"))}</label><div class="range"><input id="time" type="range" min="15" max="240" step="5" value="${S.time}" data-act="num" data-k="time"><b id="timeV">${S.time} ${t("min")}</b></div></div>
        <div class="grid2">
          <div class="field"><label for="budget">${esc(t("budget"))} (€)</label><input id="budget" type="number" min="0" step="5" inputmode="numeric" value="${S.budget}" data-act="num" data-k="budget"></div>
          <div class="field"><label for="maxStores">${esc(t("maxStores"))}</label><input id="maxStores" type="number" min="1" max="10" value="${S.maxStores}" data-act="num" data-k="maxStores"></div>
          <div class="field"><label for="visit">${esc(t("visit"))}</label><input id="visit" type="number" min="0" max="120" value="${S.visit}" data-act="num" data-k="visit"></div>
        </div>
      </section>
      ${hasPlan() ? `<section class="panel"><h2>${ic("route")} ${esc(t("s5"))}</h2>
        <div class="field"><label for="from">${esc(t("from"))}</label><select id="from" data-act="from">${startOptions()}</select></div>
        <div class="field"><label for="to">${esc(t("to"))}</label><select id="to" data-act="to">${[["none", "endNone"], ["entry", "endEntry"], ["parking", "endParking"]].map(([v, k]) => `<option value="${v}" ${S.end === v ? "selected" : ""}>${esc(t(k))}</option>`).join("")}</select></div>
      </section>` : ""}
    </aside>
    </div>
    <div class="bar sticky"><button class="btn ghost" data-act="goto" data-to="mall">${esc(t("back"))}</button><button class="btn" data-act="generate" ${S.stops.length && hasPlan() ? "" : "disabled"}>${ic("route")} ${esc(t("generate"))}</button></div>
    ${S.stops.length ? "" : `<p class="note center">${esc(t("needOne"))}</p>`}`;
  }
  function startOptions() {
    const m = mall(); if (!hasPlan()) return "";
    const opts = [["entry", t("entry") + " · " + floorLabel(m.entry)], ["parking", SERVICES.parking[S.lang] + " · " + floorLabel(m.parking)]];
    m.floors.forEach(f => CONNECTORS.filter(c => c.kind === "lift").forEach(c => opts.push([`node:${WM.nid(f, c.x, c.y)}`, `${c[S.lang]} · ${floorLabel(f)}`])));
    const cur = S.start.type === "node" ? `node:${S.start.id}` : S.start.type;
    if (S.start.type === "node" && !opts.some(o => o[0] === cur)) opts.push([cur, t("pickedOnMap")]);
    return opts.map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(l)}</option>`).join("");
  }
  function startLabel() {
    const m = mall();
    if (S.start.type === "entry") return t("entry");
    if (S.start.type === "parking") return SERVICES.parking[S.lang];
    if (S.start.from === "here") return t("myPos");
    const n = m.graph.nodes[S.start.id]; const c = n && CONNECTORS.find(c => c.x === n.x && c.y === n.y && c.kind === "lift");
    return c ? c[S.lang] : t("pickedOnMap");
  }
  let suggIdx = -1;
  function bindSearch() {
    const q = $("#q"), list = $("#sugg"); if (!q) return;
    const show = () => {
      const items = WM.suggest(mall(), q.value, S.lang); suggIdx = -1;
      if (!items.length || document.activeElement !== q) { list.hidden = true; return; }
      list.innerHTML = items.map((it, i) => `<li role="option" id="sg${i}" data-v="${esc(it.value)}"><span class="sg-k">${esc({ store: "Magasin", brand: "Marque", product: "Produit", cat: "Catégorie", svc: "Service" }[it.type] && ({ fr: { store: "Magasin", brand: "Marque", product: "Produit", cat: "Catégorie", svc: "Service" }, en: { store: "Shop", brand: "Brand", product: "Product", cat: "Category", svc: "Service" }, es: { store: "Tienda", brand: "Marca", product: "Producto", cat: "Categoría", svc: "Servicio" } }[S.lang])[it.type])}</span>${esc(it.label)}</li>`).join("");
      list.hidden = false;
    };
    q.addEventListener("input", () => { S.q = q.value; $("#results").innerHTML = results(); show(); save(); });
    q.addEventListener("focus", show);
    q.addEventListener("blur", () => setTimeout(() => { list.hidden = true; }, 150));
    q.addEventListener("keydown", e => {
      const li = [...list.querySelectorAll("li")]; if (list.hidden || !li.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); suggIdx = (suggIdx + (e.key === "ArrowDown" ? 1 : -1) + li.length) % li.length; li.forEach((x, i) => x.classList.toggle("act", i === suggIdx)); q.setAttribute("aria-activedescendant", "sg" + suggIdx); }
      if (e.key === "Enter" && suggIdx >= 0) { e.preventDefault(); pickSugg(li[suggIdx].dataset.v); }
      if (e.key === "Escape") list.hidden = true;
    });
    list.addEventListener("mousedown", e => { const li = e.target.closest("li"); if (li) { e.preventDefault(); pickSugg(li.dataset.v); } });
    $("#sform").addEventListener("submit", e => { e.preventDefault(); S.q = q.value; list.hidden = true; $("#results").innerHTML = results(); save(); });
    function pickSugg(v) { q.value = v; S.q = v; list.hidden = true; $("#results").innerHTML = results(); save(); }
  }

  /* ---------- Étape 4 : génération ---------- */
  function compute() {
    PLAN = WM.plan({ mallId: S.mall, needs: S.needs, stops: S.stops, time: S.time, budget: S.budget, maxStores: S.maxStores, visit: S.visit, start: S.start, end: S.end, lang: S.lang, startLabel: startLabel() });
    return PLAN;
  }
  function accRules() {
    const keys = S.needs.length ? S.needs : ["none"];
    return keys.map(k => T().accRule[k]).join(" ");
  }
  function vPlan() {
    if (!PLAN) compute();
    const p = PLAN, m = mall();
    const bar = (v, max) => `<div class="meter ${v > max ? "over" : ""}"><i style="width:${Math.min(100, max ? v / max * 100 : 0)}%"></i></div>`;
    return `<h1>${esc(t("planT"))}</h1>
    <div class="kpis">
      <div class="kpi">${ic("clock")}<span>${esc(t("tTime"))}</span><b>${p.totalMin} ${t("min")}</b><small>${t("ofMax", { v: S.time + " " + t("min") })} · ${t("walkOnly", { m: p.walkMin })}</small>${bar(p.totalMin, S.time)}</div>
      <div class="kpi">${ic("euro")}<span>${esc(t("tBudget"))}</span><b>${p.spend} €</b><small>${t("ofMax", { v: S.budget + " €" })}</small>${bar(p.spend, S.budget)}</div>
      <div class="kpi">${ic("bag")}<span>${esc(t("tStores"))}</span><b>${p.storesN}</b><small>${t("ofMax", { v: S.maxStores })}</small>${bar(p.storesN, S.maxStores)}</div>
      <div class="kpi">${ic("walk")}<span>${esc(t("tDist"))}</span><b>${p.meters} m</b><small>${p.ordered.length} ${{ fr: "arrêt(s)", en: "stop(s)", es: "parada(s)" }[S.lang]}</small></div>
    </div>
    <p class="note ${p.over ? "warn" : "ok"}">${p.over ? esc(t("overStill", { r: T().reason[p.over] })) : esc(t("fits"))} ${esc(accRules())}</p>
    <div class="cols">
      <section class="panel col-main"><ol class="timeline">
        <li class="tl-start"><span class="tl-dot">${ic("pin")}</span><span><b>${esc(startLabel())}</b><small>${floorLabel(m.graph.nodes[p.startId].f)}</small></span></li>
        ${p.legs.map((L, i) => { const st = L.stop; const isStore = st.type === "store"; const s = isStore ? m.stores.find(x => x.name === st.name) : null;
          const f = m.graph.nodes[isStore ? "S" + s.i : (st.loc || p.endId)]?.f;
          return `<li><span class="tl-walk">${Math.round(L.meters)} m · ${Math.max(1, Math.round(L.time / 60))} ${t("min")}${(L.path || []).some(x => x.via && x.via.kind !== "walk") ? " · " + esc(connUsed(L)) : ""}</span></li>
          <li><span class="tl-dot n">${st.type === "end" ? ic("check") : i + 1}</span><span><b>${esc(st.type === "end" ? t(st.kind === "parking" ? "endParking" : "endEntry") : stopLabel(st))}</b><small>${f !== undefined ? floorLabel(f) : ""}${isStore ? " · Zone " + esc(s.zone) + " · " + S.visit + " " + t("min") + " · " + (Number(st.spend) || 0) + " €" : st.type === "svc" ? " · " + SERVICES[st.kind].minutes + " " + t("min") : ""}</small></span></li>`; }).join("")}
      </ol></section>
      <aside class="col-side">
        ${p.removed.length ? `<section class="panel"><h2>${esc(t("removedT"))}</h2>${p.removed.map(r => `<div class="res"><span class="res-t"><b>${esc(stopLabel(r))}</b><small>${esc(T().reason[r.reason])}</small></span>${r.reason !== "access" ? `<button class="btn sm ghost" data-act="keep" data-type="${r.type}" data-k="${esc(r.name || r.kind)}">${esc(t("keep"))}</button>` : ""}</div>`).join("")}</section>` : ""}
        ${liftsCard()}
        ${itemsCard()}
        <p class="note">${esc(t("demoMap"))}</p>
      </aside>
    </div>
    <div class="bar sticky"><button class="btn ghost" data-act="goto" data-to="needs">${esc(t("edit"))}</button><button class="btn" data-act="startNav" ${p.ordered.length ? "" : "disabled"}>${ic("route")} ${esc(t("seeMap"))}</button></div>`;
  }
  function liftsCard() {
    const m = mall(); if (!m.lifts || !S.needs.some(n => ["wheel", "walk", "senior", "blind"].includes(n))) return "";
    return `<section class="panel"><h2>${ic("access")} ${esc(t("liftsT"))}</h2>${m.lifts.map(l => `<div class="lift"><b>${esc(l[S.lang])}</b><p>${esc(l.d[S.lang])}</p></div>`).join("")}${m.url ? `<a class="link" href="${esc(m.url)}" target="_blank" rel="noopener">${esc(t("official"))} ↗</a>` : ""}</section>`;
  }
  function itemsCard() {
    const stores = PLAN.ordered.filter(s => s.type === "store" && PRODUCT_CATALOG[s.name]);
    if (!stores.length) return "";
    return `<section class="panel"><h2>${ic("bag")} ${esc(t("itemsT"))}</h2><p class="sub" style="font-weight:600">${esc(t("itemsD"))}</p>${stores.map(st => `<div class="items"><b>${esc(st.name)}</b>${PRODUCT_CATALOG[st.name].map((it, i) => { const on = (S.items[st.name] || []).includes(i); return `<label class="item"><input type="checkbox" data-act="item" data-s="${esc(st.name)}" data-i="${i}" ${on ? "checked" : ""}><span>${esc(it[0])}<small>${esc(it[2])}</small></span><b>${it[1].toFixed(2)} €</b></label>`; }).join("")}</div>`).join("")}</section>`;
  }
  function visitCard() {
    const spent = S.exp.reduce((a, e) => a + e.a, 0), left = S.budget - spent;
    const tl = Math.max(0, S.time * 60 - Math.floor((Date.now() - (S.navStart || Date.now())) / 1000));
    const shops = PLAN.ordered.filter(s => s.type === "store");
    return `<section class="panel visit"><h2>${ic("clock")} ${esc(t("visitT"))}</h2>
      <div class="vrow"><div><span>${esc(t("timeLeft"))}</span><b id="tleft">${fmtT(tl)}</b></div><div><span>${esc(t("budgetLeft"))}</span><b class="${left < 0 ? "neg" : ""}">${fmtE(left)} €</b></div></div>
      ${left < 0 ? `<p class="note warn">${esc(t("overBudget", { n: fmtE(-left) }))}</p>` : ""}${tl <= 0 ? `<p class="note warn">${esc(t("timeUp"))}</p>` : ""}
      ${S.exp.length ? `<p class="sub">${esc(t("spentList"))}</p>${S.exp.map((e, i) => `<div class="exp"><span>${esc(e.s)}</span><span class="exp-r"><b>${fmtE(e.a)} €</b><button class="icb sm" data-act="delExp" data-i="${i}" aria-label="${esc(t("remove"))}">${ic("x")}</button></span></div>`).join("")}` : ""}
      <form class="addexp" id="expForm"><div class="field"><label for="es">${esc(t("shopSel"))}</label><select id="es">${(shops.length ? shops : mall().stores.filter(s => s.known)).map(s => `<option>${esc(s.name)}</option>`).join("")}</select></div><div class="field"><label for="ea">${esc(t("amount"))}</label><input id="ea" type="number" min="0.01" step="0.01" inputmode="decimal" required></div><button class="btn sm" type="submit">${esc(t("addExp"))}</button></form>
      ${S.car ? `<div class="car"><span>${esc(t("carSaved", { p: S.car }))}</span>${mall().services.some(x => x.kind === "parking") ? `<button class="btn sm ghost" data-act="goNowSvc" data-k="parking">${esc(t("carGo"))}</button>` : ""}</div>` : ""}
    </section>`;
  }
  const fmtE = n => (Math.round(n * 100) / 100).toLocaleString(S.lang, { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const fmtT = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`; };
  setInterval(() => { const el = $("#tleft"); if (el && S.navStart) el.textContent = fmtT(Math.max(0, S.time * 60 - Math.floor((Date.now() - S.navStart) / 1000))); }, 20000);

  /* ---------- Profil ---------- */
  let profMsg = "", resetSure = false;
  function vProfile() {
    const m = mall();
    return `<h1>${esc(t("profileT"))}</h1>
    <form id="profForm" class="cols" novalidate>
      <div class="col-main">
        <section class="panel"><h2>${ic("pin")} ${esc(T().steps[0])}</h2>${accFields()}<div class="field"><label for="plang">${esc(t("langT"))}</label><select id="plang" data-act="langSel">${[["fr", "Français"], ["en", "English"], ["es", "Español"]].map(([v, l]) => `<option value="${v}" ${S.lang === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
          <button class="btn" type="submit">${esc(t("save"))}</button> ${profMsg ? `<span class="okmsg" role="status">${ic("check")} ${esc(profMsg)}</span>` : ""}</section>
        <section class="panel"><h2>${ic("access")} ${esc(t("s4"))}</h2><div class="opts">
          <label class="opt"><input type="checkbox" data-act="none" ${S.none ? "checked" : ""}><span><b>${esc(t("none"))}</b><small>${esc(t("noneD"))}</small></span></label>
          ${["wheel", "blind", "deaf", "senior", "walk"].map(k => `<label class="opt"><input type="checkbox" data-act="need" data-k="${k}" ${S.needs.includes(k) ? "checked" : ""}><span><b>${esc(t(k))}</b><small>${esc(t(k + "D"))}</small></span></label>`).join("")}</div>
          <p class="sub">${esc(t("display"))}</p>${prefsBlock()}</section>
      </div>
      <aside class="col-side">
        <section class="panel"><h2>${ic("route")} ${esc(t("carT"))}</h2><p class="sub" style="font-weight:600">${esc(S.car ? t("carSaved", { p: S.car }) : t("carNone"))}</p>
          <div class="addexp two"><select id="carSel" aria-label="${esc(t("carT"))}">${["P1 – A", "P1 – B", "P2 – C", "P2 – D", "P3 – E", "P3 – F"].map(z => `<option ${S.car === z ? "selected" : ""}>${z}</option>`).join("")}</select><button class="btn sm" type="button" data-act="saveCar">${esc(t("carSave"))}</button></div></section>
        <section class="panel"><h2>${ic("pin")} ${esc(m.name)}</h2><p class="sub" style="font-weight:600">${esc(m.city)}</p><button class="btn ghost sm" type="button" data-act="goto" data-to="mall">${esc(t("mallT"))}</button>${m.url ? ` <a class="link" href="${esc(m.url)}" target="_blank" rel="noopener">${esc(t("official"))} ↗</a>` : ""}</section>
        <button class="btn ghost" type="button" data-act="resetAll">${esc(resetSure ? t("sure") : t("reset_all"))}</button>
      </aside>
    </form>
    <div class="bar"><button class="btn ghost" data-act="goto" data-to="home">${esc(t("home"))}</button><button class="btn" data-act="goto" data-to="${PLAN && S.stops.length && hasPlan() ? "nav" : "needs"}">${esc(t("next"))}</button></div>`;
  }

  function connUsed(L) { const e = L.path.find(x => x.via && x.via.kind !== "walk"); const c = e && CONNECTORS.find(c => c.id === e.via.conn); return c ? c[S.lang] : ""; }

  /* ---------- Étape 5 : carte et navigation ---------- */
  let VB = { x: 0, y: 0, w: MAP_W, h: MAP_H };
  const mapMode = () => S.mapMode || (S.me && S.meSrc === "gps" && km(S.me, MALLS[S.mall]) > 0.3 ? "street" : "route");
  function vNav() {
    if (!PLAN) compute();
    const steps = PLAN.steps, i = Math.min(S.navStep, steps.length - 1), st = steps[i];
    const finished = S.navStep >= steps.length;
    const remM = steps.slice(i + 1).reduce((a, s) => a + s.meters, 0);
    const remT = Math.max(1, Math.round(remM / PLAN.prof.speed / 60));
    return `<div class="navgrid">
      <section class="mapwrap">
        <form class="sbar small" id="dform" role="search"><input id="dq" autocomplete="off" placeholder="${esc(t("changeDest"))}" aria-label="${esc(t("changeDest"))}"><button class="btn" type="submit">${ic("search")}<span class="hide-s"> ${esc(t("searchBtn"))}</span></button></form>
        <div id="dres" class="dres" hidden></div>
        <div class="modes" role="tablist" aria-label="${esc(t("legend"))}">${[["street", "walk", "modeStreet"], ["route", "route", "modeRoute"], ["osm", "globe", "modeOsm"]].map(([m, i, k]) => `<button role="tab" data-act="mapMode" data-m="${m}" aria-selected="${mapMode() === m}" class="${mapMode() === m ? "on" : ""}">${ic(i)} ${esc(t(k))}</button>`).join("")}</div>
        ${mapMode() === "street" ? streetBlock() : mapMode() === "osm" ? osmBlock() : `
        <div class="floors" role="tablist">${mall().floors.map(f => `<button role="tab" data-act="floor" data-f="${f}" aria-selected="${f === curFloor()}" class="${f === curFloor() ? "on" : ""} ${floorHasRoute(f) ? "has" : ""}">${f}</button>`).join("")}</div>
        <div class="mapbox"><div id="map" class="map ${picking ? "picking" : ""}" aria-label="${esc(t("demoMap"))}"></div>
        <div class="map-ctl"><button class="icb" data-act="zin" aria-label="${esc(t("zoomIn"))}">${ic("plus")}</button><button class="icb" data-act="zout" aria-label="${esc(t("zoomOut"))}">${ic("minus")}</button></div></div>
        <button class="btn sm ${S.planAll ? "" : "ghost"} plan-view" data-act="zreset" aria-pressed="${!!S.planAll}">${ic(S.planAll ? "target" : "globe")} ${esc(t(S.planAll ? "planFollow" : "planAll"))}</button>
        <div id="cont" class="cont"></div>
        ${picking ? `<div class="pickbar" role="status">${esc(t("tapMap"))} <button class="btn sm ghost" data-act="pickCancel">${esc(t("cancel"))}</button></div>` : ""}
        <div class="legend" aria-label="${esc(t("legend"))}"><span><i class="lg-you"></i>${esc(t("lgYou"))}</span><span><i class="lg-stop"></i>${esc(t("lgStop"))}</span><span><i class="lg-rt"></i>${esc(t("lgRoute"))}</span><span><b class="lg-c">A</b>${esc(t("lgLift"))}</span><span><b class="lg-c">E</b>${esc(t("lgEsc"))}</span><span><b class="lg-c">≡</b>${esc(t("lgStairs"))}</span><span><b class="lg-p">WC</b>${esc(SERVICES.wc[S.lang])}</span></div>
        <p class="note tiny">${esc(t("demoMap"))} ${esc(t("noGps"))}</p>`}
      </section>
      <section class="navpanel">
        ${finished ? `<div class="stepcard done"><p class="big">${esc(t("done"))}</p><div class="bar"><button class="btn" data-act="newRoute">${esc(t("newRoute"))}</button></div></div>` : `
        <div class="stepcard ${S.needs.includes("deaf") ? "visual" : ""}" aria-live="assertive">
          <span class="stepn">${t("stepOf", { a: i + 1, b: steps.length })} · ${floorLabel(st.f)}</span>
          <p class="big">${esc(st.text)}</p>
          <small>${t("remaining", { m: Math.round(remM), t: remT })}</small>
          <div class="ctl">
            <button class="btn ghost" data-act="prev" ${i === 0 ? "disabled" : ""}>${esc(t("prev"))}</button>
            <button class="btn ghost" data-act="repeat">${ic("vol")} ${esc(t("repeat"))}</button>
            <button class="btn" data-act="next">${i === steps.length - 1 ? esc(t("finish")) : esc(t("nextStep"))}</button>
          </div>
        </div>`}
        <div class="row-btns">
          <label class="tog inline"><span>${esc(t("voice"))}</span><input type="checkbox" class="sw" data-act="disp" data-k="voice" ${voiceOn() ? "checked" : ""}></label>
          <button class="btn sm ghost" data-act="pickStart">${ic("pin")} ${esc(t("setStart"))}</button>
        </div>
        ${visitCard()}
        <details class="panel" ${window.innerWidth > 900 ? "open" : ""}><summary>${esc(t("allSteps"))} (${steps.length})</summary>
          <ol class="steplist">${steps.map((s, k) => `<li class="${k === i && !finished ? "cur" : k < i || finished ? "past" : ""}"><button data-act="jump" data-i="${k}"><span>${k + 1}</span>${esc(s.text)}<small>${floorLabel(s.f)}</small></button></li>`).join("")}</ol>
        </details>
        <div class="bar"><button class="btn ghost" data-act="goto" data-to="plan">${esc(t("back"))}</button><button class="btn ghost" data-act="goto" data-to="needs">${esc(t("edit"))}</button></div>
      </section>
    </div>`;
  }
  /* ---------- Plan OpenStreetMap ---------- */
  function osmBlock() {
    const m = MALLS[S.mall];
    return `<div class="osmbar" id="osmbar"></div>
      <div id="osm" class="map osm" aria-label="${esc(t("modeOsm"))} · ${esc(m.name)}"></div>
      <div class="osm-actions"><button class="btn sm" data-act="osmMe">${ic("target")} ${esc(t("osmMe"))}</button>
        <a class="link" href="https://www.openstreetmap.org/?mlat=${m.lat}&amp;mlon=${m.lon}#map=19/${m.lat}/${m.lon}" target="_blank" rel="noopener">${esc(t("osmOpen"))} ↗</a>
        <a class="link" href="https://indoorequal.org/#map=19/${m.lat}/${m.lon}" target="_blank" rel="noopener">${esc(t("osmIndoor"))} ↗</a></div>
      <p class="note tiny" id="osminfo" role="status">${esc(t("osmLoading"))}</p>
      <p class="note tiny">${esc(t("osmNote"))}</p>`;
  }
  function mountOsm() {
    const el = $("#osm"); if (!el) return;
    const m = MALLS[S.mall];
    WM_OSM.mount(el, {
      key: S.mall, lat: m.lat, lon: m.lon, norm: WM.norm, t,
      stops: (PLAN ? PLAN.ordered : []).filter(s => s.type === "store").map(s => s.name),
      prefLevel: curStep() ? curStep().f : 0,
      onInfo: info => {
        const bar = $("#osmbar"), inf = $("#osminfo"); if (!bar || !inf) return;
        if (info.loading) { inf.textContent = t("osmLoading"); return; }
        bar.innerHTML = info.levels.length ? `<span class="sub">${esc(t("osmLevels"))}</span>` + info.levels.map(l => `<button data-act="osmLevel" data-l="${l}" class="${l === info.level ? "on" : ""}" aria-pressed="${l === info.level}">${l}</button>`).join("") : "";
        let msg = t("osmFound", { n: info.total });
        if (info.indoorN < 5) msg += " " + t("osmNoIndoor");
        if (info.missing.length) msg += " " + t("osmNoMatch", { s: info.missing.join(", ") });
        if (info.orderShown) msg += " " + t("osmOrder");
        inf.textContent = msg;
      },
      onError: () => {
        WM_OSM.destroy();
        const el2 = $("#osm"); if (el2) el2.innerHTML = `<div class="osm-fail">${ic("globe")}<p>${esc(t("osmFail"))}</p></div>`;
        const inf = $("#osminfo"); if (inf) inf.textContent = "";
      }
    });
  }

  const curStep = () => PLAN && PLAN.steps[Math.min(S.navStep, PLAN.steps.length - 1)];
  const curFloor = () => S.mapFloor ?? (curStep() ? curStep().f : mall().entry);
  const floorHasRoute = f => PLAN && PLAN.legs.some(L => (L.path || []).some(p => mall().graph.nodes[p.id].f === f));

  let vbUser = false;
  /* limites du plan : on ne peut jamais dézoomer au-delà du plan entier, ni zoomer plus de 4× */
  const PB = { x: 4, y: 4, w: MAP_W - 8, h: MAP_H - 8 };
  const mapAsp = () => { const el = $("#map"); const r = el && el.getBoundingClientRect(); return r && r.width ? r.height / r.width : MAP_H / MAP_W; };
  function fitAll() { const asp = mapAsp(); let w = PB.w, h = w * asp; if (h < PB.h) { h = PB.h; w = h / asp; } return { x: PB.x + PB.w / 2 - w / 2, y: PB.y + PB.h / 2 - h / 2, w, h }; }
  function clampVB(v) {
    const asp = mapAsp(), maxW = fitAll().w, minW = Math.max(150, maxW / 4);
    const w = Math.min(maxW, Math.max(minW, v.w)), h = w * asp;
    const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
    let x = cx - w / 2, y = cy - h / 2;
    x = w >= PB.w ? PB.x + PB.w / 2 - w / 2 : Math.max(PB.x, Math.min(PB.x + PB.w - w, x));
    y = h >= PB.h ? PB.y + PB.h / 2 - h / 2 : Math.max(PB.y, Math.min(PB.y + PB.h - h, y));
    return { x, y, w, h };
  }
  /* vue « suivre l'étape » : cadre l'étape en cours avec la précédente et la suivante du même niveau */
  function stepView() {
    const st = curStep(), f = curFloor();
    if (!st || st.f !== f || S.navStep >= PLAN.steps.length) return fitAll();
    const i = PLAN.steps.indexOf(st), pts = [st.at];
    [PLAN.steps[i - 1], PLAN.steps[i + 1]].forEach(o => { if (o && o.f === f) pts.push(o.at); });
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y), asp = mapAsp();
    const bw = Math.max(...xs) - Math.min(...xs) + 260, bh = Math.max(...ys) - Math.min(...ys) + 220;
    const w = Math.max(420, bw, bh / asp);
    return clampVB({ x: (Math.max(...xs) + Math.min(...xs)) / 2 - w / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 - w * asp / 2, w, h: w * asp });
  }
  function fitVB(force) {
    const el = $("#map"); if (!el || !el.getBoundingClientRect().width) return;
    VB = (force || !vbUser) ? (S.planAll ? fitAll() : stepView()) : clampVB(VB);
  }
  function zoomBy(k, cx, cy) {
    const el = $("#map"); if (!el) return; const r = el.getBoundingClientRect();
    const fx = cx == null ? 0.5 : (cx - r.left) / r.width, fy = cy == null ? 0.5 : (cy - r.top) / r.height;
    const px = VB.x + fx * VB.w, py = VB.y + fy * VB.h, asp = mapAsp(), maxW = fitAll().w;
    const w = Math.min(maxW, Math.max(Math.max(150, maxW / 4), VB.w * k)), h = w * asp;
    vbUser = true; VB = clampVB({ x: px - fx * w, y: py - fy * h, w, h }); setVB();
  }
  function mountMap() {
    const el = $("#map"); if (!el) return;
    fitVB(false);
    drawMap();
    let drag = null, pts = new Map(), pinch0 = null, moved = false;
    const toMap = (cx, cy) => { const r = el.getBoundingClientRect(); return { x: VB.x + (cx - r.left) / r.width * VB.w, y: VB.y + (cy - r.top) / r.height * VB.h }; };
    el.addEventListener("pointerdown", e => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false; if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, vb: { ...VB } }; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), w: VB.w }; drag = null; } });
    el.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const r = el.getBoundingClientRect();
      if (pts.size === 2 && pinch0) { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 10) zoomBy(pinch0.w * pinch0.d / d / VB.w, (a.x + b.x) / 2, (a.y + b.y) / 2); moved = true; return; }
      if (drag) { const dx = (e.clientX - drag.x) / r.width * drag.vb.w, dy = (e.clientY - drag.y) / r.height * drag.vb.h; if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) { moved = true; vbUser = true; VB = clampVB({ ...drag.vb, x: drag.vb.x - dx, y: drag.vb.y - dy }); setVB(); } }
    });
    const end = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = null; if (!pts.size) { if (!moved) tap(e); drag = null; } };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", e => { pts.delete(e.pointerId); drag = null; pinch0 = null; });
    el.addEventListener("wheel", e => { e.preventDefault(); zoomBy(e.deltaY > 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); }, { passive: false });
    function tap(e) {
      const p = toMap(e.clientX, e.clientY);
      if (picking) { const id = WM.nearestNode(mall(), curFloor(), p.x, p.y); if (id) { S.start = { type: "node", id, from: "map" }; picking = false; S.navStep = 0; S.mapFloor = null; compute(); render(); } return; }
      const hitEl = document.elementFromPoint(e.clientX, e.clientY);
      const sp = hitEl && hitEl.closest && hitEl.closest("[data-step]");
      if (sp) { S.navStep = +sp.dataset.step; S.mapFloor = null; vbUser = false; render(); announceStep(true); return; }
      const g = hitEl && hitEl.closest && hitEl.closest("[data-store]");
      if (g) openShop(+g.dataset.store);
    }
    el.addEventListener("keydown", e => { const g = e.target.closest("[data-store]"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openShop(+g.dataset.store); } });
    bindDest();
  }
  function setVB() { const s = $("#map svg"); if (s) s.setAttribute("viewBox", `${VB.x} ${VB.y} ${VB.w} ${VB.h}`); layoutLabels(); }
  /* étapes écrites sur le plan : une pastille numérotée par étape, et le texte placé à côté sans chevauchement */
  function stepLabels() {
    if (!PLAN) return "";
    const f = curFloor(), cur = Math.min(S.navStep, PLAN.steps.length - 1), fin = S.navStep >= PLAN.steps.length;
    return PLAN.steps.map((s, k) => s.f !== f ? "" : `<button type="button" class="spin ${k === cur && !fin ? "cur" : k < cur || fin ? "past" : ""}" data-step="${k}" data-x="${s.at.x}" data-y="${s.at.y}" aria-label="${esc(t("stepOf", { a: k + 1, b: PLAN.steps.length }))}">${k + 1}</button><div class="stag ${k === cur && !fin ? "cur" : k < cur || fin ? "past" : ""}" data-step="${k}" data-x="${s.at.x}" data-y="${s.at.y}"><b>${k + 1}</b> ${esc(s.text)}</div>`).join("");
  }
  function layoutLabels() {
    const el = $("#map"), L = el && el.querySelector(".lbl"); if (!L) return;
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const sc = r.width / VB.w, W = r.width, H = r.height, boxes = [];
    const ctl = document.querySelector(".map-ctl"); if (ctl) { const c = ctl.getBoundingClientRect(); boxes.push({ x: c.left - r.left - 6, y: c.top - r.top - 6, w: c.width + 12, h: c.height + 12 }); }
    const hit = b => b.x < 4 || b.y < 4 || b.x + b.w > W - 4 || b.y + b.h > H - 4 || boxes.some(o => b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y);
    const pos = n => ({ x: (+n.dataset.x - VB.x) * sc, y: (+n.dataset.y - VB.y) * sc });
    const pins = [...L.querySelectorAll(".spin")];
    pins.forEach(n => { const p = pos(n), out = p.x < -12 || p.y < -12 || p.x > W + 12 || p.y > H + 12; n.style.display = out ? "none" : ""; n.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`; if (!out) boxes.push({ x: p.x - 13, y: p.y - 13, w: 26, h: 26 }); });
    const tags = [...L.querySelectorAll(".stag")].sort((a, b) => (b.classList.contains("cur") - a.classList.contains("cur")) || (a.classList.contains("past") - b.classList.contains("past")) || (+a.dataset.step - +b.dataset.step));
    tags.forEach(n => {
      const p = pos(n); n.style.display = ""; n.style.visibility = "hidden"; n.style.transform = "translate(0,0)";
      const w = n.offsetWidth, h = n.offsetHeight, isCur = n.classList.contains("cur");
      const inView = p.x > -12 && p.y > -12 && p.x < W + 12 && p.y < H + 12;
      const cands = [{ x: p.x + 18, y: p.y - h / 2 }, { x: p.x - 18 - w, y: p.y - h / 2 }, { x: p.x - w / 2, y: p.y - 18 - h }, { x: p.x - w / 2, y: p.y + 18 }, { x: p.x + 14, y: p.y - h - 10 }, { x: p.x - w - 14, y: p.y + 10 }];
      let b = inView ? cands.map(c => ({ ...c, w, h })).find(c => !hit(c)) : null;
      if (!b && isCur && inView) { const c = cands[2]; b = { x: Math.max(6, Math.min(W - w - 6, c.x)), y: c.y < 6 ? p.y + 18 : c.y, w, h }; }
      if (!b) { n.style.display = "none"; return; }
      boxes.push(b); n.style.transform = `translate(${b.x}px,${b.y}px)`; n.style.visibility = "";
    });
  }
  function wrapName(n) { const w = n.split(" "); const lines = [""]; w.forEach(x => { if ((lines[lines.length - 1] + " " + x).trim().length > 14 && lines[lines.length - 1]) lines.push(x); else lines[lines.length - 1] = (lines[lines.length - 1] + " " + x).trim(); }); return lines.length > 3 ? lines.slice(0, 2).concat([lines.slice(2).join(" ")]) : lines; }
  function drawMap() {
    const el = $("#map"); if (!el) return;
    const m = mall(), f = curFloor(), g = m.graph.nodes, st = curStep();
    const stopIdx = {}; (PLAN ? PLAN.ordered : []).forEach((s, k) => { if (s.type === "store") stopIdx[s.name] = k + 1; });
    const corridors = `<g class="corr">${VX.map(x => `<line x1="${x}" y1="${VY[0] - 40}" x2="${x}" y2="${VY[VY.length - 1] + 40}"/>`).join("")}<line x1="${HX[0]}" y1="320" x2="${HX[HX.length - 1]}" y2="320"/></g>
      <g class="corr-edge">${VX.map(x => `<line x1="${x}" y1="${VY[0] - 40}" x2="${x}" y2="${VY[VY.length - 1] + 40}"/>`).join("")}<line x1="${HX[0]}" y1="320" x2="${HX[HX.length - 1]}" y2="320"/></g>`;
    const onFloor = m.stores.filter(s => s.f === f && s.rect);
    const used = new Set(onFloor.map(s => s.slot.x + ":" + s.slot.y + ":" + s.slot.side));
    const free = SLOTS.filter(sl => !used.has(sl.x + ":" + sl.y + ":" + sl.side)).map(sl => { const x = sl.side === "L" ? sl.x - 150 : sl.x + 30; return `<g class="unit"><rect x="${x}" y="${sl.y - 45}" width="120" height="90" rx="6"/><text x="${x + 60}" y="${sl.y + 5}" text-anchor="middle">${esc(t("lgFree"))}</text></g>`; }).join("");
    const shops = onFloor.map(s => { const r = s.rect, n = stopIdx[s.name], lines = wrapName(s.name), cc = CATS[s.cat].color;
      const doorX = s.slot.side === "L" ? r.x + r.w : r.x;
      return `<g class="shop ${n ? "stop" : ""}" data-store="${s.i}" tabindex="0" role="button" aria-label="${esc(s.name)}, ${esc(catLabel(s.cat))}"><rect class="body" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="6"/><rect x="${r.x}" y="${r.y}" width="${r.w}" height="7" rx="3" style="fill:${cc}"/><rect class="door" x="${doorX - 3}" y="${s.slot.y - 16}" width="6" height="32" rx="3" style="fill:${cc}"/>
      ${lines.map((l, k) => `<text class="nm" x="${r.x + r.w / 2}" y="${r.y + 30 + k * 16 + (3 - lines.length) * 8}" text-anchor="middle">${esc(l)}</text>`).join("")}<text class="ct" x="${r.x + r.w / 2}" y="${r.y + r.h - 10}" text-anchor="middle" style="fill:${cc}">${esc(catLabel(s.cat))}</text>${n ? `<circle class="badge" cx="${r.x + r.w - 14}" cy="${r.y + 20}" r="13"/><text class="badge-t" x="${r.x + r.w - 14}" y="${r.y + 25}" text-anchor="middle">${n}</text>` : ""}</g>`; }).join("");
    const zones = VX.map(x => { const zs = onFloor.filter(s => s.slot.x === x).map(s => s.zone); if (!zs.length) return ""; const top = zs.sort((a, b) => zs.filter(z => z === b).length - zs.filter(z => z === a).length)[0]; return `<text class="zlabel" x="${x}" y="${MAP_H - 14}" text-anchor="middle">${esc(t("zone"))} ${esc(top)}</text>`; }).join("");
    const svcs = m.services.filter(p => p.f === f).map(p => `<g class="poi"><circle cx="${p.x}" cy="${p.y - 34}" r="15"/><text x="${p.x}" y="${p.y - 29}" text-anchor="middle">${esc(SERVICES[p.kind].glyph)}</text><title>${esc(SERVICES[p.kind][S.lang])}</title></g>`).join("");
    const conns = CONNECTORS.map(c => { const yy = c.kind === "stairs" ? c.y - 44 : c.y + 36; const glyph = c.kind === "lift" ? c.id.slice(-1) : c.kind === "escalator" ? "E" : "≡"; const blocked = PLAN && !PLAN.prof.allow[c.kind];
      return `<g class="conn ${blocked ? "blocked" : ""}"><rect x="${c.x - 16}" y="${yy - 16}" width="32" height="32" rx="8"/><text x="${c.x}" y="${yy + 6}" text-anchor="middle">${glyph}</text><title>${esc(c[S.lang])}</title></g>`; }).join("");
    const entry = f === m.entry ? `<g class="entry"><rect x="22" y="296" width="22" height="48" rx="4"/><text x="70" y="372" text-anchor="middle">${esc(t("entryShort"))}</text></g>` : "";
    let route = "", marks = "";
    if (PLAN) {
      PLAN.legs.forEach((L, li) => {
        if (!L.path) return; let run = [];
        const flush = () => { if (run.length > 1) route += `<polyline class="rt ${st && li < st.leg ? "past" : ""}" points="${run.map(p => p.x + "," + p.y).join(" ")}"/>`; run = []; };
        L.path.forEach(p => { const n = g[p.id]; if (n.f === f) run.push(n); else flush(); }); flush();
      });
      const s0 = g[PLAN.startId]; if (s0.f === f) marks += `<g class="start"><circle cx="${s0.x}" cy="${s0.y}" r="12"/><circle cx="${s0.x}" cy="${s0.y}" r="5" class="in"/></g>`;
      if (PLAN.endId && g[PLAN.endId].f === f) marks += `<g class="finish"><rect x="${g[PLAN.endId].x - 11}" y="${g[PLAN.endId].y - 11}" width="22" height="22" rx="5"/></g>`;
      PLAN.ordered.forEach((s, k) => { if (s.type === "svc") { const n = g[s.loc]; if (n.f === f) marks += `<g class="svcstop"><circle cx="${n.x}" cy="${n.y}" r="12"/><text x="${n.x}" y="${n.y + 5}" text-anchor="middle">${k + 1}</text></g>`; } });
      if (st && st.f === f && S.navStep < PLAN.steps.length) marks += `<g class="you"><circle class="pulse" cx="${st.at.x}" cy="${st.at.y}" r="14"/><circle cx="${st.at.x}" cy="${st.at.y}" r="10"/></g>`;
    }
    el.innerHTML = `<svg viewBox="${VB.x} ${VB.y} ${VB.w} ${VB.h}" role="img" aria-label="${esc(m.name)} · ${floorLabel(f)}"><rect class="floorbg" x="14" y="14" width="${MAP_W - 28}" height="${MAP_H - 52}" rx="28"/>${corridors}${free}${route}${shops}${svcs}${conns}${entry}${marks}${zones}<text class="flabel" x="${MAP_W - 30}" y="${MAP_H - 14}" text-anchor="end">${floorLabel(f)}</text></svg><div class="lbl">${stepLabels()}</div>`;
    layoutLabels();
    const other = PLAN ? [...new Set(PLAN.legs.flatMap(L => (L.path || []).map(p => g[p.id].f)))].filter(x => x !== f) : [];
    const cont = $("#cont"); if (cont) cont.innerHTML = other.length ? other.map(x => `<button class="chip on" data-act="floor" data-f="${x}">${esc(t("continuesOn", { f: x }))} →</button>`).join("") : "";
  }
  function focusStep() { vbUser = false; }
  window.addEventListener("resize", () => { if (S.screen === "nav" && $("#map")) { fitVB(false); setVB(); } });
  function announceStep(fromAction) { const st = curStep(); if (fromAction && st && S.navStep < PLAN.steps.length) { speak(st.text); buzz(); } }

  /* fiche magasin sur la carte */
  function openShop(i) {
    const s = mall().stores[i]; const inR = hasStop({ type: "store", name: s.name });
    closeSheet();
    const d = document.createElement("div"); d.className = "sheet"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", s.name);
    d.innerHTML = `<div class="sheet-h"><span class="dot" style="--c:${CATS[s.cat].color}">${esc(s.name[0])}</span><span><b>${esc(s.name)}</b><small>${esc(catLabel(s.cat))} · ${floorLabel(s.f)} · Zone ${esc(s.zone)}</small></span><button class="icb" data-act="closeSheet" aria-label="${esc(t("close"))}">${ic("x")}</button></div>
      <div class="bar"><button class="btn" data-act="goNow" data-k="${esc(s.name)}">${ic("route")} ${esc(t("goNow"))}</button>${inR ? "" : `<button class="btn ghost" data-act="addRoute" data-k="${esc(s.name)}">${ic("plus")} ${esc(t("addRoute"))}</button>`}</div>`;
    $(".mapwrap").appendChild(d); d.querySelector("button").focus();
  }
  function closeSheet() { document.querySelectorAll(".sheet").forEach(x => x.remove()); }
  function bindDest() {
    const f = $("#dform"), q = $("#dq"), box = $("#dres"); if (!f) return;
    const show = () => {
      const r = WM.search(mall(), q.value, S.lang);
      if (!q.value.trim()) { box.hidden = true; return; }
      const items = r.stores.slice(0, 6).map(({ s }) => `<div class="res"><span class="dot" style="--c:${CATS[s.cat].color}">${esc(s.name[0])}</span><span class="res-t"><b>${esc(s.name)}</b><small>${floorLabel(s.f)} · Zone ${esc(s.zone)}</small></span><span class="res-a"><button class="btn sm" data-act="goNow" data-k="${esc(s.name)}">${esc(t("goNow"))}</button><button class="btn sm ghost" data-act="addRoute" data-k="${esc(s.name)}" aria-label="${esc(t("addRoute"))} ${esc(s.name)}">${ic("plus")}</button></span></div>`).join("")
        + r.services.filter(k => k !== "lift").map(k => `<div class="res"><span class="dot">${esc(SERVICES[k].glyph)}</span><span class="res-t"><b>${esc(SERVICES[k][S.lang])}</b></span><span class="res-a"><button class="btn sm" data-act="goNowSvc" data-k="${k}">${esc(t("goNow"))}</button></span></div>`).join("");
      box.innerHTML = items || `<p class="empty">${esc(t("noRes"))}</p>`; box.hidden = false;
    };
    q.addEventListener("input", show);
    f.addEventListener("submit", e => { e.preventDefault(); show(); });
  }
  function currentNodeId() {
    const st = curStep(); const m = mall();
    if (!st) return WM.placeNode(m, S.start);
    const n = Object.values(m.graph.nodes).find(n => n.f === st.f && n.x === st.at.x && n.y === st.at.y);
    return n ? n.id : WM.nearestNode(m, st.f, st.at.x, st.at.y);
  }
  function rerouteFromHere(stops) {
    const id = currentNodeId();
    S.start = String(id).startsWith("S") ? { type: "node", from: "here", id: WM.nearestNode(mall(), mall().graph.nodes[id].f, mall().graph.nodes[id].x, mall().graph.nodes[id].y) } : { type: "node", from: "here", id };
    S.stops = stops; S.navStep = 0; S.mapFloor = null; closeSheet(); compute(); render(); announceStep(true);
  }

  /* ---------- Actions ---------- */
  function storeSpend(name) { return mall().stores.find(s => s.name === name)?.spend ?? 20; }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b || b.tagName === "INPUT" || b.tagName === "SELECT") return;
    const a = b.dataset.act, d = b.dataset;
    switch (a) {
      case "home": go("home"); break;
      case "startFlow": go("account"); break;
      case "resume": go(PLAN || S.stops.length ? "needs" : "mall"); break;
      case "goto": if (S.screen === "account") readAcc();
        if (S.screen === "account" && !["home", "geo"].includes(d.to)) { if (!validAcc()) { render(); $(accErr.first ? "#first" : "#email")?.focus(); return; } }
        if (S.screen === "profile") readAcc();
        if (d.to === "plan" || d.to === "nav") { if (!S.stops.length || !hasPlan()) return; compute(); }
        if (d.to === "nav" && !S.navStart) S.navStart = Date.now();
        go(d.to); break;
      case "setLang": S.lang = d.l; readAcc(); if (PLAN) compute(); render(); break;
      case "size": S.size = +d.i; readAcc(); render(); break;
      case "delExp": S.exp.splice(+d.i, 1); render(); break;
      case "saveCar": S.car = $("#carSel").value; readAcc(); render(); break;
      case "resetAll": if (!resetSure) { resetSure = true; render(); break; } try { localStorage.removeItem("whereMall2"); } catch (e) {} S = { ...DEFAULT, acc: { first: "", email: "", age: 1 }, exp: [], items: {}, stops: [] }; PLAN = null; resetSure = false; go("home"); break;

      case "contrast": S.contrast = !S.contrast; render(); break;
      case "locate": locate(); break;
      case "pickMall": setMall(d.id); render(); break;
      case "quick": S.q = d.q; render(); break;
      case "toggleStop": {
        const st = d.type === "store" ? { type: "store", name: d.k, spend: storeSpend(d.k) } : { type: "svc", kind: d.k };
        if (hasStop(st)) S.stops = S.stops.filter(x => !(x.type === st.type && (x.name || x.kind) === (st.name || st.kind))); else S.stops.push(st);
        PLAN = null; render(); const btn = document.querySelector(`[data-act="toggleStop"][data-k="${CSS.escape(d.k)}"]`); btn && btn.focus(); break;
      }
      case "rm": S.stops.splice(+d.i, 1); PLAN = null; render(); break;
      case "up": { const i = +d.i; [S.stops[i - 1], S.stops[i]] = [S.stops[i], S.stops[i - 1]]; PLAN = null; render(); break; }
      case "generate": if (!S.stops.length) return; S.navStep = 0; S.mapFloor = null; go("plan"); $("main").classList.add("analysing"); setTimeout(() => { const m = $("main"); m && m.classList.remove("analysing"); }, 450); compute(); render(); break;
      case "keep": { const st = S.stops.find(x => x.type === d.type && (x.name || x.kind) === d.k); if (st) st.pinned = true; compute(); render(); break; }
      case "startNav": S.navStart = Date.now(); S.navStep = 0; S.mapFloor = null; vbUser = false; go("nav"); announceStep(true); break;
      case "floor": S.mapFloor = +d.f; vbUser = false; render(); break;
      case "mapMode": S.mapMode = d.m; render(); break;
      case "svRecenter": WM_STREET.recenter(); break;
      case "sv3d": S.sv2d = !WM_STREET.toggle3d(); save(); break;
      case "svCompass": WM_STREET.compass(); break;
      case "svGo": svGo(d.id); break;
      case "svStop": if (S.screen === "nav") { S.mapMode = "route"; render(); break; } S.svTarget = null; save(); WM_STREET.setTarget(null); { const r = $("#svmalls"); if (r) r.innerHTML = svMallRows(); } break;
      case "gpsOn": S.gpsOn = true; render(); break;
      case "gpsOff": S.gpsOn = false; render(); break;
      case "svSim": WM_STREET.simulate(); break;
      case "svMode": S.svMode = d.m; save(); WM_STREET.setMode(d.m); document.querySelectorAll(".sv-modes [data-act=svMode]").forEach(x => { const on = x.dataset.m === d.m; x.classList.toggle("on", on); x.setAttribute("aria-checked", on); }); { const r = $("#svmalls"); if (r) r.innerHTML = svMallRows(); } break;
      case "svTransit": { const tg = svTarget() || MALLS[S.mall]; window.open(`https://www.google.com/maps/dir/?api=1&destination=${tg.lat},${tg.lon}&travelmode=transit`, "_blank", "noopener"); break; }
      case "svSimStop": WM_STREET.stopSim(); break;
      case "svIndoor": { if (S.screen === "nav") { S.mapMode = "route"; render(); break; }
        const id = (svInfo && svInfo.target && svInfo.target.id) || S.mall; if (id !== S.mall) setMall(id);
        if (S.stops.length && hasPlan()) { compute(); S.navStart = S.navStart || Date.now(); S.mapMode = "route"; go("nav"); } else go(S.acc.first ? "needs" : "account"); break; }
      case "osmLevel": WM_OSM.setLevel(+d.l); document.querySelectorAll("#osmbar button").forEach(x => { const on = x.dataset.l === d.l; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); }); break;
      case "osmMe": WM_OSM.locate(() => { const inf = $("#osminfo"); if (inf) inf.textContent = t("locFail"); }); break;
      case "next": S.navStep++; S.mapFloor = null; focusStep(); render(); announceStep(true); break;
      case "prev": S.navStep = Math.max(0, S.navStep - 1); S.mapFloor = null; focusStep(); render(); announceStep(true); break;
      case "jump": S.navStep = +d.i; S.mapFloor = null; focusStep(); render(); announceStep(true); break;
      case "repeat": { const st = curStep(); if (st) { speak(st.text, true); buzz(); } break; }
      case "zin": case "zout": zoomBy(a === "zin" ? 0.75 : 1 / 0.75); break;
      case "zreset": S.planAll = !S.planAll; vbUser = false; render(); break;
      case "pickStart": picking = true; render(); break;
      case "pickCancel": picking = false; render(); break;
      case "closeSheet": closeSheet(); break;
      case "goNow": rerouteFromHere([{ type: "store", name: d.k, spend: storeSpend(d.k), pinned: true }]); break;
      case "goNowSvc": rerouteFromHere([{ type: "svc", kind: d.k, pinned: true }]); break;
      case "addRoute": { const st = curStep(); const li = !st ? 0 : st.leg < 0 ? 0 : st.leg + (st.arrive ? 1 : 0);
        const rest = (PLAN ? PLAN.ordered.slice(li) : S.stops).map(s => ({ type: s.type, name: s.name, kind: s.kind, spend: s.spend, pinned: true }));
        rest.push({ type: "store", name: d.k, spend: storeSpend(d.k) }); rerouteFromHere(rest); break; }
      case "newRoute": S.navStart = null; S.items = {}; S.stops = []; S.navStep = 0; S.start = { type: "entry" }; PLAN = null; go("needs"); break;
    }
  });
  document.addEventListener("change", e => {
    const el = e.target, a = el.dataset.act, d = el.dataset; if (!a) return;
    if (a === "none" || a === "need") readAcc();
    if (a === "none") { S.none = el.checked; if (el.checked) S.needs = []; else if (!S.needs.length) S.none = true; PLAN = null; render(); }
    if (a === "need") { S.needs = el.checked ? [...new Set([...S.needs, d.k])] : S.needs.filter(x => x !== d.k); S.none = !S.needs.length; if (d.k === "blind" && el.checked) S.voice = true; if (d.k === "deaf" && el.checked) S.large = true; PLAN = null; render(); }
    if (a === "disp") { S[d.k] = el.checked; readAcc(); render(); }
    if (a === "langSel") { S.lang = el.value; readAcc(); if (PLAN) compute(); render(); }
    if (a === "age") { S.acc.age = +el.value; save(); }
    if (a === "city" && el.value !== "") { const c = CITIES[+el.value]; S.cityI = +el.value; S.me = { lat: c[1], lon: c[2] }; S.meSrc = "city"; const best = WESTFIELD.slice().sort((x, y) => km(S.me, MALLS[x]) - km(S.me, MALLS[y]))[0]; setMall(best); locMsg = t("locOk", { m: MALLS[best].name, d: km(S.me, MALLS[best]).toFixed(1) }); render(); }
    if (a === "item") { const n = d.s, i = +d.i; const arr = new Set(S.items[n] || []); el.checked ? arr.add(i) : arr.delete(i); S.items[n] = [...arr];
      const st = S.stops.find(x => x.type === "store" && x.name === n); if (st) st.spend = S.items[n].length ? Math.round(S.items[n].reduce((a, k) => a + PRODUCT_CATALOG[n][k][1], 0) * 100) / 100 : storeSpend(n);
      compute(); render(); }
    if (a === "spend") { S.stops[+d.i].spend = Math.max(0, Number(el.value) || 0); PLAN = null; save(); }
    if (a === "num") { const lim = { time: [15, 240], budget: [0, 100000], maxStores: [1, 10], visit: [0, 120] }[d.k]; S[d.k] = Math.max(lim[0], Math.min(lim[1], Number(el.value) || lim[0])); el.value = S[d.k]; PLAN = null; save(); }
    if (a === "from") { const v = el.value; S.start = v.startsWith("node:") ? { type: "node", id: v.slice(5) } : { type: v }; PLAN = null; save(); }
    if (a === "to") { S.end = el.value; PLAN = null; save(); }
  });
  document.addEventListener("submit", e => {
    e.preventDefault();
    if (e.target.id === "accForm") { if (validAcc()) go("geo"); else { render(); $(accErr.first ? "#first" : "#email")?.focus(); } }
    if (e.target.id === "profForm") { if (validAcc()) { profMsg = t("saved"); render(); setTimeout(() => { profMsg = ""; }, 2500); } else render(); }
    if (e.target.id === "expForm") { const a = parseFloat($("#ea").value); if (a > 0) { S.exp.push({ s: $("#es").value, a }); render(); } }
  });
  document.addEventListener("input", e => { const el = e.target;
    if ((el.id === "first" || el.id === "email") && accErr[el.id]) { accErr[el.id] = ""; const er = $(el.id === "first" ? "#eFirst" : "#eEmail"); if (er) er.textContent = ""; el.setAttribute("aria-invalid", "false"); }
    if (el.id === "mq") { S.mq = el.value; const r = $("#mrows"); if (r) r.innerHTML = mallRows(); save(); return; } if (el.dataset.act === "num" && el.dataset.k === "time") { const o = $("#timeV"); if (o) o.textContent = el.value + " " + t("min"); } });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });

  if ((S.screen === "plan" || S.screen === "nav") && (!S.stops.length || !hasPlan())) S.screen = "needs";
  if (S.screen === "plan" || S.screen === "nav") compute();
  render();
})();
