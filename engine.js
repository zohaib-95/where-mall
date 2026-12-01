/* Where Mall — moteur : plan, graphe des couloirs, recherche, itinéraire, optimisation.
   Aucune dépendance. Les distances sont calculées sur le plan de démonstration (1 unité = 0,25 m). */

const WM = (() => {
  const UNIT_M = 0.25;
  const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[’']/g, "'").replace(/[^a-z0-9€' ]/g, " ").replace(/\s+/g, " ").trim();

  /* ---------- Profils d'accessibilité : ils changent réellement le calcul ---------- */
  function profile(needs) {
    const p = { allow: { lift: true, escalator: true, stairs: true }, speed: 1.2, distFactor: 1, floorPenalty: 0, voice: false, visual: false };
    if (needs.includes("wheel")) { p.allow = { lift: true, escalator: false, stairs: false }; p.speed = Math.min(p.speed, 1.0); }
    if (needs.includes("blind")) { p.allow.escalator = false; p.allow.stairs = false; p.speed = Math.min(p.speed, 0.9); p.voice = true; }
    if (needs.includes("senior")) { p.allow.stairs = false; p.speed = Math.min(p.speed, 0.9); p.floorPenalty = Math.max(p.floorPenalty, 60); p.distFactor = Math.max(p.distFactor, 1.2); }
    if (needs.includes("walk")) { p.allow.stairs = false; p.allow.escalator = false; p.speed = Math.min(p.speed, 0.75); p.floorPenalty = Math.max(p.floorPenalty, 120); p.distFactor = Math.max(p.distFactor, 1.5); }
    if (needs.includes("deaf")) p.visual = true;
    return p;
  }

  /* ---------- Plan : placement des enseignes dans les emplacements de leur vrai niveau ---------- */
  function buildMall(id) {
    const m = MALLS[id];
    const stores = m.stores.map((s, i) => ({ i, name: s[0], cat: s[1], f: s[2], zone: s[3], tags: s[4], spend: s[5] }));
    stores.forEach(s => { s.known = m.floors.includes(s.f); });
    m.floors.forEach(f => {
      const onFloor = stores.filter(s => s.f === f).sort((a, b) => a.zone.localeCompare(b.zone, "fr") || a.name.localeCompare(b.name, "fr"));
      const n = onFloor.length, order = [];
      /* répartit les enseignes sur tout l'étage (au lieu de les tasser dans les premiers emplacements) */
      onFloor.forEach((s, k) => { let idx = n >= SLOTS.length ? k : Math.floor(k * SLOTS.length / n); while (order.includes(idx)) idx = (idx + 1) % SLOTS.length; order.push(idx); });
      onFloor.forEach((s, k) => {
        const slot = SLOTS[order[k]];
        s.slot = slot;
        s.door = { x: slot.side === "L" ? slot.x - 30 : slot.x + 30, y: slot.y };
        s.rect = { x: slot.side === "L" ? slot.x - 150 : slot.x + 30, y: slot.y - 45, w: 120, h: 90 };
      });
    });
    const services = servicePoints(m);
    return { id, ...m, stores, services, graph: buildGraph(m, stores) };
  }

  const nid = (f, x, y) => `${f}:${x}:${y}`;
  function buildGraph(m, stores) {
    const nodes = {}, adj = {};
    const addNode = (id, f, x, y, label) => { if (!nodes[id]) { nodes[id] = { id, f, x, y, label }; adj[id] = []; } return id; };
    const link = (a, b, kind, meters, extra = {}) => { adj[a].push({ to: b, kind, meters, ...extra }); adj[b].push({ to: a, kind, meters, ...extra }); };
    m.floors.forEach(f => {
      VX.forEach(x => VY.forEach(y => addNode(nid(f, x, y), f, x, y)));
      HX.forEach(x => addNode(nid(f, x, 320), f, x, 320));
      VX.forEach(x => VY.slice(1).forEach((y, k) => link(nid(f, x, VY[k]), nid(f, x, y), "walk", (y - VY[k]) * UNIT_M)));
      HX.slice(1).forEach((x, k) => link(nid(f, HX[k], 320), nid(f, x, 320), "walk", (x - HX[k]) * UNIT_M));
    });
    stores.filter(s => s.door).forEach(s => {
      const id = "S" + s.i;
      addNode(id, s.f, s.door.x, s.door.y, s.name);
      link(id, nid(s.f, s.slot.x, s.slot.y), "walk", 30 * UNIT_M);
    });
    const fl = [...m.floors].sort((a, b) => a - b);
    CONNECTORS.forEach(c => fl.slice(1).forEach((f, k) => link(nid(fl[k], c.x, c.y), nid(f, c.x, c.y), c.kind, 0, { conn: c.id })));
    return { nodes, adj };
  }

  /* ---------- Dijkstra : coût = temps + pénalités d'accessibilité ---------- */
  const RIDE = { lift: 22, escalator: 14, stairs: 18 };
  function dijkstra(g, src, prof) {
    const cost = {}, time = {}, meters = {}, prev = {}, done = new Set();
    Object.keys(g.nodes).forEach(k => { cost[k] = Infinity; });
    cost[src] = 0; time[src] = 0; meters[src] = 0;
    const open = [src];
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[bi]]) bi = i;
      const u = open.splice(bi, 1)[0];
      if (done.has(u)) continue; done.add(u);
      for (const e of g.adj[u]) {
        if (e.kind !== "walk" && !prof.allow[e.kind]) continue;
        const t = e.kind === "walk" ? e.meters / prof.speed : RIDE[e.kind];
        const c = e.kind === "walk" ? t * prof.distFactor : t + prof.floorPenalty;
        if (cost[u] + c < cost[e.to]) {
          cost[e.to] = cost[u] + c; time[e.to] = time[u] + t; meters[e.to] = meters[u] + e.meters;
          prev[e.to] = { from: u, e }; open.push(e.to);
        }
      }
    }
    return { cost, time, meters, prev };
  }
  function pathTo(d, dst) {
    const out = []; let cur = dst;
    if (d.cost[dst] === Infinity) return null;
    while (cur !== undefined) { out.unshift({ id: cur, via: d.prev[cur] ? d.prev[cur].e : null }); cur = d.prev[cur] ? d.prev[cur].from : undefined; }
    return out;
  }

  /* ---------- Recherche intelligente ---------- */
  function search(mall, q, lang) {
    const nq = norm(q);
    const res = { stores: [], services: [], brands: [], cats: [] };
    if (!nq) return res;
    const tokens = nq.split(" ").filter(Boolean);
    const sing = w => w.length > 3 ? w.replace(/(s|x)$/, "") : w;
    const hit = word => { const w = norm(word); return nq.includes(w) || tokens.some(t => t.length >= 3 && (sing(t) === sing(w) || (w.length >= 4 && w.startsWith(t) && t.length >= 4))); };
    const scores = new Map();
    const bump = (s, sc, why) => { const cur = scores.get(s.i) || { s, score: 0, why: [] }; cur.score = Math.max(cur.score, sc); if (why && !cur.why.includes(why)) cur.why.push(why); scores.set(s.i, cur); };
    mall.stores.forEach(s => { const n = norm(s.name); if (n.includes(nq) || (nq.length >= 3 && nq.includes(n)) || tokens.some(t => t.length >= 3 && n.split(" ").some(w => w.startsWith(t)))) bump(s, 100, null); });
    Object.entries(BRANDS).forEach(([k, b]) => {
      if (b.words.some(hit)) {
        res.brands.push(k);
        mall.stores.filter(s => b.stores.includes(s.name)).forEach(s => bump(s, 85, "brand:" + k));
      }
    });
    Object.entries(PRODUCTS).forEach(([tag, words]) => {
      const w = words.find(hit);
      if (w) mall.stores.filter(s => s.tags.includes(tag)).forEach(s => bump(s, 70, "tag:" + w));
    });
    Object.entries(CATS).forEach(([k, c]) => {
      if (hit(c.fr) || hit(c.en) || hit(c.es) || hit(k)) { res.cats.push(k); mall.stores.filter(s => s.cat === k).forEach(s => bump(s, 60, "cat:" + k)); }
    });
    Object.entries(SERVICES).forEach(([k, sv]) => { if (sv.words.some(hit)) res.services.push(k); });
    res.stores = [...scores.values()].sort((a, b) => b.score - a.score || (b.s.known - a.s.known) || a.s.name.localeCompare(b.s.name));
    return res;
  }
  function suggest(mall, q, lang) {
    const nq = norm(q); if (nq.length < 2) return [];
    const out = [];
    mall.stores.forEach(s => { if (norm(s.name).includes(nq)) out.push({ type: "store", label: s.name, value: s.name }); });
    Object.values(BRANDS).forEach(b => b.words.forEach(w => { if (norm(w).startsWith(nq) || nq.startsWith(norm(w))) out.push({ type: "brand", label: w.replace(/\b\w/g, c => c.toUpperCase()), value: w }); }));
    Object.values(PRODUCTS).forEach(ws => ws.forEach(w => { if (norm(w).startsWith(nq)) out.push({ type: "product", label: w, value: w }); }));
    Object.entries(CATS).forEach(([k, c]) => { if (norm(c[lang]).startsWith(nq)) out.push({ type: "cat", label: c[lang], value: c[lang] }); });
    Object.entries(SERVICES).forEach(([k, sv]) => { if (sv.words.some(w => norm(w).startsWith(nq))) out.push({ type: "svc", label: sv[lang], value: sv[lang] }); });
    const seen = new Set();
    return out.filter(o => { const k = norm(o.label); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 7);
  }

  /* ---------- Points de départ / d'arrivée ---------- */
  function placeNode(mall, place) {
    if (!place || place.type === "entry") return nid(mall.entry, 60, 320);
    if (place.type === "parking") { const p = mall.services.find(s => s.kind === "parking"); return nid(p.f, p.x, p.y); }
    if (place.type === "node" && mall.graph.nodes[place.id]) return place.id;
    return nid(mall.entry, 60, 320);
  }
  function nearestNode(mall, f, x, y) {
    let best = null, bd = Infinity;
    Object.values(mall.graph.nodes).forEach(n => { if (n.f === f && !String(n.id).startsWith("S")) { const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; best = n.id; } } });
    return best;
  }

  /* ---------- Parcours optimisé ---------- */
  function locationsFor(mall, stop) {
    if (stop.type === "store") { const s = mall.stores.find(x => x.name === stop.name); return s && s.door ? ["S" + s.i] : []; }
    return mall.services.filter(p => p.kind === stop.kind).map(p => nid(p.f, p.x, p.y));
  }
  function permutations(arr) {
    if (arr.length <= 1) return [arr.slice()];
    const out = [];
    arr.forEach((x, i) => permutations(arr.slice(0, i).concat(arr.slice(i + 1))).forEach(p => out.push([x, ...p])));
    return out;
  }
  function orderStops(mall, prof, startId, endId, stops, D) {
    const getD = id => D[id] || (D[id] = dijkstra(mall.graph, id, prof));
    const evalOrder = order => {
      let prev = startId, total = 0; const locs = [];
      for (const st of order) {
        let best = null, bc = Infinity;
        st.locs.forEach(l => { const c = getD(prev).cost[l]; if (c < bc) { bc = c; best = l; } });
        if (best === null || bc === Infinity) return { total: Infinity };
        total += bc; locs.push(best); prev = best;
      }
      if (endId) { const c = getD(prev).cost[endId]; if (c === Infinity) return { total: Infinity }; total += c; }
      return { total, locs };
    };
    const idx = stops.map((_, i) => i);
    let best = { total: Infinity }, bestOrder = idx;
    if (stops.length <= 7) {
      permutations(idx).forEach(p => { const r = evalOrder(p.map(i => stops[i])); if (r.total < best.total) { best = r; bestOrder = p; } });
    } else {
      const left = idx.slice(), order = []; let prev = startId;
      while (left.length) {
        let bi = 0, bc = Infinity;
        left.forEach((i, k) => stops[i].locs.forEach(l => { const c = getD(prev).cost[l]; if (c < bc) { bc = c; bi = k; } }));
        const i = left.splice(bi, 1)[0]; order.push(i);
        prev = stops[i].locs.reduce((a, l) => getD(prev).cost[l] < getD(prev).cost[a] ? l : a, stops[i].locs[0]);
      }
      bestOrder = order; best = evalOrder(order.map(i => stops[i]));
      let improved = true;
      while (improved) {
        improved = false;
        for (let a = 0; a < bestOrder.length - 1; a++) for (let b = a + 1; b < bestOrder.length; b++) {
          const cand = bestOrder.slice(0, a).concat(bestOrder.slice(a, b + 1).reverse(), bestOrder.slice(b + 1));
          const r = evalOrder(cand.map(i => stops[i]));
          if (r.total < best.total - 1e-6) { best = r; bestOrder = cand; improved = true; }
        }
      }
    }
    return { order: bestOrder, locs: best.locs, total: best.total };
  }

  function legInfo(mall, D, prof, from, to) {
    const d = D[from] || (D[from] = dijkstra(mall.graph, from, prof));
    return { path: pathTo(d, to), time: d.time[to], meters: d.meters[to] };
  }

  /* plan({mallId, needs, stops:[{type,name|kind,spend,pinned}], time, budget, maxStores, visit, start, end}) */
  function plan(opts) {
    const mall = getMall(opts.mallId);
    const prof = profile(opts.needs);
    const startId = placeNode(mall, opts.start);
    const endId = opts.end === "entry" ? placeNode(mall, { type: "entry" }) : opts.end === "parking" ? placeNode(mall, { type: "parking" }) : null;
    const D = {};
    let stops = opts.stops.map((s, k) => ({ ...s, prio: k, locs: locationsFor(mall, s) }));
    const removed = stops.filter(s => !s.locs.length).map(s => ({ ...s, reason: "nolevel" }));
    stops = stops.filter(s => s.locs.length);
    const visitOf = s => s.type === "store" ? opts.visit : SERVICES[s.kind].minutes;
    const spendOf = s => s.type === "store" ? Number(s.spend) || 0 : (SERVICES[s.kind].spend || 0);
    let result;
    for (let guard = 0; guard < 40; guard++) {
      const ord = stops.length ? orderStops(mall, prof, startId, endId, stops, D) : { order: [], locs: [], total: 0 };
      if (ord.total === Infinity) {
        const s = stops.filter(x => !x.pinned).pop() || stops[stops.length - 1];
        removed.push({ ...s, reason: "access" }); stops = stops.filter(x => x !== s); continue;
      }
      const ordered = ord.order.map((i, k) => ({ ...stops[i], loc: ord.locs[k] }));
      let prev = startId, walk = 0, meters = 0; const legs = [];
      ordered.forEach(st => { const L = legInfo(mall, D, prof, prev, st.loc); legs.push({ ...L, stop: st }); walk += L.time; meters += L.meters; prev = st.loc; });
      if (endId) { const L = legInfo(mall, D, prof, prev, endId); legs.push({ ...L, stop: { type: "end", kind: opts.end } }); walk += L.time; meters += L.meters; }
      const visit = ordered.reduce((a, s) => a + visitOf(s), 0);
      const spend = ordered.reduce((a, s) => a + spendOf(s), 0);
      const storesN = ordered.filter(s => s.type === "store").length;
      const totalMin = Math.round(walk / 60 + visit);
      const over = totalMin > opts.time ? "time" : spend > opts.budget ? "budget" : storesN > opts.maxStores ? "max" : null;
      result = { mall, prof, startId, endId, legs, ordered, walkMin: Math.max(1, Math.round(walk / 60)), visit, totalMin, spend, meters: Math.round(meters), storesN, removed };
      if (!over) break;
      const candidates = stops.filter(s => !s.pinned && (over !== "max" || s.type === "store"));
      if (!candidates.length) { result.over = over; break; }
      const victim = over === "budget" ? candidates.filter(s => spendOf(s) > 0).sort((a, b) => b.prio - a.prio)[0] || candidates.sort((a, b) => b.prio - a.prio)[0]
        : candidates.sort((a, b) => b.prio - a.prio)[0];
      removed.push({ ...victim, reason: over });
      stops = stops.filter(s => s !== victim);
    }
    result.steps = instructions(result, opts.lang || "fr", opts.startLabel);
    return result;
  }

  /* ---------- Consignes pas à pas ---------- */
  function turnDir(a, b, c) { const cr = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x); return Math.abs(cr) < 1e-6 ? 0 : cr > 0 ? 1 : -1; }
  function landmarks(mall) {
    if (mall._lm) return mall._lm;
    const lm = {};
    mall.stores.filter(s => s.slot).forEach(s => { const k = nid(s.f, s.slot.x, s.slot.y); (lm[k] = lm[k] || []).push(s.name); });
    return (mall._lm = lm);
  }
  function instructions(r, lang, startLabel) {
    const T = WM_I18N[lang], g = r.mall.graph.nodes, steps = [];
    const LM = landmarks(r.mall);
    const list = a => a.length <= 1 ? (a[0] || "") : a.slice(0, -1).join(", ") + " " + T.and + " " + a[a.length - 1];
    const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
    const passed = (from, to, ...skip) => { const out = []; const lo = Math.min(from.y, to.y), hi = Math.max(from.y, to.y), lx = Math.min(from.x, to.x), hx = Math.max(from.x, to.x);
      Object.entries(LM).forEach(([k, names]) => { const [f, x, y] = k.split(":").map(Number); if (f !== from.f) return; if (x >= lx && x <= hx && y >= lo && y <= hi && !(x === from.x && y === from.y)) names.forEach(n => { if (!skip.includes(n) && !out.includes(n)) out.push(n); }); });
      if (from.y === to.y) out.sort(); return out.slice(0, 3); };
    const walkText = (dir, m, at, pass, skip) => {
      const atName = at && (LM[at.id] || []).find(n => n !== skip);
      let head = dir === 0 ? fmt(T.wStraight, { m }) : (atName ? fmt(T.wAt, { s: atName }) + (dir < 0 ? T.wLeft : T.wRight) : cap(dir < 0 ? T.wLeft : T.wRight)) + (dir === 0 ? "" : fmt(T.wThen, { m }));
      if (dir === 0) head = cap(head);
      return head + (pass.length ? fmt(T.wPass, { s: list(pass) }) : "") + ".";
    };
    if (!g[r.startId]) return steps;
    const connName = id => { const c = CONNECTORS.find(x => x.id === id); return c ? (c[lang + "Art"] || c[lang]) : ""; };
    const sname = st => st.type === "store" ? st.name : st.type === "end" ? (st.kind === "parking" ? SERVICES.parking[lang] : T.entry) : SERVICES[st.kind][lang];
    const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
    const s0 = g[r.startId];
    steps.push({ text: fmt(T.iDepart, { p: startLabel || T.entry, f: s0.f }), f: s0.f, at: { x: s0.x, y: s0.y }, meters: 0, leg: -1 });
    r.legs.forEach((L, li) => {
      if (!L.path) return;
      const pts = L.path.map(p => ({ ...g[p.id], via: p.via }));
      const prevName = li > 0 ? r.legs[li - 1].stop.name : null;
      let i = 1;
      let heading = null;
      if (pts.length > 1 && String(pts[0].id).startsWith("S")) { heading = [pts[0], pts[1]]; i = 2; }
      while (i < pts.length) {
        const e = pts[i].via;
        if (e.kind !== "walk") {
          let j = i; while (j + 1 < pts.length && pts[j + 1].via.kind === e.kind && pts[j + 1].via.conn === e.conn) j++;
          steps.push({ text: fmt(T.iRide, { c: connName(e.conn), f: pts[j].f }), f: pts[j].f, at: { x: pts[j].x, y: pts[j].y }, meters: 0, leg: li, ride: true });
          heading = null; i = j + 1; continue;
        }
        let j = i, m = e.meters;
        while (j + 1 < pts.length && pts[j + 1].via.kind === "walk" && pts[j + 1].f === pts[j].f && turnDir(pts[j - 1], pts[j], pts[j + 1]) === 0) { j++; m += pts[j].via.meters; }
        const last = j === pts.length - 1 && L.stop.type === "store";
        if (last) {
          const prevStep = steps[steps.length - 1];
          if (j > i) {
            const mm = m - pts[j].via.meters;
            const dir = heading ? turnDir(heading[0], heading[1], pts[i]) : 0;
            steps.push({ text: walkText(dir, Math.round(mm), pts[i - 1], passed(pts[i - 1], pts[j - 1], L.stop.name, prevName), prevName), f: pts[j - 1].f, at: { x: pts[j - 1].x, y: pts[j - 1].y }, meters: mm, leg: li });
          }
          const a = pts[Math.max(0, j - 2)], b = pts[j - 1], c = pts[j];
          const side = turnDir(a, b, c);
          const nb = (LM[b.id] || []).find(n => n !== L.stop.name);
          steps.push({ text: fmt(side < 0 ? T.iArriveL : side > 0 ? T.iArriveR : T.iArrive, { p: sname(L.stop) }).replace(/\.$/, "") + (nb ? fmt(T.iNextTo, { n: nb }) : "") + ".", f: c.f, at: { x: c.x, y: c.y }, meters: pts[j].via.meters, leg: li, arrive: true });
        } else {
          const dir = heading ? turnDir(heading[0], heading[1], pts[j]) : 0;
          steps.push({ text: walkText(dir, Math.round(m), pts[i - 1], passed(pts[i - 1], pts[j], L.stop.name, prevName), prevName), f: pts[j].f, at: { x: pts[j].x, y: pts[j].y }, meters: m, leg: li });
        }
        heading = [pts[j - 1], pts[j]]; i = j + 1;
      }
      const lastPt = pts[pts.length - 1];
      if (L.stop.type !== "store") steps.push({ text: fmt(T.iArrive, { p: sname(L.stop) }), f: lastPt.f, at: { x: lastPt.x, y: lastPt.y }, meters: 0, leg: li, arrive: true });
    });
    return steps;
  }

  const cache = {};
  function getMall(id) { return cache[id] || (cache[id] = buildMall(id)); }
  return { getMall, search, suggest, plan, profile, nearestNode, placeNode, norm, nid, UNIT_M };
})();
