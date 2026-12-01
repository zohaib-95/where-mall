/* Where Mall — plan OpenStreetMap
   - Fond de carte : tuiles OpenStreetMap, affichées avec Leaflet 1.9.4 (chargé à la demande depuis unpkg).
   - Intérieur du centre : données OpenStreetMap interrogées en direct avec l'API Overpass
     (boutiques, pièces, couloirs, toilettes, distributeurs, ascenseurs, avec leur tag level).
   - Position : vraie géolocalisation du téléphone (précision GPS, pas de positionnement intérieur).
   Données © les contributeurs OpenStreetMap, licence ODbL. */
const WM_OSM = (() => {
  const ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
  const RADIUS = 260;
  let map = null, layers = null, data = null, level = null, view = null, watchId = null, me = null, opts = null;
  const mem = {};

  function loadLeaflet() {
    return new Promise((resolve, reject) => {
      if (window.L && window.L.map) return resolve(window.L);
      if (!document.querySelector("link[data-leaflet]")) {
        const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; l.dataset.leaflet = "1"; document.head.appendChild(l);
      }
      let s = document.querySelector("script[data-leaflet]");
      const done = () => (window.L && window.L.map ? resolve(window.L) : reject(new Error("leaflet")));
      if (s) { s.addEventListener("load", done); s.addEventListener("error", () => reject(new Error("leaflet"))); if (window.L) done(); }
      else {
        s = document.createElement("script"); s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"; s.dataset.leaflet = "1";
        s.onload = done; s.onerror = () => reject(new Error("leaflet")); document.head.appendChild(s);
      }
      setTimeout(() => reject(new Error("timeout")), 15000);
    });
  }

  async function overpass(lat, lon) {
    const key = lat.toFixed(4) + "," + lon.toFixed(4);
    if (mem[key]) return mem[key];
    try { const c = sessionStorage.getItem("wm-osm-" + key); if (c) return (mem[key] = JSON.parse(c)); } catch (e) {}
    const q = `[out:json][timeout:25];(
      nwr["shop"](around:${RADIUS},${lat},${lon});
      nwr["amenity"~"^(toilets|atm|pharmacy|restaurant|fast_food|cafe|food_court|bank|information)$"](around:${RADIUS},${lat},${lon});
      nwr["indoor"~"^(room|area|corridor|level)$"](around:${RADIUS},${lat},${lon});
      nwr["highway"="elevator"](around:${RADIUS},${lat},${lon});
      nwr["highway"="steps"]["level"](around:${RADIUS},${lat},${lon});
      nwr["entrance"](around:${RADIUS},${lat},${lon});
    );out geom;`;
    let last;
    for (const url of ENDPOINTS) {
      try {
        const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 22000);
        const r = await fetch(url, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: ctl.signal });
        clearTimeout(tm);
        if (!r.ok) throw new Error("HTTP " + r.status);
        const j = await r.json();
        mem[key] = j; try { sessionStorage.setItem("wm-osm-" + key, JSON.stringify(j)); } catch (e) {}
        return j;
      } catch (e) { last = e; }
    }
    throw last || new Error("overpass");
  }

  /* "0", "-1;-2", "-1--3", "0.5" → liste de niveaux */
  function levelsOf(tags) {
    const v = tags.level ?? tags["level:ref"] ?? tags["repeat_on"];
    if (v == null || v === "") return null;
    const out = [];
    String(v).split(/[;,]/).forEach(part => {
      const m = part.trim().match(/^(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)$/);
      if (m) { let a = +m[1], b = +m[2]; if (a > b) [a, b] = [b, a]; for (let x = Math.ceil(a); x <= b; x++) out.push(x); }
      else if (!isNaN(parseFloat(part))) out.push(Math.round(parseFloat(part)));
    });
    return out.length ? out : null;
  }
  function kindOf(t) {
    if (t.shop) return "shop";
    if (t.amenity === "toilets") return "wc";
    if (t.amenity === "atm" || t.amenity === "bank") return "atm";
    if (t.amenity === "pharmacy") return "shop";
    if (["restaurant", "fast_food", "cafe", "food_court"].includes(t.amenity)) return "food";
    if (t.amenity === "information") return "info";
    if (t.highway === "elevator") return "lift";
    if (t.highway === "steps") return "steps";
    if (t.entrance) return "entrance";
    if (t.indoor === "corridor") return "corridor";
    if (t.indoor) return "room";
    return "other";
  }
  const GLYPH = { wc: "WC", atm: "€", food: "R", info: "i", lift: "A", entrance: "⇥" };

  function parse(j) {
    const items = [];
    (j.elements || []).forEach(e => {
      const t = e.tags || {}; const kind = kindOf(t);
      const item = { id: e.type + e.id, kind, name: t.name || t.brand || "", levels: levelsOf(t), tags: t };
      if (e.type === "node") { item.pt = [e.lat, e.lon]; }
      else if (e.geometry) { item.poly = e.geometry.map(g => [g.lat, g.lon]); }
      else if (e.members) { const outer = e.members.filter(m => m.geometry && (m.role === "outer" || m.role === "")); if (outer.length) item.poly = outer[0].geometry.map(g => [g.lat, g.lon]); }
      else if (e.center) item.pt = [e.center.lat, e.center.lon];
      if (item.pt || item.poly) items.push(item);
    });
    const lv = new Set(); items.forEach(i => (i.levels || []).forEach(l => lv.add(l)));
    const indoorN = items.filter(i => i.levels && (i.kind === "shop" || i.kind === "room" || i.kind === "corridor")).length;
    return { items, levels: [...lv].sort((a, b) => b - a), indoorN };
  }
  const center = it => it.pt || [it.poly.reduce((a, p) => a + p[0], 0) / it.poly.length, it.poly.reduce((a, p) => a + p[1], 0) / it.poly.length];

  function draw() {
    if (!map || !data) return;
    const L = window.L;
    layers.clearLayers();
    const T = opts.t, norm = opts.norm;
    const onLevel = it => it.levels ? it.levels.includes(level) : level === 0 || !data.levels.length;
    const vis = data.items.filter(onLevel);
    vis.filter(i => i.poly && (i.kind === "room" || i.kind === "corridor")).forEach(i => {
      L.polygon(i.poly, { className: "osm-" + i.kind, weight: 1, interactive: false }).addTo(layers);
    });
    const stopIdx = {};
    opts.stops.forEach((n, k) => { stopIdx[norm(n)] = k + 1; });
    const matchStop = name => { if (!name) return 0; const nn = norm(name); for (const [s, k] of Object.entries(stopIdx)) if (nn === s || nn.includes(s) || s.includes(nn)) return k; return 0; };
    const found = {};
    vis.filter(i => i.kind === "shop" || i.kind === "food").forEach(i => {
      const k = matchStop(i.name); if (k) found[k] = found[k] || center(i);
      if (i.poly) L.polygon(i.poly, { className: "osm-shop" + (k ? " osm-stop" : ""), weight: 1.5 }).bindTooltip(i.name || i.tags.shop || "", { className: "osm-tip" }).addTo(layers);
      const lbl = i.name || "";
      if (lbl) L.marker(center(i), { icon: L.divIcon({ className: "osm-lbl" + (k ? " stop" : ""), html: (k ? `<b>${k}</b>` : "") + `<span>${esc(lbl)}</span>`, iconSize: null }), keyboard: false }).addTo(layers);
      else if (!i.poly) L.circleMarker(center(i), { radius: 4, className: "osm-dot" }).addTo(layers);
    });
    vis.filter(i => GLYPH[i.kind]).forEach(i => {
      L.marker(center(i), { icon: L.divIcon({ className: "osm-poi osm-" + i.kind, html: GLYPH[i.kind], iconSize: [26, 26] }), title: i.name || i.kind }).addTo(layers);
    });
    const pts = Object.keys(found).sort((a, b) => a - b).map(k => found[k]);
    if (pts.length > 1) L.polyline(pts, { className: "osm-order", weight: 4, dashArray: "2 10" }).addTo(layers);
    const missing = opts.stops.filter((n, k) => !Object.values(data.items).some(i => (i.kind === "shop" || i.kind === "food") && i.name && (norm(i.name).includes(norm(n)) || norm(n).includes(norm(i.name)))));
    opts.onInfo({ count: vis.length, total: data.items.length, levels: data.levels, level, indoorN: data.indoorN, missing, orderShown: pts.length > 1 });
  }
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  async function mount(el, o) {
    opts = o;
    try { await loadLeaflet(); } catch (e) { o.onError("leaflet"); return; }
    if (!el.isConnected) return;
    const L = window.L;
    destroyMap();
    map = L.map(el, { zoomControl: true, attributionControl: true, maxZoom: 21 }).setView(view && view.key === o.key ? view.c : [o.lat, o.lon], view && view.key === o.key ? view.z : 18);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 21, maxNativeZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
    layers = L.layerGroup().addTo(map);
    const zoomCls = () => el.classList.toggle("osm-far", map.getZoom() < 18);
    map.on("zoomend", zoomCls); zoomCls();
    map.on("moveend", () => { view = { key: o.key, c: map.getCenter(), z: map.getZoom() }; });
    if (me) drawMe();
    o.onInfo({ loading: true });
    try {
      data = parse(await overpass(o.lat, o.lon));
      if (level === null || (data.levels.length && !data.levels.includes(level))) level = data.levels.includes(o.prefLevel) ? o.prefLevel : (data.levels.includes(0) ? 0 : data.levels[0] ?? 0);
      draw();
    } catch (e) { o.onError("overpass"); }
  }
  function setLevel(l) { level = l; draw(); }
  function drawMe() {
    if (!map || !me) return;
    const L = window.L;
    if (map._wmMe) { map._wmMe.forEach(x => x.remove()); }
    map._wmMe = [L.circle(me, { radius: me.acc || 20, className: "osm-acc", weight: 1 }).addTo(map), L.circleMarker(me, { radius: 8, className: "osm-me", weight: 3 }).addTo(map)];
  }
  function locate(onFail) {
    try {
      if (!navigator.geolocation) return onFail();
      if (watchId !== null) { if (me && map) map.setView(me, Math.max(map.getZoom(), 18)); return; }
      watchId = navigator.geolocation.watchPosition(p => {
        const first = !me;
        me = Object.assign([p.coords.latitude, p.coords.longitude], { acc: p.coords.accuracy });
        drawMe(); if (first && map) map.setView(me, Math.max(map.getZoom(), 18));
      }, () => { watchId = null; onFail(); }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 });
    } catch (e) { onFail(); }
  }
  function destroyMap() { if (map) { try { map.remove(); } catch (e) {} map = null; layers = null; } }
  function destroy() { destroyMap(); }
  return { mount, setLevel, locate, destroy, parse, levelsOf };
})();
