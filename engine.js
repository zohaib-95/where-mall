/* Where Mall — moteur de recherche et de parcours
   - stores()  : fusionne les boutiques d'OpenStreetMap (avec leur vraie position) et la liste officielle du centre
                 (sans position quand OSM ne la connaît pas : « emplacement non cartographié »).
   - search()  : produit, marque, magasin, catégorie, restaurant, service (toilettes, ascenseur, accueil…).
   - plan()    : ordre de visite optimisé avec les vrais temps de marche intérieurs (WM_INDOOR.Router.matrix),
                 respect du temps, du budget et du nombre de magasins, puis itinéraire pas à pas pour chaque étape. */
const WM = (() => {
  "use strict";
  const norm = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "'").replace(/[^a-z0-9€' ]/g, " ").replace(/\s+/g, " ").trim();
  const key = s => norm(s).replace(/[^a-z0-9]/g, "");

  /* ---------- Profils d'accessibilité : ils changent réellement le calcul ---------- */
  function profile(needs) {
    const p = { speed: 1.25, esc: true, stairs: true, elev: true, ramp: true, distFactor: 1, levelPenalty: 0, verified: false };
    if (needs.includes("wheel")) Object.assign(p, { speed: 0.95, esc: false, stairs: false, levelPenalty: 10, wheel: true });
    if (needs.includes("walk")) Object.assign(p, { speed: Math.min(p.speed, 0.8), esc: false, stairs: false, levelPenalty: 20, distFactor: 1.3 });
    if (needs.includes("blind")) Object.assign(p, { speed: Math.min(p.speed, 0.9), esc: false, levelPenalty: Math.max(p.levelPenalty, 10) });
    if (needs.includes("senior")) Object.assign(p, { speed: Math.min(p.speed, 0.95), stairs: false, levelPenalty: Math.max(p.levelPenalty, 15), distFactor: Math.max(p.distFactor, 1.15) });
    return p;
  }

  /* ---------- Fusion OSM + liste officielle ---------- */
  function stores(mallId, model) {
    const m = MALLS[mallId], out = [], byKey = new Map();
    if (model) model.feats.forEach(f => {
      if (!(f.k === "room" || f.k === "shop") || !f.n || f.s === "vacant") return;
      const c = f.p ? WM_INDOOR.centroid(f.p) : f.pt;
      const s = { id: f.id, name: f.n, cat: f.c || "services", tags: (f.tg || []).slice(), levels: f.l || null, pos: f.l ? { l: f.l[0], x: c[0], y: c[1] } : (model.levels.length <= 1 ? { l: model.levels[0] ?? 0, x: c[0], y: c[1], noLevel: true } : null), feat: f, src: "osm", oh: f.oh, web: f.web, tel: f.tel, wc: f.wc };
      out.push(s); const k = key(f.n); if (!byKey.has(k)) byKey.set(k, s);
    });
    (m.stores || []).forEach(o => {
      const [name, cat, lvl, zone, tags] = o, k = key(name);
      let hit = byKey.get(k);
      if (!hit && k.length >= 3) hit = out.find(s => s.src === "osm" && (key(s.name).startsWith(k) || k.startsWith(key(s.name))) && Math.min(k.length, key(s.name).length) >= 3);
      if (hit) { hit.official = true; if (!hit.tags.length && tags) hit.tags = tags.slice(); if (hit.cat === "services" && cat) hit.cat = cat; if (lvl != null && !hit.levels) hit.offLevel = lvl; if (zone) hit.zone = zone; return; }
      out.push({ id: "o:" + name, name, cat: cat || "autre", tags: (tags || []).slice(), levels: lvl != null ? [lvl] : null, offLevel: lvl, zone, pos: null, feat: null, src: "official" });
    });
    /* tags déduits de la catégorie pour la recherche par produit */
    out.forEach(s => { if (s.cat === "resto" && !s.tags.includes("resto")) s.tags.push("resto"); });
    return out.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  }
  /* services réellement cartographiés */
  function services(model, kind) {
    if (!model) return [];
    const F = model.feats, pos = f => { const c = f.pt || WM_INDOOR.centroid(f.p); return { l: (f.l && f.l[0] != null) ? f.l[0] : 0, x: c[0], y: c[1] }; };
    const pick = {
      wc: f => f.k === "wc" || (f.k === "room" && f.s === "toilets"),
      atm: f => f.k === "atm", info: f => f.k === "info", parking: f => f.k === "park",
      lift: f => f.k === "elev" && f.pt, exit: f => f.k === "ent",
      food: f => (f.k === "room" || f.k === "shop") && f.c === "resto" && f.n
    }[kind];
    if (!pick) return [];
    const list = [];
    F.filter(pick).forEach(f => (f.l || [0]).forEach(l => { const p = pos(f); list.push({ kind, id: f.id + "@" + l, featId: f.id, name: f.n || "", pos: { ...p, l }, feat: f, wc: f.wc }); }));
    return list;
  }

  /* ---------- Recherche ---------- */
  function search(all, model, q) {
    const nq = norm(q), res = { stores: [], services: [], brands: [], cats: [] };
    if (!nq) return res;
    const tokens = nq.split(" ").filter(Boolean);
    const sing = w => w.length > 3 ? w.replace(/(s|x)$/, "") : w;
    const hit = word => { const w = norm(word); if (!w) return false; if (w.includes(" ")) return (" " + nq + " ").includes(" " + w + " "); return tokens.some(t => t === w || (t.length >= 3 && sing(t) === sing(w)) || (t.length >= 4 && w.length >= 4 && w.startsWith(t))); };
    const scores = new Map();
    const bump = (s, sc, why) => { const c = scores.get(s.id) || { s, score: 0, why: [] }; c.score = Math.max(c.score, sc); if (why && !c.why.includes(why)) c.why.push(why); scores.set(s.id, c); };
    all.forEach(s => { const n = norm(s.name); if (n === nq) bump(s, 120); else if (n.includes(nq) || (nq.length >= 3 && nq.includes(n) && n.length >= 3) || tokens.some(t => t.length >= 4 && n.split(" ").some(w => w.startsWith(t)))) bump(s, 100); });
    Object.entries(BRANDS).forEach(([k, b]) => {
      if (!b.words.some(hit)) return;
      res.brands.push(k);
      all.forEach(s => { const n = key(s.name); if (b.stores.some(x => { const kx = key(x); return n === kx || n.startsWith(kx) || (kx.length >= 4 && n.includes(kx)); })) bump(s, 85, "brand:" + k); });
    });
    Object.entries(PRODUCTS).forEach(([tag, words]) => { const w = words.find(hit); if (w) all.filter(s => s.tags.includes(tag)).forEach(s => bump(s, 70, "tag:" + w)); });
    Object.entries(CATS).forEach(([k, c]) => { if (hit(c.fr) || hit(c.en) || hit(c.es) || hit(k)) { res.cats.push(k); all.filter(s => s.cat === k).forEach(s => bump(s, 60, "cat:" + k)); } });
    Object.entries(SERVICES).forEach(([k, sv]) => { if (sv.words.some(hit)) res.services.push(k); });
    if (res.services.includes("food")) all.filter(s => s.cat === "resto").forEach(s => bump(s, 65, "cat:resto"));
    /* une même enseigne cartographiée plusieurs fois (même nom) n'apparaît qu'une fois : on garde la meilleure fiche */
    const byName = new Map(); [...scores.values()].forEach(x => { const k = key(x.s.name), o = byName.get(k); if (!o || x.score > o.score || (x.score === o.score && (x.s.feat && x.s.feat.k === "room") && !(o.s.feat && o.s.feat.k === "room"))) byName.set(k, x); });
    scores.clear(); byName.forEach(x => scores.set(x.s.id, x));
    res.stores = [...scores.values()].sort((a, b) => b.score - a.score || (!!b.s.pos - !!a.s.pos) || a.s.name.localeCompare(b.s.name, "fr"));
    return res;
  }
  function suggest(all, q, lang) {
    const nq = norm(q); if (nq.length < 2) return [];
    const out = [];
    all.forEach(s => { if (norm(s.name).includes(nq)) out.push({ type: "store", label: s.name, value: s.name }); });
    Object.values(BRANDS).forEach(b => b.words.forEach(w => { if (norm(w).startsWith(nq)) out.push({ type: "brand", label: w.replace(/\b\w/g, c => c.toUpperCase()), value: w }); }));
    Object.values(PRODUCTS).forEach(ws => ws.forEach(w => { if (norm(w).startsWith(nq)) out.push({ type: "product", label: w, value: w }); }));
    Object.entries(CATS).forEach(([k, c]) => { if (norm(c[lang]).startsWith(nq)) out.push({ type: "cat", label: c[lang], value: c[lang] }); });
    Object.entries(SERVICES).forEach(([k, sv]) => { if (sv.words.some(w => norm(w).startsWith(nq))) out.push({ type: "svc", label: sv[lang], value: sv[lang] }); });
    const seen = new Set();
    return out.filter(o => { const k = norm(o.label); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 7);
  }

  /* ---------- Parcours optimisé ---------- */
  function permutations(arr) { if (arr.length <= 1) return [arr.slice()]; const out = []; arr.forEach((x, i) => permutations(arr.slice(0, i).concat(arr.slice(i + 1))).forEach(p => out.push([x, ...p]))); return out; }
  /* stops : [{id, label, type:'store'|'svc', pos:{l,x,y}, room?, spend, visit, pinned, prio}] (pour un service : plusieurs candidats dans .cands) */
  function plan(R, model, opts) {
    const prof = profile(opts.needs || []);
    const start = opts.start;
    const removed = [];
    let stops = opts.stops.map((s, k) => ({ ...s, prio: k }));
    stops = stops.filter(s => { if (!s.cands || !s.cands.length) { removed.push({ ...s, reason: "noloc" }); return false; } return true; });
    /* points : 0 = départ, puis chaque candidat de chaque arrêt */
    const pts = [start], idx = [];
    stops.forEach(s => { idx.push(s.cands.map(c => { pts.push(c); return pts.length - 1; })); });
    const M = R.matrix(pts, prof);
    const visitOf = s => s.visit != null ? s.visit : opts.visit;
    const spendOf = s => Number(s.spend) || 0;
    let result = null;
    for (let guard = 0; guard < 40; guard++) {
      const active = stops.map((s, i) => ({ s, i })).filter(x => !x.s.out);
      const evalOrder = order => { let prev = 0, total = 0; const pick = []; for (const a of order) { let best = -1, bc = Infinity; idx[a.i].forEach(p => { if (M[prev][p] < bc) { bc = M[prev][p]; best = p; } }); if (best < 0) return { total: Infinity }; total += bc; pick.push(best); prev = best; } return { total, pick }; };
      let best = { total: Infinity }, bestOrder = active;
      if (active.length <= 7) permutations(active).forEach(o => { const r = evalOrder(o); if (r.total < best.total) { best = r; bestOrder = o; } });
      else { const left = active.slice(), order = []; let prev = 0; while (left.length) { let bi = 0, bc = Infinity; left.forEach((a, k) => idx[a.i].forEach(p => { if (M[prev][p] < bc) { bc = M[prev][p]; bi = k; } })); const a = left.splice(bi, 1)[0]; order.push(a); prev = idx[a.i].reduce((x, p) => M[prev][p] < M[prev][x] ? p : x, idx[a.i][0]); } bestOrder = order; best = evalOrder(order); let improved = true; while (improved) { improved = false; for (let a = 0; a < bestOrder.length - 1; a++) for (let b = a + 1; b < bestOrder.length; b++) { const cand = bestOrder.slice(0, a).concat(bestOrder.slice(a, b + 1).reverse(), bestOrder.slice(b + 1)); const r = evalOrder(cand); if (r.total < best.total - 1e-6) { best = r; bestOrder = cand; improved = true; } } } }
      if (best.total === Infinity && active.length) {
        /* l'arrêt le moins bien relié est retiré ; on distingue « pas de chemin cartographié » et « inaccessible avec vos besoins » */
        const reach = a => idx[a.i].some(p => M[0][p] < Infinity);
        const victim = active.find(a => !reach(a)) || active.filter(a => !a.s.pinned).pop() || active[active.length - 1];
        const restricted = !prof.esc || !prof.stairs;
        let reason = "noroute";
        if (restricted) { const free = R.matrix([pts[0], ...idx[victim.i].map(p => pts[p])], { ...prof, esc: true, stairs: true }); if (free[0].slice(1).some(v => v < Infinity)) reason = "access"; }
        victim.s.out = reason; removed.push({ ...victim.s, reason }); continue;
      }
      const ordered = bestOrder.map((a, k) => ({ ...a.s, to: pts[best.pick[k]] }));
      const walkS = best.total || 0;
      const visit = ordered.reduce((x, s) => x + visitOf(s), 0), spend = ordered.reduce((x, s) => x + spendOf(s), 0), storesN = ordered.filter(s => s.type === "store").length;
      const totalMin = Math.round(walkS / 60 + visit);
      const over = totalMin > opts.time ? "time" : spend > opts.budget ? "budget" : storesN > opts.maxStores ? "max" : null;
      result = { prof, ordered, walkMin: Math.max(ordered.length ? 1 : 0, Math.round(walkS / 60)), visit, totalMin, spend, storesN, removed };
      if (!over) break;
      const cands = active.filter(a => !a.s.pinned && (over !== "max" || a.s.type === "store"));
      if (!cands.length) { result.over = over; break; }
      const victim = over === "budget" ? (cands.filter(a => spendOf(a.s) > 0).sort((x, y) => y.s.prio - x.s.prio)[0] || cands.sort((x, y) => y.s.prio - x.s.prio)[0]) : cands.sort((x, y) => y.s.prio - x.s.prio)[0];
      victim.s.out = over; removed.push({ ...victim.s, reason: over });
    }
    if (!result) result = { prof, ordered: [], walkMin: 0, visit: 0, totalMin: 0, spend: 0, storesN: 0, removed };
    /* itinéraire détaillé de chaque étape */
    let from = start, meters = 0;
    result.legs = result.ordered.map(s => {
      const r = R.route(from, s.to, prof);
      const steps = r.error ? [] : WM_INDOOR.describe(model, r, opts.lang || "fr", s.label, s.to.room || null);
      if (!r.error) meters += r.meters;
      const leg = { stop: s, route: r.error ? null : r, steps, error: r.error || null, meters: r.meters || 0, seconds: r.seconds || 0 };
      if (!r.error) { const last = steps[steps.length - 1]; from = { l: last ? last.l : s.to.l, x: last ? last.at[0] : s.to.x, y: last ? last.at[1] : s.to.y }; }
      return leg;
    });
    result.meters = Math.round(meters);
    result.approx = result.legs.some(L => L.route && L.route.approx);
    return result;
  }

  return { norm, profile, stores, services, search, suggest, plan };
})();
