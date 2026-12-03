/* Where Mall — GPS extérieur, façon « Google Maps »
   - Carte : MapLibre GL 4.7.1 + OpenFreeMap « Liberty » (bâtiments 3D) ; si le navigateur n'a pas WebGL,
     repli automatique sur Leaflet 1.9.4 + tuiles OpenStreetMap (2D). Les deux chargés à la demande depuis unpkg.
   - GPS intégré : watchPosition (haute précision), cercle de précision, cap (GPS ou boussole).
   - À pied / vélo / voiture : OSRM (routing.openstreetmap.de), consignes rue par rue FR/EN/ES, recalcul, arrivée.
   - Transports en commun : Transitous (api.transitous.org, MOTIS, données ouvertes dont Île-de-France Mobilités,
     sans clé) : lignes, couleurs officielles, arrêts, horaires temps réel, correspondances, marche.
   Données © contributeurs OpenStreetMap (ODbL), OpenFreeMap / OpenMapTiles, Transitous. */
const WM_STREET = (() => {
  "use strict";
  const ML_JS = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js", ML_CSS = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css";
  const LF_JS = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js", LF_CSS = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
  const STYLE = "https://tiles.openfreemap.org/styles/liberty";
  const ROUTER = m => `https://routing.openstreetmap.de/routed-${m}/route/v1/driving/`;
  const TRANSIT = "https://api.transitous.org/api/v1/plan";
  const OFF = { foot: 35, bike: 40, car: 55, transit: 60 }, ARR = { foot: 25, bike: 30, car: 45, transit: 30 }, FAR = { foot: 6000, bike: 25000, car: Infinity, transit: Infinity };
  const reduce = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  const hasGL = () => { try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; } };

  /* ---------- Consignes ---------- */
  const P = {
    fr: { dep: "Partez{on}", arr: "Vous êtes arrivé : {dest}", left: "Tournez à gauche{on}", right: "Tournez à droite{on}", sl: "Prenez légèrement à gauche{on}", sr: "Prenez légèrement à droite{on}", shl: "Tournez franchement à gauche{on}", shr: "Tournez franchement à droite{on}", str: "Continuez tout droit{on}", ut: "Faites demi-tour{on}", round: "Au rond-point, prenez la sortie {n}{on}", end: "Au bout de la rue, ", fork: "À l’embranchement, ", in: "Dans {d}, ", on: " sur {name}", to: "Dirigez-vous vers {dest}, direction {card}", card: ["le nord", "le nord-est", "l’est", "le sud-est", "le sud", "le sud-ouest", "l’ouest", "le nord-ouest"],
      tWalk: "Marchez jusqu’à {to} ({min} min)", tRide: "Prenez {mode} {line} direction {head} à {from}", tOff: "Descendez à {to} ({n} arrêts)", tEnd: "Marchez jusqu’à {dest} ({min} min)", modes: { SUBWAY: "le métro", METRO: "le métro", RAIL: "le train", REGIONAL_RAIL: "le RER", REGIONAL_FAST_RAIL: "le RER", SUBURBAN: "le RER", TRAM: "le tram", BUS: "le bus", COACH: "le car", FERRY: "le bateau", HIGHSPEED_RAIL: "le TGV", LONG_DISTANCE: "le train", NIGHT_RAIL: "le train de nuit", FUNICULAR: "le funiculaire", CABLE_CAR: "le téléphérique" } },
    en: { dep: "Head off{on}", arr: "You have arrived: {dest}", left: "Turn left{on}", right: "Turn right{on}", sl: "Bear left{on}", sr: "Bear right{on}", shl: "Turn sharp left{on}", shr: "Turn sharp right{on}", str: "Continue straight{on}", ut: "Make a U-turn{on}", round: "At the roundabout, take exit {n}{on}", end: "At the end of the road, ", fork: "At the fork, ", in: "In {d}, ", on: " onto {name}", to: "Head towards {dest}, heading {card}", card: ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"],
      tWalk: "Walk to {to} ({min} min)", tRide: "Take {mode} {line} towards {head} at {from}", tOff: "Get off at {to} ({n} stops)", tEnd: "Walk to {dest} ({min} min)", modes: { SUBWAY: "the metro", METRO: "the metro", RAIL: "the train", REGIONAL_RAIL: "the RER", REGIONAL_FAST_RAIL: "the RER", SUBURBAN: "the RER", TRAM: "the tram", BUS: "the bus", COACH: "the coach", FERRY: "the ferry", HIGHSPEED_RAIL: "the high-speed train", LONG_DISTANCE: "the train", NIGHT_RAIL: "the night train", FUNICULAR: "the funicular", CABLE_CAR: "the cable car" } },
    es: { dep: "Sal{on}", arr: "Has llegado: {dest}", left: "Gira a la izquierda{on}", right: "Gira a la derecha{on}", sl: "Ve ligeramente a la izquierda{on}", sr: "Ve ligeramente a la derecha{on}", shl: "Gira bruscamente a la izquierda{on}", shr: "Gira bruscamente a la derecha{on}", str: "Sigue recto{on}", ut: "Da media vuelta{on}", round: "En la rotonda, toma la salida {n}{on}", end: "Al final de la calle, ", fork: "En la bifurcación, ", in: "En {d}, ", on: " por {name}", to: "Dirígete hacia {dest}, dirección {card}", card: ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"],
      tWalk: "Camina hasta {to} ({min} min)", tRide: "Toma {mode} {line} dirección {head} en {from}", tOff: "Bájate en {to} ({n} paradas)", tEnd: "Camina hasta {dest} ({min} min)", modes: { SUBWAY: "el metro", METRO: "el metro", RAIL: "el tren", REGIONAL_RAIL: "el RER", REGIONAL_FAST_RAIL: "el RER", SUBURBAN: "el RER", TRAM: "el tranvía", BUS: "el autobús", COACH: "el autocar", FERRY: "el barco", HIGHSPEED_RAIL: "el tren de alta velocidad", LONG_DISTANCE: "el tren", NIGHT_RAIL: "el tren nocturno", FUNICULAR: "el funicular", CABLE_CAR: "el teleférico" } }
  };
  const fmt = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");
  const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);
  const L = () => P[(o && o.lang) || "fr"] || P.fr;
  function distTxt(m) { if (m >= 1000) return (m / 1000).toFixed(1).replace(".", (o && o.lang) === "en" ? "." : ",") + " km"; return (m < 100 ? Math.max(5, Math.round(m / 5) * 5) : Math.round(m / 10) * 10) + " m"; }
  function phrase(s) {
    const D = L(), on = s.name ? fmt(D.on, { name: s.name }) : "";
    if (s.text) return s.text;
    if (s.type === "arrive") return fmt(D.arr, { dest: (o.target && o.target.name) || "" });
    if (s.type === "depart") return fmt(D.dep, { on });
    if (/roundabout|rotary/.test(s.type) && s.exit) return fmt(D.round, { n: s.exit, on });
    const key = { left: "left", right: "right", "slight left": "sl", "slight right": "sr", "sharp left": "shl", "sharp right": "shr", straight: "str", uturn: "ut" }[s.mod] || "str";
    let txt = fmt(D[key], { on });
    if (s.type === "end of road") txt = D.end + lower1(txt); else if (s.type === "fork") txt = D.fork + lower1(txt);
    return txt;
  }

  /* ---------- Géométrie ---------- */
  const rad = x => x * Math.PI / 180;
  function meters(a, b) { const dl = rad(b[1] - a[1]), dn = rad(b[0] - a[0]); const h = Math.sin(dl / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dn / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(h)); }
  function bearing(a, b) { const y = Math.sin(rad(b[0] - a[0])) * Math.cos(rad(b[1])), x = Math.cos(rad(a[1])) * Math.sin(rad(b[1])) - Math.sin(rad(a[1])) * Math.cos(rad(b[1])) * Math.cos(rad(b[0] - a[0])); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; }
  function circle(c, r) { const pts = []; for (let i = 0; i <= 36; i++) { const a = i / 36 * 2 * Math.PI; pts.push([c[0] + r * Math.cos(a) / (111320 * Math.cos(rad(c[1]))), c[1] + r * Math.sin(a) / 110540]); } return pts; }
  function decode(str, prec) { // polyline encodée (précision 5 ou 7) → [[lon,lat]]
    const f = Math.pow(10, prec || 5), out = []; let i = 0, lat = 0, lon = 0;
    while (i < str.length) { let b, s = 0, r = 0; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32); lat += (r & 1) ? ~(r >> 1) : (r >> 1); s = 0; r = 0; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32); lon += (r & 1) ? ~(r >> 1) : (r >> 1); out.push([lon / f, lat / f]); }
    return out;
  }
  function project(R, p) {
    const kx = 111320 * Math.cos(rad(p[1])), ky = 110540; let best = { d: Infinity, along: 0 };
    for (let i = 0; i < R.coords.length - 1; i++) { const a = R.coords[i], b = R.coords[i + 1]; const ax = (a[0] - p[0]) * kx, ay = (a[1] - p[1]) * ky, bx = (b[0] - p[0]) * kx, by = (b[1] - p[1]) * ky; const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy; const tt = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0; const d = Math.hypot(ax + tt * dx, ay + tt * dy); if (d < best.d) best = { d, along: R.cum[i] + tt * (R.cum[i + 1] - R.cum[i]) }; }
    return best;
  }
  function makeRoute(coords, steps, extra) {
    const cum = [0]; for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + meters(coords[i - 1], coords[i]));
    let from = 0; steps.forEach(s => { if (s.along != null) return; let bi = from, bd = Infinity; for (let i = from; i < coords.length; i++) { const d = meters(coords[i], s.loc); if (d < bd) { bd = d; bi = i; } } s.along = cum[bi]; from = bi; });
    return Object.assign({ coords, cum, steps, total: cum[cum.length - 1] }, extra || {});
  }

  /* ---------- Chargement des bibliothèques ---------- */
  function loadLib(js, css, test, tag) {
    return new Promise((resolve, reject) => {
      if (test()) return resolve(test());
      if (!document.querySelector(`link[data-${tag}]`)) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = css; l.dataset[tag] = "1"; document.head.appendChild(l); }
      let s = document.querySelector(`script[data-${tag}]`); const done = () => test() ? resolve(test()) : reject(new Error(tag));
      if (s) { s.addEventListener("load", done); s.addEventListener("error", () => reject(new Error(tag))); if (test()) done(); }
      else { s = document.createElement("script"); s.src = js; s.dataset[tag] = "1"; s.onload = done; s.onerror = () => reject(new Error(tag)); document.head.appendChild(s); }
      setTimeout(() => reject(new Error("timeout")), 15000);
    });
  }

  /* ---------- Moteurs de carte : MapLibre (3D) ou Leaflet (2D) ---------- */
  function mlEngine(lib, el, center, zoom, is3d, onUserMove) {
    const map = new lib.Map({ container: el, style: STYLE, center: [center[1], center[0]], zoom, pitch: is3d ? 55 : 0, maxPitch: 70, attributionControl: { compact: true } });
    let view = [], meMk = null, malls = [];
    const api = { kind: "3d", map, ready: new Promise((res, rej) => { map.on("load", () => { try { setup(); } catch (e) {} res(); }); setTimeout(() => rej(new Error("tiles")), 15000); }) };
    function setup() {
      const layers = map.getStyle().layers || [];
      view = layers.filter(l => l.type === "fill-extrusion").map(l => l.id);
      if (!view.length) { const src = Object.keys(map.getStyle().sources || {}).find(k => map.getStyle().sources[k].type === "vector"); const before = (layers.find(l => l.type === "symbol") || {}).id; if (src) { map.addLayer({ id: "wm-3d", type: "fill-extrusion", source: src, "source-layer": "building", minzoom: 14, paint: { "fill-extrusion-color": "#DCD4F2", "fill-extrusion-height": ["coalesce", ["get", "render_height"], 10], "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0], "fill-extrusion-opacity": 0.85 } }, before); view = ["wm-3d"]; } }
      view.forEach(id => map.setLayoutProperty(id, "visibility", is3d ? "visible" : "none"));
      map.addSource("wm-acc", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "wm-acc", type: "fill", source: "wm-acc", paint: { "fill-color": "#1A73E8", "fill-opacity": 0.12 } });
      map.addSource("wm-route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "wm-route-casing", type: "line", source: "wm-route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#FFFFFF", "line-width": 11 } });
      map.addLayer({ id: "wm-route", type: "line", source: "wm-route", filter: ["!=", ["get", "dash"], 1], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": 7 } });
      map.addLayer({ id: "wm-route-dash", type: "line", source: "wm-route", filter: ["==", ["get", "dash"], 1], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": 6, "line-dasharray": [0.6, 1.6] } });
      ["dragstart", "rotatestart", "pitchstart", "zoomstart"].forEach(ev => map.on(ev, e => { if (e && e.originalEvent) onUserMove(); }));
    }
    api.setMe = (ll, acc, h) => { if (!meMk) { const d = document.createElement("div"); d.className = "sv-me"; d.innerHTML = '<span class="sv-cone"></span><span class="sv-dot"></span>'; meMk = new lib.Marker({ element: d, rotationAlignment: "map", pitchAlignment: "map" }).setLngLat([ll[1], ll[0]]).addTo(map); } meMk.setLngLat([ll[1], ll[0]]); meMk.getElement().classList.toggle("has-h", h != null); if (h != null) meMk.setRotation(h); const s = map.getSource("wm-acc"); if (s) s.setData(acc && acc > 6 ? { type: "Feature", geometry: { type: "Polygon", coordinates: [circle([ll[1], ll[0]], Math.min(acc, 300))] } } : { type: "FeatureCollection", features: [] }); };
    api.setMalls = (list, sel, onPick) => { malls.forEach(m => m.remove()); malls = list.map(m => { const el2 = mallEl(m, sel, onPick); return new lib.Marker({ element: el2, anchor: "bottom" }).setLngLat([m.lon, m.lat]).addTo(map); }); };
    api.selMall = id => malls.forEach(m => m.getElement().classList.toggle("sel", m.getElement().dataset.id === id));
    api.setRoute = segs => { const s = map.getSource("wm-route"); if (s) s.setData({ type: "FeatureCollection", features: segs.map(g => ({ type: "Feature", properties: { color: g.color || "#6D3FD8", dash: g.dash ? 1 : 0 }, geometry: { type: "LineString", coordinates: g.coords } })) }); };
    api.fit = (coords, pad) => { if (!coords.length) return; let w = 180, e = -180, s = 90, n = -90; coords.forEach(c => { w = Math.min(w, c[0]); e = Math.max(e, c[0]); s = Math.min(s, c[1]); n = Math.max(n, c[1]); }); map.fitBounds([[w, s], [e, n]], { padding: pad || { top: 140, bottom: 170, left: 50, right: 60 }, maxZoom: 17.5, pitch: is3d ? 40 : 0, bearing: 0, duration: reduce() ? 0 : 800 }); };
    api.center = (ll, z, b) => map.easeTo({ center: [ll[1], ll[0]], zoom: z == null ? Math.max(map.getZoom(), 16.5) : z, ...(b != null ? { bearing: b } : {}), pitch: is3d ? 55 : 0, duration: reduce() ? 0 : 600 });
    api.zoomBy = d => map.easeTo({ zoom: map.getZoom() + d, duration: reduce() ? 0 : 250 });
    api.toggle3d = () => { is3d = !is3d; view.forEach(id => { try { map.setLayoutProperty(id, "visibility", is3d ? "visible" : "none"); } catch (e) {} }); map.easeTo({ pitch: is3d ? 55 : 0, duration: reduce() ? 0 : 400 }); return is3d; };
    api.rotate = b => map.easeTo({ bearing: b, duration: reduce() ? 0 : 250 });
    api.destroy = () => { try { map.remove(); } catch (e) {} };
    return api;
  }
  function lfEngine(Lf, el, center, zoom, onUserMove) {
    const map = Lf.map(el, { zoomControl: false, attributionControl: true }).setView(center, zoom);
    Lf.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© contributeurs OpenStreetMap" }).addTo(map);
    let meMk = null, accC = null, routeL = [], malls = [];
    map.on("dragstart zoomstart", e => { if (e && (e.originalEvent || e.type === "dragstart")) onUserMove(); });
    const api = { kind: "2d", map, ready: Promise.resolve() };
    api.setMe = (ll, acc, h) => { const html = `<div class="sv-me lf ${h != null ? "has-h" : ""}" style="transform:rotate(${h || 0}deg)"><span class="sv-cone"></span><span class="sv-dot"></span></div>`; const icon = Lf.divIcon({ className: "sv-me-wrap", html, iconSize: [64, 64], iconAnchor: [32, 32] }); if (!meMk) meMk = Lf.marker(ll, { icon, interactive: false, keyboard: false }).addTo(map); else { meMk.setLatLng(ll); meMk.setIcon(icon); } if (acc && acc > 6) { if (!accC) accC = Lf.circle(ll, { radius: Math.min(acc, 300), color: "#1A73E8", weight: 1, fillOpacity: 0.12 }).addTo(map); else { accC.setLatLng(ll); accC.setRadius(Math.min(acc, 300)); } } else if (accC) { accC.remove(); accC = null; } };
    api.setMalls = (list, sel, onPick) => { malls.forEach(m => m.remove()); malls = list.map(m => { const icon = Lf.divIcon({ className: "sv-mall-wrap", html: mallEl(m, sel, null).outerHTML, iconSize: [120, 60], iconAnchor: [60, 56] }); const mk = Lf.marker([m.lat, m.lon], { icon, title: m.name, keyboard: true }).addTo(map); mk.on("click", () => onPick && onPick(m.id)); mk._wmId = m.id; return mk; }); };
    api.selMall = id => malls.forEach(mk => { const e2 = mk.getElement && mk.getElement(); const b = e2 && e2.querySelector(".sv-mall"); if (b) b.classList.toggle("sel", mk._wmId === id); });
    api.setRoute = segs => { routeL.forEach(l => l.remove()); routeL = []; segs.forEach(g => { const ll = g.coords.map(c => [c[1], c[0]]); routeL.push(Lf.polyline(ll, { color: "#fff", weight: 11, opacity: 1 }).addTo(map)); routeL.push(Lf.polyline(ll, { color: g.color || "#6D3FD8", weight: 7, dashArray: g.dash ? "2 10" : null, lineCap: "round" }).addTo(map)); }); };
    api.fit = coords => { if (!coords.length) return; map.fitBounds(coords.map(c => [c[1], c[0]]), { paddingTopLeft: [40, 140], paddingBottomRight: [60, 170], maxZoom: 17, animate: !reduce() }); };
    api.center = (ll, z) => map.setView(ll, z == null ? Math.max(map.getZoom(), 17) : Math.round(z), { animate: !reduce() });
    api.zoomBy = d => map.setZoom(map.getZoom() + d);
    api.toggle3d = () => false; api.rotate = () => {};
    api.destroy = () => { try { map.remove(); } catch (e) {} };
    return api;
  }
  function mallEl(m, sel, onPick) {
    const el = document.createElement("button"); el.type = "button";
    el.className = "sv-mall" + (sel === m.id ? " sel" : "") + (m.lite ? " lite" : ""); el.dataset.id = m.id; el.setAttribute("aria-label", m.name);
    el.innerHTML = '<span class="sv-pin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19V7l7 6 7-6v12"/></svg></span><b></b>'; el.querySelector("b").textContent = m.name;
    if (onPick) el.addEventListener("click", ev => { ev.stopPropagation(); onPick(m.id); });
    return el;
  }

  /* ---------- État ---------- */
  let gen = 0, E = null, o = null, ready = false, watchId = null, me = null, heading = null, follow = true, is3d = true;
  let R = null, routing = false, offCount = 0, lastRoute = 0, spoken = "", arrived = false, gps = "wait", orient = null, cur = null, transit = null, err = null;
  const mode = () => (o && OFF[o.mode]) ? o.mode : "foot";

  function mount(el, opts) {
    destroy(); const g = ++gen; o = opts; el.innerHTML = "";
    me = opts.me ? { lat: opts.me.lat, lon: opts.me.lon, acc: null } : null;
    follow = true; is3d = opts.is3d !== false; arrived = false; R = null; routing = false; gps = "wait"; spoken = ""; transit = null; err = null; cur = null;
    info();
    const c = me ? [me.lat, me.lon] : opts.target ? [opts.target.lat, opts.target.lon] : [opts.center.lat, opts.center.lon];
    const onUserMove = () => { if (follow) { follow = false; info(); } };
    const gl = hasGL() && !opts.force2d;
    const start = gl
      ? loadLib(ML_JS, ML_CSS, () => window.maplibregl && window.maplibregl.Map && window.maplibregl, "ml").then(lib => { if (g !== gen || !el.isConnected) throw new Error("gone"); try { return mlEngine(lib, el, c, me ? 17 : 15.5, is3d, onUserMove); } catch (e) { throw new Error("webgl"); } })
      : Promise.reject(new Error("nogl"));
    start.then(eng => eng.ready.then(() => eng)).catch(e => {
      if (g !== gen || !el.isConnected || e.message === "gone") throw e;
      el.innerHTML = ""; // repli 2D
      return loadLib(LF_JS, LF_CSS, () => window.L && window.L.map && window.L, "lf").then(Lf => { if (g !== gen || !el.isConnected) throw new Error("gone"); is3d = false; return lfEngine(Lf, el, c, me ? 17 : 15, onUserMove); });
    }).then(eng => {
      if (g !== gen) { eng.destroy(); return; }
      E = eng; ready = true;
      E.setMalls(o.malls || [], o.target && o.target.id, id => o.onPick && o.onPick(id));
      if (me) { E.setMe([me.lat, me.lon], me.acc, heading); if (o.target) requestRoute(); }
      info();
    }).catch(e => { if (g === gen && e.message !== "gone") { const cb = o && o.onError; destroyMap(); if (cb) cb("load"); } });
    startGps(g);
  }

  /* ---------- GPS ---------- */
  function startGps(g) {
    try {
      if (!navigator.geolocation) { gps = "off"; info(); return; }
      watchId = navigator.geolocation.watchPosition(p => { if (g !== gen) return; gps = "ok"; onFix({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, h: p.coords.heading, v: p.coords.speed }); },
        e => { if (g !== gen) return; gps = e && e.code === 1 ? "denied" : "off"; info(); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
    } catch (e) { gps = "off"; info(); }
  }
  function onFix(f) {
    const first = !me;
    me = { lat: f.lat, lon: f.lon, acc: f.acc };
    if (f.h != null && !isNaN(f.h) && (f.v == null || f.v > 0.6)) heading = f.h;
    if (o.onPos) o.onPos(f.lat, f.lon, f.acc);
    if (!ready) { info(); return; }
    E.setMe([me.lat, me.lon], me.acc, heading);
    if (R) progress(); else if (o.target && !routing && !arrived && !err) requestRoute();
    if (follow) camera(first);
    info();
  }
  function camera(first) { if (!E || !me) return; const nav = R && !arrived && heading != null; E.center([me.lat, me.lon], first ? 17.5 : null, nav ? heading : null); }

  /* ---------- Boussole ---------- */
  function compass() {
    const onO = e => { let h = e.webkitCompassHeading != null ? e.webkitCompassHeading : e.absolute && e.alpha != null ? 360 - e.alpha : null; if (h == null || isNaN(h)) return; if (heading != null && Math.abs(((h - heading + 540) % 360) - 180) < 6) return; heading = h; if (E && me) E.setMe([me.lat, me.lon], me.acc, heading); if (follow && R && !arrived && E) E.rotate(h); };
    const start = () => { stopCompass(); const ev = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation"; window.addEventListener(ev, onO); orient = { ev, on: onO }; info(); };
    try { if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function") DeviceOrientationEvent.requestPermission().then(r => r === "granted" ? start() : info({ compassDenied: true })).catch(() => info({ compassDenied: true })); else if (window.DeviceOrientationEvent) start(); else info({ compassDenied: true }); } catch (e) { info({ compassDenied: true }); }
  }
  function stopCompass() { if (orient) window.removeEventListener(orient.ev, orient.on); orient = null; }

  /* ---------- Itinéraires ---------- */
  async function getJSON(url, ms) { const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null; const tm = setTimeout(() => ctrl && ctrl.abort(), ms || 12000); try { const r = await fetch(url, ctrl ? { signal: ctrl.signal } : {}); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); } finally { clearTimeout(tm); } }
  async function requestRoute() {
    if (!me || !o.target || routing) return;
    const g = gen, tg = o.target, md = mode(); routing = true; err = null; lastRoute = Date.now(); offCount = 0; info();
    let route = null;
    if (md === "transit") {
      try {
        const j = await getJSON(`${TRANSIT}?fromPlace=${me.lat.toFixed(6)},${me.lon.toFixed(6)}&toPlace=${tg.lat},${tg.lon}&numItineraries=5${o.wheel ? "&pedestrianProfile=WHEELCHAIR" : ""}`, 15000);
        const its = (j.itineraries || []).map(it => toItin(it)).filter(Boolean);
        if (g !== gen) return;
        if (its.length) { transit = { itins: its, sel: 0 }; route = transit.itins[0].route; }
        else if (j.direct && j.direct.length) { transit = { itins: [], sel: -1, directOnly: true }; }
        else transit = { itins: [], sel: -1 };
      } catch (e) { transit = { itins: [], sel: -1, error: true }; }
      if (!route) { routing = false; err = transit && transit.error ? "transit" : "notransit"; info(); return; }
    } else {
      try {
        const j = await getJSON(`${ROUTER(md)}${me.lon.toFixed(6)},${me.lat.toFixed(6)};${tg.lon},${tg.lat}?overview=full&geometries=geojson&steps=true`, 12000);
        if (j.code !== "Ok" || !j.routes || !j.routes[0]) throw new Error("route");
        const r = j.routes[0];
        const steps = r.legs[0].steps.map(s => ({ loc: s.maneuver.location, type: s.maneuver.type, mod: s.maneuver.modifier, exit: s.maneuver.exit, name: s.name || "" }));
        route = makeRoute(r.geometry.coordinates, steps, { duration: r.duration, segs: [{ coords: r.geometry.coordinates, color: "#6D3FD8" }] });
      } catch (e) { route = null; }
      if (g !== gen || !o.target || o.target.id !== tg.id) { routing = false; return; }
      if (!route) { const a = [me.lon, me.lat], b = [tg.lon, tg.lat], D = L(); route = makeRoute([a, b], [{ loc: a, type: "depart", text: fmt(D.to, { dest: tg.name, card: D.card[Math.round(bearing(a, b) / 45) % 8] }) }, { loc: b, type: "arrive" }], { straight: true, segs: [{ coords: [a, b], color: "#6D3FD8", dash: true }] }); }
    }
    if (g !== gen) return;
    routing = false; useRoute(route);
  }
  function useRoute(route) { R = route; spoken = ""; arrived = false; if (E) { E.setRoute(R.segs || [{ coords: R.coords }]); if (follow) fitRoute(); } progress(); info(); }
  function toItin(it) {
    const D = L(), coords = [], segs = [], steps = [], legs = [];
    let along = 0;
    it.legs.forEach((lg, k) => {
      const geo = lg.legGeometry && lg.legGeometry.points ? decode(lg.legGeometry.points, lg.legGeometry.precision || 7) : [[lg.from.lon, lg.from.lat], [lg.to.lon, lg.to.lat]];
      const walk = lg.mode === "WALK" || lg.mode === "BIKE" || lg.mode === "CAR";
      const color = walk ? "#5F6B85" : "#" + (lg.routeColor || "6D3FD8");
      segs.push({ coords: geo, color, dash: walk });
      const min = Math.max(1, Math.round((lg.duration || 0) / 60));
      const leg = { mode: lg.mode, walk, line: lg.displayName || lg.routeShortName || "", color: walk ? null : "#" + (lg.routeColor || "6D3FD8"), text: "#" + (lg.routeTextColor || "FFFFFF"), from: lg.from.name, to: lg.to.name, dep: lg.startTime, arr: lg.endTime, head: lg.headsign || (lg.tripTo && lg.tripTo.name) || "", stops: (lg.intermediateStops || []).length + 1, min, dist: lg.distance || 0, rt: !!lg.realTime, alerts: (lg.alerts || []).slice(0, 2).map(a => a.headerText).filter(Boolean) };
      legs.push(leg);
      const startLoc = geo[0];
      if (walk) steps.push({ loc: startLoc, text: k === it.legs.length - 1 ? fmt(D.tEnd, { dest: (o.target && o.target.name) || "", min }) : fmt(D.tWalk, { to: lg.to.name, min }), kind: "walk" });
      else { steps.push({ loc: startLoc, text: fmt(D.tRide, { mode: D.modes[lg.mode] || "", line: leg.line, head: leg.head, from: lg.from.name }), kind: "ride", leg }); steps.push({ loc: geo[geo.length - 1], text: fmt(D.tOff, { to: lg.to.name, n: leg.stops }), kind: "off", leg }); }
      geo.forEach((c, i) => { if (coords.length && i === 0) { const last = coords[coords.length - 1]; if (last[0] === c[0] && last[1] === c[1]) return; } coords.push(c); });
      void along;
    });
    steps.push({ loc: coords[coords.length - 1], type: "arrive" });
    const route = makeRoute(coords, steps, { duration: it.duration, segs, transit: true });
    return { duration: it.duration, start: it.startTime, end: it.endTime, transfers: it.transfers, legs, route };
  }
  function selectItin(i) { if (!transit || !transit.itins[i]) return; transit.sel = i; useRoute(transit.itins[i].route); }
  function fitRoute() { if (!E || !R) return; if (R.total < 120 && me) return camera(false); E.fit(R.coords); }
  function progress() {
    if (!R || !me) return;
    const p = [me.lon, me.lat], pr = project(R, p), toEnd = meters(p, R.coords[R.coords.length - 1]);
    if (!arrived && (toEnd < ARR[mode()] || R.total - pr.along < 12)) { arrived = true; say("arrive", phrase({ type: "arrive" }), true); if (o.onArrive) o.onArrive(o.target && o.target.id); cur = null; return; }
    if (!R.straight && pr.d > OFF[mode()]) { if (++offCount >= 3 && Date.now() - lastRoute > 8000 && !R.transit) { R = null; requestRoute(); return; } } else offCount = 0;
    let k = R.steps.findIndex((s, j) => j > 0 && s.along > pr.along + 3); if (k < 0) k = R.steps.length - 1;
    const st = R.steps[k], dNext = Math.max(0, st.along - pr.along);
    let text;
    if (R.transit) { const prevStep = [...R.steps].reverse().find(s => s.along <= pr.along + 3) || R.steps[0]; text = prevStep.type === "arrive" ? phrase(prevStep) : prevStep.text; }
    else if (R.straight || (pr.along < 15 && R.steps[0].text)) text = phrase(R.steps[0]);
    else text = dNext > 25 ? fmt(L().in, { d: distTxt(dNext) }) + lower1(phrase(st)) : phrase(st);
    const rem = Math.max(0, R.total - pr.along);
    cur = { text, kind: st.type === "arrive" ? "arrive" : st.kind || st.mod || "straight", rem, dNext, along: pr.along };
    if (!R.transit && dNext <= 30 && !R.straight) say(k + "now", phrase(st), true); else say(k + "pre", text);
  }
  function say(key, text, now) { if (spoken === key) return; spoken = key; if (o.speak) o.speak(text); if (now && o.buzz) o.buzz(); }

  /* ---------- Commandes ---------- */
  function recenter() { follow = true; if (me) camera(false); else if (o && o.target && E) E.center([o.target.lat, o.target.lon], 16); info(); }
  function toggle3d() { if (!E) return is3d; is3d = E.toggle3d(); info(); return is3d; }
  function zoom(d) { if (E) { follow = false; E.zoomBy(d); info(); } }
  function setTarget(tg) { if (!o) return; o.target = tg; R = null; arrived = false; spoken = ""; cur = null; follow = true; transit = null; err = null; if (E) { E.setRoute([]); E.selMall(tg && tg.id); if (tg && me) requestRoute(); else if (tg) E.center([tg.lat, tg.lon], 16); } info(); }
  function setMode(m) { if (!o || !OFF[m] || o.mode === m) return; o.mode = m; R = null; arrived = false; spoken = ""; cur = null; follow = true; transit = null; err = null; if (E) { E.setRoute([]); if (o.target && me) requestRoute(); } info(); }
  function info(extra) {
    if (!o || !o.onInfo) return;
    o.onInfo(Object.assign({ ready, engine: E ? E.kind : null, gps, me, follow, is3d, routing, arrived, err, compass: !!orient, target: o.target || null, mode: mode(),
      route: R && cur ? { text: cur.text, kind: cur.kind, rem: cur.rem, remTxt: distTxt(cur.rem), straight: !!R.straight, total: R.total, remS: R.duration && R.total ? R.duration * cur.rem / R.total : null, transit: !!R.transit } : null,
      transit: transit ? { sel: transit.sel, error: !!transit.error, directOnly: !!transit.directOnly, itins: transit.itins.map(it => ({ duration: it.duration, start: it.start, end: it.end, transfers: it.transfers, legs: it.legs })) } : null,
      far: R ? R.total > FAR[mode()] : (me && o.target ? meters([me.lon, me.lat], [o.target.lon, o.target.lat]) > FAR[mode()] : false) }, extra || {}));
  }
  function destroyMap() { stopCompass(); if (watchId != null) try { navigator.geolocation.clearWatch(watchId); } catch (e) {} watchId = null; if (E) E.destroy(); E = null; ready = false; }
  function destroy() { gen++; destroyMap(); o = null; R = null; cur = null; transit = null; }

  return { mount, destroy, recenter, toggle3d, zoom, setTarget, setMode, selectItin, compass, reroute: () => { R = null; requestRoute(); }, _decode: decode, _phrase: phrase };
})();
