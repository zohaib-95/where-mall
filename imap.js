/* Where Mall — carte intérieure interactive (SVG)
   Affiche le modèle de WM_INDOOR niveau par niveau : contour, couloirs, zones, boutiques (pièces et points),
   escalators, escaliers, ascenseurs, entrées, toilettes, accueil ; tracé de l'itinéraire, position, sélection.
   Déplacement à la souris, au doigt (pincement pour zoomer), molette, boutons. */
const WM_IMAP = (() => {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const P = p => p.map(q => q[0].toFixed(1) + "," + (-q[1]).toFixed(1)).join(" ");
  const GLYPH = { wc: "WC", elev: "A", info: "i", atm: "€", park: "P", ent: "↦" };

  function mount(el, o) {
    const model = o.model, C = o.colors || {};
    let level = o.level != null ? o.level : (model.levels.includes(0) ? 0 : model.levels[0] ?? 0);
    let route = null, me = null, sel = null, hi = new Set(), pickMode = false, stopsMarks = [];
    const all = []; model.feats.forEach(f => all.push(f)); if (model.outline) all.push({ p: model.outline });
    const xs = [], ys = []; all.forEach(f => (f.p || [f.pt || [0, 0]]).forEach(q => { xs.push(q[0]); ys.push(-q[1]); }));
    const B = xs.length ? { x: Math.min(...xs) - 8, y: Math.min(...ys) - 8, w: Math.max(...xs) - Math.min(...xs) + 16, h: Math.max(...ys) - Math.min(...ys) + 16 } : { x: -100, y: -100, w: 200, h: 200 };
    let VB = { ...B };
    el.innerHTML = "";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "imap-svg"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", o.label || "Plan intérieur");
    el.appendChild(svg);
    const centroid = f => f._c || (f._c = f.p ? WM_INDOOR.centroid(f.p) : f.pt);
    const area = f => { if (f._a != null) return f._a; let a = 0; const p = f.p; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]); return (f._a = Math.abs(a / 2)); };
    const on = f => !f.l || f.l.includes(level);

    function draw() {
      const F = model.feats;
      let h = `<g class="im-floor">`;
      if (model.outline) h += `<polygon class="im-outline" points="${P(model.outline)}"/>`;
      F.filter(f => f.k === "level" && on(f)).forEach(f => { h += `<polygon class="im-level" points="${P(f.p)}"/>`; });
      F.filter(f => (f.k === "area" || f.k === "corridor") && on(f)).forEach(f => { h += `<polygon class="im-walk ${f.k}" points="${P(f.p)}"/>`; });
      F.filter(f => (f.k === "elevroom" || f.k === "stairsroom") && on(f)).forEach(f => { h += `<polygon class="im-conn-room" points="${P(f.p)}"/>`; });
      F.filter(f => f.k === "foot" && on(f)).forEach(f => { h += `<polyline class="im-foot" points="${P(f.p)}"/>`; });
      h += `</g><g class="im-rooms">`;
      F.filter(f => f.k === "room" && on(f)).forEach(f => {
        const col = f.c && C[f.c] ? C[f.c] : "#B9A3F7";
        const cls = ["im-room", f.n ? "named" : "anon", f.s === "vacant" ? "vacant" : "", f.s === "toilets" ? "wcroom" : "", hi.has(f.id) ? "hi" : "", sel === f.id ? "sel" : ""].join(" ");
        h += `<polygon class="${cls}" data-id="${esc(f.id)}" style="--c:${col}" points="${P(f.p)}"${f.n ? ` tabindex="-1" aria-label="${esc(f.n)}"` : ""}/>`;
      });
      F.filter(f => f.k === "wall" && on(f)).forEach(f => { h += `<polyline class="im-wall" points="${P(f.p)}"/>`; });
      h += `</g><g class="im-links">`;
      F.filter(f => (f.k === "esc" || f.k === "stairs" || f.k === "ramp") && on(f)).forEach(f => { h += `<polyline class="im-${f.k}" points="${P(f.p)}"/>`; });
      h += `</g><g class="im-route">${routeSvg()}</g><g class="im-labels">`;
      F.filter(f => f.k === "room" && f.n && on(f)).forEach(f => { const c = centroid(f), a = area(f); h += `<g transform="translate(${c[0].toFixed(1)},${(-c[1]).toFixed(1)})"><text class="im-lbl sc ${a > 400 ? "big" : a > 90 ? "mid" : "small"} ${hi.has(f.id) || sel === f.id ? "hi" : ""}">${esc(f.n.length > 22 ? f.n.slice(0, 21) + "…" : f.n)}</text></g>`; });
      F.filter(f => (f.k === "area" || f.k === "corridor") && f.n && on(f)).forEach(f => { const c = centroid(f); h += `<g transform="translate(${c[0].toFixed(1)},${(-c[1]).toFixed(1)})"><text class="im-street sc">${esc(f.n)}</text></g>`; });
      h += `</g><g class="im-pois">`;
      F.filter(f => f.k === "shop" && on(f)).forEach(f => { const col = f.c && C[f.c] ? C[f.c] : "#6D3FD8"; h += `<g class="im-shop ${hi.has(f.id) ? "hi" : ""} ${sel === f.id ? "sel" : ""} ${f.l ? "" : "nolvl"}" data-id="${esc(f.id)}" transform="translate(${f.pt[0].toFixed(1)},${(-f.pt[1]).toFixed(1)})" style="--c:${col}"><g class="sc"><circle r="2.6"/><text y="0.9">${esc((f.n || "?").charAt(0).toUpperCase())}</text><text class="im-plbl" y="-3.6">${esc(f.n || "")}</text></g></g>`; });
      const seenLbl = [];
      F.filter(f => ["wc", "elev", "info", "atm", "park", "ent"].includes(f.k) && on(f) && f.pt).filter(f => { /* un seul repère par nom et par endroit (les entrées doubles d'OSM ne s'empilent plus) */ const key = f.k + "|" + (f.n || ""); const dup = seenLbl.some(o => o.key === key && Math.hypot(o.pt[0] - f.pt[0], o.pt[1] - f.pt[1]) < (f.n ? 25 : 4)); if (dup) return false; seenLbl.push({ key, pt: f.pt }); return true; }).forEach(f => { h += `<g class="im-poi im-${f.k}${f.k === "ent" && !f.n ? " anon" : ""}" data-id="${esc(f.id)}" transform="translate(${f.pt[0].toFixed(1)},${(-f.pt[1]).toFixed(1)})"><g class="sc"><rect x="-2.4" y="-2.4" width="4.8" height="4.8" rx="1.2"/><text y="1">${GLYPH[f.k]}</text>${f.k === "ent" && f.n ? `<text class="im-plbl" y="-3.4">${esc(f.n)}</text>` : ""}</g></g>`; });
      F.filter(f => f.k === "room" && f.s === "toilets" && on(f)).forEach(f => { const c = centroid(f); h += `<g class="im-poi im-wc" transform="translate(${c[0].toFixed(1)},${(-c[1]).toFixed(1)})"><g class="sc"><rect x="-2.4" y="-2.4" width="4.8" height="4.8" rx="1.2"/><text y="1">WC</text></g></g>`; });
      h += `</g><g class="im-marks">${marksSvg()}</g><g class="im-me">${meSvg()}</g>`;
      svg.innerHTML = h;
      setVB();
    }
    function routeSvg() {
      if (!route) return "";
      let h = "";
      route.legs.forEach(L => { if (L.pts && L.pts.length > 1) h += `<polyline class="im-rt ${L.l === level ? "" : "other"}" points="${P(L.pts)}"${L.l === level ? "" : ` style="display:none"`}/>`; });
      route.legs.forEach(L => { if (L.link && (L.link.from === level || L.link.to === level)) { const up = L.link.to > L.link.from, here = L.link.from === level; h += `<g class="im-change" transform="translate(${L.link.at[0].toFixed(1)},${(-L.link.at[1]).toFixed(1)})"><g class="sc"><circle r="3.4"/><text y="1.3">${here ? (up ? "▲" : "▼") : "●"}</text><text class="im-plbl" y="-4.4">${esc(here ? (o.t ? o.t("imGoTo", { l: L.link.to }) : "→ " + L.link.to) : (o.t ? o.t("imFrom", { l: L.link.from }) : "← " + L.link.from))}</text></g></g>`; } });
      const lastLeg = [...route.legs].reverse().find(L => L.pts && L.pts.length);
      const first = route.legs.find(L => L.pts && L.pts.length);
      if (first && first.l === level) h += `<g transform="translate(${first.pts[0][0]},${-first.pts[0][1]})"><circle class="im-start sc" r="1.8"/></g>`;
      if (lastLeg && lastLeg.l === level) { const q = lastLeg.pts[lastLeg.pts.length - 1]; h += `<g class="im-dest" transform="translate(${q[0]},${-q[1]})"><path class="sc" d="M0 0 C -3 -4 -3 -7 0 -8 C 3 -7 3 -4 0 0 Z"/></g>`; }
      return h;
    }
    function marksSvg() { return stopsMarks.filter(s => s.l === level).map(s => `<g class="im-stop" transform="translate(${s.x.toFixed(1)},${(-s.y).toFixed(1)})"><g class="sc"><circle r="2.8"/><text y="1">${esc(s.n)}</text></g></g>`).join(""); }
    function meSvg() { if (!me || me.l !== level) return ""; const hd = me.h != null ? `<path class="im-cone" d="M0 0 L -3.2 -7 A 7.6 7.6 0 0 1 3.2 -7 Z" transform="rotate(${90 - me.h * 180 / Math.PI})"/>` : ""; return `<g class="im-mepos ${me.src || ""}" transform="translate(${me.x.toFixed(1)},${(-me.y).toFixed(1)})">${me.acc ? `<circle class="im-acc" r="${Math.min(40, me.acc)}"/>` : ""}<g class="sc">${hd}<circle class="im-dot" r="1.7"/></g></g>`; }
    function setVB() { svg.setAttribute("viewBox", `${VB.x} ${VB.y} ${VB.w} ${VB.h}`); const mpp = VB.w / Math.max(1, el.clientWidth || 600); svg.style.setProperty("--s", Math.max(0.25, Math.min(6, 4.2 * mpp)).toFixed(3)); svg.classList.toggle("zfar", VB.w > 260); svg.classList.toggle("zmid", VB.w <= 260 && VB.w > 120); svg.classList.toggle("znear", VB.w <= 120); }
    function fitAspect(b) { const r = el.clientWidth / Math.max(1, el.clientHeight) || 1.4; let { x, y, w, h } = b; if (w / h > r) { const nh = w / r; y -= (nh - h) / 2; h = nh; } else { const nw = h * r; x -= (nw - w) / 2; w = nw; } return { x, y, w, h }; }
    function fit() { VB = fitAspect(B); setVB(); }
    function focus(pt, wM) { const w = wM || 70; VB = fitAspect({ x: pt[0] - w / 2, y: -pt[1] - w / 2, w, h: w }); setVB(); }
    function zoom(k, cx, cy) { const W2 = Math.max(18, Math.min(B.w * 2.2, VB.w * k)); const r = W2 / VB.w; const px = cx != null ? cx : VB.x + VB.w / 2, py = cy != null ? cy : VB.y + VB.h / 2; VB = { x: px - (px - VB.x) * r, y: py - (py - VB.y) * r, w: VB.w * r, h: VB.h * r }; setVB(); }

    /* ---------- interactions ---------- */
    const pts = new Map(); let drag = null, moved = false, pinch0 = null;
    const toSvg = (cx, cy) => { const r = svg.getBoundingClientRect(); return { x: VB.x + (cx - r.left) / r.width * VB.w, y: VB.y + (cy - r.top) / r.height * VB.h }; };
    svg.addEventListener("pointerdown", e => { svg.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false; if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, vb: { ...VB } }; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), vb: { ...VB }, c: toSvg((a.x + b.x) / 2, (a.y + b.y) / 2) }; } });
    svg.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const r = svg.getBoundingClientRect();
      if (pts.size === 2 && pinch0) { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); const k = pinch0.d / Math.max(10, d); const W2 = Math.max(18, Math.min(B.w * 2.2, pinch0.vb.w * k)), rr = W2 / pinch0.vb.w; VB = { x: pinch0.c.x - (pinch0.c.x - pinch0.vb.x) * rr, y: pinch0.c.y - (pinch0.c.y - pinch0.vb.y) * rr, w: pinch0.vb.w * rr, h: pinch0.vb.h * rr }; moved = true; setVB(); return; }
      if (drag) { const dx = (e.clientX - drag.x) / r.width * VB.w, dy = (e.clientY - drag.y) / r.height * VB.h; if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) moved = true; if (moved) { VB = { ...VB, x: drag.vb.x - dx, y: drag.vb.y - dy }; setVB(); } }
    });
    const up = e => {
      const was = pts.has(e.pointerId); pts.delete(e.pointerId); if (pts.size < 2) pinch0 = null;
      if (!was || moved || pts.size) { if (!pts.size) drag = null; return; }
      drag = null;
      const hit = document.elementFromPoint(e.clientX, e.clientY), g = hit && hit.closest("[data-id]");
      const p = toSvg(e.clientX, e.clientY), pos = { l: level, x: p.x, y: -p.y };
      if (pickMode && o.onTapPoint) { o.onTapPoint(pos); return; }
      if (g && o.onPick) { const f = model.feats.find(x => x.id === g.dataset.id); if (f) o.onPick(f, pos); }
      else if (o.onTapEmpty) o.onTapEmpty(pos);
    };
    svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", e => { pts.delete(e.pointerId); drag = null; pinch0 = null; });
    svg.addEventListener("wheel", e => { e.preventDefault(); const p = toSvg(e.clientX, e.clientY); zoom(e.deltaY > 0 ? 1.18 : 0.85, p.x, p.y); }, { passive: false });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { VB = fitAspect(VB); setVB(); }) : null; if (ro) ro.observe(el);

    draw(); fit();
    return {
      get level() { return level; },
      setLevel(l) { if (level === l) return; level = l; draw(); },
      setRoute(r) { route = r; draw(); },
      setMe(p) { me = p; const g = svg.querySelector(".im-me"); if (g) g.innerHTML = meSvg(); },
      setStops(list) { stopsMarks = list || []; const g = svg.querySelector(".im-marks"); if (g) g.innerHTML = marksSvg(); },
      select(f) { sel = f ? f.id : null; if (f && f.l && !f.l.includes(level)) level = f.l[0]; draw(); if (f) focus(centroid(f), 60); },
      highlight(ids) { hi = new Set(ids || []); draw(); },
      pick(on) { pickMode = !!on; svg.classList.toggle("picking", pickMode); },
      focus, fit, zoomIn: () => zoom(0.7), zoomOut: () => zoom(1.4),
      fitRoute() { if (!route) return; const P2 = []; route.legs.forEach(L => { if (L.pts && L.l === level) L.pts.forEach(q => P2.push(q)); }); if (!P2.length) return; const x0 = Math.min(...P2.map(q => q[0])), x1 = Math.max(...P2.map(q => q[0])), y0 = Math.min(...P2.map(q => -q[1])), y1 = Math.max(...P2.map(q => -q[1])); VB = fitAspect({ x: x0 - 12, y: y0 - 12, w: Math.max(40, x1 - x0 + 24), h: Math.max(30, y1 - y0 + 24) }); setVB(); },
      destroy() { if (ro) ro.disconnect(); el.innerHTML = ""; }
    };
  }
  return { mount };
})();
