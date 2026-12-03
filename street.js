/* Where Mall — carte GPS de la rue, façon « Google Maps »
   - Carte vectorielle MapLibre GL 4.7.1 (chargée à la demande depuis unpkg), fond OpenFreeMap « Liberty »
     (données OpenStreetMap, avec les bâtiments en 3D).
   - GPS intégré : navigator.geolocation.watchPosition (haute précision), suivi en direct,
     cercle de précision, direction de marche (cap GPS ou boussole du téléphone).
   - Itinéraire à pied : serveur OSRM « foot » de routing.openstreetmap.de, consignes rue par rue
     en français, anglais et espagnol, recalcul automatique si l'on s'écarte, détection d'arrivée.
   - Simulation de marche (pour une démo en salle), clairement signalée.
   Données © les contributeurs OpenStreetMap (ODbL), tuiles OpenFreeMap / OpenMapTiles. */
const WM_STREET = (() => {
  const ML_JS = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js";
  const ML_CSS = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css";
  const STYLE = "https://tiles.openfreemap.org/styles/liberty";
  const ROUTER = m => `https://routing.openstreetmap.de/routed-${m}/route/v1/driving/`;
  const OFF = { foot: 35, bike: 40, car: 55 }, ARR = { foot: 25, bike: 30, car: 45 }, SIM = { foot: 5.5, bike: 9, car: 16 }, FAR = { foot: 6000, bike: 25000, car: Infinity };
  const mode = () => (o && OFF[o.mode]) ? o.mode : "foot";
  const reduce = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

  /* ---------- Consignes (3 langues) ---------- */
  const P = {
    fr: { dep: "Partez{on}", arr: "Vous êtes arrivé : {dest}", left: "Tournez à gauche{on}", right: "Tournez à droite{on}", sl: "Prenez légèrement à gauche{on}", sr: "Prenez légèrement à droite{on}",
      shl: "Tournez franchement à gauche{on}", shr: "Tournez franchement à droite{on}", str: "Continuez tout droit{on}", ut: "Faites demi-tour{on}", round: "Au rond-point, prenez la sortie {n}{on}",
      end: "Au bout de la rue, ", fork: "À l’embranchement, ", in: "Dans {d}, ", on: " sur {name}", to: "Dirigez-vous vers {dest}, direction {card}",
      card: ["le nord", "le nord-est", "l’est", "le sud-est", "le sud", "le sud-ouest", "l’ouest", "le nord-ouest"] },
    en: { dep: "Head off{on}", arr: "You have arrived: {dest}", left: "Turn left{on}", right: "Turn right{on}", sl: "Bear left{on}", sr: "Bear right{on}",
      shl: "Turn sharp left{on}", shr: "Turn sharp right{on}", str: "Continue straight{on}", ut: "Make a U-turn{on}", round: "At the roundabout, take exit {n}{on}",
      end: "At the end of the road, ", fork: "At the fork, ", in: "In {d}, ", on: " onto {name}", to: "Head towards {dest}, heading {card}",
      card: ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"] },
    es: { dep: "Sal{on}", arr: "Has llegado: {dest}", left: "Gira a la izquierda{on}", right: "Gira a la derecha{on}", sl: "Ve ligeramente a la izquierda{on}", sr: "Ve ligeramente a la derecha{on}",
      shl: "Gira bruscamente a la izquierda{on}", shr: "Gira bruscamente a la derecha{on}", str: "Sigue recto{on}", ut: "Da media vuelta{on}", round: "En la rotonda, toma la salida {n}{on}",
      end: "Al final de la calle, ", fork: "En la bifurcación, ", in: "En {d}, ", on: " por {name}", to: "Dirígete hacia {dest}, dirección {card}",
      card: ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"] }
  };
  const fmt = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");
  const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);
  const L = () => P[(o && o.lang) || "fr"] || P.fr;
  function distTxt(m) {
    if (m >= 1000) return (m / 1000).toFixed(1).replace(".", (o && o.lang) === "en" ? "." : ",") + " km";
    return (m < 100 ? Math.max(5, Math.round(m / 5) * 5) : Math.round(m / 10) * 10) + " m";
  }
  function phrase(s) {
    const D = L(), on = s.name ? fmt(D.on, { name: s.name }) : "";
    if (s.type === "arrive") return fmt(D.arr, { dest: (o.target && o.target.name) || "" });
    if (s.type === "depart") return s.text || fmt(D.dep, { on });
    if (/roundabout|rotary/.test(s.type) && s.exit) return fmt(D.round, { n: s.exit, on });
    const key = { left: "left", right: "right", "slight left": "sl", "slight right": "sr", "sharp left": "shl", "sharp right": "shr", straight: "str", uturn: "ut" }[s.mod] || "str";
    let txt = fmt(D[key], { on });
    if (s.type === "end of road") txt = D.end + lower1(txt);
    else if (s.type === "fork") txt = D.fork + lower1(txt);
    return txt;
  }

  /* ---------- Géométrie ---------- */
  const rad = x => x * Math.PI / 180;
  function meters(a, b) { const dl = rad(b[1] - a[1]), dn = rad(b[0] - a[0]); const h = Math.sin(dl / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dn / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(h)); }
  function bearing(a, b) { const y = Math.sin(rad(b[0] - a[0])) * Math.cos(rad(b[1])), x = Math.cos(rad(a[1])) * Math.sin(rad(b[1])) - Math.sin(rad(a[1])) * Math.cos(rad(b[1])) * Math.cos(rad(b[0] - a[0])); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; }
  function circle(c, r) { const pts = []; for (let i = 0; i <= 36; i++) { const a = i / 36 * 2 * Math.PI; pts.push([c[0] + r * Math.cos(a) / (111320 * Math.cos(rad(c[1]))), c[1] + r * Math.sin(a) / 110540]); } return { type: "Feature", geometry: { type: "Polygon", coordinates: [pts] } }; }
  function project(R, p) { // point le plus proche sur le tracé : distance au tracé + distance parcourue
    const kx = 111320 * Math.cos(rad(p[1])), ky = 110540; let best = { d: Infinity, along: 0 };
    for (let i = 0; i < R.coords.length - 1; i++) {
      const a = R.coords[i], b = R.coords[i + 1];
      const ax = (a[0] - p[0]) * kx, ay = (a[1] - p[1]) * ky, bx = (b[0] - p[0]) * kx, by = (b[1] - p[1]) * ky;
      const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
      const tt = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
      const d = Math.hypot(ax + tt * dx, ay + tt * dy);
      if (d < best.d) best = { d, along: R.cum[i] + tt * (R.cum[i + 1] - R.cum[i]) };
    }
    return best;
  }
  function pointAt(R, along) {
    for (let i = 0; i < R.coords.length - 1; i++) if (R.cum[i + 1] >= along) {
      const a = R.coords[i], b = R.coords[i + 1], seg = R.cum[i + 1] - R.cum[i] || 1, k = (along - R.cum[i]) / seg;
      return { p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], h: bearing(a, b) };
    }
    const n = R.coords.length; return { p: R.coords[n - 1], h: n > 1 ? bearing(R.coords[n - 2], R.coords[n - 1]) : 0 };
  }
  function makeRoute(coords, steps, straight, duration) {
    const cum = [0]; for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + meters(coords[i - 1], coords[i]));
    let from = 0;
    steps.forEach(s => { let bi = from, bd = Infinity; for (let i = from; i < coords.length; i++) { const d = meters(coords[i], s.loc); if (d < bd) { bd = d; bi = i; } } s.along = cum[bi]; from = bi; });
    return { coords, cum, steps, total: cum[cum.length - 1], straight: !!straight, duration: duration || null };
  }

  /* ---------- État ---------- */
  let gen = 0, map = null, ml = null, o = null, ready = false, meMk = null, mallMks = [], watchId = null, me = null, heading = null, follow = true, is3d = true;
  let R = null, routing = false, offCount = 0, lastRoute = 0, spoken = "", arrived = false, sim = null, gps = "wait", accM = null, orient = null, failTimer = null, view = null;

  function loadML() {
    return new Promise((resolve, reject) => {
      if (window.maplibregl && window.maplibregl.Map) return resolve(window.maplibregl);
      if (!document.querySelector("link[data-ml]")) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = ML_CSS; l.dataset.ml = "1"; document.head.appendChild(l); }
      let s = document.querySelector("script[data-ml]");
      const done = () => (window.maplibregl && window.maplibregl.Map ? resolve(window.maplibregl) : reject(new Error("maplibre")));
      if (s) { s.addEventListener("load", done); s.addEventListener("error", () => reject(new Error("maplibre"))); }
      else { s = document.createElement("script"); s.src = ML_JS; s.dataset.ml = "1"; s.onload = done; s.onerror = () => reject(new Error("maplibre")); document.head.appendChild(s); }
      setTimeout(() => reject(new Error("timeout")), 15000);
    });
  }

  function mount(el, opts) {
    destroy(); const g = ++gen; o = opts; el.innerHTML = "";
    me = opts.me ? { lat: opts.me.lat, lon: opts.me.lon, acc: null } : null;
    follow = true; is3d = opts.is3d !== false; arrived = false; R = null; routing = false; gps = "wait"; spoken = "";
    info();
    loadML().then(lib => {
      if (g !== gen || !el.isConnected) return;
      ml = lib;
      const c = me ? [me.lon, me.lat] : opts.target ? [opts.target.lon, opts.target.lat] : [opts.center.lon, opts.center.lat];
      try {
        map = new ml.Map({ container: el, style: STYLE, center: c, zoom: me ? 17 : 15.5, pitch: is3d ? 55 : 0, bearing: 0, maxPitch: 70, attributionControl: { compact: true }, cooperativeGestures: false });
      } catch (e) { return fail("webgl"); }
      failTimer = setTimeout(() => { if (g === gen && !ready) fail("tiles"); }, 15000);
      map.on("load", () => { if (g !== gen) return; clearTimeout(failTimer); ready = true; setup(); });
      ["dragstart", "rotatestart", "pitchstart"].forEach(ev => map.on(ev, e => { if (e && e.originalEvent && follow) { follow = false; info(); } }));
    }).catch(() => { if (g === gen) fail("load"); });
    startGps(g);
  }
  function fail(kind) { const cb = o && o.onError; destroyMap(); if (cb) cb(kind); }

  function setup() {
    try { ensure3d(); } catch (e) {}
    map.addSource("wm-acc", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addLayer({ id: "wm-acc", type: "fill", source: "wm-acc", paint: { "fill-color": "#6D3FD8", "fill-opacity": 0.13 } });
    map.addSource("wm-route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addLayer({ id: "wm-route-casing", type: "line", source: "wm-route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#FFFFFF", "line-width": 11 } });
    map.addLayer({ id: "wm-route", type: "line", source: "wm-route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#6D3FD8", "line-width": 7 } });
    drawMalls();
    const el = document.createElement("div"); el.className = "sv-me"; el.innerHTML = '<span class="sv-cone"></span><span class="sv-dot"></span>';
    meMk = new ml.Marker({ element: el, rotationAlignment: "map", pitchAlignment: "map" });
    if (me) { drawMe(); if (o.target) requestRoute(); }
    info();
  }
  function ensure3d() {
    const layers = map.getStyle().layers || [];
    view = layers.filter(l => l.type === "fill-extrusion").map(l => l.id);
    if (!view.length) {
      const src = Object.keys(map.getStyle().sources || {}).find(k => map.getStyle().sources[k].type === "vector");
      if (!src) return;
      const before = (layers.find(l => l.type === "symbol") || {}).id;
      map.addLayer({ id: "wm-3d", type: "fill-extrusion", source: src, "source-layer": "building", minzoom: 14,
        paint: { "fill-extrusion-color": "#DCD4F2", "fill-extrusion-height": ["coalesce", ["get", "render_height"], 10], "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0], "fill-extrusion-opacity": 0.85 } }, before);
      view = ["wm-3d"];
    }
    view.forEach(id => map.setLayoutProperty(id, "visibility", is3d ? "visible" : "none"));
  }
  function drawMalls() {
    mallMks.forEach(m => m.remove()); mallMks = [];
    (o.malls || []).forEach(m => {
      const el = document.createElement("button"); el.type = "button";
      el.className = "sv-mall" + (o.target && o.target.id === m.id ? " sel" : "") + (m.lite ? " lite" : ""); el.dataset.id = m.id;
      el.innerHTML = '<span class="sv-pin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19V7l7 6 7-6v12"/></svg></span><b></b>';
      el.querySelector("b").textContent = m.name; el.setAttribute("aria-label", m.name);
      el.addEventListener("click", ev => { ev.stopPropagation(); if (o.onPick) o.onPick(m.id); });
      mallMks.push(new ml.Marker({ element: el, anchor: "bottom" }).setLngLat([m.lon, m.lat]).addTo(map));
    });
  }

  /* ---------- GPS ---------- */
  function startGps(g) {
    try {
      if (!navigator.geolocation) { gps = "off"; info(); return; }
      watchId = navigator.geolocation.watchPosition(p => {
        if (g !== gen || sim) return;
        gps = "ok";
        onFix({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, h: p.coords.heading, v: p.coords.speed });
      }, err => { if (g !== gen) return; gps = err && err.code === 1 ? "denied" : "off"; info(); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
    } catch (e) { gps = "off"; info(); }
  }
  function onFix(f) {
    const first = !me;
    me = { lat: f.lat, lon: f.lon, acc: f.acc };
    if (f.h != null && !isNaN(f.h) && (f.v == null || f.v > 0.6)) heading = f.h;
    if (o.onPos) o.onPos(f.lat, f.lon, f.acc);
    if (!ready) { info(); return; }
    drawMe();
    if (R) progress();
    else if (o.target && !routing && !arrived) requestRoute();
    if (follow) camera(first);
    info();
  }
  function drawMe() {
    if (!meMk || !me) return;
    meMk.setLngLat([me.lon, me.lat]); if (!meMk._added) { meMk.addTo(map); meMk._added = true; }
    const el = meMk.getElement(); el.classList.toggle("has-h", heading != null);
    if (heading != null) meMk.setRotation(heading);
    const src = map.getSource("wm-acc");
    if (src) src.setData(me.acc && me.acc > 6 ? circle([me.lon, me.lat], Math.min(me.acc, 300)) : { type: "FeatureCollection", features: [] });
  }
  function camera(first) {
    if (!map || !me) return;
    const nav = R && !arrived && heading != null;
    const z = mode() === "car" ? 16 : 17;
    map.easeTo({ center: [me.lon, me.lat], zoom: first ? z + 0.5 : Math.max(map.getZoom(), z - 0.5), bearing: nav ? heading : map.getBearing(), pitch: is3d ? (nav ? 62 : 55) : 0, duration: reduce() ? 0 : 700 });
  }

  /* ---------- Boussole ---------- */
  function compass() {
    const on = e => {
      let h = e.webkitCompassHeading != null ? e.webkitCompassHeading : e.absolute && e.alpha != null ? 360 - e.alpha : null;
      if (h == null || isNaN(h)) return;
      if (heading != null && Math.abs(((h - heading + 540) % 360) - 180) < 6) return;
      heading = h; drawMe();
      if (follow && R && !arrived && map && !sim) map.easeTo({ bearing: h, duration: reduce() ? 0 : 250 });
    };
    const start = () => { stopCompass(); const ev = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation"; window.addEventListener(ev, on); orient = { ev, on }; info(); };
    try {
      if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function")
        DeviceOrientationEvent.requestPermission().then(r => { if (r === "granted") start(); else info({ compassDenied: true }); }).catch(() => info({ compassDenied: true }));
      else if (window.DeviceOrientationEvent) start();
      else info({ compassDenied: true });
    } catch (e) { info({ compassDenied: true }); }
  }
  function stopCompass() { if (orient) window.removeEventListener(orient.ev, orient.on); orient = null; }

  /* ---------- Itinéraire ---------- */
  async function requestRoute() {
    if (!me || !o.target || routing) return;
    const g = gen, tg = o.target; routing = true; lastRoute = Date.now(); offCount = 0; info();
    let route = null;
    try {
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      const tm = setTimeout(() => ctrl && ctrl.abort(), 12000);
      const res = await fetch(`${ROUTER(mode())}${me.lon.toFixed(6)},${me.lat.toFixed(6)};${tg.lon},${tg.lat}?overview=full&geometries=geojson&steps=true`, ctrl ? { signal: ctrl.signal } : {});
      clearTimeout(tm);
      const j = await res.json();
      if (j.code !== "Ok" || !j.routes || !j.routes[0]) throw new Error("route");
      const r = j.routes[0];
      const steps = r.legs[0].steps.map(s => ({ loc: s.maneuver.location, type: s.maneuver.type, mod: s.maneuver.modifier, exit: s.maneuver.exit, name: s.name || "" }));
      route = makeRoute(r.geometry.coordinates, steps, false, r.duration);
    } catch (e) { route = null; }
    if (g !== gen || !o.target || o.target.id !== tg.id) { routing = false; return; }
    if (!route) { // repli : ligne droite et direction
      const a = [me.lon, me.lat], b = [tg.lon, tg.lat], D = L();
      route = makeRoute([a, b], [{ loc: a, type: "depart", text: fmt(D.to, { dest: tg.name, card: D.card[Math.round(bearing(a, b) / 45) % 8] }) }, { loc: b, type: "arrive" }], true);
    }
    routing = false; R = route; spoken = "";
    const src = map && map.getSource("wm-route");
    if (src) src.setData({ type: "Feature", geometry: { type: "LineString", coordinates: R.coords } });
    if (map) try { map.setPaintProperty("wm-route", "line-dasharray", R.straight ? [1, 1.6] : [1, 0]); } catch (e) {}
    if (follow) fitRoute();
    progress(); info();
  }
  function fitRoute() {
    if (!map || !R) return;
    let w = 180, e = -180, s = 90, n = -90; R.coords.forEach(c => { w = Math.min(w, c[0]); e = Math.max(e, c[0]); s = Math.min(s, c[1]); n = Math.max(n, c[1]); });
    if (R.total < 120) return camera(false);
    map.fitBounds([[w, s], [e, n]], { padding: { top: 140, bottom: 150, left: 50, right: 50 }, maxZoom: 17.5, pitch: is3d ? 45 : 0, bearing: 0, duration: reduce() ? 0 : 900 });
    setTimeout(() => { if (follow && R && me && sim) camera(false); }, 1200);
  }
  let cur = null;
  function progress() {
    if (!R || !me) return;
    const p = [me.lon, me.lat], pr = project(R, p);
    const toEnd = meters(p, R.coords[R.coords.length - 1]);
    if (!arrived && (toEnd < ARR[mode()] || R.total - pr.along < 12)) { arrived = true; stopSim(); say("arrive", phrase({ type: "arrive" })); if (o.onArrive) o.onArrive(o.target && o.target.id); cur = null; return; }
    if (!R.straight && pr.d > OFF[mode()]) { if (++offCount >= 3 && Date.now() - lastRoute > 8000 && !sim) { R = null; requestRoute(); return; } } else offCount = 0;
    let k = R.steps.findIndex((s, j) => j > 0 && s.along > pr.along + 3); if (k < 0) k = R.steps.length - 1;
    const st = R.steps[k], dNext = Math.max(0, st.along - pr.along);
    const first = R.steps[0];
    let text, step = st;
    if (R.straight || (pr.along < 15 && first.type === "depart" && first.text)) { step = first; text = phrase(first); }
    else text = dNext > 25 ? fmt(L().in, { d: distTxt(dNext) }) + lower1(phrase(st)) : phrase(st);
    const rem = Math.max(0, R.total - pr.along);
    cur = { text, kind: step.type === "arrive" ? "arrive" : step.mod || "straight", rem, dNext, along: pr.along, off: pr.d };
    if (dNext <= 30 && !R.straight) say(k + "now", phrase(st), true);
    else say(k + "pre", text);
  }
  function say(key, text, now) { if (spoken === key) return; spoken = key; if (o.speak) o.speak(text); if (now && o.buzz) o.buzz(); }

  /* ---------- Simulation ---------- */
  function simulate() {
    if (!R || !ready) return false;
    stopSim(); arrived = false; follow = true;
    let along = me ? project(R, [me.lon, me.lat]).along : 0;
    sim = setInterval(() => {
      along += SIM[mode()] * 0.5;
      const pt = pointAt(R, Math.min(along, R.total));
      onFix({ lat: pt.p[1], lon: pt.p[0], acc: 5, h: pt.h, v: SIM[mode()] / 4 });
      if (along >= R.total) stopSim();
    }, 500);
    info(); return true;
  }
  function stopSim() { if (sim) { clearInterval(sim); sim = null; info(); } }

  /* ---------- Commandes ---------- */
  function recenter() { follow = true; if (me) camera(false); else if (o && o.target && map) map.easeTo({ center: [o.target.lon, o.target.lat], zoom: 16 }); info(); }
  function toggle3d() {
    is3d = !is3d; if (!map) return is3d;
    (view || []).forEach(id => { try { map.setLayoutProperty(id, "visibility", is3d ? "visible" : "none"); } catch (e) {} });
    map.easeTo({ pitch: is3d ? 55 : 0, duration: reduce() ? 0 : 500 }); info(); return is3d;
  }
  function setTarget(tg) {
    if (!o) return; stopSim();
    o.target = tg; R = null; arrived = false; spoken = ""; cur = null; follow = true;
    if (map && ready) {
      const src = map.getSource("wm-route"); if (src) src.setData({ type: "FeatureCollection", features: [] });
      mallMks.forEach(m => m.getElement().classList.toggle("sel", !!tg && m.getElement().dataset.id === tg.id));
      if (tg && me) requestRoute(); else if (tg) map.easeTo({ center: [tg.lon, tg.lat], zoom: 16, duration: reduce() ? 0 : 700 });
    }
    info();
  }
  function setMode(m) {
    if (!o || !OFF[m] || o.mode === m) return; o.mode = m; stopSim();
    R = null; arrived = false; spoken = ""; cur = null; follow = true;
    if (map && ready) { const src = map.getSource("wm-route"); if (src) src.setData({ type: "FeatureCollection", features: [] }); if (o.target && me) requestRoute(); }
    info();
  }
  function info(extra) {
    if (!o || !o.onInfo) return;
    o.onInfo(Object.assign({ ready, gps, me, follow, is3d, routing, arrived, sim: !!sim, compass: !!orient, target: o.target || null,
      mode: mode(), route: R && cur ? { text: cur.text, kind: cur.kind, rem: cur.rem, remTxt: distTxt(cur.rem), straight: R.straight, total: R.total, remS: R.duration && R.total ? R.duration * cur.rem / R.total : null } : null,
      far: R ? R.total > FAR[mode()] : (me && o.target ? meters([me.lon, me.lat], [o.target.lon, o.target.lat]) > FAR[mode()] : false) }, extra || {}));
  }
  function destroyMap() {
    clearTimeout(failTimer); stopSim(); stopCompass();
    if (watchId != null) try { navigator.geolocation.clearWatch(watchId); } catch (e) {}
    watchId = null;
    mallMks = []; meMk = null;
    if (map) try { map.remove(); } catch (e) {}
    map = null; ready = false;
  }
  function destroy() { gen++; destroyMap(); o = null; R = null; cur = null; }

  return { mount, destroy, recenter, toggle3d, setTarget, setMode, simulate, stopSim, compass, reroute: () => { R = null; requestRoute(); }, _phrase: phrase, _distTxt: distTxt };
})();
