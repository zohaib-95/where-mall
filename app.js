/* Where Mall — interface : écrans, carte interactive, navigation */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (s, o = {}) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");

  /* ---------- État ---------- */
  const DEFAULT = { lang: "fr", screen: "home", mall: "forum", stops: [], q: "", time: 60, budget: 100, maxStores: 4, visit: 10,
    needs: [], none: true, contrast: false, large: false, voice: false, start: { type: "entry" }, end: "none", navStep: 0, mapFloor: null };
  let S = { ...DEFAULT };
  try { S = { ...DEFAULT, ...JSON.parse(localStorage.getItem("whereMall2") || "{}") }; } catch (e) {}
  if (!MALLS[S.mall]) S.mall = "forum";
  let PLAN = null, picking = false, lastSpoken = "";
  const save = () => { try { localStorage.setItem("whereMall2", JSON.stringify(S)); } catch (e) {} };
  const T = () => WM_I18N[S.lang];
  const t = (k, o) => fmt(T()[k] ?? k, o);
  const mall = () => WM.getMall(S.mall);
  const catLabel = k => CATS[k][S.lang];
  const floorLabel = f => t("floor", { f });

  /* ---------- Icônes ---------- */
  const IC = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8"/>', access: '<circle cx="12" cy="4.5" r="1.6"/><path d="M5 8.5h14M12 8.5v6M8.5 21l3.5-7 3.5 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    back: '<path d="M15 5l-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="m5 12 5 5 9-10"/>', up: '<path d="m6 15 6-6 6 6"/>',
    vol: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9a4 4 0 0 1 0 6"/>', contrast: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16a8 8 0 0 0 0-16z" fill="currentColor"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', euro: '<path d="M17 6.5A6 6 0 1 0 17 17.5M5 10h8M5 14h8"/>', bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
    walk: '<circle cx="13" cy="4" r="1.6"/><path d="M10 21l2-6 3 3v3M9 12l2-4 4 2 2 3M11 8l-3 3"/>', globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 2.5 14.5 0 17M12 3.5c-2.5 2.5-2.5 14.5 0 17"/>'
  };
  const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;

  /* ---------- Synthèse vocale / vibrations ---------- */
  const voiceOn = () => !!S.voice;
  function speak(text, force) {
    if (!force && !voiceOn()) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = S.lang === "fr" ? "fr-FR" : "en-GB"; speechSynthesis.speak(u); lastSpoken = text; } catch (e) {}
  }
  function buzz() { if (S.needs.includes("deaf")) try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch (e) {} }

  /* ---------- Squelette ---------- */
  function applyBody() {
    document.body.classList.toggle("contrast", !!S.contrast);
    document.body.classList.toggle("large", !!S.large);
    document.documentElement.lang = S.lang;
  }
  function topbar() {
    const idx = { mall: 0, needs: 1, plan: 2, nav: 3 }[S.screen];
    return `<header class="top">
      <button class="brand" data-act="home" aria-label="${t("home")}"><img src="logo.png" alt="" onerror="this.onerror=null;this.src='Where%20Mall.png'"><span><b>Where Mall</b><small>${S.screen === "home" ? esc(t("tagline")) : esc(mall().name)}</small></span></button>
      <div class="top-act">
        <button class="pill" data-act="lang" aria-label="${t("lang")}">${ic("globe")}<span>${S.lang === "fr" ? "EN" : "FR"}</span></button>
        <button class="pill ${S.contrast ? "on" : ""}" data-act="contrast" aria-pressed="${!!S.contrast}" aria-label="${t("contrast")}">${ic("contrast")}<span class="hide-s">${t("contrast")}</span></button>
      </div>
    </header>
    ${idx !== undefined ? `<nav class="stepper" aria-label="Étapes">${T().steps.map((s, i) => `<button data-act="goto" data-to="${["mall", "needs", "plan", "nav"][i]}" class="${i < idx ? "done" : i === idx ? "cur" : ""}" ${i > idx && !(i <= 3 && PLAN && i <= 3) ? "disabled" : ""} ${i === idx ? 'aria-current="step"' : ""}><i>${i < idx ? ic("check") : i + 1}</i><span>${s}</span></button>`).join("")}</nav>` : ""}`;
  }
  function render() {
    applyBody(); save();
    const v = { home: vHome, mall: vMall, needs: vNeeds, plan: vPlan, nav: vNav }[S.screen] || vHome;
    $("#app").innerHTML = topbar() + `<main class="screen s-${S.screen}">${v()}</main>`;
    if (S.screen === "nav") { mountMap(); announceStep(false); }
    if (S.screen === "needs") bindSearch();
  }
  function go(screen) { S.screen = screen; render(); window.scrollTo(0, 0); const h = $("main h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } }

  /* ---------- Étape 1 : accueil ---------- */
  function vHome() {
    return `<section class="hero">
      <div class="hero-txt"><h1>${esc(t("tagline"))}</h1><p>${esc(t("heroP"))}</p>
        <div class="hero-cta"><button class="btn big" data-act="startFlow">${esc(t("start"))}</button>${S.stops.length ? `<button class="btn ghost big" data-act="resume">${esc(t("resume"))}</button>` : ""}</div></div>
      <div class="hero-art" aria-hidden="true">${miniMap()}</div>
    </section>
    <section class="feats">
      <div class="feat">${ic("search")}<p>${esc(t("f1"))}</p></div>
      <div class="feat">${ic("route")}<p>${esc(t("f2"))}</p></div>
      <div class="feat">${ic("access")}<p>${esc(t("f3"))}</p></div>
    </section>`;
  }
  function miniMap() {
    return `<svg viewBox="0 0 320 220"><rect x="6" y="6" width="308" height="208" rx="26" fill="#3A2A82"/>
      <path d="M40 110H280M90 40V180M230 40V180" stroke="#4B3A99" stroke-width="22" stroke-linecap="round"/>
      ${[[30, 50], [110, 50], [30, 140], [110, 140], [170, 50], [250, 50], [170, 140], [250, 140]].map(([x, y], i) => `<rect x="${x}" y="${y}" width="46" height="34" rx="8" fill="${i === 6 ? "#B9A3F7" : "#FBFAFE"}" opacity="${i === 6 ? 1 : .9}"/>`).join("")}
      <path class="route" d="M40 110H230V150H216" fill="none" stroke="#B9A3F7" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="40" cy="110" r="9" fill="#FBFAFE"/><circle cx="40" cy="110" r="4" fill="#6D3FD8"/></svg>`;
  }

  /* ---------- Étape 2 : centre ---------- */
  let locMsg = "";
  function vMall() {
    return `<h1>${esc(t("mallT"))}</h1><p class="lead">${esc(t("mallD"))}</p>
      <button class="btn ghost" data-act="locate">${ic("target")} ${esc(t("locate"))}</button>${locMsg ? `<p class="note" role="status">${esc(locMsg)}</p>` : ""}
      <div class="malls">${Object.keys(MALLS).map(id => { const m = MALLS[id]; const d = S.me ? km(S.me, m) : null; return `<button class="mallc ${S.mall === id ? "sel" : ""}" data-act="pickMall" data-id="${id}" aria-pressed="${S.mall === id}">
        <span class="mall-ic">${ic("pin")}</span><span class="mall-t"><b>${esc(m.name)}</b><small>${esc(m.city)} · ${t("nStores", { n: m.stores.length })} · ${m.floors.length} ${S.lang === "fr" ? "niveaux" : "levels"}${d != null ? " · " + t("kmAway", { d: d.toFixed(1) }) : ""}</small></span><span class="tick">${S.mall === id ? ic("check") : ""}</span></button>`; }).join("")}</div>
      <div class="bar"><button class="btn ghost" data-act="goto" data-to="home">${esc(t("back"))}</button><button class="btn" data-act="goto" data-to="needs">${esc(t("next"))}</button></div>`;
  }
  const km = (a, m) => { const r = x => x * Math.PI / 180, dl = r(m.lat - a.lat), dn = r(m.lon - a.lon); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(m.lat)) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  function locate() {
    locMsg = t("locating"); render();
    const fail = () => { locMsg = t("locFail"); render(); };
    try {
      if (!navigator.geolocation) return fail();
      navigator.geolocation.getCurrentPosition(p => {
        S.me = { lat: p.coords.latitude, lon: p.coords.longitude };
        const best = Object.keys(MALLS).sort((a, b) => km(S.me, MALLS[a]) - km(S.me, MALLS[b]))[0];
        if (best !== S.mall) { S.mall = best; S.stops = []; }
        locMsg = t("locOk", { m: MALLS[best].name, d: km(S.me, MALLS[best]).toFixed(1) }); render();
      }, fail, { timeout: 8000 });
    } catch (e) { fail(); }
  }

  /* ---------- Étape 3 : besoins ---------- */
  const POPULAR = { fr: ["Nike Air Max", "Pantalon", "Parfum", "iPhone", "Toilettes", "Restaurant", "Pharmacie", "Console"], en: ["Nike Air Max", "Trousers", "Perfume", "iPhone", "Toilets", "Food court", "Pharmacy", "Console"] };
  const hasStop = st => S.stops.some(x => x.type === st.type && (x.name || x.kind) === (st.name || st.kind));
  function stopLabel(st) { return st.type === "store" ? st.name : SERVICES[st.kind][S.lang]; }
  function results() {
    const r = WM.search(mall(), S.q, S.lang);
    if (!S.q.trim()) return "";
    const why = w => w.map(x => { const [k, v] = x.split(":"); return k === "brand" ? t("whyBrand", { b: BRANDS[v].label }) : k === "tag" ? t("whyTag", { w: v }) : t("whyCat", { c: catLabel(v) }); }).join(" · ");
    let h = "";
    r.services.forEach(k => { const st = { type: "svc", kind: k }; if (k === "lift") return; h += `<div class="res svc"><span class="dot">${esc(SERVICES[k].glyph)}</span><span class="res-t"><b>${esc(SERVICES[k][S.lang])}</b><small>${t("svcFound")}</small></span><button class="btn sm ${hasStop(st) ? "ghost" : ""}" data-act="toggleStop" data-type="svc" data-k="${k}">${hasStop(st) ? ic("check") + " " + t("added") : t("addSvc")}</button></div>`; });
    if (r.brands.length) h += `<p class="note">${esc(t("brandNote"))}</p>`;
    if (r.stores.length) h += `<p class="count">${t("nRes", { n: r.stores.length })}</p>` + r.stores.slice(0, 12).map(({ s, why: w }) => { const st = { type: "store", name: s.name }; return `<div class="res"><span class="dot" style="--c:${CATS[s.cat].color}">${esc(s.name[0])}</span><span class="res-t"><b>${esc(s.name)}</b><small>${esc(catLabel(s.cat))} · ${floorLabel(s.f)} · Zone ${esc(s.zone)}</small>${w.length ? `<small class="why">${esc(why(w))}</small>` : ""}</span><button class="btn sm ${hasStop(st) ? "ghost" : ""}" data-act="toggleStop" data-type="store" data-k="${esc(s.name)}" aria-pressed="${hasStop(st)}">${hasStop(st) ? ic("check") + " " + t("added") : t("add")}</button></div>`; }).join("");
    if (!r.stores.length && !r.services.length) h += `<p class="empty">${esc(t("noRes"))}</p>`;
    return h;
  }
  function vNeeds() {
    const m = mall();
    const needKeys = ["wheel", "blind", "deaf", "senior", "walk"];
    return `<h1>${esc(t("needsT"))}</h1>
    <div class="cols">
    <div class="col-main">
      <section class="panel"><h2>${ic("search")} ${esc(t("s1"))}</h2>
        <form class="sbar" id="sform" role="search"><input id="q" autocomplete="off" value="${esc(S.q)}" placeholder="${esc(t("searchPh"))}" aria-label="${esc(t("searchPh"))}" aria-autocomplete="list" aria-controls="sugg"><button class="btn" type="submit">${esc(t("searchBtn"))}</button><ul id="sugg" class="sugg" role="listbox" hidden></ul></form>
        <p class="sub">${esc(t("popular"))}</p><div class="chips">${POPULAR[S.lang].map(p => `<button class="chip" data-act="quick" data-q="${esc(p)}">${esc(p)}</button>`).join("")}</div>
        <div id="results" aria-live="polite">${results()}</div>
      </section>
      <section class="panel"><h2>${ic("pin")} ${esc(t("s2"))}</h2><div class="chips">${["wc", "food", "atm", "info"].map(k => { const st = { type: "svc", kind: k }; return `<button class="chip ${hasStop(st) ? "on" : ""}" aria-pressed="${hasStop(st)}" data-act="toggleStop" data-type="svc" data-k="${k}">${hasStop(st) ? ic("check") : ic("plus")} ${esc(SERVICES[k][S.lang])}</button>`; }).join("")}</div></section>
      <section class="panel"><h2>${ic("access")} ${esc(t("s4"))}</h2>
        <div class="opts">
          <label class="opt"><input type="checkbox" data-act="none" ${S.none ? "checked" : ""}><span><b>${esc(t("none"))}</b><small>${esc(t("noneD"))}</small></span></label>
          ${needKeys.map(k => `<label class="opt"><input type="checkbox" data-act="need" data-k="${k}" ${S.needs.includes(k) ? "checked" : ""}><span><b>${esc(t(k))}</b><small>${esc(t(k + "D"))}</small></span></label>`).join("")}
        </div>
        <p class="sub">${esc(t("display"))}</p>
        <div class="toggles">
          ${["contrast", "large", "voice"].map(k => `<label class="tog"><span>${esc(t(k))}</span><input type="checkbox" class="sw" data-act="disp" data-k="${k}" ${S[k] ? "checked" : ""}></label>`).join("")}
        </div>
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
      <section class="panel"><h2>${ic("route")} ${esc(t("s5"))}</h2>
        <div class="field"><label for="from">${esc(t("from"))}</label><select id="from" data-act="from">${startOptions()}</select></div>
        <div class="field"><label for="to">${esc(t("to"))}</label><select id="to" data-act="to">${[["none", "endNone"], ["entry", "endEntry"], ["parking", "endParking"]].map(([v, k]) => `<option value="${v}" ${S.end === v ? "selected" : ""}>${esc(t(k))}</option>`).join("")}</select></div>
      </section>
    </aside>
    </div>
    <div class="bar sticky"><button class="btn ghost" data-act="goto" data-to="mall">${esc(t("back"))}</button><button class="btn" data-act="generate" ${S.stops.length ? "" : "disabled"}>${ic("route")} ${esc(t("generate"))}</button></div>
    ${S.stops.length ? "" : `<p class="note center">${esc(t("needOne"))}</p>`}`;
  }
  function startOptions() {
    const m = mall();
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
      list.innerHTML = items.map((it, i) => `<li role="option" id="sg${i}" data-v="${esc(it.value)}"><span class="sg-k">${esc({ store: "Magasin", brand: "Marque", product: "Produit", cat: "Catégorie", svc: "Service" }[it.type] && (S.lang === "fr" ? { store: "Magasin", brand: "Marque", product: "Produit", cat: "Catégorie", svc: "Service" } : { store: "Shop", brand: "Brand", product: "Product", cat: "Category", svc: "Service" })[it.type])}</span>${esc(it.label)}</li>`).join("");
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
      <div class="kpi">${ic("walk")}<span>${esc(t("tDist"))}</span><b>${p.meters} m</b><small>${p.ordered.length} ${S.lang === "fr" ? "arrêt(s)" : "stop(s)"}</small></div>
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
        <p class="note">${esc(t("demoMap"))}</p>
      </aside>
    </div>
    <div class="bar sticky"><button class="btn ghost" data-act="goto" data-to="needs">${esc(t("edit"))}</button><button class="btn" data-act="startNav" ${p.ordered.length ? "" : "disabled"}>${ic("route")} ${esc(t("seeMap"))}</button></div>`;
  }
  function connUsed(L) { const e = L.path.find(x => x.via && x.via.kind !== "walk"); const c = e && CONNECTORS.find(c => c.id === e.via.conn); return c ? c[S.lang] : ""; }

  /* ---------- Étape 5 : carte et navigation ---------- */
  let VB = { x: 0, y: 0, w: MAP_W, h: MAP_H };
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
        <div class="floors" role="tablist">${mall().floors.map(f => `<button role="tab" data-act="floor" data-f="${f}" aria-selected="${f === curFloor()}" class="${f === curFloor() ? "on" : ""} ${floorHasRoute(f) ? "has" : ""}">${f}</button>`).join("")}</div>
        <div id="map" class="map ${picking ? "picking" : ""}" aria-label="${esc(t("demoMap"))}"></div>
        <div class="map-ctl"><button class="icb" data-act="zin" aria-label="${esc(t("zoomIn"))}">${ic("plus")}</button><button class="icb" data-act="zout" aria-label="${esc(t("zoomOut"))}">${ic("minus")}</button><button class="icb" data-act="zreset" aria-label="${esc(t("reset"))}">${ic("target")}</button></div>
        <div id="cont" class="cont"></div>
        ${picking ? `<div class="pickbar" role="status">${esc(t("tapMap"))} <button class="btn sm ghost" data-act="pickCancel">${esc(t("cancel"))}</button></div>` : ""}
        <p class="note tiny">${esc(t("demoMap"))} ${esc(t("noGps"))}</p>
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
        <details class="panel" ${window.innerWidth > 900 ? "open" : ""}><summary>${esc(t("allSteps"))} (${steps.length})</summary>
          <ol class="steplist">${steps.map((s, k) => `<li class="${k === i && !finished ? "cur" : k < i || finished ? "past" : ""}"><button data-act="jump" data-i="${k}"><span>${k + 1}</span>${esc(s.text)}<small>${floorLabel(s.f)}</small></button></li>`).join("")}</ol>
        </details>
        <div class="bar"><button class="btn ghost" data-act="goto" data-to="plan">${esc(t("back"))}</button><button class="btn ghost" data-act="goto" data-to="needs">${esc(t("edit"))}</button></div>
      </section>
    </div>`;
  }
  const curStep = () => PLAN && PLAN.steps[Math.min(S.navStep, PLAN.steps.length - 1)];
  const curFloor = () => S.mapFloor ?? (curStep() ? curStep().f : mall().entry);
  const floorHasRoute = f => PLAN && PLAN.legs.some(L => (L.path || []).some(p => mall().graph.nodes[p.id].f === f));

  let vbUser = false;
  function fitVB(force) {
    const el = $("#map"); if (!el) return;
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const asp = r.height / r.width;
    if (force || !vbUser) {
      const w = r.width < 600 ? 480 : MAP_W, h = w * asp;
      const st = curStep(), fx = st && st.f === curFloor() ? st.at.x : MAP_W / 2, fy = st && st.f === curFloor() ? st.at.y : MAP_H / 2;
      VB = clampVB(w >= MAP_W ? { x: 0, y: (MAP_H - h) / 2, w, h } : { x: fx - w / 2, y: fy - h / 2, w, h });
    } else { VB = { ...VB, h: VB.w * asp }; }
  }
  function mountMap() {
    const el = $("#map"); if (!el) return;
    fitVB(false);
    drawMap();
    let drag = null, pts = new Map(), pinch0 = null, moved = false;
    const toMap = (cx, cy) => { const r = el.getBoundingClientRect(); return { x: VB.x + (cx - r.left) / r.width * VB.w, y: VB.y + (cy - r.top) / r.height * VB.h }; };
    el.addEventListener("pointerdown", e => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false; if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, vb: { ...VB } }; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), vb: { ...VB } }; } });
    el.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const r = el.getBoundingClientRect();
      if (pts.size === 2 && pinch0) { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); zoomAt(pinch0.vb, pinch0.d / d, (a.x + b.x) / 2, (a.y + b.y) / 2); moved = true; return; }
      if (drag) { const dx = (e.clientX - drag.x) / r.width * drag.vb.w, dy = (e.clientY - drag.y) / r.height * drag.vb.h; if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) moved = true; vbUser = true; VB = clampVB({ ...drag.vb, x: drag.vb.x - dx, y: drag.vb.y - dy }); setVB(); }
    });
    const end = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = null; if (!pts.size) { if (!moved) tap(e); drag = null; } };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", e => { pts.delete(e.pointerId); drag = null; });
    el.addEventListener("wheel", e => { e.preventDefault(); zoomAt({ ...VB }, e.deltaY > 0 ? 1.15 : 0.87, e.clientX, e.clientY); }, { passive: false });
    function zoomAt(vb, k, cx, cy) { const r = el.getBoundingClientRect(); const px = vb.x + (cx - r.left) / r.width * vb.w, py = vb.y + (cy - r.top) / r.height * vb.h; const w = Math.min(MAP_W * 1.4, Math.max(180, vb.w * k)), h = w * vb.h / vb.w; vbUser = true; VB = clampVB({ x: px - (px - vb.x) * w / vb.w, y: py - (py - vb.y) * h / vb.h, w, h }); setVB(); }
    function tap(e) {
      const p = toMap(e.clientX, e.clientY);
      if (picking) { const id = WM.nearestNode(mall(), curFloor(), p.x, p.y); if (id) { S.start = { type: "node", id, from: "map" }; picking = false; S.navStep = 0; S.mapFloor = null; compute(); render(); } return; }
      const hitEl = document.elementFromPoint(e.clientX, e.clientY); const g = hitEl && hitEl.closest && hitEl.closest("[data-store]");
      if (g) openShop(+g.dataset.store);
    }
    el.addEventListener("keydown", e => { const g = e.target.closest("[data-store]"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openShop(+g.dataset.store); } });
    bindDest();
  }
  const clampVB = v => ({ ...v, x: Math.max(Math.min(0, (MAP_W - v.w) / 2) - v.w * 0.25, Math.min(Math.max(MAP_W - v.w, (MAP_W - v.w) / 2) + v.w * 0.25, v.x)), y: Math.max(Math.min(0, (MAP_H - v.h) / 2) - v.h * 0.25, Math.min(Math.max(MAP_H - v.h, (MAP_H - v.h) / 2) + v.h * 0.25, v.y)) });
  function setVB() { const s = $("#map svg"); if (s) s.setAttribute("viewBox", `${VB.x} ${VB.y} ${VB.w} ${VB.h}`); }
  function wrapName(n) { const w = n.split(" "); const lines = [""]; w.forEach(x => { if ((lines[lines.length - 1] + " " + x).trim().length > 13 && lines[lines.length - 1]) lines.push(x); else lines[lines.length - 1] = (lines[lines.length - 1] + " " + x).trim(); }); return lines.slice(0, 2).map((l, i, a) => i === 1 && lines.length > 2 ? l.slice(0, 11) + "…" : l); }
  function drawMap() {
    const el = $("#map"); if (!el) return;
    const m = mall(), f = curFloor(), g = m.graph.nodes, st = curStep();
    const stopIdx = {}; (PLAN ? PLAN.ordered : []).forEach((s, k) => { if (s.type === "store") stopIdx[s.name] = k + 1; });
    const corridors = `<g class="corr">${VX.map(x => `<line x1="${x}" y1="${VY[0]}" x2="${x}" y2="${VY[VY.length - 1]}"/>`).join("")}<line x1="${HX[0]}" y1="320" x2="${HX[HX.length - 1]}" y2="320"/></g>`;
    const shops = m.stores.filter(s => s.f === f).map(s => { const r = s.rect, n = stopIdx[s.name], lines = wrapName(s.name);
      return `<g class="shop ${n ? "stop" : ""}" data-store="${s.i}" tabindex="0" role="button" aria-label="${esc(s.name)}, ${esc(catLabel(s.cat))}"><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="12" style="--c:${CATS[s.cat].color}"/><rect class="cat" x="${r.x + 10}" y="${r.y + 10}" width="22" height="5" rx="2.5" style="fill:${CATS[s.cat].color}"/>
      ${lines.map((l, k) => `<text x="${r.x + 10}" y="${r.y + 36 + k * 16}">${esc(l)}</text>`).join("")}${n ? `<circle class="badge" cx="${r.x + r.w - 14}" cy="${r.y + 14}" r="13"/><text class="badge-t" x="${r.x + r.w - 14}" y="${r.y + 19}" text-anchor="middle">${n}</text>` : ""}</g>`; }).join("");
    const svcs = m.services.filter(p => p.f === f).map(p => `<g class="poi"><circle cx="${p.x}" cy="${p.y - 34}" r="15"/><text x="${p.x}" y="${p.y - 29}" text-anchor="middle">${esc(SERVICES[p.kind].glyph)}</text></g>`).join("");
    const conns = CONNECTORS.map(c => { const yy = c.kind === "stairs" ? c.y - 36 : c.y + 34; const glyph = c.kind === "lift" ? c.id.slice(-1) : c.kind === "escalator" ? "E" : "≡"; const blocked = PLAN && !PLAN.prof.allow[c.kind];
      return `<g class="conn ${blocked ? "blocked" : ""}"><rect x="${c.x - 15}" y="${yy - 15}" width="30" height="30" rx="8"/><text x="${c.x}" y="${yy + 5}" text-anchor="middle">${glyph}</text></g>`; }).join("");
    const entry = f === m.entry ? `<g class="entry"><circle cx="60" cy="320" r="10"/><text x="60" y="356" text-anchor="middle">${esc(t("entry"))}</text></g>` : "";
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
      if (st && st.f === f && S.navStep < PLAN.steps.length) marks += `<g class="you"><circle class="pulse" cx="${st.at.x}" cy="${st.at.y}" r="14"/><circle cx="${st.at.x}" cy="${st.at.y}" r="10"/><text x="${st.at.x}" y="${st.at.y - 20}" text-anchor="middle">${esc(t("here"))}</text></g>`;
    }
    el.innerHTML = `<svg viewBox="${VB.x} ${VB.y} ${VB.w} ${VB.h}" role="img" aria-label="${esc(m.name)} · ${floorLabel(f)}"><rect class="floorbg" x="20" y="40" width="${MAP_W - 40}" height="${MAP_H - 70}" rx="34"/><text class="flabel" x="44" y="76">${floorLabel(f)}</text>${corridors}${route}${shops}${svcs}${conns}${entry}${marks}</svg>`;
    const other = PLAN ? [...new Set(PLAN.legs.flatMap(L => (L.path || []).map(p => g[p.id].f)))].filter(x => x !== f) : [];
    const cont = $("#cont"); if (cont) cont.innerHTML = other.length ? other.map(x => `<button class="chip on" data-act="floor" data-f="${x}">${esc(t("continuesOn", { f: x }))} →</button>`).join("") : "";
  }
  function focusStep() {
    const st = curStep(); if (!st) return;
    if (VB.w < MAP_W) { VB = clampVB({ ...VB, x: st.at.x - VB.w / 2, y: st.at.y - VB.h / 2 }); }
  }
  window.addEventListener("resize", () => { if (S.screen === "nav") { fitVB(false); setVB(); } });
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
      case "startFlow": go("mall"); break;
      case "resume": go(PLAN || S.stops.length ? "needs" : "mall"); break;
      case "goto": if (d.to === "plan" || d.to === "nav") { if (!S.stops.length) return; compute(); } go(d.to); break;
      case "lang": S.lang = S.lang === "fr" ? "en" : "fr"; if (PLAN) compute(); render(); break;
      case "contrast": S.contrast = !S.contrast; render(); break;
      case "locate": locate(); break;
      case "pickMall": if (S.mall !== d.id) { S.mall = d.id; S.stops = []; S.start = { type: "entry" }; PLAN = null; } render(); break;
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
      case "startNav": S.navStep = 0; S.mapFloor = null; vbUser = false; go("nav"); announceStep(true); break;
      case "floor": S.mapFloor = +d.f; render(); break;
      case "next": S.navStep++; S.mapFloor = null; focusStep(); render(); announceStep(true); break;
      case "prev": S.navStep = Math.max(0, S.navStep - 1); S.mapFloor = null; focusStep(); render(); announceStep(true); break;
      case "jump": S.navStep = +d.i; S.mapFloor = null; focusStep(); render(); announceStep(true); break;
      case "repeat": { const st = curStep(); if (st) { speak(st.text, true); buzz(); } break; }
      case "zin": case "zout": { const k = a === "zin" ? 0.75 : 1.33; const cx = VB.x + VB.w / 2, cy = VB.y + VB.h / 2; const w = Math.min(MAP_W * 1.4, Math.max(180, VB.w * k)), h = w * VB.h / VB.w; vbUser = true; VB = clampVB({ x: cx - w / 2, y: cy - h / 2, w, h }); setVB(); break; }
      case "zreset": vbUser = false; fitVB(true); setVB(); break;
      case "pickStart": picking = true; render(); break;
      case "pickCancel": picking = false; render(); break;
      case "closeSheet": closeSheet(); break;
      case "goNow": rerouteFromHere([{ type: "store", name: d.k, spend: storeSpend(d.k), pinned: true }]); break;
      case "goNowSvc": rerouteFromHere([{ type: "svc", kind: d.k, pinned: true }]); break;
      case "addRoute": { const st = curStep(); const li = !st ? 0 : st.leg < 0 ? 0 : st.leg + (st.arrive ? 1 : 0);
        const rest = (PLAN ? PLAN.ordered.slice(li) : S.stops).map(s => ({ type: s.type, name: s.name, kind: s.kind, spend: s.spend, pinned: true }));
        rest.push({ type: "store", name: d.k, spend: storeSpend(d.k) }); rerouteFromHere(rest); break; }
      case "newRoute": S.stops = []; S.navStep = 0; S.start = { type: "entry" }; PLAN = null; go("needs"); break;
    }
  });
  document.addEventListener("change", e => {
    const el = e.target, a = el.dataset.act, d = el.dataset; if (!a) return;
    if (a === "none") { S.none = el.checked; if (el.checked) S.needs = []; else if (!S.needs.length) S.none = true; PLAN = null; render(); }
    if (a === "need") { S.needs = el.checked ? [...new Set([...S.needs, d.k])] : S.needs.filter(x => x !== d.k); S.none = !S.needs.length; if (d.k === "blind" && el.checked) S.voice = true; if (d.k === "deaf" && el.checked) S.large = true; PLAN = null; render(); }
    if (a === "disp") { S[d.k] = el.checked; render(); }
    if (a === "spend") { S.stops[+d.i].spend = Math.max(0, Number(el.value) || 0); PLAN = null; save(); }
    if (a === "num") { const lim = { time: [15, 240], budget: [0, 100000], maxStores: [1, 10], visit: [0, 120] }[d.k]; S[d.k] = Math.max(lim[0], Math.min(lim[1], Number(el.value) || lim[0])); el.value = S[d.k]; PLAN = null; save(); }
    if (a === "from") { const v = el.value; S.start = v.startsWith("node:") ? { type: "node", id: v.slice(5) } : { type: v }; PLAN = null; save(); }
    if (a === "to") { S.end = el.value; PLAN = null; save(); }
  });
  document.addEventListener("input", e => { const el = e.target; if (el.dataset.act === "num" && el.dataset.k === "time") { const o = $("#timeV"); if (o) o.textContent = el.value + " " + t("min"); } });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });

  if ((S.screen === "plan" || S.screen === "nav") && !S.stops.length) S.screen = "needs";
  if (S.screen === "plan" || S.screen === "nav") compute();
  render();
})();
