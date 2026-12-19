/* Nagrywanie ekranu by Paker — nakładka na ekran (tylko komputer): zaznaczanie obszaru, rysowanie, podświetlenie kursora. */
(function () {
  'use strict';
  const O = window.pakerOverlay; if (!O) return;
  const q = new URLSearchParams(location.search), mode = q.get('mode') || 'draw';
  const I = window.PakerI18n, T = I ? I.translator(I.pick(q.get('lang') || '', navigator.languages || [navigator.language])) : (s) => s;
  const cv = document.getElementById('cv'), cur = document.getElementById('cur'), hint = document.getElementById('hint'), size = document.getElementById('size');
  const x = cv.getContext('2d'), cx = cur.getContext('2d');
  const dpr = () => window.devicePixelRatio || 1;
  function fit() {
    for (const c of [cv, cur]) { const img = c === cv && c.width ? x.getImageData(0, 0, c.width, c.height) : null; c.width = Math.round(innerWidth * dpr()); c.height = Math.round(innerHeight * dpr()); if (img) x.putImageData(img, 0, 0); }
    x.setTransform(dpr(), 0, 0, dpr(), 0, 0); cx.setTransform(dpr(), 0, 0, dpr(), 0, 0);
    if (mode === 'select') paintSel();
  }
  addEventListener('resize', fit);

  /* ---------- zaznaczanie obszaru ---------- */
  let a = null, b = null;
  function rect() { if (!a || !b) return null; return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }; }
  function paintSel() {
    x.clearRect(0, 0, innerWidth, innerHeight);
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 0, innerWidth, innerHeight);
    const r = rect();
    if (r) {
      x.clearRect(r.x, r.y, r.w, r.h);
      x.strokeStyle = '#f08a24'; x.lineWidth = 2; x.setLineDash([8, 5]); x.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2); x.setLineDash([]);
      size.hidden = false; size.textContent = `${Math.round(r.w * dpr())} × ${Math.round(r.h * dpr())}`;
      size.style.left = r.x + 'px'; size.style.top = Math.max(0, r.y - 28) + 'px';
    } else size.hidden = true;
  }
  if (mode === 'select') {
    document.body.className = 'select';
    hint.hidden = false; hint.textContent = T('Zaznacz obszar myszą. Esc – anuluj.');
    addEventListener('mousedown', (e) => { if (e.button !== 0) return; a = { x: e.clientX, y: e.clientY }; b = a; hint.hidden = true; paintSel(); });
    addEventListener('mousemove', (e) => { if (a) { b = { x: e.clientX, y: e.clientY }; paintSel(); } });
    addEventListener('mouseup', () => { const r = rect(); if (r && r.w > 8 && r.h > 8) O.done(r); else { a = b = null; paintSel(); hint.hidden = false; } });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') O.done(null); if (e.key === 'Enter') { O.done({ x: 0, y: 0, w: innerWidth, h: innerHeight }); } });
    fit(); return;
  }

  /* ---------- rysowanie ---------- */
  let draw = { on: false, tool: 'pen', color: '#ff3b30' }, stroke = null, snap = null;
  O.onDraw((o) => { draw = o; document.body.className = o.on ? 'drawing' : ''; hint.hidden = !o.on; hint.textContent = T('Rysuj po ekranie. Esc – zakończ rysowanie.'); });
  O.onClear(() => { x.clearRect(0, 0, innerWidth, innerHeight); });
  function arrow(p, q2, w) {
    const ang = Math.atan2(q2.y - p.y, q2.x - p.x), L = Math.max(14, w * 4);
    x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q2.x, q2.y); x.stroke();
    x.beginPath(); x.moveTo(q2.x, q2.y); x.lineTo(q2.x - L * Math.cos(ang - 0.45), q2.y - L * Math.sin(ang - 0.45));
    x.lineTo(q2.x - L * Math.cos(ang + 0.45), q2.y - L * Math.sin(ang + 0.45)); x.closePath(); x.fill();
  }
  function style() {
    const m = draw.tool === 'marker';
    x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = draw.color; x.fillStyle = draw.color;
    x.lineWidth = m ? 22 : 5; x.globalAlpha = m ? 0.35 : 1;
  }
  addEventListener('mousedown', (e) => {
    if (!draw.on || e.button !== 0) return;
    stroke = { p: { x: e.clientX, y: e.clientY }, last: { x: e.clientX, y: e.clientY } };
    snap = x.getImageData(0, 0, cv.width, cv.height);
  });
  addEventListener('mousemove', (e) => {
    if (!stroke) return;
    const p = { x: e.clientX, y: e.clientY };
    style();
    if (draw.tool === 'pen' || draw.tool === 'marker') {
      if (draw.tool === 'marker') { x.putImageData(snap, 0, 0); stroke.pts = (stroke.pts || [stroke.p]).concat([p]); x.beginPath(); stroke.pts.forEach((q2, i) => (i ? x.lineTo(q2.x, q2.y) : x.moveTo(q2.x, q2.y))); x.stroke(); }
      else { x.beginPath(); x.moveTo(stroke.last.x, stroke.last.y); x.lineTo(p.x, p.y); x.stroke(); }
      stroke.last = p;
    } else {
      x.putImageData(snap, 0, 0);
      if (draw.tool === 'arrow') arrow(stroke.p, p, x.lineWidth);
      else if (draw.tool === 'rect') x.strokeRect(stroke.p.x, stroke.p.y, p.x - stroke.p.x, p.y - stroke.p.y);
      else if (draw.tool === 'ellipse') { x.beginPath(); x.ellipse((stroke.p.x + p.x) / 2, (stroke.p.y + p.y) / 2, Math.abs(p.x - stroke.p.x) / 2, Math.abs(p.y - stroke.p.y) / 2, 0, 0, Math.PI * 2); x.stroke(); }
    }
    x.globalAlpha = 1;
  });
  addEventListener('mouseup', () => { stroke = null; snap = null; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && draw.on) O.exitDraw(); });

  /* ---------- podświetlenie kursora ---------- */
  if (q.get('cursor')) {
    O.onCursor((p) => {
      cx.clearRect(0, 0, innerWidth, innerHeight);
      const g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 34);
      g.addColorStop(0, 'rgba(255,214,64,.55)'); g.addColorStop(0.7, 'rgba(255,214,64,.30)'); g.addColorStop(1, 'rgba(255,214,64,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(p.x, p.y, 34, 0, Math.PI * 2); cx.fill();
    });
  }
  fit();
})();
