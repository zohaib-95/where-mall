/* Where Mall — localisation à l'intérieur d'un centre
   Aucune simulation : la position vient toujours d'une vraie source, affichée à l'utilisateur.
   1. QR code de repérage (affiché à un endroit connu : entrée, ascenseur, escalator…) :
      - scanné avec l'appareil photo du téléphone → ouvre Where Mall avec ?mall=…&at=<id OSM>
      - ou scanné dans l'application (BarcodeDetector si disponible, sinon jsQR chargé à la demande).
   2. « Je suis ici » : l'utilisateur touche sa position sur le plan, ou choisit le magasin devant lequel il se trouve.
   3. Podomètre (capteurs du téléphone) : chaque pas détecté fait avancer la position le long de l'itinéraire.
   4. GPS du téléphone : utilisé seulement si sa précision est suffisante (souvent mauvaise à l'intérieur). */
const WM_IPOS = (() => {
  "use strict";
  /* ---------- Lien de repérage ---------- */
  function linkFor(base, mallId, featId) { return `${base}?mall=${encodeURIComponent(mallId)}&at=${encodeURIComponent(featId)}`; }
  function parseLink(text) {
    try { const u = new URL(text, location.href); const mall = u.searchParams.get("mall"), at = u.searchParams.get("at"), pos = u.searchParams.get("pos"); if (!mall || !(at || pos)) return null; const r = { mall }; if (at) r.at = at; if (pos) { const [l, x, y] = pos.split(",").map(Number); if ([l, x, y].every(v => !isNaN(v))) r.pos = { l, x, y }; } return r; } catch (e) { return null; }
  }
  function posOfFeature(model, id) {
    const f = model.feats.find(x => x.id === id); if (!f) return null;
    const c = f.pt || WM_INDOOR.centroid(f.p); return { l: (f.l && f.l[0] != null) ? f.l[0] : 0, x: c[0], y: c[1], label: f.n || "", feat: f };
  }

  /* ---------- Scanner de QR code ---------- */
  let stream = null, raf = null, jsqrP = null;
  function loadJsQR() { return jsqrP || (jsqrP = new Promise((res, rej) => { if (window.jsQR) return res(window.jsQR); const s = document.createElement("script"); s.src = "https://unpkg.com/jsqr@1.4.0/dist/jsQR.js"; s.onload = () => window.jsQR ? res(window.jsQR) : rej(new Error("jsqr")); s.onerror = () => rej(new Error("jsqr")); document.head.appendChild(s); })); }
  async function scan(video, onText, onError) {
    stop();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      video.srcObject = stream; video.setAttribute("playsinline", ""); await video.play();
      let detector = null;
      if ("BarcodeDetector" in window) { try { detector = new BarcodeDetector({ formats: ["qr_code"] }); } catch (e) { detector = null; } }
      const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
      const jsQR = detector ? null : await loadJsQR();
      const tick = async () => {
        if (!stream) return;
        try {
          if (detector) { const codes = await detector.detect(video); if (codes && codes.length) { onText(codes[0].rawValue); return; } }
          else if (video.videoWidth) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; ctx.drawImage(video, 0, 0); const img = ctx.getImageData(0, 0, canvas.width, canvas.height); const code = jsQR(img.data, img.width, img.height); if (code && code.data) { onText(code.data); return; } }
        } catch (e) {}
        raf = requestAnimationFrame(tick);
      };
      tick();
    } catch (e) { stop(); onError(e && e.name === "NotAllowedError" ? "denied" : "camera"); }
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = null; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; }

  /* ---------- Podomètre (détection de pas par l'accéléromètre) ---------- */
  let motionOn = null;
  function steps(onStep, onError) {
    stopSteps();
    let avg = 9.81, last = 0, armed = true;
    const h = e => {
      const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
      const m = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
      avg = avg * 0.95 + m * 0.05;
      const now = Date.now(), d = m - avg;
      if (armed && d > 1.3 && now - last > 320) { last = now; armed = false; onStep(); }
      if (d < 0.3) armed = true;
    };
    const start = () => { window.addEventListener("devicemotion", h); motionOn = h; };
    try {
      if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") DeviceMotionEvent.requestPermission().then(r => r === "granted" ? start() : onError("denied")).catch(() => onError("denied"));
      else if (typeof DeviceMotionEvent !== "undefined") start();
      else onError("nosensor");
    } catch (e) { onError("nosensor"); }
    return () => stopSteps();
  }
  function stopSteps() { if (motionOn) window.removeEventListener("devicemotion", motionOn); motionOn = null; }

  /* ---------- GPS ---------- */
  let gpsId = null;
  function gps(model, onPos, onError) {
    stopGps();
    try {
      if (!navigator.geolocation) return onError("off");
      gpsId = navigator.geolocation.watchPosition(p => { const [x, y] = WM_INDOOR.toXY(model, p.coords.latitude, p.coords.longitude); onPos({ x, y, acc: p.coords.accuracy, h: p.coords.heading != null && !isNaN(p.coords.heading) ? (90 - p.coords.heading) * Math.PI / 180 : null }); }, e => onError(e && e.code === 1 ? "denied" : "off"), { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 });
    } catch (e) { onError("off"); }
  }
  function stopGps() { if (gpsId != null) try { navigator.geolocation.clearWatch(gpsId); } catch (e) {} gpsId = null; }

  function stopAll() { stop(); stopSteps(); stopGps(); }
  return { linkFor, parseLink, posOfFeature, scan, stopScan: stop, steps, stopSteps, gps, stopGps, stopAll };
})();
