/* Nagrywanie ekranu by Paker — edycja zrzutu (zamazywanie, zakrywanie danych, strzałki, tekst, kadr) i kopiowanie tekstu z obrazu.
   GPL-3.0, (C) 2026 pakersoft.com. Wszystko dzieje się na urządzeniu. */
window.PakerShot = function (env) {
  'use strict';
  const { C, I, T, LANG, $, $$, esc, store, toast, openDialog, closeDialog, onDialogClose, ICO, desktop, copyBlob, saveBlob, copyText } = env;
  const OCRL = { pl: 'pol', en: 'eng', de: 'deu', fr: 'fra', es: 'spa', it: 'ita', pt: 'por', nl: 'nld', cs: 'ces', sk: 'slk', uk: 'ukr', ru: 'rus', tr: 'tur', zh: 'chi_sim' };
  const LOCAL = ['pol', 'eng'];
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const toBlob = (c) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('png'))), 'image/png'));
  async function fromBlob(blob) { const b = await createImageBitmap(blob); const c = canvas(b.width, b.height); c.getContext('2d').drawImage(b, 0, 0); b.close(); return c; }

  /* ---------- odczyt tekstu (Tesseract) ---------- */
  let worker = null, workerLang = '', onProgress = null, queue = Promise.resolve();
  const abs = (p) => new URL(p, location.href).href;
  function loadLib() {
    if (window.Tesseract) return Promise.resolve();
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/tess/tesseract.min.js'; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('tess')); }; document.head.appendChild(s); });
  }
  const language = () => { const l = store.get('ocrLang', OCRL[LANG] || 'eng'); return Object.values(OCRL).includes(l) ? l : 'eng'; };
  function read(img, lang, progress) {
    const job = queue.then(async () => {
      onProgress = progress || null;
      await loadLib();
      if (!worker || workerLang !== lang) {
        if (worker) { try { await worker.terminate(); } catch (e) { /* już zamknięty */ } worker = null; }
        worker = await window.Tesseract.createWorker(lang, 1, {
          workerPath: abs('lib/tess/worker.min.js'), corePath: abs('lib/tess/'), workerBlobURL: false,
          langPath: LOCAL.includes(lang) ? abs('lib/tess') : `https://cdn.jsdelivr.net/npm/@tesseract.js-data/${lang}/4.0.0_best_int`, gzip: !LOCAL.includes(lang),
          logger: (m) => { if (onProgress && m.status === 'recognizing text') onProgress(m.progress); }, errorHandler: () => {},
        });
        workerLang = lang;
      }
      /* tekst na ekranie jest drobny (96 dpi), a silnik najlepiej czyta ok. 300 dpi */
      const k = Math.max(1, Math.min(3, 4200 / Math.max(img.width, img.height)));
      const c = canvas(img.width * k, img.height * k), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      const { data } = await worker.recognize(c);
      const lines = (data.lines || []).map((l) => (l.words || []).map((w) => ({ t: w.text, x: w.bbox.x0 / k, y: w.bbox.y0 / k, w: (w.bbox.x1 - w.bbox.x0) / k, h: (w.bbox.y1 - w.bbox.y0) / k })));
      const text = (data.text || '').replace(/\n{3,}/g, '\n\n').trim();
      return { text: lang === 'eng' ? text : C.fixMail(text), lines };
    });
    queue = job.catch(() => {});
    return job;
  }

  function langSelect(id) { const cur = language(); return `<label class="fld">${esc(T('Język tekstu'))}<select id="${id}">${Object.keys(OCRL).map((k) => `<option value="${OCRL[k]}"${OCRL[k] === cur ? ' selected' : ''}>${esc(I.NAMES[k])}</option>`).join('')}</select></label>`; }
  const failText = () => T('Nie udało się odczytać tekstu. Sprawdź połączenie z internetem (słownik języka).');

  /** Okno z odczytanym tekstem: można poprawić i skopiować. */
  function textDialog(img, first) {
    const b = openDialog(T('Kopiuj tekst z ekranu'), `${langSelect('tl')}<p class="hint" id="th"></p><textarea id="tt" rows="11" spellcheck="false" aria-label="${esc(T('Kopiuj tekst z ekranu'))}"></textarea>
      <div class="row end"><button type="button" class="btn" id="tc" disabled>${esc(T('Kopiuj'))}</button></div>`, 'wide');
    let turn = 0;
    const hint = () => { $('#th', b).textContent = LOCAL.includes(language()) ? '' : T('Słownik tego języka zostanie pobrany przy pierwszym użyciu.'); };
    async function go() {
      const my = ++turn; hint(); $('#tc', b).disabled = true; $('#tt', b).value = ''; $('#tt', b).placeholder = T('Czytam tekst…');
      try {
        const r = await read(img, language(), (p) => { if (my === turn) $('#tt', b).placeholder = T('Czytam tekst…') + ' ' + Math.round(p * 100) + '%'; });
        if (my !== turn || !b.isConnected) return;
        $('#tt', b).value = r.text; $('#tc', b).disabled = !r.text; $('#tt', b).placeholder = r.text ? '' : T('Nie znaleziono tekstu.');
        if (r.text && await copyText(r.text)) toast(T('Skopiowano do schowka.'));
      } catch (e) { if (my === turn && b.isConnected) $('#tt', b).placeholder = failText(); }
    }
    $('#tl', b).onchange = (e) => { store.set('ocrLang', e.target.value); go(); };
    $('#tt', b).oninput = () => { $('#tc', b).disabled = !$('#tt', b).value; };
    $('#tc', b).onclick = async () => { if (await copyText($('#tt', b).value)) toast(T('Skopiowano do schowka.')); };
    if (first) { $('#tt', b).value = first; $('#tc', b).disabled = false; hint(); } else go();
  }
  /** Odczyt w tle (skrót klawiszowy): zwraca tekst. */
  const quickRead = async (img) => (await read(img, language())).text;

  /* ---------- edytor ---------- */
  const icon = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const EX = {
    blur: icon('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>'),
    cover: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><rect x="3" y="7" width="18" height="10" rx="1.5"/></svg>',
    text: icon('<path d="M5 6V4h14v2M12 4v16M9 20h6"/>'), crop: icon('<path d="M6 2v16h16M2 6h16v16"/>'), undo: icon('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
  };
  function paint(x, W, o, scale) {
    x.save(); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = o.color; const w = 3.2 * scale;
    x.lineWidth = w;
    if (o.k === 'cover') { x.fillStyle = '#111'; x.fillRect(o.x, o.y, o.w, o.h); }
    else if (o.k === 'blur') {
      /* duże, uśrednione pola: pojedynczych znaków nie da się już odczytać */
      const bs = Math.max(14 * scale, Math.min(o.w, o.h) / 3), nx = Math.max(1, Math.round(o.w / bs)), ny = Math.max(1, Math.round(o.h / bs));
      let src = canvas(o.w, o.h); src.getContext('2d').drawImage(W, o.x, o.y, o.w, o.h, 0, 0, src.width, src.height);
      while (src.width > nx * 2 || src.height > ny * 2) { const n = canvas(Math.max(nx, src.width / 2), Math.max(ny, src.height / 2)); const nc = n.getContext('2d'); nc.imageSmoothingQuality = 'high'; nc.drawImage(src, 0, 0, n.width, n.height); src = n; }
      const s = canvas(nx, ny), sc = s.getContext('2d'); sc.imageSmoothingQuality = 'high'; sc.drawImage(src, 0, 0, nx, ny);
      x.imageSmoothingEnabled = false; x.drawImage(s, o.x, o.y, o.w, o.h);
    } else if (o.k === 'rect') x.strokeRect(o.x, o.y, o.w, o.h);
    else if (o.k === 'arrow') {
      const a = Math.atan2(o.y2 - o.y1, o.x2 - o.x1), L = Math.min(18 * scale, Math.hypot(o.x2 - o.x1, o.y2 - o.y1)), bx = o.x2 - L * 0.7 * Math.cos(a), by = o.y2 - L * 0.7 * Math.sin(a);
      x.lineWidth = w * 1.3; x.beginPath(); x.moveTo(o.x1, o.y1); x.lineTo(bx, by); x.stroke();
      x.beginPath(); x.moveTo(o.x2, o.y2); x.lineTo(o.x2 - L * Math.cos(a - 0.45), o.y2 - L * Math.sin(a - 0.45)); x.lineTo(o.x2 - L * Math.cos(a + 0.45), o.y2 - L * Math.sin(a + 0.45)); x.closePath(); x.fill();
    } else if (o.k === 'pen' || o.k === 'marker') {
      if (o.k === 'marker') { x.globalAlpha = 0.35; x.lineWidth = 16 * scale; }
      x.beginPath(); o.p.forEach((q, i) => (i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y))); if (o.p.length === 1) x.lineTo(o.p[0].x + 0.1, o.p[0].y); x.stroke();
    } else if (o.k === 'text') {
      x.font = `700 ${o.size}px "Segoe UI", system-ui, sans-serif`; x.textBaseline = 'top'; x.lineWidth = o.size / 6; x.strokeStyle = '#fff'; x.strokeText(o.t, o.x, o.y); x.fillText(o.t, o.x, o.y);
    }
    x.restore();
  }
  function edit(blob) {
    return fromBlob(blob).then((base) => {
      const ops = [], scale = Math.max(1, Math.min(3, base.width / 1280)), full = { x: 0, y: 0, w: base.width, h: base.height };
      let tool = store.get('shotTool', 'arrow'), color = store.get('shotColor', '#e5323b'), draft = null, done = false, savedAt = -1;
      const tools = [['arrow', ICO.arrow, 'Strzałka'], ['rect', ICO.rect, 'Prostokąt'], ['pen', ICO.pen, 'Pióro'], ['marker', ICO.marker, 'Zakreślacz'], ['text', EX.text, 'Tekst'], ['blur', EX.blur, 'Zamaż'], ['cover', EX.cover, 'Zakryj'], ['crop', EX.crop, 'Kadruj']];
      if (!tools.some((t) => t[0] === tool)) tool = 'arrow';
      const b = openDialog(T('Edytuj zrzut'), `<div class="shbar">${tools.map(([k, i, n]) => `<button type="button" class="ic" data-k="${k}" title="${esc(T(n))}" aria-label="${esc(T(n))}">${i}</button>`).join('')}<input type="color" id="shc" value="${color}" title="${esc(T('Kolor'))}" aria-label="${esc(T('Kolor'))}"><button type="button" class="ic" id="shu" title="${esc(T('Cofnij'))} (Ctrl+Z)" aria-label="${esc(T('Cofnij'))}">${EX.undo}</button><span class="shgap"></span><button type="button" class="btn off" id="shh" title="${esc(T('Zakrywa adresy e-mail, telefony i długie numery'))}">${esc(T('Ukryj dane'))}</button><button type="button" class="btn off" id="sht">${esc(T('Odczytaj tekst'))}</button></div>
        <div class="shwrap"><canvas id="shv"></canvas></div>
        <div class="row end"><button type="button" class="btn off" id="shx">${esc(T('Odrzuć'))}</button><button type="button" class="btn off" id="shs">${esc(T('Zapisz'))}</button><button type="button" class="btn" id="shk">${esc(T('Kopiuj'))}</button></div>`, 'wide shot');
      const v = $('#shv', b), wrap = $('.shwrap', b), view = () => { const c = ops.filter((o) => o.k === 'crop').pop(); return c || full; };
      const flat = canvas(base.width, base.height), fx = flat.getContext('2d', { willReadFrequently: true });
      function rebuild() { fx.drawImage(base, 0, 0); ops.forEach((o) => { if (o.k !== 'crop') paint(fx, flat, o, scale); }); show(); }
      function show() {
        const r = view(); if (v.width !== r.w || v.height !== r.h) { v.width = r.w; v.height = r.h; }
        const x = v.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(flat, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h); x.translate(-r.x, -r.y);
        if (draft) {
          if (draft.k === 'crop') { x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.rect(r.x, r.y, r.w, r.h); x.rect(draft.x, draft.y, draft.w, draft.h); x.fill('evenodd'); } else if (draft.w !== 0) paint(x, flat, draft, scale);
        }
        $('#shu', b).disabled = !ops.length;
      }
      const result = () => { const r = view(), c = canvas(r.w, r.h); c.getContext('2d').drawImage(flat, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h); return c; };
      const pick = (k) => { tool = k; store.set('shotTool', k); $$('[data-k]', b).forEach((x) => { x.classList.toggle('on', x.dataset.k === k); x.setAttribute('aria-pressed', x.dataset.k === k); }); v.style.cursor = k === 'text' ? 'text' : 'crosshair'; };
      const at = (e) => { const q = v.getBoundingClientRect(), r = view(); return { x: r.x + Math.max(0, Math.min(1, (e.clientX - q.left) / q.width)) * r.w, y: r.y + Math.max(0, Math.min(1, (e.clientY - q.top) / q.height)) * r.h }; };
      const add = (o) => { ops.push(o); if (o.k === 'crop') show(); else { paint(fx, flat, o, scale); show(); } };
      function typeText(p, e) {
        const old = $('.shin', b); if (old) { old.blur(); return; }
        const i = document.createElement('input'), q = wrap.getBoundingClientRect(), k = v.getBoundingClientRect().width / view().w, size = 24 * scale;
        i.className = 'shin'; i.maxLength = 200; i.setAttribute('aria-label', T('Tekst')); Object.assign(i.style, { left: e.clientX - q.left + wrap.scrollLeft + 'px', top: e.clientY - q.top + wrap.scrollTop + 'px', fontSize: Math.max(13, size * k) + 'px', color });
        let end = false; const fin = (ok) => { if (end) return; end = true; const t = i.value.trim(); i.remove(); if (ok && t) add({ k: 'text', t, x: p.x, y: p.y, size, color }); };
        i.onkeydown = (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') fin(true); if (ev.key === 'Escape') fin(false); }; i.onblur = () => fin(true);
        wrap.appendChild(i); setTimeout(() => i.focus(), 0);
      }
      v.onpointerdown = (e) => {
        if (e.button) return; const p = at(e); e.preventDefault();
        if (tool === 'text') { typeText(p, e); return; }
        v.setPointerCapture(e.pointerId); draft = tool === 'arrow' ? { k: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y, color } : tool === 'pen' || tool === 'marker' ? { k: tool, p: [p], color } : { k: tool, x: p.x, y: p.y, w: 0, h: 0, sx: p.x, sy: p.y, color };
      };
      v.onpointermove = (e) => {
        if (!draft) return; const p = at(e);
        if (draft.p) draft.p.push(p); else if (draft.k === 'arrow') { draft.x2 = p.x; draft.y2 = p.y; } else Object.assign(draft, { x: Math.round(Math.min(draft.sx, p.x)), y: Math.round(Math.min(draft.sy, p.y)), w: Math.round(Math.abs(p.x - draft.sx)), h: Math.round(Math.abs(p.y - draft.sy)) });
        show();
      };
      v.onpointerup = v.onpointercancel = (e) => {
        const o = draft; draft = null; if (!o) return;
        const ok = e.type === 'pointerup' && (o.p ? true : o.k === 'arrow' ? Math.hypot(o.x2 - o.x1, o.y2 - o.y1) > 5 * scale : o.w > 4 && o.h > 4);
        if (ok) add(o); else show();
      };
      const undo = () => { if (ops.length) { ops.pop(); rebuild(); } };
      const key = (e) => { if (!b.isConnected) { document.removeEventListener('keydown', key); return; } if ((e.ctrlKey || e.metaKey) && !e.altKey && e.target.tagName !== 'INPUT') { const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); undo(); } else if (k === 'c') { e.preventDefault(); $('#shk', b).click(); } else if (k === 's') { e.preventDefault(); $('#shs', b).click(); } } };
      document.addEventListener('keydown', key);
      $$('[data-k]', b).forEach((x) => { x.onclick = () => pick(x.dataset.k); });
      $('#shc', b).oninput = (e) => { color = e.target.value; store.set('shotColor', color); }; $('#shu', b).onclick = undo;
      const settle = () => { const i = $('.shin', b); if (i) i.blur(); };
      $('#shk', b).onclick = async () => { settle(); try { if (await copyBlob(await toBlob(result()))) { savedAt = ops.length; toast(T('Skopiowano do schowka.')); } } catch (e) { toast(T('Nie udało się zapisać pliku.')); } };
      $('#shs', b).onclick = async () => { settle(); if (await saveBlob(await toBlob(result()))) savedAt = ops.length; };
      $('#shx', b).onclick = () => { done = true; closeDialog(); };
      $('#sht', b).onclick = () => { settle(); const c = result(); if (savedAt !== ops.length) toBlob(c).then(saveBlob); done = true; closeDialog(); textDialog(c); };
      $('#shh', b).onclick = async (e) => {
        settle(); const btn = e.currentTarget, old = btn.textContent, r = view(), n0 = ops.length; btn.disabled = true; btn.textContent = T('Czytam tekst…');
        try {
          const { lines } = await read(result(), 'eng'); if (!b.isConnected) return; // tylko angielski słownik zna „@”
          const hits = C.sensitive(lines);
          if (ops.length !== n0) return; // obraz zmienił się w trakcie odczytu
          hits.forEach((q) => { const m = Math.max(2, q.h * 0.18); add({ k: 'cover', x: Math.max(0, r.x + q.x - m), y: Math.max(0, r.y + q.y - m), w: q.w + 2 * m, h: q.h + 2 * m }); });
          toast(hits.length ? T('Zakryte miejsca: {n}. Sprawdź obraz przed wysłaniem.', { n: hits.length }) : T('Nie znaleziono danych do ukrycia. Sprawdź obraz przed wysłaniem.'), 6000);
        } catch (er) { toast(failText(), 5000); } finally { btn.disabled = false; btn.textContent = old; }
      };
      /* zamknięcie krzyżykiem nie gubi zrzutu: zapisuje to, co widać (z zakrytymi danymi) */
      onDialogClose(() => { document.removeEventListener('keydown', key); if (!done && savedAt !== ops.length) toBlob(result()).then(saveBlob); });
      pick(tool); rebuild();
      return { ops, result };
    });
  }
  return { edit, textDialog, quickRead, fromBlob };
};
