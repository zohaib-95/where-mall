/* Where Mall — moteur de cartographie intérieure
   Source unique : OpenStreetMap (schéma Simple Indoor Tagging : indoor=room/corridor/area/wall, level=*,
   highway=steps + conveying (escalators), highway=elevator, door=*, entrance=*, shop=*, amenity=*).
   - parse()   : transforme les données OSM brutes (API 0.6 ou Overpass) en un modèle compact en mètres.
   - load()    : instantané enregistré dans data/indoor/<id>.json, sinon chargement en direct (Overpass puis API OSM).
   - Router    : grille marchable par niveau (couloirs, zones, chemins) + liaisons verticales réellement cartographiées,
                 recherche du plus court chemin (A* / Dijkstra), profils d'accessibilité.
   - describe(): consignes pas à pas avec repères (magasins proches), changements d'étage, côté d'arrivée.
   Données © les contributeurs OpenStreetMap, licence ODbL. */
const WM_INDOOR = (() => {
  "use strict";
  const CS = 1.2; // taille d'une case de la grille, en mètres

  /* ---------- Niveaux ---------- */
  function levels(v) {
    if (v == null || v === "") return null;
    const out = new Set();
    String(v).split(";").forEach(p => {
      p = p.trim(); if (!p) return;
      const m = p.match(/^(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/);
      if (m) { let a = +m[1], b = +m[2]; if (a > b) [a, b] = [b, a]; out.add(a); out.add(b); for (let x = Math.ceil(a); x <= b; x++) out.add(x); }
      else if (!isNaN(+p)) out.add(+p);
    });
    return out.size ? [...out].sort((a, b) => a - b) : null;
  }
  function levelsOf(t) { const a = levels(t.level) || levels(t["level:ref"] && !isNaN(+t["level:ref"]) ? t["level:ref"] : null); const r = levels(t.repeat_on); return a && r ? [...new Set([...a, ...r])].sort((x, y) => x - y) : a || r; }

  /* ---------- Catégories (clés de CATS) ---------- */
  const FOOD_AM = /^(restaurant|fast_food|cafe|ice_cream|bar|pub|food_court|biergarten)$/;
  function catOf(t) {
    const s = t.shop, a = t.amenity;
    if (a && FOOD_AM.test(a)) return "resto";
    if (a === "pharmacy" || a === "doctors" || a === "clinic" || a === "dentist") return "sante";
    if (a === "cinema" || a === "theatre" || a === "arts_centre" || a === "library") return "culture";
    if (a) return "services";
    if (!s) return t.leisure || t.office || t.craft ? "services" : null;
    if (/^(clothes|fashion|boutique|bag|leather|fashion_accessories|tailor|lingerie|baby_goods)$/.test(s)) return "mode";
    if (/^(shoes)$/.test(s)) return "mode";
    if (/^(sports|outdoor|bicycle)$/.test(s)) return "sport";
    if (/^(cosmetics|beauty|perfumery|hairdresser|hairdresser_supply|nails|tattoo|massage)$/.test(s)) return "beaute";
    if (/^(electronics|mobile_phone|computer|hifi|video_games|telecommunication|camera|appliance|mobile_phone_accessories)$/.test(s)) return "tech";
    if (/^(books|music|games|art|craft|stationery|gift|photo|ticket|newsagent|anime|musical_instrument|collector|model|video|kiosk|frame|trophy|tobacco|e-cigarette|lottery|party)$/.test(s)) return "culture";
    if (/^(houseware|furniture|interior_decoration|bed|kitchen|doityourself|hardware|garden_centre|cooking_supply|lighting|curtain|carpet|florist|candles|household_linen)$/.test(s)) return "maison";
    if (/^(supermarket|convenience|bakery|pastry|confectionery|chocolate|coffee|tea|deli|greengrocer|butcher|alcohol|beverages|wine|cheese|seafood|spices|nuts|frozen_food|health_food|ice_cream|farm|organic|dairy)$/.test(s)) return "alimentation";
    if (/^(chemist|optician|medical_supply|hearing_aids|herbalist|nutrition_supplements)$/.test(s)) return "sante";
    if (/^(toys|baby)$/.test(s)) return "jouets";
    if (/^(jewelry|watches)$/.test(s)) return "mode";
    if (/^(department_store|variety_store|general|mall|wholesale)$/.test(s)) return "maison";
    return "services";
  }
  /* tags produits déduits du type de magasin OSM (pour la recherche par produit) */
  function tagsOf(t) {
    const s = t.shop || "", a = t.amenity || "", out = [];
    const add = (...x) => x.forEach(v => out.includes(v) || out.push(v));
    if (/clothes|fashion|boutique/.test(s)) add("vetement");
    if (s === "shoes") add("chaussure");
    if (s === "sports") add("sport", "chaussure", "vetement");
    if (s === "lingerie") add("lingerie", "vetement");
    if (/cosmetics|beauty|perfumery/.test(s)) add("maquillage", "parfum", "soin");
    if (s === "hairdresser") add("coiffure");
    if (/electronics|computer|hifi|appliance/.test(s)) add("telephone", "ordinateur", "audio", "jeuvideo", "electromenager");
    if (/mobile_phone|telecommunication/.test(s)) add("telephone");
    if (s === "video_games" || s === "games") add("jeuvideo", "jouet");
    if (s === "books" || s === "newsagent" || s === "anime") add("livre");
    if (/stationery|art|craft/.test(s)) add("loisir");
    if (s === "gift") add("cadeau");
    if (/toys|baby/.test(s)) add("jouet");
    if (/houseware|furniture|interior_decoration|cooking_supply|candles|household_linen/.test(s)) add("maison");
    if (/supermarket|convenience|bakery|pastry|confectionery|chocolate|deli|greengrocer|butcher|beverages/.test(s)) add("alimentaire");
    if (s === "chemist" || a === "pharmacy") add("sante", "soin");
    if (s === "optician") add("lunettes");
    if (/jewelry|watches/.test(s)) add("bijoux");
    if (s === "department_store" || s === "variety_store") add("vetement", "maison", "cadeau");
    if (s === "shoe_repair" || t.craft === "key_cutter") add("cles");
    if (FOOD_AM.test(a)) add("resto");
    return out;
  }

  /* ---------- Assemblage des anneaux (multipolygones) ---------- */
  function joinRings(lines) {
    const rings = [], pool = lines.filter(l => l.length > 1).map(l => l.slice());
    while (pool.length) {
      let ring = pool.shift(), guard = 0;
      while (ring[0] !== ring[ring.length - 1] && guard++ < 500) {
        const end = ring[ring.length - 1];
        const i = pool.findIndex(l => l[0] === end || l[l.length - 1] === end);
        if (i < 0) break;
        const l = pool.splice(i, 1)[0];
        ring = ring.concat((l[0] === end ? l : l.slice().reverse()).slice(1));
      }
      if (ring.length > 3 && ring[0] === ring[ring.length - 1]) rings.push(ring);
    }
    return rings;
  }

  /* ---------- Géométrie ---------- */
  const r1 = v => Math.round(v * 10) / 10;
  function area(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]); return Math.abs(a / 2); }
  function centroid(p) { let x = 0, y = 0, a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const f = p[j][0] * p[i][1] - p[i][0] * p[j][1]; x += (p[j][0] + p[i][0]) * f; y += (p[j][1] + p[i][1]) * f; a += f; } if (Math.abs(a) < 1e-9) { const n = p.length; return [p.reduce((s, q) => s + q[0], 0) / n, p.reduce((s, q) => s + q[1], 0) / n]; } return [x / (3 * a), y / (3 * a)]; }
  function inPoly(pt, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { if ((p[i][1] > pt[1]) !== (p[j][1] > pt[1]) && pt[0] < (p[j][0] - p[i][0]) * (pt[1] - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; } return c; }
  function simplify(pts, tol) { // Douglas-Peucker
    if (pts.length < 4) return pts;
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const st = [[0, pts.length - 1]];
    while (st.length) {
      const [a, b] = st.pop(); let md = 0, mi = -1;
      const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
      for (let i = a + 1; i < b; i++) { const d = L < 1e-6 ? Math.hypot(pts[i][0] - ax, pts[i][1] - ay) : Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / L; if (d > md) { md = d; mi = i; } }
      if (md > tol && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
    }
    return pts.filter((_, i) => keep[i]);
  }

  /* ---------- Lecture des données OSM ---------- */
  function parse(json, meta) {
    const els = json.elements || [];
    const nodes = new Map(), ways = new Map(), rels = [];
    els.forEach(e => { if (e.type === "node") nodes.set(e.id, e); else if (e.type === "way") ways.set(e.id, e); else if (e.type === "relation") rels.push(e); });
    const lat0 = meta.lat, lon0 = meta.lon, kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110540;
    const xy = n => [r1((n.lon - lon0) * kx), r1((n.lat - lat0) * ky)];
    const wayPts = w => w.nodes.map(id => nodes.get(id)).filter(Boolean).map(xy);
    const closed = w => w.nodes.length > 3 && w.nodes[0] === w.nodes[w.nodes.length - 1];

    /* contour du centre : polygone shop=mall le plus grand qui contient le centre (ou le plus proche) */
    let outline = null;
    const mallPolys = [];
    ways.forEach(w => { const t = w.tags || {}; if ((t.shop === "mall" || t.building === "retail" && /mall|centre|center|forum|parinor/i.test(t.name || "")) && closed(w)) mallPolys.push(wayPts(w)); });
    rels.forEach(r => { const t = r.tags || {}; if (t.type === "multipolygon" && t.shop === "mall") joinRings(r.members.filter(m => m.type === "way" && m.role !== "inner" && ways.get(m.ref)).map(m => ways.get(m.ref).nodes)).forEach(ring => mallPolys.push(ring.map(id => nodes.get(id)).filter(Boolean).map(xy))); });
    if (mallPolys.length) { const inside = mallPolys.filter(p => inPoly([0, 0], p)); outline = (inside.length ? inside : mallPolys).sort((a, b) => area(b) - area(a))[0]; }

    const feats = [];
    const used = new Set();
    const nameOf = t => t.name || t.brand || t["name:fr"] || "";
    const addPoly = (id, t, pts, holes) => {
      if (!pts || pts.length < 4) return;
      const L = levelsOf(t), ind = t.indoor;
      let k = null;
      if (ind === "corridor") k = "corridor";
      else if (ind === "wall") k = "wall";
      else if (ind === "room" || ind === "area" || ind === "yes" || ind === "level") {
        if (t.shop || t.amenity || t.craft || t.office || (ind === "room" && nameOf(t))) k = "room";
        else if (t.highway === "elevator" || t.elevator === "yes") k = "elevroom";
        else if (t.stairs === "yes" || t.room === "stairs") k = "stairsroom";
        else if (ind === "room") k = "room";
        else k = ind === "level" ? "level" : "area";
      } else if (L && (t.shop || (t.amenity && t.amenity !== "parking"))) k = "room";
      else if (L && (t.highway === "pedestrian" || t.highway === "footway") && t.area === "yes") k = "area";
      if (!k) return;
      if (!L && k !== "level") return;
      const p = simplify(pts, 0.25);
      const f = { k, id, l: L || [0], p };
      if (holes && holes.length) f.h = holes.map(h => simplify(h, 0.25));
      const n = nameOf(t); if (n) f.n = n;
      if (k === "room") { const c = catOf(t); if (c) f.c = c; const s = t.shop || t.amenity || t.craft || t.office; if (s) f.s = s; const tg = tagsOf(t); if (tg.length) f.tg = tg; if (t.wheelchair) f.wc = t.wheelchair; if (t.opening_hours) f.oh = t.opening_hours; if (t.website || t["contact:website"]) f.web = t.website || t["contact:website"]; if (t.phone || t["contact:phone"]) f.tel = t.phone || t["contact:phone"]; if (t.ref) f.ref = t.ref; if (t.amenity === "toilets") f.k = "room", f.s = "toilets"; }
      feats.push(f); used.add(id);
    };
    ways.forEach(w => {
      const t = w.tags; if (!t) return;
      const L = levelsOf(t), id = "w" + w.id;
      if (closed(w) && (t.indoor || (L && (t.shop || t.amenity)) || (L && t.area === "yes"))) return addPoly(id, t, wayPts(w));
      /* chemins piétons extérieurs (sans niveau) : ils relient les entrées des boutiques du rez-de-chaussée */
      if (!L && !t.indoor && (t.highway === "pedestrian" || t.highway === "footway" || t.highway === "path" || t.highway === "living_street") && t.tunnel !== "yes" && t.layer == null) {
        const pts = wayPts(w); if (pts.length < 2) return;
        if (closed(w) && t.area === "yes") feats.push({ k: "area", id, l: [0], p: simplify(pts, 0.25), out: 1 });
        else feats.push({ k: "foot", id, l: [0], p: simplify(pts, 0.2), out: 1 });
        used.add(id); return;
      }
      /* liaisons et chemins linéaires */
      if (t.highway === "steps" || t.highway === "elevator" || ((t.highway === "footway" || t.highway === "pedestrian" || t.highway === "corridor" || t.highway === "path") && L) || (t.indoor === "wall" && L)) {
        const pts = wayPts(w); if (pts.length < 2) return;
        let k = t.indoor === "wall" ? "wall" : t.highway === "elevator" ? "elev" : t.highway === "steps" ? (t.conveying && t.conveying !== "no" ? "esc" : "stairs") : (L && L.length > 1 ? (t.incline || t.ramp === "yes" ? "ramp" : "foot") : "foot");
        if ((t.highway === "footway" || t.highway === "corridor") && t.conveying && t.conveying !== "no" && L && L.length < 2) k = "foot"; // tapis roulant à plat
        const f = { k, id, l: L || [0], p: simplify(pts, 0.2) };
        if (t.conveying) f.dir = t.conveying; if (t.incline) f.inc = t.incline; if (t.wheelchair) f.wc = t.wheelchair; if (t.name) f.n = t.name;
        const nl = w.nodes.map(i => nodes.get(i)).filter(Boolean); const a = nl[0] && nl[0].tags && levels(nl[0].tags.level), b = nl[nl.length - 1] && nl[nl.length - 1].tags && levels(nl[nl.length - 1].tags.level);
        if (a && a.length === 1) f.la = a[0]; if (b && b.length === 1) f.lb = b[0];
        feats.push(f); used.add(id);
      }
    });
    rels.forEach(r => {
      const t = r.tags || {}; if (t.type !== "multipolygon" || !(t.indoor || ((t.shop || t.amenity) && levelsOf(t)))) return;
      const outer = joinRings(r.members.filter(m => m.type === "way" && m.role !== "inner" && ways.get(m.ref)).map(m => ways.get(m.ref).nodes));
      const inner = joinRings(r.members.filter(m => m.type === "way" && m.role === "inner" && ways.get(m.ref)).map(m => ways.get(m.ref).nodes)).map(ring => ring.map(id => nodes.get(id)).filter(Boolean).map(xy));
      outer.forEach((ring, k) => addPoly("r" + r.id + (k ? "_" + k : ""), t, ring.map(id => nodes.get(id)).filter(Boolean).map(xy), inner));
    });
    nodes.forEach(n => {
      const t = n.tags; if (!t) return;
      const L = levelsOf(t), id = "n" + n.id, pt = xy(n);
      if (t.highway === "elevator") return feats.push({ k: "elev", id, l: L || [0], pt, ...(t.wheelchair ? { wc: t.wheelchair } : {}), ...(t.name ? { n: t.name } : {}) });
      if (t.entrance || (t.door && !L && t.entrance !== "no")) { if (t.entrance === "no") return; return feats.push({ k: "ent", id, l: L || [0], pt, ...(t.name ? { n: t.name } : {}), ...(t.entrance ? { e: t.entrance } : {}), ...(t.wheelchair ? { wc: t.wheelchair } : {}) }); }
      if (t.door && L) return feats.push({ k: "door", id, l: L, pt });
      if (t.amenity === "toilets") return feats.push({ k: "wc", id, l: L || [0], pt, ...(t.wheelchair ? { wc: t.wheelchair } : {}), ...(t.changing_table ? { ct: t.changing_table } : {}) });
      if (t.amenity === "atm" || t.amenity === "bank") return feats.push({ k: "atm", id, l: L || [0], pt, n: nameOf(t) });
      if (t.amenity === "information" || t.tourism === "information") return feats.push({ k: "info", id, l: L || [0], pt, n: nameOf(t) });
      if (t.amenity === "parking_entrance") return feats.push({ k: "park", id, l: L || [0], pt, n: nameOf(t) });
      if (t.shop || t.amenity || t.craft || t.office || (t.leisure && t.name)) {
        if (/^(bench|waste_basket|bicycle_parking|vending_machine|drinking_water|ticket_validator|photo_booth|post_box|clock|charging_station|parking_space|telephone|recycling|motorcycle_parking|bicycle_rental|parking)$/.test(t.amenity || "")) return;
        if (t.shop === "vacant") return;
        const f = { k: "shop", id, l: L || null, pt, n: nameOf(t) };
        const c = catOf(t); if (c) f.c = c; const s = t.shop || t.amenity || t.craft || t.office; if (s) f.s = s; const tg = tagsOf(t); if (tg.length) f.tg = tg;
        if (t.wheelchair) f.wc = t.wheelchair; if (t.opening_hours) f.oh = t.opening_hours; if (t.website || t["contact:website"]) f.web = t.website || t["contact:website"]; if (t.phone || t["contact:phone"]) f.tel = t.phone || t["contact:phone"];
        feats.push(f);
      }
    });
    /* ne garder que ce qui est dans le centre (contour + 25 m) ou, à défaut, dans la zone demandée */
    /* surfaces et lignes : dans le contour du centre ou à moins de 60 m (les niveaux souterrains débordent souvent du bâtiment) ;
       points (boutiques, entrées, services) : dans le contour, ou à l'intérieur d'une surface intérieure du même niveau.
       Ainsi les commerces des rues voisines ne sont pas pris pour des boutiques du centre. */
    const inZone = (pt, d) => outline ? (inPoly(pt, outline) || distToPoly(pt, outline) < d) : (Math.abs(pt[0]) < meta.radius && Math.abs(pt[1]) < meta.radius);
    const shapes = feats.filter(f => !f.pt && (f.out ? inZone(centroid(f.p), 30) || f.p.some(q => inZone(q, 5)) : inZone(centroid(f.p), 60)));
    const indoorPolys = shapes.filter(f => f.p.length > 3 && /^(corridor|area|room|level|elevroom|stairsroom)$/.test(f.k) && !f.out);
    const insideIndoor = (pt, L) => indoorPolys.some(f => (!L || !f.l || f.l.some(l => L.includes(l))) && inPoly(pt, f.p));
    const pts2 = feats.filter(f => f.pt && (outline ? (inPoly(f.pt, outline) || (f.k === "ent" && distToPoly(f.pt, outline) < 4) || (f.l && insideIndoor(f.pt, f.l))) : inZone(f.pt, 0)));
    const kept = shapes.concat(pts2);
    /* une boutique ponctuelle à l'intérieur d'une pièce sans nom donne son nom à la pièce */
    kept.filter(f => f.k === "shop" && f.l).forEach(s => {
      const room = kept.find(r => r.k === "room" && r.l.some(l => s.l.includes(l)) && inPoly(s.pt, r.p) && (!r.n || nm(r.n) === nm(s.n)));
      if (room) { ["n", "c", "s", "tg", "wc", "oh", "web", "tel"].forEach(k => { if (room[k] == null && s[k] != null) room[k] = s[k]; }); s.merged = true; }
    });
    const out = kept.filter(f => !f.merged);
    const lv = new Set(); out.forEach(f => (f.l || []).forEach(l => lv.add(l)));
    const indoorN = out.filter(f => f.k === "corridor" || f.k === "area" || f.k === "room" || f.k === "level").length;
    return { v: 2, mall: meta.id, name: meta.name, origin: [lat0, lon0], fetched: new Date().toISOString(), src: "OpenStreetMap", license: "ODbL", outline, levels: [...lv].sort((a, b) => a - b), feats: out, indoorN };
  }
  const nm = v => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
  function distToPoly(pt, p) { let d = Infinity; for (let i = 0, j = p.length - 1; i < p.length; j = i++) d = Math.min(d, segDist(pt, p[j], p[i])); return d; }
  function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }

  /* ---------- Chargement ---------- */
  const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
  const mem = {};
  async function fetchJSON(url, opt, ms) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const tm = setTimeout(() => ctrl && ctrl.abort(), ms || 20000);
    try { const r = await fetch(url, { ...(opt || {}), ...(ctrl ? { signal: ctrl.signal } : {}) }); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); }
    finally { clearTimeout(tm); }
  }
  async function liveOSM(m) {
    const [w, s, e, n] = m.bbox;
    try { return await fetchJSON(`https://api.openstreetmap.org/api/0.6/map.json?bbox=${w},${s},${e},${n}`, {}, 30000); } catch (err) {}
    const bb = `${s},${w},${n},${e}`;
    const q = `[out:json][timeout:25];(way["indoor"](${bb});rel["indoor"](${bb});way["shop"](${bb});way["amenity"](${bb});rel["shop"](${bb});way["highway"~"^(steps|footway|pedestrian|corridor|elevator|path)$"](${bb});node["level"](${bb});node["highway"="elevator"](${bb});node["entrance"](${bb});node["door"](${bb});node["shop"](${bb});node["amenity"](${bb}););out body;>;out skel qt;`;
    for (const u of OVERPASS) { try { return await fetchJSON(u, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" } }, 25000); } catch (err) {} }
    throw new Error("osm");
  }
  const CACHE_DAYS = 7, ckey = id => "wm-indoor-v2-" + id;
  /* load(mall, {live}) → modèle. mall = {id, name, lat, lon, bbox:[ouest,sud,est,nord]}
     Ordre : mémoire → cache du navigateur (7 jours) → instantané (m.snapshot, facultatif) → OpenStreetMap en direct */
  async function load(m, opts) {
    opts = opts || {};
    if (!opts.live && mem[m.id]) return mem[m.id];
    let model = null;
    if (!opts.live) {
      try { Object.keys(localStorage).filter(k => k.startsWith("wm-indoor-v1-")).forEach(k => localStorage.removeItem(k)); const c = JSON.parse(localStorage.getItem(ckey(m.id)) || "null"); if (c && c.v === 2 && Date.now() - Date.parse(c.fetched) < CACHE_DAYS * 864e5) { model = c; model.cached = true; } } catch (e) {}
      if (!model && m.snapshot) { try { model = await fetchJSON(m.snapshot, {}, 8000); model.snapshot = true; } catch (e) { model = null; } }
    }
    if (!model) {
      const raw = await liveOSM(m);
      model = parse(raw, { id: m.id, name: m.name, lat: m.lat, lon: m.lon, radius: Math.max(150, (m.bbox[2] - m.bbox[0]) * 111320 * Math.cos(m.lat * Math.PI / 180) / 2 + 50) });
      model.live = true;
      try { localStorage.setItem(ckey(m.id), JSON.stringify(model)); } catch (e) { try { Object.keys(localStorage).filter(k => k.startsWith("wm-indoor-")).forEach(k => localStorage.removeItem(k)); localStorage.setItem(ckey(m.id), JSON.stringify(model)); } catch (e2) {} }
    }
    return (mem[m.id] = model);
  }

  /* ---------- Grille marchable et liaisons verticales ---------- */
  function Router(model) {
    const lv = model.levels.length ? model.levels.slice() : [0];
    const pts = []; model.feats.forEach(f => { if (f.p) f.p.forEach(p => pts.push(p)); else if (f.pt) pts.push(f.pt); }); if (model.outline) model.outline.forEach(p => pts.push(p));
    if (!pts.length) pts.push([0, 0]);
    const minX = Math.min(...pts.map(p => p[0])) - 6, minY = Math.min(...pts.map(p => p[1])) - 6, maxX = Math.max(...pts.map(p => p[0])) + 6, maxY = Math.max(...pts.map(p => p[1])) + 6;
    const W = Math.ceil((maxX - minX) / CS), H = Math.ceil((maxY - minY) / CS), N = W * H, LN = lv.length;
    const li = l => lv.indexOf(l);
    const cx = x => Math.max(0, Math.min(W - 1, Math.floor((x - minX) / CS))), cy = y => Math.max(0, Math.min(H - 1, Math.floor((y - minY) / CS)));
    const X = c => minX + (c % W + 0.5) * CS, Y = c => minY + (Math.floor(c / W) + 0.5) * CS;
    const grid = lv.map(() => new Uint8Array(N));  // 0 vide, 1 marchable, 2 pièce (magasin), 3 mur
    const room = lv.map(() => new Int32Array(N).fill(-1));
    const rooms = [];
    function fillPoly(arr, p, val, holes, ids, rid) {
      let y0 = Infinity, y1 = -Infinity; p.forEach(q => { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
      const rings = [p, ...(holes || [])];
      for (let r = cy(y0); r <= cy(y1); r++) {
        const yc = minY + (r + 0.5) * CS, xs = [];
        rings.forEach(ring => { for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[j], b = ring[i]; if ((a[1] > yc) !== (b[1] > yc)) xs.push(a[0] + (yc - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); } });
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) { const c0 = Math.max(0, Math.ceil((xs[k] - minX) / CS - 0.5)), c1 = Math.min(W - 1, Math.floor((xs[k + 1] - minX) / CS - 0.5)); for (let c = c0; c <= c1; c++) { arr[r * W + c] = val; if (ids) ids[r * W + c] = rid; } }
      }
    }
    function line(arr, p, val, rad) {
      for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CS / 2))); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n, c0 = cx(x), r0 = cy(y); for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) { const r = r0 + dr, c = c0 + dc; if (r >= 0 && r < H && c >= 0 && c < W && (val !== 1 || arr[r * W + c] !== 2)) arr[r * W + c] = val; } } }
    }
    const F = model.feats;
    let approx = false;
    lv.forEach((l, i) => {
      const g = grid[i], on = f => f.l && f.l.includes(l);
      F.filter(f => f.k === "level" && on(f)).forEach(f => fillPoly(g, f.p, 1, f.h));
      F.filter(f => (f.k === "area" || f.k === "corridor" || f.k === "elevroom" || f.k === "stairsroom") && on(f)).forEach(f => fillPoly(g, f.p, 1, f.h));
      F.filter(f => f.k === "foot" && on(f)).forEach(f => line(g, f.p, 1, 1));
      F.filter(f => f.k === "room" && on(f)).forEach(f => { let id = rooms.indexOf(f); if (id < 0) { id = rooms.length; rooms.push(f); } fillPoly(g, f.p, 2, f.h, room[i], id); });
      F.filter(f => f.k === "wall" && on(f)).forEach(f => f.p.length > 3 && f.p[0][0] === f.p[f.p.length - 1][0] && f.p[0][1] === f.p[f.p.length - 1][1] ? fillPoly(g, f.p, 3) : line(g, f.p, 3, 0));
      F.filter(f => (f.k === "door" || f.k === "ent") && on(f)).forEach(f => { const c0 = cx(f.pt[0]), r0 = cy(f.pt[1]); for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const r = r0 + dr, c = c0 + dc; if (r >= 0 && r < H && c >= 0 && c < W && g[r * W + c] !== 2) g[r * W + c] = 1; } });
    });
    /* niveau sans couloirs cartographiés : on considère tout l'intérieur du contour comme praticable (itinéraire approximatif) */
    const walkN = grid.map(g => { let n = 0; for (let k = 0; k < N; k++) if (g[k] === 1) n++; return n; });
    const approxL = new Set();
    lv.forEach((l, i) => { if (walkN[i] < 20 && model.outline) { const tmp = new Uint8Array(N); fillPoly(tmp, model.outline, 1); for (let k = 0; k < N; k++) if (tmp[k] && grid[i][k] === 0) grid[i][k] = 1; approx = true; approxL.add(l); } });
    /* bouche les petits trous entre polygones voisins (dilatation d'une case dans le vide) */
    grid.forEach(g => { const add = []; for (let k = 0; k < N; k++) if (g[k] === 0) { const r = Math.floor(k / W), c = k % W; let a = 0; if (c > 0 && g[k - 1] === 1) a++; if (c < W - 1 && g[k + 1] === 1) a++; if (r > 0 && g[k - W] === 1) a++; if (r < H - 1 && g[k + W] === 1) a++; if (a >= 2) add.push(k); } add.forEach(k => { g[k] = 1; }); });

    /* composantes connexes de l'espace praticable : on évite de démarrer sur un îlot isolé (porte, bout de chemin) */
    const comp = lv.map(() => new Int32Array(N).fill(-1)), compSize = lv.map(() => []);
    grid.forEach((g, i) => { let id = 0; const q = new Int32Array(N); for (let s0 = 0; s0 < N; s0++) { if (g[s0] !== 1 || comp[i][s0] >= 0) continue; let h = 0, t = 0; q[t++] = s0; comp[i][s0] = id; while (h < t) { const k = q[h++], r = Math.floor(k / W), c = k - r * W; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr >= H || cc < 0 || cc >= W) continue; const kk = rr * W + cc; if (g[kk] === 1 && comp[i][kk] < 0) { comp[i][kk] = id; q[t++] = kk; } } } compSize[i][id++] = t; } });
    const BIG = 40;
    function nearest(i, x, y, maxM, allowRoom, anySize) {
      const c0 = cx(x), r0 = cy(y), R = Math.ceil((maxM || 10) / CS); let best = -1, bd = Infinity, bestAny = -1, bdA = Infinity;
      for (let dr = -R; dr <= R; dr++) for (let dc = -R; dc <= R; dc++) { const r = r0 + dr, c = c0 + dc; if (r < 0 || r >= H || c < 0 || c >= W) continue; const k = r * W + c, v = grid[i][k]; if (v === 1 || (allowRoom && v === 2)) { const d = dr * dr + dc * dc; if (d < bdA) { bdA = d; bestAny = k; } if ((v === 2 || compSize[i][comp[i][k]] >= BIG) && d < bd) { bd = d; best = k; } } }
      return anySize ? bestAny : best >= 0 ? best : bestAny;
    }
    /* liaisons verticales réellement cartographiées */
    const links = []; // {type, a:{i,k}, b:{i,k}, oneway, wc, dl}
    function link(type, la, pa, lb, pb, f, oneway) {
      const ia = li(la), ib = li(lb); if (ia < 0 || ib < 0 || ia === ib) return;
      const ka = nearest(ia, pa[0], pa[1], 12), kb = nearest(ib, pb[0], pb[1], 12); if (ka < 0 || kb < 0) return;
      links.push({ type, a: { i: ia, k: ka }, b: { i: ib, k: kb }, oneway: !!oneway, wc: f.wc, dl: Math.abs(lb - la), f });
    }
    F.forEach(f => {
      if (f.k === "elev") {
        const L = (f.l || []).filter(l => li(l) >= 0); const p = f.pt || centroid(f.p);
        for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) link("elev", L[a], p, L[b], p, f, false);
      }
      if ((f.k === "esc" || f.k === "stairs" || f.k === "ramp") && f.l && f.l.length >= 2) {
        const L = f.l.filter(l => li(l) >= 0); if (L.length < 2) return;
        const lo = L[0], hi = L[L.length - 1], s = f.p[0], e = f.p[f.p.length - 1];
        let sLow; // l'extrémité « départ » du tracé est-elle en bas ?
        if (f.la != null && f.lb != null) sLow = f.la < f.lb;
        else if (f.inc === "up") sLow = true; else if (f.inc === "down") sLow = false;
        else { const d = (pt, l) => { const k = nearest(li(l), pt[0], pt[1], 12); return k < 0 ? 99 : Math.hypot(X(k) - pt[0], Y(k) - pt[1]); }; sLow = d(s, lo) + d(e, hi) <= d(s, hi) + d(e, lo); }
        const low = sLow ? s : e, high = sLow ? e : s;
        let oneway = false, up = true;
        if (f.k === "esc" && (f.dir === "forward" || f.dir === "backward")) { oneway = true; const alongUp = sLow; up = f.dir === "forward" ? alongUp : !alongUp; }
        if (oneway && !up) link(f.k, hi, high, lo, low, f, true); else link(f.k, lo, low, hi, high, f, oneway);
      }
    });

    /* ---------- Recherche du plus court chemin ---------- */
    const TOT = LN * N;
    let dist = null, prev = null, via = null, stamp = null, cur = 0;
    const alloc = () => { if (!dist) { dist = new Float64Array(TOT); prev = new Int32Array(TOT); via = new Int16Array(TOT); stamp = new Uint32Array(TOT); } };
    const linkFrom = new Map(); links.forEach((L, idx) => { const ka = L.a.i * N + L.a.k, kb = L.b.i * N + L.b.k; (linkFrom.get(ka) || linkFrom.set(ka, []).get(ka)).push({ to: kb, idx }); if (!L.oneway) (linkFrom.get(kb) || linkFrom.set(kb, []).get(kb)).push({ to: ka, idx }); });
    function allowed(L, prof) {
      if (L.type === "elev") return prof.elev !== false && L.wc !== "no";
      if (L.type === "esc") return !!prof.esc;
      if (L.type === "stairs") return !!prof.stairs;
      if (L.type === "ramp") return prof.ramp !== false && (prof.stairs || L.wc === "yes" || L.wc == null);
      return true;
    }
    function linkCost(L, prof) { const per = { elev: 6, esc: 14, stairs: 18, ramp: 20 }[L.type], base = { elev: 35, esc: 4, stairs: 4, ramp: 6 }[L.type]; return base + per * Math.max(1, L.dl) + (prof.levelPenalty || 0); }
    /* heap binaire */
    function Heap() { const k = [], p = []; return { push(key, pr) { k.push(key); p.push(pr); let i = k.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (p[j] <= p[i]) break; [k[i], k[j]] = [k[j], k[i]]; [p[i], p[j]] = [p[j], p[i]]; i = j; } }, pop() { const top = k[0], lk = k.pop(), lp = p.pop(); if (k.length) { k[0] = lk; p[0] = lp; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < k.length && p[a] < p[m]) m = a; if (b < k.length && p[b] < p[m]) m = b; if (m === i) break; [k[i], k[m]] = [k[m], k[i]]; [p[i], p[m]] = [p[m], p[i]]; i = m; } } return top; }, get size() { return k.length; } }; }
    const D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
    /* search(src, goals, prof, {targetRoom, all}) — src {l,x,y}; goals: Set de clés (i*N+k) ; renvoie la première atteinte */
    function search(srcKey, isGoal, prof, roomOk, h, stopAll) {
      alloc(); cur++; const heap = Heap(), spd = prof.speed || 1.2, fac = prof.distFactor || 1;
      stamp[srcKey] = cur; dist[srcKey] = 0; prev[srcKey] = -1; via[srcKey] = -1; heap.push(srcKey, h ? h(srcKey) : 0);
      const done = new Set(); let found = -1;
      while (heap.size) {
        const u = heap.pop(); if (done.has(u)) continue; done.add(u);
        if (isGoal(u)) { found = u; if (!stopAll || stopAll(u)) break; }
        const i = Math.floor(u / N), k = u - i * N, r = Math.floor(k / W), c = k - r * W, g = grid[i], du = dist[u];
        for (const [dc, dr, m] of D8) {
          const rr = r + dr, cc = c + dc; if (rr < 0 || rr >= H || cc < 0 || cc >= W) continue;
          const kk = rr * W + cc, v = g[kk];
          if (v !== 1 && !(v === 2 && roomOk && roomOk(i, kk))) continue;
          if (m > 1 && (g[r * W + cc] !== 1 && g[r * W + cc] !== 2 || g[rr * W + c] !== 1 && g[rr * W + c] !== 2)) continue; // pas de coupe de coin à travers un mur
          const vk = i * N + kk, nd = du + m * CS / spd * fac;
          if (stamp[vk] !== cur || nd < dist[vk]) { stamp[vk] = cur; dist[vk] = nd; prev[vk] = u; via[vk] = -1; heap.push(vk, nd + (h ? h(vk) : 0)); }
        }
        const ls = linkFrom.get(u);
        if (ls) for (const e of ls) { const L = links[e.idx]; if (!allowed(L, prof)) continue; const nd = du + linkCost(L, prof); if (stamp[e.to] !== cur || nd < dist[e.to]) { stamp[e.to] = cur; dist[e.to] = nd; prev[e.to] = u; via[e.to] = e.idx; heap.push(e.to, nd + (h ? h(e.to) : 0)); } }
      }
      return found;
    }
    function keyOf(pos, allowRoom) { const i = li(pos.l); if (i < 0) return -1; const k = nearest(i, pos.x, pos.y, 25, allowRoom); return k < 0 ? -1 : i * N + k; }
    function targetOf(dest) { // dest: {l, x, y, room?}
      const i = li(dest.l); if (i < 0) return null;
      const rid = dest.room ? rooms.indexOf(dest.room) : -1;
      if (rid >= 0) return { isGoal: u => { const ii = Math.floor(u / N); return ii === i && room[i][u - ii * N] === rid; }, roomOk: (ii, kk) => ii === i && room[i][kk] === rid, i, x: dest.x, y: dest.y };
      const k = nearest(i, dest.x, dest.y, 25); if (k < 0) return null; const gk = i * N + k;
      return { isGoal: u => u === gk, roomOk: null, i, x: dest.x, y: dest.y };
    }
    function trace(goal) {
      const seq = []; let u = goal;
      while (u >= 0) { seq.push({ u, via: via[u] }); u = prev[u]; }
      seq.reverse();
      /* découpe par niveau + simplification par ligne de vue */
      const legs = []; let curLeg = null;
      seq.forEach((s, n) => {
        const i = Math.floor(s.u / N), k = s.u - i * N;
        if (s.via >= 0) { const L = links[s.via]; legs.push({ link: { type: L.type, from: lv[Math.floor(seq[n - 1].u / N)], to: lv[i], at: [X(k), Y(k)], name: L.f.n || "" } }); curLeg = null; }
        if (!curLeg) { curLeg = { l: lv[i], i, cells: [] }; legs.push(curLeg); }
        curLeg.cells.push(k);
      });
      legs.forEach(L => { if (L.cells) { L.pts = pull(L.i, L.cells); delete L.cells; } });
      return legs.filter(L => L.link || (L.pts && L.pts.length));
    }
    function los(i, a, b) { // ligne de vue entre deux cases (Bresenham, cases marchables ou pièce de destination)
      let x0 = a % W, y0 = Math.floor(a / W); const x1 = b % W, y1 = Math.floor(b / W), dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx + dy;
      const g = grid[i], rA = room[i][a] >= 0 ? room[i][a] : room[i][b];
      for (let guard = 0; guard < 4000; guard++) { const v = g[y0 * W + x0]; if (v !== 1 && !(v === 2 && room[i][y0 * W + x0] === rA)) return false; if (x0 === x1 && y0 === y1) return true; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
      return false;
    }
    function pull(i, cells) {
      if (cells.length <= 2) return cells.map(k => [r1(X(k)), r1(Y(k))]);
      const out = [cells[0]]; let a = 0;
      while (a < cells.length - 1) {
        let b = a + 1;
        for (let j = a + 2; j < cells.length; j++) { if (los(i, cells[a], cells[j])) b = j; else if (j - b > 10) break; }
        out.push(cells[b]); a = b;
      }
      return out.map(k => [r1(X(k)), r1(Y(k))]);
    }
    function route(src, dest, prof) {
      const sk = keyOf(src); if (sk < 0) return { error: "nostart" };
      const tg = targetOf(dest); if (!tg) return { error: "nodest" };
      const h = u => { const ii = Math.floor(u / N), k = u - ii * N; return Math.hypot(X(k) - tg.x, Y(k) - tg.y) / (prof.speed || 1.2) * 0.9; };
      const goal = search(sk, tg.isGoal, prof, tg.roomOk, h);
      if (goal < 0) return { error: "noroute" };
      const legs = trace(goal);
      let meters = 0; legs.forEach(L => { if (L.pts) for (let n = 1; n < L.pts.length; n++) meters += Math.hypot(L.pts[n][0] - L.pts[n - 1][0], L.pts[n][1] - L.pts[n - 1][1]); });
      return { legs, seconds: dist[goal], meters, approx: legs.some(L => L.pts && approxL.has(L.l)), from: src, to: dest };
    }
    /* temps entre plusieurs points (Dijkstra depuis chaque point, arrêté quand tous les buts sont atteints) */
    function matrix(points, prof) {
      const keys = points.map(p => p.room ? null : keyOf(p)), tgs = points.map(p => targetOf(p));
      const M = points.map(() => points.map(() => Infinity));
      points.forEach((p, a) => {
        const sk = keyOf(p); if (sk < 0) return;
        const left = new Set(points.map((_, b) => b).filter(b => b !== a && tgs[b]));
        const roomOk = (ii, kk) => points.some((q, b) => tgs[b] && tgs[b].roomOk && tgs[b].roomOk(ii, kk));
        search(sk, u => { let hit = false; left.forEach(b => { if (tgs[b].isGoal(u)) { M[a][b] = dist[u]; left.delete(b); hit = true; } }); return hit; }, prof, roomOk, null, () => left.size === 0);
        M[a][a] = 0;
      });
      void keys; return M;
    }
    function walkableAt(pos) { const i = li(pos.l); if (i < 0) return false; const v = grid[i][cy(pos.y) * W + cx(pos.x)]; return v === 1 || v === 2; }
    return { route, matrix, nearest: (pos) => { const k = keyOf(pos); if (k < 0) return null; const i = Math.floor(k / N), kk = k - i * N; return { l: lv[i], x: X(kk), y: Y(kk) }; }, walkableAt, links, approx, levels: lv, stats: { W, H, cells: N, links: links.length, walk: walkN } };
  }

  /* ---------- Consignes ---------- */
  const TXT = {
    fr: { lvl: l => l === 0 ? "niveau 0" : "niveau " + String(l).replace(".", ","), go: "Avancez tout droit sur {d}", goTo: "Avancez sur {d} en direction de {lm}", left: "tournez à gauche", right: "tournez à droite", sl: "prenez légèrement à gauche", sr: "prenez légèrement à droite", back: "faites demi-tour", at: "Au niveau de {lm}, ", then: ", puis avancez sur {d}", turn: "{T}",
      esc: (up, l) => `Prenez l’escalator pour ${up ? "monter" : "descendre"} au ${TXT.fr.lvl(l)}`, stairs: (up, l) => `Prenez l’escalier pour ${up ? "monter" : "descendre"} au ${TXT.fr.lvl(l)}`, elev: (up, l) => `Prenez l’ascenseur jusqu’au ${TXT.fr.lvl(l)}`, ramp: (up, l) => `Prenez la rampe pour ${up ? "monter" : "descendre"} au ${TXT.fr.lvl(l)}`,
      arrR: "{dest} se trouve sur votre droite", arrL: "{dest} se trouve sur votre gauche", arrF: "{dest} se trouve devant vous", arr: "Vous êtes arrivé : {dest}", m: n => n + " m" },
    en: { lvl: l => "level " + l, go: "Go straight for {d}", goTo: "Walk {d} towards {lm}", left: "turn left", right: "turn right", sl: "bear left", sr: "bear right", back: "turn around", at: "At {lm}, ", then: ", then walk {d}", turn: "{T}",
      esc: (up, l) => `Take the escalator ${up ? "up" : "down"} to ${TXT.en.lvl(l)}`, stairs: (up, l) => `Take the stairs ${up ? "up" : "down"} to ${TXT.en.lvl(l)}`, elev: (up, l) => `Take the lift to ${TXT.en.lvl(l)}`, ramp: (up, l) => `Take the ramp ${up ? "up" : "down"} to ${TXT.en.lvl(l)}`,
      arrR: "{dest} is on your right", arrL: "{dest} is on your left", arrF: "{dest} is straight ahead", arr: "You have arrived: {dest}", m: n => n + " m" },
    es: { lvl: l => "planta " + l, go: "Sigue recto {d}", goTo: "Camina {d} hacia {lm}", left: "gira a la izquierda", right: "gira a la derecha", sl: "ve ligeramente a la izquierda", sr: "ve ligeramente a la derecha", back: "da media vuelta", at: "A la altura de {lm}, ", then: " y camina {d}", turn: "{T}",
      esc: (up, l) => `Toma la escalera mecánica para ${up ? "subir" : "bajar"} a la ${TXT.es.lvl(l)}`, stairs: (up, l) => `Toma la escalera para ${up ? "subir" : "bajar"} a la ${TXT.es.lvl(l)}`, elev: (up, l) => `Toma el ascensor hasta la ${TXT.es.lvl(l)}`, ramp: (up, l) => `Toma la rampa para ${up ? "subir" : "bajar"} a la ${TXT.es.lvl(l)}`,
      arrR: "{dest} está a tu derecha", arrL: "{dest} está a tu izquierda", arrF: "{dest} está delante de ti", arr: "Has llegado: {dest}", m: n => n + " m" }
  };
  const fmt = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const rd = m => m < 10 ? Math.max(1, Math.round(m)) : Math.round(m / 5) * 5;
  function landmarkNear(model, l, p, max, exclude) {
    let best = null, bd = max || 14;
    model.feats.forEach(f => { if (!f.n || f === exclude || !(f.k === "room" || f.k === "shop") || !(f.l || []).includes(l)) return; const c = f.p ? (f._c || (f._c = centroid(f.p))) : f.pt; const d = f.p && inPoly(p, f.p) ? 0 : Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < bd) { bd = d; best = f; } });
    return best;
  }
  function describe(model, r, lang, destName, destFeat) {
    const T = TXT[lang] || TXT.fr, steps = []; let s = 0;
    const legs = r.legs;
    legs.forEach((L, li) => {
      if (L.link) { const up = L.link.to > L.link.from; steps.push({ kind: L.link.type, up, l: L.link.from, to: L.link.to, at: L.link.at, s, d: 0, text: T[L.link.type] ? T[L.link.type](up, L.link.to) : "" }); return; }
      const P = L.pts; if (!P || P.length < 2) return;
      const segs = []; for (let n = 1; n < P.length; n++) segs.push({ a: P[n - 1], b: P[n], len: Math.hypot(P[n][0] - P[n - 1][0], P[n][1] - P[n - 1][1]), h: Math.atan2(P[n][1] - P[n - 1][1], P[n][0] - P[n - 1][0]) });
      /* fusion des segments presque alignés et des tout petits segments */
      const merged = []; segs.forEach(g => { const last = merged[merged.length - 1]; if (last) { let d = g.h - last.h; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) < 0.45 || g.len < 2.5) { last.b = g.b; last.len += g.len; last.h = Math.atan2(last.b[1] - last.a[1], last.b[0] - last.a[0]); return; } } merged.push({ ...g }); });
      merged.forEach((g, n) => {
        const lm = landmarkNear(model, L.l, g.b, 14, destFeat);
        if (n === 0) {
          const first = steps.length === 0 || legs[li - 1] && legs[li - 1].link;
          steps.push({ kind: "go", l: L.l, at: g.a, s, d: g.len, text: lm && first ? fmt(T.goTo, { d: T.m(rd(g.len)), lm: lm.n }) : fmt(T.go, { d: T.m(rd(g.len)) }) });
        } else {
          let d = g.h - merged[n - 1].h; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
          const kind = Math.abs(d) > 2.6 ? "back" : d > 1.0 ? "left" : d > 0.45 ? "sl" : d < -1.0 ? "right" : d < -0.45 ? "sr" : "go";
          const lmA = landmarkNear(model, L.l, g.a, 12, destFeat);
          const turnTxt = (lmA ? fmt(T.at, { lm: lmA.n }) : "") + (T[kind] || "") + fmt(T.then, { d: T.m(rd(g.len)) });
          steps.push({ kind, l: L.l, at: g.a, s, d: g.len, text: cap(turnTxt) });
        }
        s += g.len;
      });
    });
    /* arrivée : côté de la destination par rapport au dernier sens de marche */
    const lastLeg = [...legs].reverse().find(L => L.pts && L.pts.length >= 2);
    let side = "F";
    if (lastLeg && r.to) { const P = lastLeg.pts, a = P[P.length - 2], b = P[P.length - 1], c = destFeat && destFeat.p ? centroid(destFeat.p) : [r.to.x, r.to.y]; const hx = b[0] - a[0], hy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1]; const cr = hx * vy - hy * vx, dot = hx * vx + hy * vy, L = Math.hypot(vx, vy); if (L > 2) side = Math.abs(cr) > Math.abs(dot) * 0.5 ? (cr > 0 ? "L" : "R") : "F"; }
    steps.push({ kind: "arrive", l: lastLeg ? lastLeg.l : r.to.l, at: lastLeg ? lastLeg.pts[lastLeg.pts.length - 1] : [r.to.x, r.to.y], s, d: 0, text: fmt(T["arr" + side], { dest: destName || "" }) });
    return steps;
  }

  /* ---------- Suivi : position projetée sur le tracé ---------- */
  function project(r, pos) {
    let s = 0, best = { off: Infinity, s: 0 };
    r.legs.forEach(L => {
      if (!L.pts) return;
      for (let n = 1; n < L.pts.length; n++) {
        const a = L.pts[n - 1], b = L.pts[n], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L.l === pos.l) { const dx = b[0] - a[0], dy = b[1] - a[1], t = len ? Math.max(0, Math.min(1, ((pos.x - a[0]) * dx + (pos.y - a[1]) * dy) / (len * len))) : 0; const off = Math.hypot(pos.x - a[0] - t * dx, pos.y - a[1] - t * dy); if (off < best.off) best = { off, s: s + t * len, l: L.l }; }
        s += len;
      }
    });
    best.total = s; return best;
  }
  function pointAt(r, sAt) {
    let s = 0;
    for (const L of r.legs) { if (!L.pts) continue; for (let n = 1; n < L.pts.length; n++) { const a = L.pts[n - 1], b = L.pts[n], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s + len >= sAt) { const t = len ? (sAt - s) / len : 0; return { l: L.l, x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, h: Math.atan2(b[1] - a[1], b[0] - a[0]) }; } s += len; } }
    const L = [...r.legs].reverse().find(x => x.pts && x.pts.length); if (!L) return null; const p = L.pts[L.pts.length - 1]; return { l: L.l, x: p[0], y: p[1], h: 0 };
  }

  /* ---------- Conversions ---------- */
  function toXY(model, lat, lon) { const [lat0, lon0] = model.origin; return [(lon - lon0) * 111320 * Math.cos(lat0 * Math.PI / 180), (lat - lat0) * 110540]; }
  function toLL(model, x, y) { const [lat0, lon0] = model.origin; return [lat0 + y / 110540, lon0 + x / (111320 * Math.cos(lat0 * Math.PI / 180))]; }
  function levelName(l, lang) { return (TXT[lang] || TXT.fr).lvl(l); }

  return { parse, load, Router, describe, project, pointAt, centroid, inPoly, toXY, toLL, levels, levelName, catOf, tagsOf, CS };
})();
if (typeof module !== "undefined") module.exports = WM_INDOOR;
