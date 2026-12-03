/* Where Mall — interface
   Onglets : Compte → Centre → Besoins → GPS → Parcours.
   Centre   : plan intérieur réel (OpenStreetMap) du centre choisi, boutiques cliquables, étages.
   Besoins  : recherche (produit, marque, magasin, restaurant, service) reliée au plan, contraintes, génération.
   GPS      : grande carte extérieure, à pied / vélo / voiture / transports en commun, jusqu'au centre.
   Parcours : navigation intérieure pas à pas, ordre des arrêts, distances, progression, localisation réelle. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (s, o = {}) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");

  /* ---------- État ---------- */
  const DEFAULT = { lang: "fr", screen: "home", mall: "forum", stops: [], q: "", time: 90, budget: 150, maxStores: 5, visit: 10,
    needs: [], contrast: false, size: 0, voice: false, vibrate: false, simple: false, acc: { first: "", email: "", age: "" },
    me: null, svMode: "foot", sv2d: false, svTarget: null, ipos: null, navStep: 0, navStart: null, exp: [], car: "", startEnt: "", mq: "" };
  let S = { ...DEFAULT };
  try { const raw = JSON.parse(localStorage.getItem("whereMall3") || "{}"); S = { ...DEFAULT, ...raw, acc: { ...DEFAULT.acc, ...(raw.acc || {}) } }; } catch (e) {}
  if (!WM_I18N[S.lang]) S.lang = "fr";
  if (!MALLS[S.mall]) S.mall = "forum";
  if (S.screen === "nav" || S.screen === "geo" || S.screen === "profile") S.screen = "home";
  const save = () => { try { localStorage.setItem("whereMall3", JSON.stringify(S)); } catch (e) {} };
  const T = () => WM_I18N[S.lang];
  const t = (k, o) => fmt(T()[k] ?? WM_I18N.fr[k] ?? k, o);
  const catLabel = k => (CATS[k] || CATS.autre)[S.lang];
  const lvl = l => WM_INDOOR.levelName(l, S.lang);
  const mallInfo = () => MALLS[S.mall];
  const km = (a, m) => { const r = x => x * Math.PI / 180, dl = r(m.lat - a.lat), dn = r(m.lon - a.lon); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(m.lat)) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  const kmTxt = d => d < 10 ? d.toFixed(1).replace(".", S.lang === "en" ? "." : ",") : String(Math.round(d));
  const COLORS = Object.fromEntries(Object.entries(CATS).map(([k, c]) => [k, c.color]));

  /* ---------- Icônes ---------- */
  const IC = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8"/>', access: '<circle cx="12" cy="4.5" r="1.6"/><path d="M5 8.5h14M12 8.5v6M8.5 21l3.5-7 3.5 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    back: '<path d="M15 5l-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="m5 12 5 5 9-10"/>', up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    vol: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9a4 4 0 0 1 0 6"/>', contrast: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16a8 8 0 0 0 0-16z" fill="currentColor"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', euro: '<path d="M17 6.5A6 6 0 1 0 17 17.5M5 10h8M5 14h8"/>', bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
    walk: '<circle cx="13" cy="4" r="1.6"/><path d="M10 21l2-6 3 3v3M9 12l2-4 4 2 2 3M11 8l-3 3"/>', globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 2.5 14.5 0 17M12 3.5c-2.5 2.5-2.5 14.5 0 17"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>', tl: '<path d="M9 14 4 9l5-5"/><path d="M4 9h9a6 6 0 0 1 6 6v5"/>', tr: '<path d="m15 14 5-5-5-5"/><path d="M20 9h-9a6 6 0 0 0-6 6v5"/>',
    car: '<path d="M5 16V11l2-5h10l2 5v5"/><path d="M3 16h18v3H3z"/><circle cx="7.5" cy="16" r="1.5"/><circle cx="16.5" cy="16" r="1.5"/>', bike: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9l3 7M14 6h3"/>',
    bus: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M8 21v-3M16 21v-3"/><circle cx="8.5" cy="14.5" r="1"/><circle cx="15.5" cy="14.5" r="1"/>',
    qr: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2h-2zM18 14h2M14 18h2v2M18 18h2v2"/>',
    steps: '<path d="M8 4c2 0 3 2 3 4s-1 4-3 4-2-2-2-4 0-4 2-4zM16 10c2 0 2 2 2 4s-1 4-3 4-2-2-2-4 1-4 3-4zM7 15h3M14 21h3"/>', hand: '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6M11 11V4a1.5 1.5 0 0 1 3 0v7M14 11V5a1.5 1.5 0 0 1 3 0v8c0 4-2.5 7-6 7s-5-2-6.5-5L3 11a1.5 1.5 0 0 1 2.5-1.5L8 13"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', print: '<path d="M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>', refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>'
  };
  const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ""}</svg>`;
  const TABS = ["account", "mall", "needs", "gps", "plan"], TAB_IC = ["user", "layers", "search", "compass", "route"];

  /* ---------- Voix / vibrations ---------- */
  function speak(text, force) { if (!force && !S.voice) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = { fr: "fr-FR", en: "en-GB", es: "es-ES" }[S.lang]; speechSynthesis.speak(u); } catch (e) {} }
  function buzz() { if (S.vibrate || S.needs.includes("deaf")) try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch (e) {} }
  let liveMsg = ""; function announce(text) { liveMsg = text; const el = $("#live"); if (el) el.textContent = text; }

  /* ---------- Modèle intérieur du centre ---------- */
  let MODEL = null, ROUTER = null, STORES = [], MODEL_FOR = null, MODEL_ERR = null, loading = null;
  function ensureModel(force) {
    if (!force && MODEL && MODEL_FOR === S.mall) return Promise.resolve(MODEL);
    if (!force && loading && loading.id === S.mall) return loading.p;
    const id = S.mall, m = MALLS[id];
    MODEL_ERR = null;
    const p = WM_INDOOR.load({ id, name: m.name, lat: m.lat, lon: m.lon, bbox: m.bbox }, { live: !!force }).then(model => {
      if (S.mall !== id) return model;
      MODEL = model; MODEL_FOR = id; ROUTER = null; STORES = WM.stores(id, model); loading = null; applyPendingQR(); return model;
    }).catch(e => { if (S.mall === id) { MODEL_ERR = e; MODEL = null; MODEL_FOR = null; STORES = WM.stores(id, null); } loading = null; throw e; });
    loading = { id, p }; return p;
  }
  const router = () => ROUTER || (ROUTER = WM_INDOOR.Router(MODEL));
  function quality() {
    if (!MODEL) return null;
    const k = {}; MODEL.feats.forEach(f => k[f.k] = (k[f.k] || 0) + 1);
    const walk = (k.corridor || 0) + (k.area || 0) + (k.level || 0), withPos = STORES.filter(s => s.pos).length, off = STORES.filter(s => s.src === "official" && !s.pos);
    return { levels: MODEL.levels, walk, rooms: k.room || 0, shops: k.shop || 0, esc: k.esc || 0, stairs: k.stairs || 0, elev: (k.elev || 0) + (k.elevroom || 0), wc: (k.wc || 0) + MODEL.feats.filter(f => f.s === "toilets").length, ent: k.ent || 0, withPos, off, outline: !!MODEL.outline, indoor: walk > 3, date: MODEL.fetched };
  }

  /* ---------- QR code / lien de repérage ---------- */
  let pendingQR = null;
  (function readURL() { try { const r = WM_IPOS.parseLink(location.href); if (r && MALLS[r.mall]) { if (r.mall !== S.mall) setMall(r.mall); pendingQR = r; S.screen = S.stops.length ? "plan" : "mall"; history.replaceState(null, "", location.pathname); } } catch (e) {} })();
  function applyPendingQR() {
    if (!pendingQR || !MODEL || pendingQR.mall !== S.mall) return;
    const p = pendingQR.at ? WM_IPOS.posOfFeature(MODEL, pendingQR.at) : pendingQR.pos ? { ...pendingQR.pos, label: "" } : null;
    pendingQR = null;
    if (p) { setPos({ l: p.l, x: p.x, y: p.y, src: "qr", label: p.label }); announce(t("posQR", { p: p.label || lvl(p.l) })); }
  }

  /* ---------- Squelette ---------- */
  function applyBody() {
    document.body.classList.toggle("contrast", !!S.contrast);
    document.body.classList.toggle("large", S.size === 1); document.body.classList.toggle("xlarge", S.size === 2);
    document.body.classList.toggle("simple", !!S.simple);
    document.documentElement.lang = S.lang;
  }
  function topbar() {
    const idx = TABS.indexOf(S.screen);
    const ini = (S.acc.first || "").trim().charAt(0).toUpperCase();
    return `<a class="skip" href="#main">${esc(t("skip"))}</a><header class="top">
      <button class="brand" data-act="home" aria-label="${esc(t("home"))}"><img src="logo.png" alt="" onerror="this.onerror=null;this.src='Where%20Mall.png'"><span><b>Where Mall</b><small>${S.screen === "home" ? esc(t("tagline")) : esc(mallInfo().name)}</small></span></button>
      <div class="top-act">
        <label class="pill sel">${ic("globe")}<select data-act="langSel" aria-label="${esc(t("langT"))}">${[["fr", "FR"], ["en", "EN"], ["es", "ES"]].map(([v, l]) => `<option value="${v}" ${S.lang === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <button class="pill ${S.contrast ? "on" : ""}" data-act="contrast" aria-pressed="${!!S.contrast}" aria-label="${esc(t("contrast"))}">${ic("contrast")}<span class="hide-s">${esc(t("contrast"))}</span></button>
        ${ini ? `<button class="avatar" data-act="goto" data-to="account" aria-label="${esc(t("tabs").split("|")[0])}">${esc(ini)}</button>` : ""}
      </div>
    </header>
    <nav class="tabs" aria-label="${esc(t("tabsLabel"))}">${t("tabs").split("|").map((s, i) => `<button data-act="goto" data-to="${TABS[i]}" class="${i === idx ? "cur" : ""}" ${i === idx ? 'aria-current="page"' : ""}>${ic(TAB_IC[i])}<span>${esc(s)}</span>${TABS[i] === "needs" && S.stops.length ? `<i class="badge" aria-label="${esc(t("nStops", { n: S.stops.length }))}">${S.stops.length}</i>` : ""}</button>`).join("")}</nav>
    <p id="live" class="sr" aria-live="polite">${esc(liveMsg)}</p>`;
  }
  let IM = null, MAPID = "imap";
  function teardown() { try { WM_STREET.destroy(); } catch (e) {} if (IM) { IM.destroy(); IM = null; } try { WM_IPOS.stopScan(); } catch (e) {} const mm = $("#mapModal"); if (mm) mm.remove(); }
  function render() {
    applyBody(); save(); teardown();
    const v = { home: vHome, account: vAccount, mall: vMall, needs: vNeeds, gps: vGps, plan: vPlan }[S.screen] || vHome;
    $("#app").innerHTML = topbar() + `<main id="main" class="screen s-${S.screen}" tabindex="-1">${v()}</main>${qrModal()}`;
    ({ mall: mountMall, needs: mountNeeds, gps: mountGps, plan: mountPlan }[S.screen] || (() => {}))();
    if (S.screen === "needs") bindSearch();
  }
  function go(screen) { S.screen = screen; render(); window.scrollTo(0, 0); const h = $("main h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } }

  /* ---------- Accueil ---------- */
  function vHome() {
    return `<section class="welcome">
      <img class="biglogo" src="logo.png" alt="Logo Where Mall" onerror="this.onerror=null;this.src='Where%20Mall.png'">
      ${S.acc.first ? `<p class="hello">${esc(t("hello", { n: S.acc.first }))}</p>` : ""}
      <h1 class="appname">Where Mall</h1>
      <p class="slogan">${esc(t("slogan"))}</p>
      <p class="func">${esc(t("heroP"))}</p>
      <div class="hero-cta"><button class="btn big" data-act="goto" data-to="${S.acc.first ? "mall" : "account"}">${esc(t("start"))}</button><button class="btn ghost big" data-act="goto" data-to="gps">${ic("compass")} ${esc(t("openGps"))}</button>${S.stops.length ? `<button class="btn ghost big" data-act="goto" data-to="plan">${ic("route")} ${esc(t("resume"))}</button>` : ""}</div>
    </section>
    <section class="feats">
      <div class="feat">${ic("layers")}<p><b>${esc(t("fT1"))}</b>${esc(t("f1"))}</p></div>
      <div class="feat">${ic("search")}<p><b>${esc(t("fT2"))}</b>${esc(t("f2"))}</p></div>
      <div class="feat">${ic("compass")}<p><b>${esc(t("fT3"))}</b>${esc(t("f3"))}</p></div>
      <div class="feat">${ic("access")}<p><b>${esc(t("fT4"))}</b>${esc(t("f4"))}</p></div>
    </section>`;
  }

  /* ---------- Compte ---------- */
  let accErr = {}, accMsg = "", resetSure = false;
  const NEEDS = ["wheel", "walk", "lowvision", "blind", "deaf", "simple"];
  function vAccount() {
    const ages = ["child", "teen", "adult", "senior", "na"];
    return `<h1>${esc(t("accT"))}</h1><p class="lead">${esc(t("accD"))}</p>
    <form id="accForm" class="cols" novalidate>
      <div class="col-main">
        <section class="panel"><h2>${ic("user")} ${esc(t("profile"))}</h2>
          <div class="field"><label for="first">${esc(t("first"))}</label><input id="first" autocomplete="given-name" value="${esc(S.acc.first)}" aria-describedby="eFirst" aria-invalid="${!!accErr.first}"><p class="err" id="eFirst" role="alert">${esc(accErr.first || "")}</p></div>
          <div class="field"><label for="email">${esc(t("email"))} <small>(${esc(t("optional"))})</small></label><input id="email" type="email" autocomplete="email" value="${esc(S.acc.email)}" aria-describedby="eEmail" aria-invalid="${!!accErr.email}"><p class="err" id="eEmail" role="alert">${esc(accErr.email || "")}</p></div>
          <fieldset class="field"><legend>${esc(t("ageT"))}</legend><div class="seg wrap">${ages.map(a => `<label class="segopt"><input type="radio" name="age" value="${a}" data-act="age" ${S.acc.age === a ? "checked" : ""}><span>${esc(t("age_" + a))}</span></label>`).join("")}</div><p class="note tiny">${esc(t("ageNote"))}</p></fieldset>
          <div class="field"><label for="plang">${esc(t("langT"))}</label><select id="plang" data-act="langSel">${[["fr", "Français"], ["en", "English"], ["es", "Español"]].map(([v, l]) => `<option value="${v}" ${S.lang === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
          <p class="note tiny">${esc(t("localNote"))}</p>
        </section>
      </div>
      <aside class="col-side">
        <section class="panel"><h2>${ic("access")} ${esc(t("accessT"))}</h2>
          <div class="opts">${NEEDS.map(k => `<label class="opt"><input type="checkbox" data-act="need" data-k="${k}" ${S.needs.includes(k) ? "checked" : ""}><span><b>${esc(t("n_" + k))}</b><small>${esc(t("n_" + k + "D"))}</small></span></label>`).join("")}</div>
          <p class="sub">${esc(t("display"))}</p>
          <div class="field"><span class="lbl">${esc(t("size"))}</span><div class="seg" role="group" aria-label="${esc(t("size"))}">${t("sizes").split("|").map((z, i) => `<button type="button" data-act="size" data-i="${i}" aria-pressed="${S.size === i}">${esc(z)}</button>`).join("")}</div></div>
          <div class="toggles">${["voice", "vibrate", "contrast", "simple"].map(k => `<label class="tog"><span>${esc(t(k))}</span><input type="checkbox" class="sw" data-act="disp" data-k="${k}" ${S[k] ? "checked" : ""}></label>`).join("")}</div>
        </section>
        <section class="panel"><h2>${ic("car")} ${esc(t("carT"))}</h2><div class="field"><label for="car">${esc(t("carL"))}</label><input id="car" value="${esc(S.car)}" placeholder="${esc(t("carPh"))}"></div></section>
        <button class="btn ghost sm" type="button" data-act="resetAll">${esc(resetSure ? t("sure") : t("resetAll"))}</button>
      </aside>
    </form>
    <div class="bar sticky">${accMsg ? `<span class="okmsg" role="status">${ic("check")} ${esc(accMsg)}</span>` : ""}<button class="btn" type="submit" form="accForm">${esc(t("saveNext"))}</button></div>`;
  }
  function readAcc() { const f = $("#first"), e = $("#email"), c = $("#car"); if (f) S.acc.first = f.value.trim(); if (e) S.acc.email = e.value.trim(); if (c) S.car = c.value.trim(); }
  function validAcc() { readAcc(); accErr = {}; if (S.acc.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(S.acc.email)) accErr.email = t("errEmail"); return !accErr.email; }

  /* ---------- Centre : choix et plan intérieur ---------- */
  const FEATURED = ["forum", "oparinor", "quatre", "lpd", "tdp"];
  function mallList() {
    const q = WM.norm(S.mq);
    let ids = Object.keys(MALLS).filter(id => !q || WM.norm(MALLS[id].name + " " + MALLS[id].city).includes(q));
    ids.sort((a, b) => S.me ? km(S.me, MALLS[a]) - km(S.me, MALLS[b]) : (FEATURED.indexOf(a) < 0 ? 99 : FEATURED.indexOf(a)) - (FEATURED.indexOf(b) < 0 ? 99 : FEATURED.indexOf(b)));
    if (!q) ids = ids.slice(0, 8);
    return ids.map(id => { const m = MALLS[id], d = S.me ? km(S.me, m) : null, on = id === S.mall;
      return `<button class="mcard ${on ? "sel" : ""}" data-act="pickMall" data-id="${id}" aria-pressed="${on}"><span class="mall-ic">${on ? ic("check") : ic("pin")}</span><b>${esc(m.name)}</b><small>${esc(m.city)}${d != null ? " · " + t("kmAway", { d: kmTxt(d) }) : ""}</small>${m.stores.length ? `<small>${esc(t("nOfficial", { n: m.stores.length }))}</small>` : ""}</button>`; }).join("") || `<p class="empty">${esc(t("noRes"))}</p>`;
  }
  function vMall() {
    return `<section class="mall-pick"><div class="maphead"><h1>${esc(t("mallT"))}</h1><label class="sbar small mq">${ic("search")}<input id="mq" value="${esc(S.mq)}" placeholder="${esc(t("mallSearch"))}" aria-label="${esc(t("mallSearch"))}"></label><button class="btn ghost sm" data-act="locate">${ic("target")} ${esc(t("near"))}</button></div>
      <div class="mallrow" id="mrows">${mallList()}</div></section>
    <div class="split centre">
      <section class="mapcol"><div class="maphead"><h2>${ic("layers")} ${esc(t("exploreT", { m: mallInfo().name }))}</h2></div>${indoorBox("imap")}</section>
      <aside class="sidecol">
        <section class="panel dir"><h2>${ic("bag")} ${esc(t("dirT"))}</h2>
          <label class="sbar small">${ic("search")}<input id="dq" placeholder="${esc(t("dirPh"))}" aria-label="${esc(t("dirPh"))}"></label>
          <div id="dirList" class="dirlist">${dirHtml("")}</div></section>
        <details class="panel" id="qualBox"><summary>${ic("info")} ${esc(t("dataT"))}</summary><div id="qual">${qualityCard()}</div></details>
        <div class="bar"><button class="btn" data-act="goto" data-to="needs">${ic("search")} ${esc(t("toNeeds"))}</button></div>
      </aside></div>`;
  }
  /* annuaire : boutiques placées sur le plan, classées par étage */
  function dirHtml(q) {
    if (!MODEL) return `<p class="sub">${esc(MODEL_ERR ? t("osmFail") : t("loadingPlan"))}</p>`;
    const nq = WM.norm(q), list = STORES.filter(s => s.pos && (!nq || WM.norm(s.name + " " + catLabel(s.cat)).includes(nq)));
    if (!list.length) return `<p class="empty">${esc(t("noRes"))}</p>`;
    const groups = {}; list.forEach(s => { const k = s.pos.noLevel ? "?" : String(s.pos.l); (groups[k] = groups[k] || []).push(s); });
    return Object.keys(groups).sort((a, b) => a === "?" ? 1 : b === "?" ? -1 : b - a).map(k => `<h3>${k === "?" ? esc(t("lvlNA")) : esc(lvl(+k))} <small>(${groups[k].length})</small></h3><ul>${groups[k].map(s => `<li><button data-act="dirPick" data-id="${esc(s.id)}"><span class="mini" style="--c:${(CATS[s.cat] || CATS.autre).color}"></span><b>${esc(s.name)}</b><small>${esc(catLabel(s.cat))}</small></button></li>`).join("")}</ul>`).join("");
  }
  function qualityCard() {
    if (MODEL_ERR) return `<h2>${ic("info")} ${esc(t("dataT"))}</h2><p class="note warn">${esc(t("osmFail"))}</p><button class="btn sm" data-act="reloadOsm">${ic("refresh")} ${esc(t("retry"))}</button>`;
    const q = quality(); if (!q) return `<h2>${ic("info")} ${esc(t("dataT"))}</h2><p class="sub">${esc(t("loadingPlan"))}</p>`;
    const off = q.off;
    return `<h2>${ic("info")} ${esc(t("dataT"))}</h2>
      <p class="note ${q.indoor ? "ok" : "warn"}">${esc(q.indoor ? t("qIndoor", { n: q.levels.length }) : q.outline ? t("qOutline") : t("qNone"))}</p>
      <ul class="qlist"><li><b>${q.levels.length}</b> ${esc(t("qLevels"))}${q.levels.length ? ` (${q.levels.join(", ")})` : ""}</li><li><b>${q.walk}</b> ${esc(t("qWalk"))}</li><li><b>${q.withPos}</b> ${esc(t("qShops"))}</li><li><b>${q.esc}</b> ${esc(t("qEsc"))} · <b>${q.elev}</b> ${esc(t("qElev"))} · <b>${q.stairs}</b> ${esc(t("qStairs"))}</li><li><b>${q.wc}</b> ${esc(t("qWc"))} · <b>${q.ent}</b> ${esc(t("qEnt"))}</li></ul>
      ${off.length ? `<details><summary>${esc(t("qMissing", { n: off.length }))}</summary><p class="sub">${esc(t("qMissingD"))}</p><p class="tiny">${off.map(s => esc(s.name) + (s.offLevel != null ? ` (${esc(lvl(s.offLevel))})` : "")).join(" · ")}</p></details>` : ""}
      <p class="tiny">${esc(t("qSrc", { d: new Date(q.date).toLocaleDateString(S.lang) }))} ${MODEL.cached ? esc(t("qCached")) : ""} <button class="linkbtn" data-act="reloadOsm">${esc(t("qRefresh"))}</button></p>
      <p class="tiny"><a class="link" href="https://www.openstreetmap.org/#map=19/${mallInfo().lat}/${mallInfo().lon}" target="_blank" rel="noopener">${esc(t("qContribute"))} ↗</a> · <a class="link" href="qr.html?mall=${encodeURIComponent(S.mall)}" target="_blank" rel="noopener">${ic("print")} ${esc(t("qPrint"))}</a></p>`;
  }
  function indoorBox(id) {
    return `<div class="imap-wrap"><div class="floors" id="${id}-floors" role="tablist" aria-label="${esc(t("floorsL"))}"></div>
      <div id="${id}" class="imap" role="region" aria-label="${esc(t("indoorMap"))}"><div class="sv-loading">${ic("layers")}<p>${esc(t("loadingPlan"))}</p></div></div>
      <div class="map-ctl"><button class="icb" data-act="imZin" aria-label="${esc(t("zoomIn"))}">${ic("plus")}</button><button class="icb" data-act="imZout" aria-label="${esc(t("zoomOut"))}">${ic("minus")}</button><button class="icb" data-act="imFit" aria-label="${esc(t("fitAll"))}">${ic("target")}</button></div>
      <div id="sheet" class="sheet" hidden></div>
      <div class="legend" aria-hidden="true"><span><i class="lg-walk"></i>${esc(t("lgWalk"))}</span><span><i class="lg-room"></i>${esc(t("lgShop"))}</span><span><b class="lg-c">A</b>${esc(t("lgLift"))}</span><span><i class="lg-esc"></i>${esc(t("lgEsc"))}</span><span><b class="lg-c">WC</b>${esc(t("lgWc"))}</span><span><b class="lg-c">↦</b>${esc(t("lgEnt"))}</span></div>
      <p class="note tiny">${esc(t("osmCredit"))}</p></div>`;
  }
  function mountIndoor(id, extra) {
    const box = $("#" + id); if (!box) return Promise.resolve(null);
    const scr = S.screen; MAPID = id;
    return ensureModel().then(model => {
      if (S.screen !== scr || !$("#" + id)) return null;
      if (!model.feats.length) { box.innerHTML = `<div class="osm-fail">${ic("layers")}<p>${esc(t("qNone"))}</p></div>`; return null; }
      const level0 = extra && extra.level != null ? extra.level : (model.levels.includes(0) ? 0 : model.levels[model.levels.length - 1] ?? 0);
      IM = WM_IMAP.mount(box, { model, level: level0, colors: COLORS, label: t("indoorMap") + " · " + mallInfo().name, t: (k, o) => t(k, o),
        onPick: f => openSheet(f), onTapEmpty: () => closeSheet(), onTapPoint: p => onMapPos(p), ...(extra || {}) });
      drawFloors(id);
      const ql = $("#qual"); if (ql) ql.innerHTML = qualityCard();
      const dl = $("#dirList"); if (dl) dl.innerHTML = dirHtml(($("#dq") || {}).value || "");
      return IM;
    }).catch(() => { const b = $("#" + id); if (b) b.innerHTML = `<div class="osm-fail">${ic("layers")}<p>${esc(t("osmFail"))}</p><button class="btn sm" data-act="reloadOsm">${ic("refresh")} ${esc(t("retry"))}</button></div>`; const ql = $("#qual"); if (ql) ql.innerHTML = qualityCard(); return null; });
  }
  function drawFloors(id) {
    const el = $("#" + id + "-floors"); if (!el || !MODEL || !IM) return;
    const lv = [...MODEL.levels].sort((a, b) => b - a), cur = IM.level, rt = PLANV && PLANV.legs ? new Set(PLANV.legs.flatMap(L => L.route ? L.route.legs.filter(x => x.pts).map(x => x.l) : [])) : new Set();
    el.innerHTML = lv.length > 1 ? lv.map(l => `<button role="tab" data-act="floor" data-l="${l}" aria-selected="${l === cur}" class="${l === cur ? "on" : ""} ${rt.has(l) ? "has" : ""}" aria-label="${esc(lvl(l))}">${String(l).replace(".", ",")}</button>`).join("") : "";
  }
  function openSheet(f) {
    const s = STORES.find(x => x.id === f.id) || (f.n ? { id: f.id, name: f.n, cat: f.c || "services", levels: f.l, pos: null, feat: f, oh: f.oh, web: f.web, tel: f.tel, wc: f.wc } : null);
    const el = $("#sheet"); if (!el) return;
    if (!s) { const label = { elev: t("lgLift"), wc: t("lgWc"), ent: t("lgEnt"), info: SERVICES.info[S.lang], atm: SERVICES.atm[S.lang], park: SERVICES.parking[S.lang] }[f.k] || f.n || ""; if (!label) return closeSheet(); el.innerHTML = `<div class="sheet-h"><b>${esc(label)}${f.n && f.n !== label ? " · " + esc(f.n) : ""}</b><button class="icb sm" data-act="closeSheet" aria-label="${esc(t("close"))}">${ic("x")}</button></div><p class="sub">${esc((f.l || []).map(lvl).join(", "))}${f.wc ? " · " + esc(t("wc_" + f.wc) || "") : ""}</p>${S.screen === "plan" ? `<button class="btn sm" data-act="hereAt" data-id="${esc(f.id)}">${ic("hand")} ${esc(t("iAmHere"))}</button>` : ""}`; el.hidden = false; IM.select(f); return; }
    const st = { type: "store", id: s.id, name: s.name };
    el.innerHTML = `<div class="sheet-h"><span class="dot" style="--c:${(CATS[s.cat] || CATS.autre).color}">${esc(s.name.charAt(0))}</span><div><b>${esc(s.name)}</b><small>${esc(catLabel(s.cat))} · ${s.levels ? esc(s.levels.map(lvl).join(", ")) : esc(t("lvlNA"))}</small></div><button class="icb sm" data-act="closeSheet" aria-label="${esc(t("close"))}">${ic("x")}</button></div>
      ${s.oh ? `<p class="tiny">${ic("clock")} ${esc(s.oh)}</p>` : ""}${s.wc ? `<p class="tiny">${ic("access")} ${esc(t("wc_" + s.wc))}</p>` : ""}${s.tel ? `<p class="tiny"><a class="link" href="tel:${esc(s.tel.replace(/\s/g, ""))}">${esc(s.tel)}</a></p>` : ""}${s.web ? `<p class="tiny"><a class="link" href="${esc(s.web)}" target="_blank" rel="noopener">${esc(t("website"))} ↗</a></p>` : ""}
      <div class="sheet-a"><button class="btn sm ${hasStop(st) ? "ghost" : ""}" data-act="toggleStop" data-type="store" data-id="${esc(s.id)}" aria-pressed="${hasStop(st)}">${hasStop(st) ? ic("check") + " " + esc(t("added")) : ic("plus") + " " + esc(t("add"))}</button><button class="btn sm" data-act="guideTo" data-id="${esc(s.id)}">${ic("route")} ${esc(t("guideMe"))}</button>${S.screen === "plan" ? `<button class="btn sm ghost" data-act="hereAt" data-id="${esc(s.id)}">${ic("hand")} ${esc(t("iAmHere"))}</button>` : ""}</div>`;
    el.hidden = false; IM && s.feat && IM.select(s.feat);
  }
  function closeSheet() { const el = $("#sheet"); if (el) el.hidden = true; if (IM) IM.select(null); }
  function mountMall() { mountIndoor("imap"); }

  /* ---------- Besoins : recherche + plan ---------- */
  const POPULAR = { fr: ["Nike Air Max", "Pantalon", "Parfum", "iPhone", "Toilettes", "Restaurant", "Pharmacie", "Console"], en: ["Nike Air Max", "Trousers", "Perfume", "iPhone", "Toilets", "Restaurant", "Pharmacy", "Console"], es: ["Nike Air Max", "Pantalón", "Perfume", "iPhone", "Aseos", "Restaurante", "Farmacia", "Consola"] };
  const hasStop = st => S.stops.some(x => x.type === st.type && (st.type === "store" ? x.id === st.id : x.kind === st.kind));
  const stopLabel = st => st.type === "store" ? st.name : SERVICES[st.kind][S.lang];
  let lastRes = null;
  function results() {
    if (!S.q.trim()) return "";
    const r = WM.search(STORES, MODEL, S.q); lastRes = r;
    const why = w => w.map(x => { const [k, v] = x.split(":"); return k === "brand" ? t("whyBrand", { b: BRANDS[v].label }) : k === "tag" ? t("whyTag", { w: v }) : t("whyCat", { c: catLabel(v) }); }).join(" · ");
    let h = "";
    r.services.forEach(k => { if (!SERVICES[k]) return; const n = WM.services(MODEL, k).length, st = { type: "svc", kind: k }; h += `<div class="res svc"><span class="dot">${esc(SERVICES[k].glyph)}</span><span class="res-t"><b>${esc(SERVICES[k][S.lang])}</b><small>${n ? esc(t("svcFound", { n })) : esc(t("svcNone"))}</small></span>${n ? `<button class="btn sm ${hasStop(st) ? "ghost" : ""}" data-act="toggleStop" data-type="svc" data-k="${k}" aria-pressed="${hasStop(st)}">${hasStop(st) ? ic("check") + " " + esc(t("added")) : esc(t("addSvc"))}</button>` : ""}</div>`; });
    if (r.brands.length) h += `<p class="note">${esc(t("brandNote"))}</p>`;
    if (r.stores.length) h += `<p class="count">${esc(t("nRes", { n: r.stores.length }))}</p>` + r.stores.slice(0, 30).map(({ s, why: w }) => { const st = { type: "store", id: s.id }; return `<div class="res"><span class="dot" style="--c:${(CATS[s.cat] || CATS.autre).color}">${esc(s.name.charAt(0))}</span><span class="res-t"><b>${esc(s.name)}</b><small>${esc(catLabel(s.cat))} · ${s.levels ? esc(s.levels.map(lvl).join(", ")) : s.offLevel != null ? esc(lvl(s.offLevel)) : esc(t("lvlNA"))}</small>${w.length ? `<small class="why">${esc(why(w))}</small>` : ""}${s.pos ? "" : `<small class="warnt">${esc(t("notMapped"))}</small>`}</span><span class="res-a">${s.pos ? `<button class="icb sm" data-act="locate1" data-id="${esc(s.id)}" aria-label="${esc(t("showOnMap", { n: s.name }))}">${ic("pin")}</button><button class="btn sm ${hasStop(st) ? "ghost" : ""}" data-act="toggleStop" data-type="store" data-id="${esc(s.id)}" aria-pressed="${hasStop(st)}">${hasStop(st) ? ic("check") : ic("plus")}<span class="sr">${esc(hasStop(st) ? t("added") : t("add"))} ${esc(s.name)}</span></button>` : ""}</span></div>`; }).join("");
    if (!r.stores.length && !r.services.length) h += `<p class="empty">${esc(t("noRes"))}</p>`;
    return h;
  }
  function stopsHtml() {
    return S.stops.length ? `<ol class="stops">${S.stops.map((st, i) => { const s = st.type === "store" ? STORES.find(x => x.id === st.id) : null; return `<li><span class="st-n">${i + 1}</span><span class="st-t"><b>${esc(stopLabel(st))}</b><small>${st.type === "store" ? (s && s.levels ? esc(s.levels.map(lvl).join(", ")) : esc(t("lvlNA"))) : esc(t("svcNearest"))}</small>${st.type === "store" ? `<label class="spend">${esc(t("spend"))} <input type="number" min="0" step="1" inputmode="numeric" value="${Number(st.spend) || 0}" data-act="spend" data-i="${i}" aria-label="${esc(t("spend"))} ${esc(st.name)}"> €</label>` : ""}</span><span class="st-a">${i > 0 ? `<button class="icb sm" data-act="up" data-i="${i}" aria-label="${esc(t("up"))}">${ic("up")}</button>` : ""}<button class="icb sm" data-act="rm" data-i="${i}" aria-label="${esc(t("remove"))} ${esc(stopLabel(st))}">${ic("x")}</button></span></li>`; }).join("")}</ol><p class="sub">${esc(t("prioHint"))}</p>` : `<p class="empty">${esc(t("noStops"))}</p>`;
  }
  function entrances() { return MODEL ? MODEL.feats.filter(f => f.k === "ent" && f.pt) : []; }
  /* entrées nommées (une par nom et par niveau) + entrées principales sans nom ; sinon toutes */
  function namedEntrances() { const all = entrances(), seen = new Set(), out = []; all.forEach(f => { if (!f.n && f.e !== "main") return; const k = (f.n || "main") + "@" + (f.l || [0])[0]; if (seen.has(k)) return; seen.add(k); out.push(f); }); return out.length ? out.sort((a, b) => (a.n || "").localeCompare(b.n || "", "fr")) : all.slice(0, 12); }
  function startOptions() {
    const opts = [];
    if (S.ipos && S.ipos.mall === S.mall) opts.push(["here", t("myPos") + (S.ipos.label ? " · " + S.ipos.label : "")]);
    namedEntrances().forEach(f => opts.push(["ent:" + f.id, (f.n || t("mainEnt")) + " · " + lvl((f.l || [0])[0])]));
    if (!opts.length) opts.push(["center", t("startCenter")]);
    const cur = S.startEnt || (opts[0] && opts[0][0]);
    return opts.map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(l)}</option>`).join("");
  }
  function vNeeds() {
    return `<div class="maphead"><h1>${esc(t("needsT"))}</h1><span class="sub">${esc(mallInfo().name)}</span></div>
    <div class="needs-grid" id="np">
        <div class="needs-main"><section class="panel"><h2>${ic("search")} ${esc(t("searchT"))}</h2>
          <form class="sbar" id="sform" role="search"><input id="q" autocomplete="off" value="${esc(S.q)}" placeholder="${esc(t("searchPh"))}" aria-label="${esc(t("searchPh"))}" aria-autocomplete="list" aria-controls="sugg"><button class="btn" type="submit">${esc(t("searchBtn"))}</button><ul id="sugg" class="sugg" role="listbox" hidden></ul></form>
          <div class="chips">${POPULAR[S.lang].map(p => `<button class="chip" data-act="quick" data-q="${esc(p)}">${esc(p)}</button>`).join("")}</div>
          <div class="chips svcs">${["wc", "food", "atm", "info", "lift", "exit"].map(k => { const st = { type: "svc", kind: k }; return `<button class="chip ${hasStop(st) ? "on" : ""}" aria-pressed="${hasStop(st)}" data-act="toggleStop" data-type="svc" data-k="${k}">${hasStop(st) ? ic("check") : ic("plus")} ${esc(SERVICES[k][S.lang])}</button>`; }).join("")}</div>
          <div id="results" aria-live="polite">${results()}</div>
        </section>
        </div><div class="needs-side">
        <section class="panel" id="stopsPanel"><h2>${ic("bag")} ${esc(t("myStops", { n: S.stops.length }))}</h2><div id="stopsBox">${stopsHtml()}</div></section>
        <section class="panel"><h2>${ic("clock")} ${esc(t("limitsT"))}</h2>
          <div class="field"><label for="time">${esc(t("time"))}</label><div class="range"><input id="time" type="range" min="15" max="300" step="5" value="${S.time}" data-act="num" data-k="time"><b id="timeV">${S.time} min</b></div></div>
          <div class="grid2"><div class="field"><label for="budget">${esc(t("budget"))} (€)</label><input id="budget" type="number" min="0" step="5" inputmode="numeric" value="${S.budget}" data-act="num" data-k="budget"></div>
          <div class="field"><label for="maxStores">${esc(t("maxStores"))}</label><input id="maxStores" type="number" min="1" max="12" value="${S.maxStores}" data-act="num" data-k="maxStores"></div>
          <div class="field"><label for="visit">${esc(t("visit"))}</label><input id="visit" type="number" min="0" max="120" value="${S.visit}" data-act="num" data-k="visit"></div>
          <div class="field"><label for="from">${esc(t("from"))}</label><select id="from" data-act="from">${startOptions()}</select></div></div>
        </section>
        </div><div class="bar sticky full"><button class="btn big" data-act="generate" ${S.stops.length ? "" : "disabled"}>${ic("route")} ${esc(t("generate"))}</button></div>
      </div>`;
  }
  function refreshNeeds() { const r = $("#results"); if (r) r.innerHTML = results(); const b = $("#stopsBox"); if (b) b.innerHTML = stopsHtml(); const h = $("#stopsPanel h2"); if (h) h.innerHTML = `${ic("bag")} ${esc(t("myStops", { n: S.stops.length }))}`; const g = $("[data-act=generate]"); if (g) g.disabled = !S.stops.length; document.querySelectorAll(".svcs [data-act=toggleStop]").forEach(btn => { const on = hasStop({ type: "svc", kind: btn.dataset.k }); btn.classList.toggle("on", on); btn.setAttribute("aria-pressed", on); btn.innerHTML = `${on ? ic("check") : ic("plus")} ${esc(SERVICES[btn.dataset.k][S.lang])}`; }); updBadge(); highlightResults(); save(); }
  function updBadge() { const tb = document.querySelector(".tabs [data-to=needs]"); if (tb) { const bd = tb.querySelector(".badge"); if (bd) bd.remove(); if (S.stops.length) tb.insertAdjacentHTML("beforeend", `<i class="badge" aria-label="${esc(t("nStops", { n: S.stops.length }))}">${S.stops.length}</i>`); } }
  function highlightResults() { if (!IM || !lastRes) return; IM.highlight(lastRes.stores.filter(x => x.s.feat).slice(0, 30).map(x => x.s.feat.id)); }
  function mountNeeds() { ensureModel().catch(() => {}).then(() => { const r = $("#results"); if (r) r.innerHTML = results(); const f = $("#from"); if (f) f.innerHTML = startOptions(); const b = $("#stopsBox"); if (b) b.innerHTML = stopsHtml(); highlightResults(); }); }
  let suggIdx = -1;
  function bindSearch() {
    const q = $("#q"), list = $("#sugg"); if (!q) return;
    const kinds = { fr: { store: "Magasin", brand: "Marque", product: "Produit", cat: "Catégorie", svc: "Service" }, en: { store: "Shop", brand: "Brand", product: "Product", cat: "Category", svc: "Service" }, es: { store: "Tienda", brand: "Marca", product: "Producto", cat: "Categoría", svc: "Servicio" } };
    const show = () => { const items = WM.suggest(STORES, q.value, S.lang); suggIdx = -1; if (!items.length || document.activeElement !== q) { list.hidden = true; return; } list.innerHTML = items.map((it, i) => `<li role="option" id="sg${i}" data-v="${esc(it.value)}"><span class="sg-k">${esc(kinds[S.lang][it.type])}</span>${esc(it.label)}</li>`).join(""); list.hidden = false; };
    const run = v => { S.q = v; $("#results").innerHTML = results(); highlightResults(); save(); };
    q.addEventListener("input", () => { run(q.value); show(); });
    q.addEventListener("focus", show); q.addEventListener("blur", () => setTimeout(() => { list.hidden = true; }, 150));
    q.addEventListener("keydown", e => { const li = [...list.querySelectorAll("li")]; if (list.hidden || !li.length) return; if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); suggIdx = (suggIdx + (e.key === "ArrowDown" ? 1 : -1) + li.length) % li.length; li.forEach((x, i) => x.classList.toggle("act", i === suggIdx)); q.setAttribute("aria-activedescendant", "sg" + suggIdx); } if (e.key === "Enter" && suggIdx >= 0) { e.preventDefault(); q.value = li[suggIdx].dataset.v; list.hidden = true; run(q.value); } if (e.key === "Escape") list.hidden = true; });
    list.addEventListener("mousedown", e => { const li = e.target.closest("li"); if (li) { e.preventDefault(); q.value = li.dataset.v; list.hidden = true; run(q.value); } });
    $("#sform").addEventListener("submit", e => { e.preventDefault(); list.hidden = true; run(q.value); });
  }

  function openMapModal(s) {
    if (IM) { IM.destroy(); IM = null; }
    const old = $("#mapModal"); if (old) old.remove();
    const w = document.createElement("div"); w.id = "mapModal"; w.className = "modal";
    w.innerHTML = `<div class="modal-box wide" role="dialog" aria-modal="true" aria-labelledby="mmT"><div class="sheet-h"><b id="mmT">${ic("pin")} ${esc(s.name)} · ${esc(s.levels ? s.levels.map(lvl).join(", ") : "")}</b><button class="icb sm" data-act="mapClose" aria-label="${esc(t("close"))}">${ic("x")}</button></div>${indoorBox("mimap")}</div>`;
    document.body.appendChild(w);
    mountIndoor("mimap", { level: s.pos ? s.pos.l : undefined }).then(im => { if (im) { im.select(s.feat); drawFloors("mimap"); openSheet(s.feat); } });
    const c = w.querySelector("[data-act=mapClose]"); if (c) c.focus();
  }

  /* ---------- Calcul du parcours ---------- */
  let PLANV = null, planErr = null;
  function startPos() {
    if (S.startEnt === "here" && S.ipos && S.ipos.mall === S.mall) return { l: S.ipos.l, x: S.ipos.x, y: S.ipos.y };
    const ents = entrances();
    const pick = S.startEnt && S.startEnt.startsWith("ent:") ? ents.find(f => "ent:" + f.id === S.startEnt) : null;
    if (S.ipos && S.ipos.mall === S.mall && !S.startEnt) return { l: S.ipos.l, x: S.ipos.x, y: S.ipos.y };
    const f = pick || namedEntrances().find(e => e.e === "main") || namedEntrances()[0] || ents[0];
    if (f) return { l: (f.l || [0])[0], x: f.pt[0], y: f.pt[1] };
    const lv = MODEL.levels.includes(0) ? 0 : MODEL.levels[0] || 0; return { l: lv, x: 0, y: 0 };
  }
  function buildStops() {
    return S.stops.map(st => {
      if (st.type === "store") { const s = STORES.find(x => x.id === st.id); const cands = s && s.pos ? [{ ...s.pos, room: s.feat && s.feat.k === "room" ? s.feat : null }] : []; return { id: st.id, type: "store", label: st.name, spend: st.spend, pinned: st.pinned, cands }; }
      const list = WM.services(MODEL, st.kind); return { id: "svc:" + st.kind, type: "svc", kind: st.kind, label: SERVICES[st.kind][S.lang], visit: SERVICES[st.kind].minutes, spend: 0, pinned: st.pinned, cands: list.map(x => ({ ...x.pos, room: x.feat && x.feat.k === "room" ? x.feat : null, svcName: x.name })) };
    });
  }
  function compute(fromHere) {
    planErr = null;
    if (!MODEL) { PLANV = null; return null; }
    try {
      const start = fromHere || startPos();
      PLANV = WM.plan(router(), MODEL, { needs: S.needs, stops: buildStops(), start, time: S.time, budget: S.budget, maxStores: S.maxStores, visit: S.visit, lang: S.lang });
      PLANV.start = start;
    } catch (e) { PLANV = null; planErr = e; }
    return PLANV;
  }
  const allSteps = () => PLANV ? PLANV.legs.flatMap((L, li) => L.steps.map((s, k) => ({ ...s, leg: li, k, last: k === L.steps.length - 1 }))) : [];

  /* ---------- GPS extérieur ---------- */
  const SVM = { foot: ["walk", "modeFoot"], bike: ["bike", "modeBike"], car: ["car", "modeCar"], transit: ["bus", "modeTransit"] };
  const svMode = () => SVM[S.svMode] ? S.svMode : "foot";
  const svTarget = () => { const id = S.svTarget && MALLS[S.svTarget] ? S.svTarget : S.mall, m = MALLS[id]; return { id, name: m.name, lat: m.lat, lon: m.lon }; };
  let svInfo = null, svLastList = 0;
  function vGps() {
    const tg = svTarget();
    return `<div class="gps">
      <div class="gps-head"><h1 class="sr">${esc(t("gpsT"))}</h1>
        <div class="sv-modes" role="radiogroup" aria-label="${esc(t("svModeT"))}">${Object.keys(SVM).map(m => `<button role="radio" aria-checked="${svMode() === m}" class="${svMode() === m ? "on" : ""}" data-act="svMode" data-m="${m}">${ic(SVM[m][0])} <span>${esc(t(SVM[m][1]))}</span></button>`).join("")}</div>
        <label class="pill dest">${ic("flag")}<span class="sr">${esc(t("destL"))}</span><select data-act="svDest" aria-label="${esc(t("destL"))}">${Object.keys(MALLS).sort((a, b) => S.me ? km(S.me, MALLS[a]) - km(S.me, MALLS[b]) : (FEATURED.indexOf(a) < 0 ? 99 : FEATURED.indexOf(a)) - (FEATURED.indexOf(b) < 0 ? 99 : FEATURED.indexOf(b))).map(id => `<option value="${id}" ${id === tg.id ? "selected" : ""}>${esc(MALLS[id].name)}${S.me ? " · " + kmTxt(km(S.me, MALLS[id])) + " km" : ""}</option>`).join("")}</select></label>
      </div>
      <div class="gps-body">
        <div class="sv-wrap">
          <div id="sv" class="sv-map" role="region" aria-label="${esc(t("svMap"))}"><div class="sv-loading">${ic("globe")}<p>${esc(t("svLoading"))}</p></div></div>
          <div id="svtop" class="sv-top" aria-live="polite" hidden></div>
          <div class="sv-ctl"><button class="icb" data-act="svRecenter" aria-label="${esc(t("svRecenter"))}" title="${esc(t("svRecenter"))}">${ic("target")}</button><button class="icb" data-act="svZin" aria-label="${esc(t("zoomIn"))}">${ic("plus")}</button><button class="icb" data-act="svZout" aria-label="${esc(t("zoomOut"))}">${ic("minus")}</button><button class="icb sv-3d" data-act="sv3d" aria-label="${esc(t("sv3d"))}" title="${esc(t("sv3d"))}"><b id="sv3dl">${S.sv2d ? "2D" : "3D"}</b></button><button class="icb" data-act="svCompass" aria-label="${esc(t("svCompass"))}" title="${esc(t("svCompass"))}">${ic("compass")}</button></div>
        </div>
        <aside class="gps-side" id="svside" aria-live="polite"><p class="sv-gps">${esc(t("svGpsWait"))}</p></aside>
      </div>
      <p class="note tiny">${esc(t("svNote"))}</p></div>`;
  }
  const hhmm = iso => { try { return new Date(iso).toLocaleTimeString(S.lang, { hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } };
  const durTxt = s => { const m = Math.max(1, Math.round(s / 60)); return m >= 60 ? Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") : m + " min"; };
  const MODE_IC = { WALK: "walk", BUS: "bus", COACH: "bus", TRAM: "bus", SUBWAY: "route", METRO: "route", RAIL: "route", REGIONAL_RAIL: "route", REGIONAL_FAST_RAIL: "route", SUBURBAN: "route", HIGHSPEED_RAIL: "route", LONG_DISTANCE: "route", BIKE: "bike", CAR: "car", FERRY: "route" };
  const legChip = L => L.walk ? `<span class="lchip walk">${ic("walk")}${L.min}′</span>` : `<span class="lchip" style="--lc:${esc(L.color)};--lt:${esc(L.text)}">${ic(MODE_IC[L.mode] || "route")}<b>${esc(L.line || "?")}</b></span>`;
  function svPaint(i) {
    svInfo = i;
    const top = $("#svtop"), side = $("#svside"); if (!top || !side) return;
    const rc = $("[data-act=svRecenter]"); if (rc) rc.classList.toggle("on", !i.follow);
    const b3 = $("[data-act=sv3d]"); if (b3) { b3.hidden = i.engine === "2d"; const l3 = $("#sv3dl"); if (l3) l3.textContent = i.is3d ? "3D" : "2D"; }
    const cp = $("[data-act=svCompass]"); if (cp) cp.classList.toggle("on", !!i.compass);
    const KIND = { left: "tl", "slight left": "tl", "sharp left": "tl", right: "tr", "slight right": "tr", "sharp right": "tr", uturn: "back", arrive: "pin", walk: "walk", ride: "bus", off: "flag" };
    if (i.arrived && i.target) { top.hidden = false; top.className = "sv-top done"; top.innerHTML = `<span class="sv-turn">${ic("check")}</span><div><p class="big">${esc(t("svArrived", { m: i.target.name }))}</p><button class="btn sm" data-act="goInside">${esc(t("svIndoor"))}</button></div>`; }
    else if (i.route) { top.hidden = false; top.className = "sv-top"; top.innerHTML = `<span class="sv-turn">${ic(KIND[i.route.kind] || "up")}</span><div><p class="big">${esc(i.route.text)}</p>${i.route.straight ? `<small>${esc(t("svStraight"))}</small>` : ""}</div>`; }
    else if (i.routing) { top.hidden = false; top.className = "sv-top"; top.innerHTML = `<span class="sv-turn">${ic("route")}</span><div><p class="big">${esc(t("svRouting"))}</p></div>`; }
    else top.hidden = true;
    const gpsTxt = i.gps === "ok" ? t("svGpsOk", { m: i.me && i.me.acc ? Math.round(i.me.acc) : "?" }) : i.gps === "denied" ? t("svGpsDenied") : i.gps === "off" ? t("svGpsOff") : t("svGpsWait");
    let h = `<p class="sv-gps ${i.gps === "ok" ? "ok" : i.gps === "wait" ? "" : "warn"}"><i></i>${esc(gpsTxt)}</p>`;
    if (i.target) h += `<p class="sv-dest">${ic("flag")} <b>${esc(i.target.name)}</b></p>`;
    if (i.route && !i.arrived) {
      const min = Math.max(1, Math.round(i.mode !== "foot" && i.route.remS ? i.route.remS / 60 : i.route.rem / ({ foot: 1.25, bike: 4.2, car: 8, transit: 6 }[i.mode] || 1.25) / 60));
      h += `<div class="sv-eta"><b>${esc(min >= 60 ? Math.floor(min / 60) + " h " + String(min % 60).padStart(2, "0") : min + " min")}</b><span>${esc(i.route.remTxt)} · ${esc(t("svLeft"))}</span></div>`;
    }
    if (i.mode === "transit" && i.transit) {
      if (i.transit.itins.length) h += `<div class="itins" role="listbox" aria-label="${esc(t("itinsT"))}">${i.transit.itins.map((it, k) => `<button role="option" aria-selected="${k === i.transit.sel}" class="itin ${k === i.transit.sel ? "on" : ""}" data-act="svItin" data-i="${k}"><span class="itin-h"><b>${esc(durTxt(it.duration))}</b><span>${esc(hhmm(it.start))} → ${esc(hhmm(it.end))} · ${esc(t("transfers", { n: it.transfers }))}</span></span><span class="itin-legs">${it.legs.map(legChip).join('<i class="sep">›</i>')}</span></button>`).join("")}</div>`;
      const it = i.transit.itins[i.transit.sel];
      if (it) h += `<ol class="tlegs">${it.legs.map(L => L.walk ? `<li class="tl-walk">${ic("walk")} <span>${esc(t("tWalkTo", { to: L.to === "END" ? i.target.name : L.to, min: L.min }))}<small>${Math.round(L.dist)} m</small></span></li>` : `<li class="tl-ride"><span class="lchip" style="--lc:${esc(L.color)};--lt:${esc(L.text)}">${ic(MODE_IC[L.mode] || "route")}<b>${esc(L.line)}</b></span><span><b>${esc(L.from)}</b> · ${esc(hhmm(L.dep))}${L.rt ? ` <i class="rt">${esc(t("realtime"))}</i>` : ""}<small>${esc(t("towards", { h: L.head }))} · ${esc(t("nStopsT", { n: L.stops }))} · ${L.min} min</small><b>${esc(L.to)}</b> · ${esc(hhmm(L.arr))}${L.alerts.length ? `<small class="warnt">${esc(L.alerts[0])}</small>` : ""}</span></li>`).join("")}</ol>`;
      if (!i.transit.itins.length && !i.routing) h += `<p class="note warn">${esc(i.transit.error ? t("transitErr") : t("transitNone"))}</p>`;
    } else if (i.err) h += `<p class="note warn">${esc(t("transitErr"))}</p>`;
    if (i.far && i.mode === "foot" && !i.arrived) h += `<p class="sv-hint">${esc(t("svFar"))} <button class="linkbtn" data-act="svMode" data-m="transit">${esc(t("modeTransit"))}</button></p>`;
    if (!i.me && i.ready && i.gps !== "ok") h += `<p class="sv-hint">${esc(t("svNeedPos"))}</p>${i.gps === "denied" || i.gps === "off" ? `<div class="field city"><label for="city">${esc(t("cityPick"))}</label><select id="city" data-act="city"><option value="">—</option>${CITIES.map((c, k) => `<option value="${k}">${esc(c[0])}</option>`).join("")}</select></div>` : ""}`;
    if (i.arrived) h += `<button class="btn big" data-act="goInside">${ic("layers")} ${esc(t("svIndoor"))}</button>`;
    else h += `<button class="btn ghost sm" data-act="goInside">${ic("layers")} ${esc(t("alreadyIn"))}</button>`;
    side.innerHTML = h;
  }
  function mountGps() {
    const el = $("#sv"); if (!el) return;
    WM_STREET.mount(el, {
      lang: S.lang, me: S.me, center: S.me || { lat: mallInfo().lat, lon: mallInfo().lon }, is3d: !S.sv2d, target: svTarget(), mode: svMode(), wheel: S.needs.includes("wheel"),
      malls: Object.keys(MALLS).map(id => ({ id, name: MALLS[id].name, lat: MALLS[id].lat, lon: MALLS[id].lon, lite: !MALLS[id].stores.length })),
      speak: txt => speak(txt), buzz, onInfo: svPaint,
      onPos: (lat, lon) => { S.me = { lat, lon }; if (Date.now() - svLastList > 10000) { svLastList = Date.now(); save(); } },
      onPick: id => { S.svTarget = id; save(); WM_STREET.setTarget(svTarget()); const sel = $("[data-act=svDest]"); if (sel) sel.value = id; },
      onArrive: () => buzz(),
      onError: () => { const m = $("#sv"); if (m) m.innerHTML = `<div class="osm-fail">${ic("globe")}<p>${esc(t("svFail"))}</p></div>`; }
    });
  }
  function goInside() {
    const tg = svTarget();
    if (tg.id !== S.mall) setMall(tg.id);
    /* entrée la plus proche de la dernière position GPS : point de départ réel de la navigation intérieure */
    ensureModel().then(() => {
      if (S.me && MODEL) { const [x, y] = WM_INDOOR.toXY(MODEL, S.me.lat, S.me.lon); const ents = entrances(); let best = null, bd = Infinity; ents.forEach(f => { const d = Math.hypot(f.pt[0] - x, f.pt[1] - y); if (d < bd) { bd = d; best = f; } }); if (best && bd < 250) { S.startEnt = "ent:" + best.id; setPos({ l: (best.l || [0])[0], x: best.pt[0], y: best.pt[1], src: "gps", label: best.n || t("lgEnt") }); } }
      if (S.stops.length) { compute(); S.navStep = 0; S.navStart = S.navStart || Date.now(); go("plan"); } else go("needs");
    }).catch(() => go("mall"));
  }

  /* ---------- Parcours : navigation intérieure ---------- */
  let follow = true;
  function vPlan() {
    return `<div class="split plan">
      <section class="mapcol"><div class="maphead"><h1>${esc(t("planT"))}</h1><span class="sub">${esc(mallInfo().name)}</span></div>${indoorBox("imap")}
        <div class="poscard" id="poscard">${posCard()}</div></section>
      <aside class="sidecol" id="navp">${navPanel()}</aside></div>`;
  }
  function navPanel() {
    if (!MODEL) return MODEL_ERR ? `<p class="note warn">${esc(t("osmFail"))}</p>` : `<p class="sub">${esc(t("loadingPlan"))}</p>`;
    if (!S.stops.length) return `<section class="panel"><p class="empty">${esc(t("planEmpty"))}</p><button class="btn" data-act="goto" data-to="needs">${ic("search")} ${esc(t("toNeeds"))}</button></section>`;
    if (!PLANV) compute();
    if (!PLANV) return `<p class="note warn">${esc(t("planFail"))}</p>`;
    const p = PLANV, steps = allSteps(), i = Math.min(S.navStep, Math.max(0, steps.length - 1)), st = steps[i], finished = S.navStep >= steps.length && steps.length;
    const sLeft = steps.slice(i).reduce((a, s) => a + (s.d || 0), 0);
    const bar = (v, max) => `<div class="meter ${v > max ? "over" : ""}"><i style="width:${Math.min(100, max ? v / max * 100 : 0)}%"></i></div>`;
    const accNote = S.needs.some(n => ["wheel", "walk"].includes(n)) ? `<p class="note ${p.legs.some(L => L.route && L.route.legs.some(x => x.link && x.link.type === "elev")) ? "" : "ok"}">${esc(t("accRoute"))}</p>` : "";
    return `${finished ? `<div class="stepcard done"><p class="big">${esc(t("done"))}</p><div class="ctl"><button class="btn" data-act="newRoute">${esc(t("newRoute"))}</button></div></div>` : st ? `
      <div class="stepcard ${S.needs.includes("deaf") ? "visual" : ""}" aria-live="assertive">
        <span class="stepn">${esc(t("stepOf", { a: i + 1, b: steps.length }))} · ${esc(lvl(st.l))} · ${esc(t("toStop", { n: p.legs[st.leg].stop.label }))}</span>
        <p class="big">${esc(st.text)}</p>
        <small>${esc(t("remaining", { m: Math.round(sLeft), t: Math.max(1, Math.round(sLeft / p.prof.speed / 60)) }))}</small>
        <div class="ctl"><button class="btn ghost" data-act="prev" ${i === 0 ? "disabled" : ""}>${ic("back")} ${esc(t("prev"))}</button><button class="btn ghost" data-act="repeat">${ic("vol")} ${esc(t("repeat"))}</button><button class="btn" data-act="next">${i === steps.length - 1 ? esc(t("finish")) : esc(t("nextStep"))}</button></div>
      </div>` : `<p class="note warn">${esc(t("noRouteAll"))}</p>`}
      ${p.approx ? `<p class="note warn">${esc(t("approxRoute"))}</p>` : ""}${accNote}
      <section class="panel"><h2>${ic("route")} ${esc(t("summaryT"))}</h2>
        <div class="kpis"><div class="kpi">${ic("clock")}<span>${esc(t("tTime"))}</span><b>${p.totalMin} min</b><small>${esc(t("walkOnly", { m: p.walkMin }))}</small>${bar(p.totalMin, S.time)}</div><div class="kpi">${ic("walk")}<span>${esc(t("tDist"))}</span><b>${p.meters} m</b><small>${esc(t("nStops", { n: p.ordered.length }))}</small></div><div class="kpi">${ic("euro")}<span>${esc(t("tBudget"))}</span><b>${p.spend} €</b><small>${esc(t("ofMax", { v: S.budget + " €" }))}</small>${bar(p.spend, S.budget)}</div></div>
        ${p.over ? `<p class="note warn">${esc(t("overStill", { r: t("reason_" + p.over) }))}</p>` : ""}
        <ol class="timeline"><li class="tl-start"><span class="tl-dot">${ic("pin")}</span><span><b>${esc(S.ipos && S.ipos.mall === S.mall && (S.startEnt === "here" || !S.startEnt) ? t("myPos") : t("startPoint"))}</b><small>${esc(lvl(p.start.l))}</small></span></li>
          ${p.legs.map((L, k) => { const done = steps.findIndex(s => s.leg === k && s.last) < i; return `<li><span class="tl-walk">${L.error ? esc(t("legNoRoute")) : `${Math.round(L.meters)} m · ${Math.max(1, Math.round(L.seconds / 60))} min${L.route && L.route.legs.some(x => x.link) ? " · " + esc(L.route.legs.filter(x => x.link).map(x => t("via_" + x.link.type)).join(", ")) : ""}`}</span></li><li class="${done ? "past" : ""}"><span class="tl-dot n">${done ? ic("check") : k + 1}</span><span><b>${esc(L.stop.label)}</b><small>${esc(lvl(L.stop.to.l))}${L.stop.type === "store" ? " · " + (Number(L.stop.spend) || 0) + " €" : ""}</small></span><button class="icb sm" data-act="jumpLeg" data-i="${k}" aria-label="${esc(t("goToStop", { n: L.stop.label }))}">${ic("route")}</button></li>`; }).join("")}
        </ol>
        ${p.removed.length ? `<p class="sub">${esc(t("removedT"))}</p>${p.removed.map(r => `<div class="res"><span class="res-t"><b>${esc(r.label)}</b><small>${esc(t("reason_" + r.reason))}</small></span>${["time", "budget", "max"].includes(r.reason) ? `<button class="btn sm ghost" data-act="keep" data-id="${esc(r.id)}">${esc(t("keep"))}</button>` : ""}</div>`).join("")}` : ""}
      </section>
      <details class="panel"><summary>${esc(t("allSteps", { n: steps.length }))}</summary><ol class="steplist">${steps.map((s, k) => `<li class="${k === i ? "cur" : k < i ? "past" : ""}"><button data-act="jump" data-i="${k}"><span>${k + 1}</span>${esc(s.text)}<small>${esc(lvl(s.l))}</small></button></li>`).join("")}</ol></details>
      ${visitCard()}
      <div class="bar"><button class="btn ghost" data-act="goto" data-to="needs">${esc(t("edit"))}</button><button class="btn ghost" data-act="goto" data-to="gps">${ic("compass")} ${esc(t("tabs").split("|")[3])}</button></div>`;
  }
  function posCard() {
    const p = S.ipos && S.ipos.mall === S.mall ? S.ipos : null;
    const srcTxt = p ? t("src_" + p.src) : t("posNone");
    return `<div class="pos-h"><b>${ic("target")} ${esc(t("posT"))}</b><span class="${p ? "ok" : "warnt"}">${esc(srcTxt)}${p && p.label ? " · " + esc(p.label) : ""}</span></div>
      <div class="pos-a"><button class="btn sm" data-act="scanQR">${ic("qr")} ${esc(t("scanQR"))}</button><button class="btn sm ${pickingPos ? "" : "ghost"}" data-act="pickPos" aria-pressed="${pickingPos}">${ic("hand")} ${esc(pickingPos ? t("tapNow") : t("iAmHere"))}</button><button class="btn sm ${stepsOn ? "" : "ghost"}" data-act="stepsToggle" aria-pressed="${stepsOn}">${ic("steps")} ${esc(stepsOn ? t("stepsOn") : t("stepsBtn"))}</button><button class="btn sm ${gpsIn ? "" : "ghost"}" data-act="gpsIn" aria-pressed="${gpsIn}">${ic("compass")} GPS</button></div>
      <p class="tiny">${esc(posMsg || t("posHelp"))}</p>`;
  }
  let pickingPos = false, stepsOn = false, gpsIn = false, posMsg = "", stepAlong = null;
  function setPos(p) {
    S.ipos = { mall: S.mall, l: p.l, x: p.x, y: p.y, src: p.src, label: p.label || "", acc: p.acc, h: p.h, at: Date.now() };
    if (p.src !== "steps") stepAlong = null;
    save();
    if (IM) { if (IM.level !== p.l && p.src !== "gps") { IM.setLevel(p.l); drawFloors(MAPID); } IM.setMe({ l: p.l, x: p.x, y: p.y, h: p.h, acc: p.acc, src: p.src }); }
    const pc = $("#poscard"); if (pc) pc.innerHTML = posCard();
    if (S.screen === "plan") followPos(p);
  }
  function onMapPos(p) { pickingPos = false; if (IM) IM.pick(false); const near = nearestNamed(p); setPos({ ...p, src: "tap", label: near ? t("nearShop", { n: near }) : "" }); posMsg = t("posSet"); const pc = $("#poscard"); if (pc) pc.innerHTML = posCard(); }
  function nearestNamed(p) { if (!MODEL) return ""; let best = "", bd = 15; MODEL.feats.forEach(f => { if (!f.n || !(f.k === "room" || f.k === "shop") || !(f.l || []).includes(p.l)) return; const c = f.pt || WM_INDOOR.centroid(f.p); const d = f.p && WM_INDOOR.inPoly([p.x, p.y], f.p) ? 0 : Math.hypot(c[0] - p.x, c[1] - p.y); if (d < bd) { bd = d; best = f.n; } }); return best; }
  /* la position réelle fait avancer la navigation, ou recalcule l'itinéraire si on s'en écarte */
  let lastRecalc = 0;
  function followPos(p) {
    if (!PLANV) return;
    const steps = allSteps(); if (!steps.length) return;
    const i = Math.min(S.navStep, steps.length - 1), legI = steps[i].leg, L = PLANV.legs[legI]; if (!L || !L.route) return;
    const pr = WM_INDOOR.project(L.route, p);
    if (pr.off > 12 && p.src !== "steps" && (p.acc == null || p.acc < 20)) {
      if (Date.now() - lastRecalc < 4000) return;
      lastRecalc = Date.now();
      const doneIds = PLANV.legs.slice(0, legI).map(x => x.stop.id);
      const keep = S.stops.filter(st => !doneIds.includes(st.type === "store" ? st.id : "svc:" + st.kind));
      const saved = S.stops; S.stops = keep; compute({ l: p.l, x: p.x, y: p.y }); S.stops = saved; S.navStep = 0;
      announce(t("recalc")); speak(t("recalc"));
      refreshPlanView(); return;
    }
    let k = steps.findIndex((s, j) => s.leg === legI && j >= i && s.s > pr.s + 3); if (k < 0) k = steps.findIndex(s => s.leg === legI && s.last);
    const legEnd = steps.findIndex(s => s.leg === legI && s.last);
    if (pr.total - pr.s < 6 && legEnd >= 0) k = legEnd + 1 <= steps.length ? legEnd + (steps[legEnd + 1] ? 1 : 0) : legEnd;
    const nk = Math.max(i, k - 1);
    if (nk !== S.navStep) { S.navStep = nk; refreshPlanView(true); }
  }
  function refreshPlanView(speakIt) {
    const np = $("#navp"); if (np) np.innerHTML = navPanel();
    syncPlanMap();
    if (speakIt) announceStep(true);
    save();
  }
  function syncPlanMap() {
    if (!IM || !PLANV) return;
    const steps = allSteps(); const i = Math.min(S.navStep, Math.max(0, steps.length - 1)), st = steps[i];
    const L = st ? PLANV.legs[st.leg] : null;
    IM.setRoute(L && L.route ? L.route : null);
    IM.setStops(PLANV.legs.map((x, k) => ({ l: x.stop.to.l, x: x.stop.to.x, y: x.stop.to.y, n: k + 1 })));
    if (st && IM.level !== st.l) IM.setLevel(st.l);
    drawFloors(MAPID);
    if (S.ipos && S.ipos.mall === S.mall) IM.setMe({ l: S.ipos.l, x: S.ipos.x, y: S.ipos.y, h: S.ipos.h, acc: S.ipos.acc, src: S.ipos.src });
    if (st && follow) { if (S.simple || st.kind === "go" || st.kind === "arrive") IM.focus(st.at, S.simple ? 45 : 60); else IM.focus(st.at, 50); }
  }
  function announceStep(force) { const steps = allSteps(), st = steps[Math.min(S.navStep, steps.length - 1)]; if (!st) return; announce(st.text); if (force) { speak(st.text); buzz(); } }
  function mountPlan() {
    follow = true;
    mountIndoor("imap").then(im => {
      if (!im) { const np = $("#navp"); if (np) np.innerHTML = navPanel(); return; }
      if (S.stops.length) compute();
      const np = $("#navp"); if (np) np.innerHTML = navPanel();
      syncPlanMap();
      if (!PLANV || !PLANV.legs.length) { if (S.ipos && S.ipos.mall === S.mall) IM.setMe({ l: S.ipos.l, x: S.ipos.x, y: S.ipos.y, src: S.ipos.src }); }
      announceStep(false);
    });
  }
  function visitCard() {
    const spent = S.exp.reduce((a, e) => a + e.a, 0), left = S.budget - spent;
    const tl = Math.max(0, S.time * 60 - Math.floor((Date.now() - (S.navStart || Date.now())) / 1000));
    const shops = PLANV ? PLANV.ordered.filter(s => s.type === "store") : [];
    return `<section class="panel visit"><h2>${ic("clock")} ${esc(t("visitT"))}</h2>
      <div class="vrow"><div><span>${esc(t("timeLeft"))}</span><b id="tleft">${fmtT(tl)}</b></div><div><span>${esc(t("budgetLeft"))}</span><b class="${left < 0 ? "neg" : ""}">${fmtE(left)} €</b></div></div>
      ${left < 0 ? `<p class="note warn">${esc(t("overBudget", { n: fmtE(-left) }))}</p>` : ""}
      ${S.exp.length ? `${S.exp.map((e, i) => `<div class="exp"><span>${esc(e.s)}</span><span class="exp-r"><b>${fmtE(e.a)} €</b><button class="icb sm" data-act="delExp" data-i="${i}" aria-label="${esc(t("remove"))}">${ic("x")}</button></span></div>`).join("")}` : ""}
      ${shops.length ? `<form class="addexp" id="expForm"><div class="field"><label for="es">${esc(t("shopSel"))}</label><select id="es">${shops.map(s => `<option>${esc(s.label)}</option>`).join("")}</select></div><div class="field"><label for="ea">${esc(t("amount"))}</label><input id="ea" type="number" min="0.01" step="0.01" inputmode="decimal" required></div><button class="btn sm" type="submit">${esc(t("addExp"))}</button></form>` : ""}
      ${S.car ? `<p class="tiny">${ic("car")} ${esc(t("carSaved", { p: S.car }))}</p>` : ""}</section>`;
  }
  const fmtE = n => (Math.round(n * 100) / 100).toLocaleString(S.lang, { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const fmtT = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`; };
  setInterval(() => { const el = $("#tleft"); if (el && S.navStart) el.textContent = fmtT(Math.max(0, S.time * 60 - Math.floor((Date.now() - S.navStart) / 1000))); }, 20000);

  /* ---------- QR code : fenêtre de scan ---------- */
  let qrOpen = false, qrMsg = "";
  function qrModal() { return qrOpen ? `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="qrT"><div class="modal-box"><div class="sheet-h"><b id="qrT">${ic("qr")} ${esc(t("scanQR"))}</b><button class="icb sm" data-act="qrClose" aria-label="${esc(t("close"))}">${ic("x")}</button></div><video id="qrv" class="qrv" muted playsinline></video><p class="tiny" id="qrmsg">${esc(qrMsg || t("qrHelp"))}</p></div></div>` : ""; }
  function openQR() {
    qrOpen = true; qrMsg = ""; const wrap = document.createElement("div"); wrap.id = "qrwrap"; wrap.innerHTML = qrModal(); document.body.appendChild(wrap);
    const v = $("#qrv");
    WM_IPOS.scan(v, text => { const r = WM_IPOS.parseLink(text); closeQR(); if (!r) { posMsg = t("qrBad"); const pc = $("#poscard"); if (pc) pc.innerHTML = posCard(); return; } if (r.mall !== S.mall) { setMall(r.mall); pendingQR = r; render(); return; } pendingQR = r; applyPendingQR(); posMsg = t("posSet"); const pc = $("#poscard"); if (pc) pc.innerHTML = posCard(); },
      err => { const m = $("#qrmsg"); if (m) m.textContent = err === "denied" ? t("camDenied") : t("camErr"); });
  }
  function closeQR() { qrOpen = false; WM_IPOS.stopScan(); const w = $("#qrwrap"); if (w) w.remove(); }

  /* ---------- Divers ---------- */
  function setMall(id) { if (S.mall === id) return; S.mall = id; S.stops = []; S.navStep = 0; S.startEnt = ""; PLANV = null; MODEL = null; MODEL_FOR = null; ROUTER = null; STORES = []; lastRes = null; S.svTarget = id; }
  let locMsg = "";
  function locate() {
    try { navigator.geolocation.getCurrentPosition(p => { S.me = { lat: p.coords.latitude, lon: p.coords.longitude }; const r = $("#mrows"); if (r) r.innerHTML = mallList(); save(); }, () => { locMsg = t("locFail"); announce(locMsg); }, { timeout: 8000, maximumAge: 600000 }); } catch (e) {}
  }

  /* ---------- Événements ---------- */
  document.addEventListener("click", e => {
    const el = e.target.closest("[data-act]"); if (!el || el.tagName === "SELECT" || el.tagName === "INPUT" && el.type !== "button") return;
    const a = el.dataset.act, d = el.dataset;
    switch (a) {
      case "home": go("home"); break;
      case "goto": if (S.screen === "account") readAcc(); if (d.to === "plan" && S.stops.length && MODEL) { compute(); S.navStart = S.navStart || Date.now(); } go(d.to); break;
      case "contrast": S.contrast = !S.contrast; render(); break;
      case "size": S.size = +d.i; readAcc(); render(); break;
      case "resetAll": if (!resetSure) { resetSure = true; render(); break; } try { localStorage.removeItem("whereMall3"); } catch (e2) {} S = { ...DEFAULT, acc: { ...DEFAULT.acc }, stops: [], exp: [] }; resetSure = false; PLANV = null; go("home"); break;
      case "pickMall": setMall(d.id); save(); render(); break;
      case "locate": locate(); break;
      case "reloadOsm": MODEL = null; MODEL_FOR = null; ROUTER = null; PLANV = null; teardown(); const box = $("#imap"); if (box) box.innerHTML = `<div class="sv-loading">${ic("layers")}<p>${esc(t("loadingPlan"))}</p></div>`; ensureModel(true).then(() => render()).catch(() => render()); break;
      case "floor": if (IM) { IM.setLevel(+d.l); follow = false; drawFloors(MAPID); } break;
      case "imZin": IM && IM.zoomIn(); follow = false; break;
      case "imZout": IM && IM.zoomOut(); follow = false; break;
      case "imFit": follow = true; if (IM) { if (S.screen === "plan" && PLANV) syncPlanMap(); else IM.fit(); } break;
      case "closeSheet": closeSheet(); break;
      case "quick": S.q = d.q; const q = $("#q"); if (q) q.value = d.q; refreshNeeds(); break;
      case "locate1": { const s = STORES.find(x => x.id === d.id); if (!s || !s.feat) break; if (IM && S.screen !== "needs") { IM.select(s.feat); drawFloors(MAPID); openSheet(s.feat); break; } openMapModal(s); break; }
      case "mapClose": { if (IM) { IM.destroy(); IM = null; } const mm = $("#mapModal"); if (mm) mm.remove(); refreshNeeds(); break; }
      case "dirPick": { const s = STORES.find(x => x.id === d.id); if (s && s.feat && IM) { IM.select(s.feat); drawFloors(MAPID); openSheet(s.feat); if (window.innerWidth < 900) $(".mapcol").scrollIntoView({ behavior: "smooth" }); } break; }
      case "toggleStop": {
        const st = d.type === "store" ? (() => { const s = STORES.find(x => x.id === d.id); return s ? { type: "store", id: s.id, name: s.name, spend: 0 } : null; })() : { type: "svc", kind: d.k };
        if (!st) break;
        if (hasStop(st)) S.stops = S.stops.filter(x => !(x.type === st.type && (st.type === "store" ? x.id === st.id : x.kind === st.kind))); else S.stops.push(st);
        PLANV = null; S.navStep = 0;
        if (S.screen === "needs") refreshNeeds(); else { save(); updBadge(); const sh = $("#sheet"); if (sh && !sh.hidden && d.type === "store") { const s = STORES.find(x => x.id === d.id); if (s && s.feat) openSheet(s.feat); } }
        announce(hasStop(st) ? t("addedA", { n: stopLabel(st) }) : t("removedA", { n: stopLabel(st) }));
        break;
      }
      case "guideTo": { const s = STORES.find(x => x.id === d.id); if (!s) break; if (!S.stops.some(x => x.id === s.id)) S.stops.unshift({ type: "store", id: s.id, name: s.name, spend: 0, pinned: true }); PLANV = null; S.navStep = 0; S.navStart = S.navStart || Date.now(); go("plan"); break; }
      case "rm": S.stops.splice(+d.i, 1); PLANV = null; refreshNeeds(); break;
      case "up": { const i = +d.i; [S.stops[i - 1], S.stops[i]] = [S.stops[i], S.stops[i - 1]]; PLANV = null; refreshNeeds(); break; }
      case "generate": if (!S.stops.length) break; S.navStep = 0; S.navStart = Date.now(); PLANV = null; go("plan"); break;
      case "keep": { const st = S.stops.find(x => (x.type === "store" ? x.id : "svc:" + x.kind) === d.id); if (st) st.pinned = true; compute(); refreshPlanView(); break; }
      case "next": { const n = allSteps().length; S.navStep = Math.min(n, S.navStep + 1); follow = true; refreshPlanView(true); break; }
      case "prev": S.navStep = Math.max(0, S.navStep - 1); follow = true; refreshPlanView(true); break;
      case "jump": S.navStep = +d.i; follow = true; refreshPlanView(true); break;
      case "jumpLeg": { const k = allSteps().findIndex(s => s.leg === +d.i); if (k >= 0) { S.navStep = k; follow = true; refreshPlanView(true); } break; }
      case "repeat": { const st = allSteps()[S.navStep]; if (st) { speak(st.text, true); buzz(); } break; }
      case "newRoute": S.stops = []; S.navStep = 0; S.exp = []; S.navStart = null; PLANV = null; go("needs"); break;
      case "delExp": S.exp.splice(+d.i, 1); refreshPlanView(); break;
      case "scanQR": openQR(); break;
      case "qrClose": closeQR(); break;
      case "pickPos": pickingPos = !pickingPos; if (IM) IM.pick(pickingPos); posMsg = pickingPos ? t("tapHelp") : ""; { const pc = $("#poscard"); if (pc) pc.innerHTML = posCard(); } break;
      case "hereAt": { const p = WM_IPOS.posOfFeature(MODEL, d.id.startsWith("o:") ? "" : d.id); if (p) { setPos({ l: IM ? (p.feat.l && p.feat.l.includes(IM.level) ? IM.level : p.l) : p.l, x: p.x, y: p.y, src: "tap", label: t("nearShop", { n: p.label }) }); posMsg = t("posSet"); closeSheet(); } break; }
      case "stepsToggle": {
        if (stepsOn) { WM_IPOS.stopSteps(); stepsOn = false; posMsg = ""; }
        else if (!S.ipos || S.ipos.mall !== S.mall) { posMsg = t("stepsNeedPos"); }
        else { stepsOn = true; posMsg = t("stepsHelp"); WM_IPOS.steps(() => {
          if (!PLANV) return; const steps = allSteps(), st = steps[Math.min(S.navStep, steps.length - 1)]; if (!st) return; const L = PLANV.legs[st.leg]; if (!L || !L.route) return;
          if (stepAlong == null) stepAlong = WM_INDOOR.project(L.route, S.ipos).s;
          stepAlong += S.needs.includes("wheel") ? 0.9 : S.needs.includes("walk") || S.needs.includes("senior") ? 0.55 : 0.7;
          const q = WM_INDOOR.pointAt(L.route, stepAlong); if (q) setPos({ l: q.l, x: q.x, y: q.y, h: q.h, src: "steps", label: "" });
        }, err => { stepsOn = false; posMsg = err === "denied" ? t("sensorDenied") : t("noSensor"); const pc = $("#poscard"); if (pc) pc.innerHTML = posCard(); }); }
        const pc = $("#poscard"); if (pc) pc.innerHTML = posCard(); break;
      }
      case "gpsIn": {
        if (gpsIn) { WM_IPOS.stopGps(); gpsIn = false; posMsg = ""; }
        else { gpsIn = true; posMsg = t("gpsInHelp"); WM_IPOS.gps(MODEL, p => { if (p.acc > 25) { posMsg = t("gpsWeak", { m: Math.round(p.acc) }); const pc = $("#poscard"); if (pc) pc.innerHTML = posCard(); return; } const l = S.ipos && S.ipos.mall === S.mall ? S.ipos.l : (MODEL.levels.includes(0) ? 0 : MODEL.levels[0]); setPos({ l, x: p.x, y: p.y, acc: p.acc, h: p.h, src: "gps", label: "" }); }, err => { gpsIn = false; posMsg = err === "denied" ? t("svGpsDenied") : t("svGpsOff"); const pc = $("#poscard"); if (pc) pc.innerHTML = posCard(); }); }
        const pc = $("#poscard"); if (pc) pc.innerHTML = posCard(); break;
      }
      case "svMode": S.svMode = d.m; save(); WM_STREET.setMode(d.m); document.querySelectorAll(".sv-modes [data-act=svMode]").forEach(x => { const on = x.dataset.m === d.m; x.classList.toggle("on", on); x.setAttribute("aria-checked", on); }); break;
      case "svRecenter": WM_STREET.recenter(); break;
      case "svZin": WM_STREET.zoom(1); break;
      case "svZout": WM_STREET.zoom(-1); break;
      case "sv3d": S.sv2d = !WM_STREET.toggle3d(); save(); break;
      case "svCompass": WM_STREET.compass(); break;
      case "svItin": WM_STREET.selectItin(+d.i); break;
      case "goInside": goInside(); break;
    }
  });
  document.addEventListener("change", e => {
    const el = e.target, a = el.dataset.act, d = el.dataset; if (!a) return;
    if (a === "langSel") { S.lang = el.value; readAcc(); PLANV = null; render(); }
    if (a === "need") { readAcc(); S.needs = el.checked ? [...new Set([...S.needs, d.k])] : S.needs.filter(x => x !== d.k);
      if (el.checked && d.k === "blind") S.voice = true; if (el.checked && d.k === "lowvision") { S.size = Math.max(S.size, 1); S.contrast = true; } if (el.checked && d.k === "deaf") S.vibrate = true; if (el.checked && d.k === "simple") { S.simple = true; S.size = Math.max(S.size, 1); }
      PLANV = null; render(); }
    if (a === "disp") { S[d.k] = el.checked; readAcc(); render(); }
    if (a === "age") { S.acc.age = el.value; if (el.value === "senior" && !S.simple) { S.simple = true; S.size = Math.max(S.size, 1); readAcc(); render(); } else save(); }
    if (a === "spend") { const st = S.stops[+d.i]; if (st) st.spend = Math.max(0, Number(el.value) || 0); PLANV = null; save(); }
    if (a === "num") { const lim = { time: [15, 300], budget: [0, 100000], maxStores: [1, 12], visit: [0, 120] }[d.k]; S[d.k] = Math.max(lim[0], Math.min(lim[1], Number(el.value) || lim[0])); el.value = S[d.k]; PLANV = null; save(); }
    if (a === "from") { S.startEnt = el.value; PLANV = null; save(); }
    if (a === "svDest") { S.svTarget = el.value; save(); WM_STREET.setTarget(svTarget()); }
    if (a === "city" && el.value !== "") { const c = CITIES[+el.value]; S.me = { lat: c[1], lon: c[2] }; save(); render(); }
  });
  document.addEventListener("submit", e => {
    e.preventDefault();
    if (e.target.id === "accForm") { if (validAcc()) { accMsg = t("saved"); save(); go("mall"); setTimeout(() => { accMsg = ""; }, 3000); } else { render(); $("#email")?.focus(); } }
    if (e.target.id === "expForm") { const v = parseFloat($("#ea").value); if (v > 0) { S.exp.push({ s: $("#es").value, a: v }); refreshPlanView(); } }
  });
  document.addEventListener("input", e => { const el = e.target;
    if (el.id === "dq") { const dl = $("#dirList"); if (dl) dl.innerHTML = dirHtml(el.value); }
    if (el.id === "mq") { S.mq = el.value; const r = $("#mrows"); if (r) r.innerHTML = mallList(); save(); }
    if (el.dataset.act === "num" && el.dataset.k === "time") { const o = $("#timeV"); if (o) o.textContent = el.value + " min"; }
    if (el.id === "email" && accErr.email) { accErr.email = ""; const er = $("#eEmail"); if (er) er.textContent = ""; } });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { if (qrOpen) closeQR(); else if ($("#mapModal")) { const c = $("#mapModal [data-act=mapClose]"); if (c) c.click(); } else closeSheet(); } });

  render();
})();
