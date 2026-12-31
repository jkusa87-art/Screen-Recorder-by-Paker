/* Nagrywanie ekranu by Paker — interfejs (komputer: Electron, Android: WebView, przeglądarka)
   GPL-3.0, (C) 2026 PakerSoft (pakersoft.com) */
(function () {
  'use strict';
  const C = window.PakerRec, I = window.PakerI18n;
  const A = window.PakerAndroid || null, D = window.paker || null;
  const android = !!A, desktop = !!D, web = !android && !desktop;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('paker-rec-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('paker-rec-' + k, JSON.stringify(v)); } catch (e) { /* brak miejsca */ } },
  };
  const VERSION = (D && D.version && D.version()) || (A && A.version && A.version()) || '1.0.0';
  const REPO = 'jkusa87-art/Screen-Recorder-by-Paker';
  const SITE = 'https://pakersoft.com/';
  const AHOST = 'https://appassets.androidplatform.net';
  const PLATFORM = D && D.platform ? D.platform() : '';
  if (android) document.documentElement.classList.add('and');
  if (web) document.documentElement.classList.add('web');
  const canDisplay = desktop || !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
  const canMedia = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && !android;

  /* ====================== język ====================== */
  const sysLangs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
  const LANG = I.pick((function () { try { return localStorage.getItem('paker-lang') || ''; } catch (e) { return ''; } })(), sysLangs);
  const T = I.translator(LANG);
  const NAME = I.APP_NAMES[LANG] || I.APP_NAMES.en;
  document.documentElement.lang = LANG;
  document.title = NAME;
  if (A && A.setLang) A.setLang(LANG);
  if (D && D.setLang) D.setLang(LANG);
  const dateFmt = (t) => { try { return new Date(t).toLocaleString(LANG, { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { return ''; } };

  /* ====================== ikony ====================== */
  const sv = (p, f) => `<svg viewBox="0 0 24 24" aria-hidden="true"${f ? ' fill="currentColor"' : ' fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"'}>${p}</svg>`;
  const ICO = {
    screen: sv('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
    window: sv('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 8h18M6 6h.01M9 6h.01"/>'),
    region: sv('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><rect x="8" y="8" width="8" height="8" rx="1" stroke-dasharray="2 2"/>'),
    cam: sv('<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>'),
    mic: sv('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
    micoff: sv('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16"/>'),
    speaker: sv('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
    rec: sv('<circle cx="12" cy="12" r="7"/>', true),
    stop: sv('<rect x="6" y="6" width="12" height="12" rx="2"/>', true),
    pause: sv('<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>', true),
    play: sv('<path d="M7 4l13 8-13 8z"/>', true),
    shot: sv('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><circle cx="12" cy="12" r="3"/>'),
    ocr: sv('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M8 9V8h8v1M12 8v8M10.5 16h3"/>'),
    help: sv('<circle cx="12" cy="12" r="9"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.5.8c0 1.9-2.8 2.3-2.8 4M12 17h.01"/>'),
    lib: sv('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>'),
    clock: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    folder: sv('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
    keys: sv('<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>'),
    x: sv('<path d="M6 6l12 12M18 6L6 18"/>'),
    pen: sv('<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>'),
    marker: sv('<path d="M9 15l-4 5h6l2-3"/><path d="M9 15l8-11 4 3-8 11z"/>'),
    arrow: sv('<path d="M5 19L19 5M10 5h9v9"/>'),
    rect: sv('<rect x="4" y="6" width="16" height="12" rx="1"/>'),
    ellipse: sv('<ellipse cx="12" cy="12" rx="9" ry="6.5"/>'),
    erase: sv('<path d="M8 20h12"/><path d="M4 15l9-9 6 6-7 7H8z"/>'),
    draw: sv('<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M4 20c3 0 4-2 7-2"/>'),
    expand: sv('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    cut: sv('<circle cx="6" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M8.5 7.5L20 18M8.5 16.5L20 6"/>'),
    gif: sv('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 10H8v4h2v-2M13 10v4M16 14v-4h2M16 12h1.5"/>'),
    trash: sv('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
    rename: sv('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
    share: sv('<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>'),
    open: sv('<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
    audio: sv('<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
    gear: sv('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'),
  };

  /* ====================== ustawienia ====================== */
  const DEF = {
    mode: 'screen', sys: true, mic: false, micId: '', micVol: 100, sysVol: 100, noise: true,
    cam: false, camId: '', camShape: 'circle', camSize: 24, camPos: 'br',
    res: 0, fps: 30, q: 3, fmt: 'mp4', countdown: 3, autoStop: 0, cursor: false, protect: true, small: true,
    aAudio: 'mic', tab: 'audio',
  };
  const S = Object.assign({}, DEF, store.get('set', {}));
  if (android && !['screen'].includes(S.mode)) S.mode = 'screen';
  /* przeglądarka w telefonie nie nagrywa ekranu – zostaje kamerka i dźwięk */
  if (!android && !canDisplay) { if (!['camera', 'audio'].includes(S.mode)) S.mode = 'camera'; S.sys = false; if (!store.get('set', null)) S.mic = true; document.documentElement.classList.add('phoneweb'); }
  const save = () => store.set('set', S);

  /* ====================== stan ====================== */
  let disp = null;        // strumień ekranu/okna
  let dispInfo = null;    // { id, name, kind, display, crop }
  let micStream = null, camStream = null;
  let rec = null;         // bieżące nagranie
  let state = 'idle';     // idle | count | rec | pause | save
  let items = [];         // nagrania w folderze
  let libOpen = false;
  let webDir = null;      // folder wybrany w przeglądarce (File System Access)
  const webItems = [];    // nagrania z tej sesji (przeglądarka bez folderu)
  let sched = store.get('sched', null);
  let tool = { on: false, tool: 'pen', color: '#ff3b30' };

  /* ====================== szkielet ====================== */
  const MODES = android ? [['screen', 'screen', 'Ekran']]
    : [['screen', 'screen', 'Ekran'], ['window', 'window', 'Okno'], ['region', 'region', 'Obszar'], ['camera', 'cam', 'Kamerka'], ['audio', 'audio', 'Tylko dźwięk']].filter((m) => canDisplay || m[0] === 'camera' || m[0] === 'audio');
  const tb = (id, ico, key) => `<button type="button" class="ic" id="${id}" data-t="${esc(key)}">${ICO[ico]}</button>`;
  /* Windows i Linux: własny pasek tytułowy, systemowe są tylko przyciski okna po prawej */
  const ownTitle = !!(desktop && D.titleBar && D.platform() !== 'darwin');
  $('#app').innerHTML = `
  ${ownTitle ? '<div id="wintitle"><img src="icon.png" alt=""><span></span></div>' : ''}
  <header>
    <button id="about" class="brand" type="button"><img class="anim" src="icon-anim.webp" alt=""><span id="appname"></span></button>
    <nav id="tools">
      ${android ? '' : tb('bLib', 'lib', 'Nagrania')}${android ? '' : tb('bShot', 'shot', 'Zrzut ekranu')}${android ? '' : tb('bText', 'ocr', 'Kopiuj tekst z ekranu')}${android ? '' : tb('bSched', 'clock', 'Nagrywanie z harmonogramu')}
      ${desktop ? tb('bFolder', 'folder', 'Otwórz folder z nagraniami') : ''}${android ? '' : tb('bKeys', 'keys', 'Skróty klawiszowe')}
    </nav>
    <button type="button" class="ic" id="howTo">${ICO.help}<span>${esc(T('Jak to działa'))}</span></button>
  </header>
  <div id="update" hidden></div>
  <main id="main">
    <section id="left">
      <div class="modes seg">${MODES.map(([m, ic, k]) => `<button type="button" data-m="${m}">${ICO[ic]}<span>${esc(T(k))}</span></button>`).join('')}</div>
      <div id="pv">
        <video id="pvv" muted playsinline autoplay></video>
        <video id="pvc" muted playsinline autoplay hidden></video>
        <div id="pvEmpty"></div>
        <div id="pvSrc" hidden></div>
        <div id="count" hidden></div>
      </div>
      <div class="recrow">
        <button type="button" id="bRec" class="recbtn">${ICO.rec}<span></span></button>
        <button type="button" id="bPause" class="ic big" hidden>${ICO.pause}</button>
        <div id="timer">00:00</div>
        <div id="meters"></div>
        ${android ? `<button type="button" id="bLib" class="btn off">${ICO.lib}<span>${esc(T('Nagrania'))}</span></button>` : ''}
      </div>
      <div id="lib"></div>
    </section>
    <aside id="right">
      <div class="seg tabs" id="tabs"></div>
      <div id="panel"></div>
    </aside>
  </main>
  <div id="recbar" hidden></div>
  <footer id="status"></footer>
  <div id="menu" hidden></div>
  <div id="dlg" hidden></div>
  <div id="toast" hidden></div>
  <div id="splash" hidden></div>`;
  $('#howTo').title = T('Jak to działa');
  { /* telefon: w nagłówku nie ma miejsca, więc przycisk stoi w rogu podglądu */
    const mq = matchMedia('(max-width: 700px), (max-height: 480px)'), put = () => { if (mq.matches) $('#pv').append($('#howTo')); else $('header').append($('#howTo')); };
    put(); mq.addEventListener('change', put);
  }
  $('#appname').textContent = NAME;
  $('#about').title = T('O programie');
  $$('#tools [data-t]').forEach((b) => { b.title = T(b.dataset.t); b.setAttribute('aria-label', b.title); });
  const pvv = $('#pvv'), pvc = $('#pvc');

  /* ====================== drobne okna ====================== */
  let toastTm = 0;
  function toast(msg, ms) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTm); toastTm = setTimeout(() => { t.hidden = true; }, ms || 2800); }
  let dlgClose = null;
  function openDialog(title, html, cls) {
    const d = $('#dlg');
    if (!d.hidden) closeDialog();
    d.innerHTML = `<div class="box ${cls || ''}" role="dialog" aria-label="${esc(title)}"><div class="dh"><b>${esc(title)}</b><button type="button" class="ic x" title="${esc(T('Zamknij'))}">${ICO.x}</button></div><div class="db">${html}</div></div>`;
    d.hidden = false;
    d.querySelector('.x').onclick = closeDialog;
    d.onmousedown = (e) => { if (e.target === d) closeDialog(); };
    return d.querySelector('.box');
  }
  function closeDialog() { const d = $('#dlg'); if (d.hidden) return; $$('video', d).forEach((v) => { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) { /* ignoruj */ } }); d.hidden = true; d.innerHTML = ''; const f = dlgClose; dlgClose = null; if (f) f(); }
  function ask(title, text, buttons) {
    return new Promise((res) => {
      const b = openDialog(title, `<p class="q">${esc(text)}</p><div class="row end">${buttons.map((x, i) => `<button type="button" class="btn${i ? ' off' : ''}" data-i="${i}">${esc(x)}</button>`).join('')}</div>`);
      let done = false;
      dlgClose = () => { if (!done) { done = true; res(-1); } };
      b.querySelectorAll('[data-i]').forEach((x) => { x.onclick = () => { done = true; closeDialog(); res(+x.dataset.i); }; });
    });
  }
  function prompt2(title, label, value) {
    return new Promise((res) => {
      const b = openDialog(title, `<label class="fld">${esc(label)}<input id="pIn" type="text" value="${esc(value)}"></label><div class="row end"><button type="button" class="btn" id="pOk">${esc(T('OK'))}</button><button type="button" class="btn off" id="pNo">${esc(T('Anuluj'))}</button></div>`);
      let done = false; const inp = $('#pIn', b);
      dlgClose = () => { if (!done) { done = true; res(null); } };
      const ok = () => { done = true; const v = inp.value.trim(); closeDialog(); res(v || null); };
      $('#pOk', b).onclick = ok; $('#pNo', b).onclick = closeDialog;
      inp.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
      inp.focus(); const dot = inp.value.lastIndexOf('.'); inp.setSelectionRange(0, dot > 0 ? dot : inp.value.length);
    });
  }
  function openUrl(u) { if (D) D.openUrl(u); else if (A) A.openUrl(u); else window.open(u, '_blank', 'noopener'); }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ====================== zegar w tle (nie zwalnia w ukrytej karcie) ====================== */
  function ticker(ms, fn) {
    let w = null;
    try {
      const src = 'let t=0;onmessage=e=>{clearInterval(t);if(e.data>0)t=setInterval(()=>postMessage(0),e.data)}';
      w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.onmessage = fn; w.postMessage(ms);
      return () => { w.postMessage(0); w.terminate(); };
    } catch (e) { const t = setInterval(fn, ms); return () => clearInterval(t); }
  }

  /* ====================== źródła ====================== */
  function stopStream(s) { if (s) s.getTracks().forEach((t) => { try { t.stop(); } catch (e) { /* ignoruj */ } }); }
  function dropDisplay() { stopStream(disp); disp = null; dispInfo = null; showPreview(); }

  async function pickSourceDesktop(kind) {
    const list = await D.sources();
    const screens = list.filter((s) => s.kind === 'screen'), wins = list.filter((s) => s.kind === 'window');
    if (kind === 'screen' && screens.length === 1) return screens[0];
    if (kind === 'region') {
      if (screens.length === 1) return screens[0];
    }
    const arr = kind === 'window' ? wins : screens;
    if (!arr.length) { toast(T('Nie znaleziono okien do nagrania.')); return null; }
    return new Promise((res) => {
      const title = kind === 'window' ? T('Wybierz okno') : T('Wybierz ekran');
      const b = openDialog(title, `<div class="wins">${arr.map((s, i) => `<button type="button" class="win" data-i="${i}">${s.thumb ? `<img src="${s.thumb}" alt="">` : `<span class="noth">${ICO.window}</span>`}<span>${s.icon ? `<img class="wi" src="${s.icon}" alt="">` : ''}${esc(s.kind === 'screen' ? T('Ekran {n}', { n: i + 1 }) + (s.display && s.display.primary ? ' · ' + T('główny') : '') : s.name)}</span></button>`).join('')}</div>`, 'wide');
      let done = false;
      dlgClose = () => { if (!done) { done = true; res(null); } };
      $$('.win', b).forEach((x) => { x.onclick = () => { done = true; closeDialog(); res(arr[+x.dataset.i]); }; });
    });
  }

  /** Pobiera obraz ekranu/okna według trybu. Zwraca true, gdy się udało. */
  async function acquireDisplay(mode) {
    dropDisplay();
    const fps = +S.fps || 30;
    try {
      if (desktop) {
        const kind = mode === 'window' ? 'window' : 'screen';
        const src = await pickSourceDesktop(mode);
        if (!src) return false;
        let crop = null;
        if (mode === 'region') {
          const r = await D.selectRegion(src.display ? src.display.id : '');
          if (!r) return false;
          crop = r;
        }
        await D.choose(src.id, S.sys && PLATFORM !== 'linux');
        const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: fps, max: fps } }, audio: S.sys && PLATFORM !== 'linux' });
        disp = s; dispInfo = { id: src.id, name: src.kind === 'screen' ? T('Cały ekran') : src.name, kind, display: src.display, crop };
      } else {
        const opt = { video: { frameRate: { ideal: fps, max: fps }, displaySurface: mode === 'window' ? 'window' : 'monitor' }, audio: S.sys ? { suppressLocalAudioPlayback: false } : false, selfBrowserSurface: 'exclude', systemAudio: 'include', surfaceSwitching: 'include', monitorTypeSurfaces: 'include' };
        const s = await navigator.mediaDevices.getDisplayMedia(opt);
        disp = s;
        const tr = s.getVideoTracks()[0], st = tr.getSettings ? tr.getSettings() : {};
        dispInfo = { id: '', name: tr.label || T('Ekran'), kind: st.displaySurface || 'monitor', display: null, crop: null };
        if (mode === 'region') {
          await waitVideo(pvBind(s));
          const r = await regionFromPreview(s);
          if (!r) { dropDisplay(); return false; }
          dispInfo.crop = r;
        }
      }
      const vt = disp.getVideoTracks()[0];
      if (vt) vt.addEventListener('ended', () => { if (state === 'rec' || state === 'pause') stopRec(); else dropDisplay(); });
      if (S.sys && !disp.getAudioTracks().length && !desktop) toast(T('Bez dźwięku systemu: w oknie udostępniania zaznacz „Udostępnij dźwięk”.'), 5000);
      showPreview();
      return true;
    } catch (e) {
      if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') toast(T('Nie udało się rozpocząć przechwytywania ekranu.'));
      dropDisplay();
      return false;
    }
  }
  function pvBind(s) { pvv.srcObject = s; pvv.play().catch(() => {}); return pvv; }
  function waitVideo(v) { return new Promise((r) => { if (v.videoWidth) return r(); const f = () => { v.removeEventListener('loadedmetadata', f); r(); }; v.addEventListener('loadedmetadata', f); setTimeout(r, 3000); }); }

  /* zaznaczanie obszaru na nieruchomej klatce (przeglądarka) */
  function regionFromPreview(s) {
    return new Promise((res) => {
      const v = pvv, W = v.videoWidth, H = v.videoHeight;
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(v, 0, 0);
      const b = openDialog(T('Zaznacz obszar'), `<p class="hint">${esc(T('Zaznacz obszar myszą.'))}</p><div class="regwrap"><img id="rgImg" src="${c.toDataURL('image/jpeg', 0.8)}" alt=""><div id="rgSel" hidden></div></div><div class="row end"><button type="button" class="btn" id="rgOk" disabled>${esc(T('OK'))}</button><button type="button" class="btn off" id="rgNo">${esc(T('Anuluj'))}</button></div>`, 'wide');
      const img = $('#rgImg', b), sel = $('#rgSel', b); let a = null, r = null, done = false;
      dlgClose = () => { if (!done) { done = true; res(null); } };
      const pt = (e) => { const k = img.getBoundingClientRect(); return { x: Math.max(0, Math.min(k.width, e.clientX - k.left)), y: Math.max(0, Math.min(k.height, e.clientY - k.top)), k }; };
      img.onpointerdown = (e) => { e.preventDefault(); a = pt(e); img.setPointerCapture(e.pointerId); };
      img.onpointermove = (e) => {
        if (!a) return; const p = pt(e);
        r = { x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), w: Math.abs(p.x - a.x), h: Math.abs(p.y - a.y), kw: p.k.width, kh: p.k.height };
        Object.assign(sel.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); sel.hidden = false;
        $('#rgOk', b).disabled = r.w < 8 || r.h < 8;
      };
      img.onpointerup = () => { a = null; };
      $('#rgNo', b).onclick = closeDialog;
      $('#rgOk', b).onclick = () => { done = true; closeDialog(); res(C.scaleRect(r, r.kw, r.kh, W, H)); };
    });
  }

  async function acquireMic() {
    stopStream(micStream); micStream = null;
    if (!S.mic || !canMedia) return;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: S.micId ? { exact: S.micId } : undefined, noiseSuppression: !!S.noise, echoCancellation: !!S.noise, autoGainControl: !!S.noise } });
    } catch (e) {
      try { micStream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e2) { micStream = null; S.mic = false; save(); toast(T('Brak dostępu do mikrofonu.')); }
    }
    monitor();
  }
  async function acquireCam() {
    stopStream(camStream); camStream = null;
    if (!(S.cam || S.mode === 'camera') || !canMedia) { showPreview(); return; }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: S.camId ? { exact: S.camId } : undefined, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
    } catch (e) {
      try { camStream = await navigator.mediaDevices.getUserMedia({ video: true }); } catch (e2) { camStream = null; S.cam = false; save(); toast(T('Brak dostępu do kamerki.')); }
    }
    showPreview();
  }
  async function devices(kind) {
    try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === kind); } catch (e) { return []; }
  }

  /* ====================== podgląd ====================== */
  function showPreview() {
    const e = $('#pvEmpty'), src = $('#pvSrc');
    const camOnly = S.mode === 'camera', audioOnly = S.mode === 'audio';
    let main = camOnly ? camStream : audioOnly ? null : disp;
    if (pvv.srcObject !== main) { pvv.srcObject = main || null; if (main) pvv.play().catch(() => {}); }
    pvv.hidden = !main;
    const camSmall = !camOnly && !audioOnly && S.cam && camStream;
    if (pvc.srcObject !== (camSmall ? camStream : null)) { pvc.srcObject = camSmall ? camStream : null; if (camSmall) pvc.play().catch(() => {}); }
    pvc.hidden = !camSmall; pvc.className = 'c-' + S.camPos + ' s-' + S.camShape;
    pvc.style.setProperty('--cs', S.camSize + '%');
    src.hidden = !disp || camOnly || audioOnly;
    if (disp && dispInfo) src.innerHTML = `<span>${esc(dispInfo.name)}${dispInfo.crop ? ` · ${dispInfo.crop.w}×${dispInfo.crop.h}` : ''}</span><button type="button" class="chip" id="srcChange">${esc(T('Zmień'))}</button>`;
    if ($('#srcChange')) $('#srcChange').onclick = () => acquireDisplay(S.mode);
    pvv.classList.toggle('crop', !!(dispInfo && dispInfo.crop));
    e.hidden = !!main;
    if (!main) {
      const msg = android ? T('Nagraj ekran telefonu z dźwiękiem i mikrofonem.')
        : audioOnly ? T('Nagrywanie samego dźwięku: mikrofon i/lub dźwięk systemu.')
          : camOnly ? T('Włącz kamerkę, aby zobaczyć podgląd.')
            : !canDisplay ? T('Ta przeglądarka nie pozwala nagrywać ekranu. Pobierz program na komputer albo telefon.')
              : T('Wybierz, co chcesz nagrać, i kliknij Nagrywaj.');
      e.innerHTML = `<div class="welcome"><img class="anim big" src="icon-anim.webp" alt=""><h1>${esc(NAME)}</h1><p>${esc(msg)}</p>
        ${!android && !audioOnly && (camOnly ? canMedia : canDisplay) ? `<div class="row center"><button type="button" class="btn off" id="pvPick">${camOnly ? ICO.cam : ICO[S.mode === 'window' ? 'window' : S.mode === 'region' ? 'region' : 'screen'] }<span>${esc(camOnly ? T('Włącz kamerkę') : S.mode === 'window' ? T('Wybierz okno') : S.mode === 'region' ? T('Zaznacz obszar') : T('Wybierz ekran'))}</span></button></div>` : ''}</div>`;
      if ($('#pvPick')) $('#pvPick').onclick = () => (camOnly ? acquireCam() : acquireDisplay(S.mode));
    }
  }

  /* ====================== mierniki dźwięku ====================== */
  let actx = null, meterStop = null;
  const meterNodes = {};
  function ac() { if (!actx) { const AC = window.AudioContext || window.webkitAudioContext; actx = new AC(); } if (actx.state === 'suspended') actx.resume().catch(() => {}); return actx; }
  function analyser(stream) {
    if (!stream || !stream.getAudioTracks().length) return null;
    const a = ac(), src = a.createMediaStreamSource(new MediaStream(stream.getAudioTracks())), an = a.createAnalyser(); an.fftSize = 512;
    src.connect(an); return { src, an, buf: new Float32Array(an.fftSize) };
  }
  function level(m) { if (!m) return 0; m.an.getFloatTimeDomainData(m.buf); let p = 0; for (const v of m.buf) p = Math.max(p, Math.abs(v)); return Math.min(1, p * 1.4); }
  function monitor() {
    for (const k of Object.keys(meterNodes)) { try { meterNodes[k].src.disconnect(); } catch (e) { /* ignoruj */ } delete meterNodes[k]; }
    if (rec && rec.meters) { Object.assign(meterNodes, rec.meters); }
    else {
      if (micStream && S.mic) meterNodes.mic = analyser(micStream);
      if (disp && S.sys && disp.getAudioTracks().length) meterNodes.sys = analyser(disp);
    }
    renderMeters();
    if (meterStop) meterStop();
    if (!Object.keys(meterNodes).length) { meterStop = null; return; }
    let raf = 0; const loop = () => {
      for (const k of Object.keys(meterNodes)) { const el = $(`#mt-${k} i`); if (el) el.style.width = Math.round(level(meterNodes[k]) * 100) + '%'; }
      raf = requestAnimationFrame(loop);
    };
    loop(); meterStop = () => cancelAnimationFrame(raf);
  }
  function renderMeters() {
    const m = $('#meters');
    m.innerHTML = Object.keys(meterNodes).filter((k) => meterNodes[k]).map((k) => `<div class="meter" id="mt-${k}" title="${esc(k === 'mic' ? T('Mikrofon') : T('Dźwięk systemu'))}">${k === 'mic' ? ICO.mic : ICO.speaker}<b><i></i></b></div>`).join('');
  }

  /* ====================== nagrywanie (komputer i przeglądarka) ====================== */
  function compose(opts) {
    /* łączy ekran (z kadrowaniem i zmianą rozmiaru) i kamerkę w jeden obraz */
    const { screen, camera, crop, maxH, fps } = opts;
    const sv2 = document.createElement('video'); sv2.muted = true; sv2.playsInline = true;
    const cv2 = document.createElement('video'); cv2.muted = true; cv2.playsInline = true;
    if (screen) { sv2.srcObject = screen; sv2.play().catch(() => {}); }
    if (camera) { cv2.srcObject = camera; cv2.play().catch(() => {}); }
    const base = screen ? screen.getVideoTracks()[0].getSettings() : camera.getVideoTracks()[0].getSettings();
    let srcW = crop ? crop.w : (base.width || 1920), srcH = crop ? crop.h : (base.height || 1080);
    const sz = C.fitSize(srcW, srcH, maxH);
    const c = document.createElement('canvas'); c.width = sz.w; c.height = sz.h;
    const x = c.getContext('2d', { alpha: false });
    const draw = () => {
      if (screen && sv2.videoWidth) {
        if (crop) x.drawImage(sv2, crop.x, crop.y, crop.w, crop.h, 0, 0, c.width, c.height);
        else x.drawImage(sv2, 0, 0, c.width, c.height);
      } else if (!screen && camera && cv2.videoWidth) {
        const k = Math.max(c.width / cv2.videoWidth, c.height / cv2.videoHeight), w = cv2.videoWidth * k, h = cv2.videoHeight * k;
        x.drawImage(cv2, (c.width - w) / 2, (c.height - h) / 2, w, h);
      }
      if (screen && camera && cv2.videoWidth) {
        const r = C.camRect(c.width, c.height, S.camPos, S.camSize, S.camShape, cv2.videoWidth / cv2.videoHeight);
        x.save(); x.beginPath();
        if (S.camShape === 'circle') x.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, 0, Math.PI * 2);
        else if (x.roundRect) x.roundRect(r.x, r.y, r.w, r.h, Math.round(r.h * 0.08)); else x.rect(r.x, r.y, r.w, r.h);
        x.clip();
        const k = Math.max(r.w / cv2.videoWidth, r.h / cv2.videoHeight), w = cv2.videoWidth * k, h = cv2.videoHeight * k;
        x.translate(r.x + r.w / 2, 0); x.scale(-1, 1);
        x.drawImage(cv2, -w / 2, r.y + (r.h - h) / 2, w, h);
        x.restore();
        x.lineWidth = Math.max(2, Math.round(r.h * 0.02)); x.strokeStyle = 'rgba(255,255,255,.9)'; x.beginPath();
        if (S.camShape === 'circle') x.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, 0, Math.PI * 2); else if (x.roundRect) x.roundRect(r.x, r.y, r.w, r.h, Math.round(r.h * 0.08)); else x.rect(r.x, r.y, r.w, r.h);
        x.stroke();
      }
    };
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    const stopTick = ticker(Math.round(1000 / fps), draw);
    const out = c.captureStream(fps);
    return { stream: out, w: c.width, h: c.height, stop() { stopTick(); stopStream(out); sv2.srcObject = null; cv2.srcObject = null; } };
  }

  function mixAudio(sources) {
    /* sources: [{ stream, gain, key }] -> jedna ścieżka dźwięku */
    const live = sources.filter((s) => s.stream && s.stream.getAudioTracks().length);
    if (!live.length) return null;
    const a = ac(), dst = a.createMediaStreamDestination(), gains = {}, meters = {};
    for (const s of live) {
      const src = a.createMediaStreamSource(new MediaStream(s.stream.getAudioTracks()));
      const g = a.createGain(); g.gain.value = (s.gain == null ? 100 : s.gain) / 100;
      const an = a.createAnalyser(); an.fftSize = 512;
      src.connect(g); g.connect(dst); g.connect(an);
      gains[s.key] = g; meters[s.key] = { src, an, buf: new Float32Array(512) };
    }
    return { track: dst.stream.getAudioTracks()[0], gains, meters, stop() { for (const m of Object.values(meters)) { try { m.src.disconnect(); } catch (e) { /* ignoruj */ } } stopStream(dst.stream); } };
  }

  /* zapis: komputer -> na dysk kawałkami; przeglądarka -> w pamięci, potem pobranie albo wybrany folder */
  async function makeWriter(name, isWebm) {
    if (desktop) {
      const id = await D.recOpen(name);
      let q = Promise.resolve(), bytes = 0, err = false;
      return {
        write(b) { q = q.then(async () => { const n = await D.recWrite(id, await b.arrayBuffer()); if (n < 0) err = true; else bytes = n; }); },
        get bytes() { return bytes; }, get failed() { return err; },
        async finish(ms) { await q; return D.recClose(id, ms, isWebm); },
      };
    }
    const parts = []; let bytes = 0;
    return {
      write(b) { parts.push(b); bytes += b.size; },
      get bytes() { return bytes; }, failed: false,
      async finish(ms) {
        let blob = new Blob(parts, { type: parts[0] ? parts[0].type : '' });
        if (isWebm) { try { const head = new Uint8Array(await blob.slice(0, 65536).arrayBuffer()); const f = C.fixWebm(head, ms); if (f) blob = new Blob([f, blob.slice(head.length)], { type: blob.type }); } catch (e) { /* zostaje bez czasu */ } }
        return saveBlobWeb(name, blob);
      },
    };
  }
  async function saveBlobWeb(name, blob) {
    const it = { name, size: blob.size, mtime: Date.now(), blob, url: URL.createObjectURL(blob) };
    if (webDir) {
      try {
        if ((await webDir.queryPermission({ mode: 'readwrite' })) !== 'granted') await webDir.requestPermission({ mode: 'readwrite' });
        const fh = await webDir.getFileHandle(name, { create: true }); const w = await fh.createWritable(); await w.write(blob); await w.close();
        it.handle = fh;
      } catch (e) { download(it.url, name); }
    } else download(it.url, name);
    webItems.unshift(it);
    return it;
  }
  function download(url, name) { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

  async function startRec(opt) {
    opt = opt || {};
    if (state !== 'idle') return;
    if (android) return startAndroid();
    const mode = S.mode;
    if (mode !== 'audio' && mode !== 'camera' && !canDisplay) { toast(T('Ta przeglądarka nie pozwala nagrywać ekranu. Pobierz program na komputer albo telefon.')); return; }
    try { if (!actx) ac(); } catch (e) { /* bez dźwięku */ }
    if ((mode === 'screen' || mode === 'window' || mode === 'region') && !disp) { if (!(await acquireDisplay(mode))) return; }
    if (S.mic && !micStream) await acquireMic();
    if ((S.cam && mode !== 'audio') || mode === 'camera') { if (!camStream) await acquireCam(); }
    if (mode === 'camera' && !camStream) return;
    const audioOnly = mode === 'audio';
    if (audioOnly && !S.mic && !S.sys) { toast(T('Włącz mikrofon albo dźwięk systemu.')); return; }
    let sysStream = null;
    if (audioOnly && S.sys) {
      try {
        if (desktop) { const list = await D.sources(); const s = list.find((x) => x.kind === 'screen'); await D.choose(s ? s.id : '', true); }
        sysStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true, systemAudio: 'include' });
        sysStream.getVideoTracks().forEach((t) => t.stop());
        if (!sysStream.getAudioTracks().length) toast(T('Bez dźwięku systemu: w oknie udostępniania zaznacz „Udostępnij dźwięk”.'), 5000);
      } catch (e) { sysStream = null; }
      if (!sysStream && !S.mic) return;
    }
    /* obraz */
    let video = null, comp = null;
    const useCam = S.cam && camStream && mode !== 'camera' && mode !== 'audio';
    if (mode === 'camera') comp = compose({ camera: camStream, maxH: +S.res || 0, fps: +S.fps || 30 });
    else if (!audioOnly) {
      const st = disp.getVideoTracks()[0].getSettings();
      const need = useCam || (dispInfo && dispInfo.crop) || (+S.res && st.height > +S.res);
      if (need) {
        let crop = dispInfo && dispInfo.crop;
        if (crop && desktop && dispInfo.display) crop = C.scaleRect(crop, crop.dw || dispInfo.display.w, crop.dh || dispInfo.display.h, st.width, st.height);
        comp = compose({ screen: disp, camera: useCam ? camStream : null, crop, maxH: +S.res || 0, fps: +S.fps || 30 });
      }
    }
    if (comp) video = comp.stream.getVideoTracks()[0];
    else if (!audioOnly) video = disp.getVideoTracks()[0];
    /* dźwięk */
    const mix = mixAudio([
      { key: 'sys', stream: audioOnly ? sysStream : (S.sys ? disp : null), gain: S.sysVol },
      { key: 'mic', stream: S.mic ? micStream : null, gain: S.micVol },
    ]);
    const tracks = [video, mix && mix.track].filter(Boolean);
    if (!tracks.length) { toast(T('Nie ma czego nagrywać.')); return; }
    const vs = video ? video.getSettings() : {};
    const W = comp ? comp.w : vs.width || 1920, H = comp ? comp.h : vs.height || 1080;
    const pm = C.pickMime((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m), S.fmt, audioOnly || !video);
    const name = C.fileName(audioOnly ? T('Dźwięk') : T('Nagranie'), pm.ext);
    let mr;
    try {
      mr = new MediaRecorder(new MediaStream(tracks), Object.assign({ audioBitsPerSecond: 160000 }, pm.mime ? { mimeType: pm.mime } : {}, video ? { videoBitsPerSecond: C.bitrate(W, H, +S.fps || 30, S.q) } : {}));
    } catch (e) { toast(T('Nie udało się uruchomić nagrywania.')); if (comp) comp.stop(); if (mix) mix.stop(); stopStream(sysStream); return; }
    rec = { mr, comp, mix, sysStream, name, webm: /webm/.test(pm.mime || 'webm'), elapsed: 0, since: 0, writer: null, stopAt: opt.stopAfter || (+S.autoStop ? +S.autoStop * 60000 : 0), meters: mix ? mix.meters : null, drawable: desktop && dispInfo && dispInfo.kind === 'screen' && mode !== 'audio' && mode !== 'camera' };
    rec.writer = await makeWriter(name, rec.webm);
    mr.ondataavailable = (e) => { if (e.data && e.data.size) rec && rec.writer.write(e.data); };
    /* odliczanie */
    setState('count');
    bigNow = false; html.classList.toggle('compact', small());
    if (small()) D.compact(true, 380, BAR_H);
    if (desktop && rec.drawable && dispInfo.display) D.overlayOpen(dispInfo.display.id, !!S.cursor);
    const n = opt.noCount ? 0 : +S.countdown || 0;
    for (let i = n; i > 0; i--) { if (state !== 'count') return; showCount(i); await sleep(1000); }
    showCount(0);
    if (state !== 'count' || !rec) return;
    mr.start(1000);
    rec.since = performance.now();
    setState('rec');
    monitor();
  }
  function showCount(n) {
    const c = $('#count'); c.hidden = !n; c.textContent = n || '';
    const b = $('#rbCount'); if (b) { b.hidden = !n; b.textContent = n || ''; }
  }
  function elapsed() { if (!rec) return 0; return rec.elapsed + (state === 'rec' ? performance.now() - rec.since : 0); }
  function pauseRec() {
    if (android) { if (state === 'rec') A.pause(); else if (state === 'pause') A.resume(); return; }
    if (!rec) return;
    if (state === 'rec') { rec.mr.pause(); rec.elapsed += performance.now() - rec.since; setState('pause'); }
    else if (state === 'pause') { rec.mr.resume(); rec.since = performance.now(); setState('rec'); }
  }
  async function stopRec() {
    if (android) { if (state !== 'idle') A.stop(); return; }
    if (!rec) return;
    const r = rec;
    if (state === 'count') { setState('idle'); cleanupRec(r); rec = null; showCount(0); return; }
    const ms = elapsed();
    setState('save');
    await new Promise((res) => { r.mr.onstop = res; try { r.mr.stop(); } catch (e) { res(); } });
    cleanupRec(r);
    let it = null;
    try { it = await r.writer.finish(ms); } catch (e) { it = null; }
    rec = null;
    setState('idle');
    monitor();
    if (it) { afterSaved(it); } else toast(T('Nie udało się zapisać nagrania.'));
  }
  function cleanupRec(r) {
    if (r.comp) r.comp.stop();
    if (r.mix) r.mix.stop();
    stopStream(r.sysStream);
    if (desktop) { D.overlayClose(); tool.on = false; D.compact(false); }
  }
  function afterSaved(it) {
    refreshLib().then(() => {
      const b = openDialog(T('Nagranie zapisane'), `<p class="q"><b>${esc(it.name)}</b><br><span class="hint">${esc(C.fmtSize(it.size))}</span></p>
        <div class="row end">${desktop ? `<button type="button" class="btn off" id="svShow">${ICO.folder}<span>${esc(T('Pokaż w folderze'))}</span></button>` : ''}<button type="button" class="btn" id="svPlay">${ICO.play}<span>${esc(T('Odtwórz'))}</span></button></div>`);
      if ($('#svShow', b)) $('#svShow', b).onclick = () => { D.showFile(it.path); closeDialog(); };
      $('#svPlay', b).onclick = () => { const x = items.find((y) => (y.path && y.path === it.path) || (y.uri && y.uri === it.uri) || y === it) || it; playDlg(x); };
    });
  }

  /* ====================== Android: nagrywanie natywne ====================== */
  function startAndroid() {
    A.start(JSON.stringify({ audio: S.aAudio, res: +S.res || 0, fps: +S.fps || 30, q: +S.q || 3, countdown: +S.countdown || 0, autoStop: +S.autoStop || 0, prefix: T('Nagranie') }));
  }
  let aPoll = 0, aLast = '';
  function pollAndroid() {
    clearInterval(aPoll);
    aPoll = setInterval(() => {
      let s; try { s = JSON.parse(A.state() || '{}'); } catch (e) { return; }
      const st = s.state || 'idle';
      if (st !== state) {
        const was = state; setState(st);
        if (st === 'idle' && (was === 'rec' || was === 'pause' || was === 'save')) {
          refreshLib().then(() => { if (s.last && s.last !== aLast) { aLast = s.last; const it = items.find((x) => x.uri === s.last); if (it) afterSaved(it); } });
        }
      }
      if (st === 'count') showCount(s.count || 0); else showCount(0);
      if (st === 'rec' || st === 'pause') $('#timer').textContent = C.fmtTime(s.t || 0);
      if (s.error) toast(T(s.error), 5000);
    }, 400);
  }

  /* ====================== stan przycisków ====================== */
  let tmTimer = 0;
  function setState(s) {
    state = s;
    const busy = s !== 'idle';
    document.documentElement.classList.toggle('recording', busy);
    const b = $('#bRec');
    b.classList.toggle('on', busy);
    b.innerHTML = (s === 'idle' ? ICO.rec : ICO.stop) + `<span>${esc(s === 'idle' ? T('Nagrywaj') : s === 'save' ? T('Zapisywanie…') : s === 'count' ? T('Anuluj') : T('Zatrzymaj'))}</span>`;
    b.disabled = s === 'save';
    $('#bPause').hidden = !(s === 'rec' || s === 'pause');
    $('#bPause').innerHTML = s === 'pause' ? ICO.rec : ICO.pause;
    $('#bPause').title = s === 'pause' ? T('Wznów') : T('Pauza');
    $$('.modes button, #panel input, #panel select, #panel button.chip, #panel .pos button').forEach((x) => { x.disabled = busy && !x.dataset.live; });
    clearInterval(tmTimer);
    if (s === 'rec' || s === 'pause') {
      if (!android) tmTimer = setInterval(() => {
        const t = elapsed(); $('#timer').textContent = C.fmtTime(t); renderBar();
        if (rec && rec.stopAt && t >= rec.stopAt) stopRec();
      }, 250);
    } else if (s === 'idle') $('#timer').textContent = '00:00';
    $('#timer').classList.toggle('live', s === 'rec');
    html.classList.toggle('compact', small() && busy);
    renderBar(); renderStatus();
  }
  const html = document.documentElement;
  const BAR_H = 30;
  /* szerokość systemowych przycisków okna, żeby nie zasłoniły przycisków nagrywania */
  const winBtns = () => { if (!ownTitle) return 0; try { const r = navigator.windowControlsOverlay.getTitlebarAreaRect(); if (r.width) return Math.max(90, Math.ceil(innerWidth - r.right)); } catch (e) { /* starszy system */ } return 140; };
  if (ownTitle) {
    const sync = () => { const c = getComputedStyle(html); D.titleBar(c.getPropertyValue('--bg2').trim(), c.getPropertyValue('--tx').trim(), html.classList.contains('compact') ? Math.min(48, Math.max(BAR_H, innerHeight)) : 32); $('#wintitle span').textContent = document.title; };
    new MutationObserver(sync).observe(html, { attributes: true, attributeFilter: ['class', 'data-theme', 'lang'] });
    new MutationObserver(sync).observe($('title') || document.head, { childList: true, characterData: true, subtree: true }); sync(); window.addEventListener('resize', sync); /* Windows nie zmniejsza okna poniżej 39 px, przyciski mają wtedy tę samą wysokość */
  }
  /* „Pokaż okno programu” działa do końca tego nagrania, następne znów ma mały pasek */
  let bigNow = false;
  const small = () => !!(desktop && S.small && !bigNow);
  function showBig() { bigNow = true; D.compact(false); html.classList.remove('compact'); renderBar(); renderPanel(); }
  if (D && D.onBig) D.onBig(showBig);
  window.pakerBarTest = async () => { /* używa tylko próba przy budowaniu */
    state = 'rec'; rec = { drawable: true, since: Date.now(), elapsed: 0 }; html.classList.add('compact'); D.compact(true, 380, BAR_H); renderBar();
    await sleep(1500); renderBar(); await sleep(500);
    const box = (id) => { const r = $(id).getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && $(id).contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); };
    return { w: innerWidth, h: innerHeight, pause: box('#rbPause'), stop: box('#rbStop'), shot: box('#rbShot'), draw: box('#rbDrawOn'), expand: ownTitle || box('#rbBig'), free: $('#rbDrawOn').getBoundingClientRect().right <= innerWidth - winBtns(), thin: innerHeight <= 40, btns: winBtns(), outer: [outerWidth, outerHeight] };
  };

  /* pasek sterowania w trybie małego okna (komputer) */
  function renderBar() {
    const bar = $('#recbar');
    const show = small() && state !== 'idle';
    bar.hidden = !show; if (!show) return;
    const t = C.fmtTime(android ? 0 : elapsed());
    if (!bar.dataset.built) {
      bar.dataset.built = '1';
      const tools = [['pen', 'Pióro'], ['marker', 'Zakreślacz'], ['arrow', 'Strzałka'], ['rect', 'Prostokąt'], ['ellipse', 'Elipsa']];
      bar.innerHTML = `<span id="rbDot"></span><b id="rbTime"></b><b id="rbCount" hidden></b>
        <button type="button" class="ic" id="rbPause"></button><button type="button" class="ic stop" id="rbStop" title="${esc(T('Zatrzymaj'))}">${ICO.stop}</button>
        <i class="sep"></i>
        ${micStream ? `<button type="button" class="ic" id="rbMic"></button>` : ''}
        <button type="button" class="ic" id="rbShot" title="${esc(T('Zrzut ekranu'))}">${ICO.shot}</button>
        <span id="rbDraw" ${rec && rec.drawable ? '' : 'hidden'}><i class="sep"></i><button type="button" class="ic" id="rbDrawOn" title="${esc(T('Rysuj po ekranie'))}">${ICO.draw}</button>
        <span id="rbTools" hidden>${tools.map(([k, n]) => `<button type="button" class="ic" data-tool="${k}" title="${esc(T(n))}">${ICO[k]}</button>`).join('')}<input type="color" id="rbColor" value="${tool.color}" title="${esc(T('Kolor'))}"><button type="button" class="ic" id="rbClear" title="${esc(T('Wyczyść rysunek'))}">${ICO.erase}</button></span></span>
        <button type="button" class="ic" id="rbBig" ${ownTitle ? 'hidden' : ''} title="${esc(T('Pokaż okno programu'))}">${ICO.expand}</button>`;
      $('#rbPause').onclick = pauseRec; $('#rbStop').onclick = stopRec; $('#rbShot').onclick = () => screenshot(true);
      if ($('#rbMic')) $('#rbMic').onclick = toggleMicMute;
      $('#rbDrawOn').onclick = () => setDraw(!tool.on);
      $$('[data-tool]', bar).forEach((x) => { x.onclick = () => { tool.tool = x.dataset.tool; setDraw(true); }; });
      $('#rbColor').oninput = (e) => { tool.color = e.target.value; setDraw(tool.on); };
      $('#rbClear').onclick = () => D.overlayClear();
      $('#rbBig').onclick = showBig;
    }
    $('#rbTime').textContent = t;
    $('#rbDot').className = state === 'rec' ? 'live' : '';
    $('#rbPause').innerHTML = state === 'pause' ? ICO.rec : ICO.pause; $('#rbPause').title = state === 'pause' ? T('Wznów') : T('Pauza');
    $('#rbPause').disabled = !(state === 'rec' || state === 'pause');
    if ($('#rbMic')) { const m = rec && rec.mix && rec.mix.gains.mic && rec.mix.gains.mic.gain.value === 0; $('#rbMic').innerHTML = m ? ICO.micoff : ICO.mic; $('#rbMic').title = m ? T('Włącz mikrofon') : T('Wycisz mikrofon'); }
    $('#rbDraw').hidden = !(rec && rec.drawable);
    $('#rbTools').hidden = !tool.on; $('#rbDrawOn').classList.toggle('on', tool.on);
    $$('[data-tool]', bar).forEach((x) => x.classList.toggle('on', tool.on && x.dataset.tool === tool.tool));
    const vis = Array.from(bar.children).filter((x) => !x.hidden && x.getClientRects().length);
    const last = vis[vis.length - 1];
    const w = last ? Math.ceil(last.getBoundingClientRect().right - bar.getBoundingClientRect().left + 8) + winBtns() : 300;
    if (bar.dataset.w !== String(w)) { bar.dataset.w = w; D.compactSize(w, BAR_H); }
  }
  function setDraw(on) { if (!desktop || !rec || !rec.drawable) return; tool.on = !!on; D.overlayDraw(tool.on, tool.tool, tool.color); if (bar()) renderBar(); }
  const bar = () => !$('#recbar').hidden;
  function toggleMicMute() {
    if (!rec || !rec.mix || !rec.mix.gains.mic) return;
    const g = rec.mix.gains.mic.gain; g.value = g.value === 0 ? S.micVol / 100 : 0;
    toast(g.value === 0 ? T('Mikrofon wyciszony') : T('Mikrofon włączony')); renderBar();
  }

  /* ====================== zrzut ekranu ====================== */
  const shots = window.PakerShot({
    C, I, T, LANG, $, $$, esc, store, toast, openDialog, closeDialog, onDialogClose: (f) => { dlgClose = f; }, ICO, desktop,
    copyBlob: async (blob) => { if (desktop) return D.copyImage(await blob.arrayBuffer()); try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); return true; } catch (e) { toast(T('Nie udało się skopiować.')); return false; } },
    saveBlob: async (blob) => {
      const name = C.fileName(T('Zrzut ekranu'), 'png');
      if (!desktop) { await saveBlobWeb(name, blob); return true; }
      const it = await D.saveFile(name, await blob.arrayBuffer()); toast(it ? T('Zapisano „{n}”.', { n: it.name }) : T('Nie udało się zapisać pliku.')); return !!it;
    },
    copyText: async (t) => { if (desktop) return D.copyText(t); try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } },
  });
  /* tekst z zaznaczonego fragmentu ekranu; quick = skrót klawiszowy, bez pokazywania okna programu */
  let grabbing = false;
  async function screenText(quick) {
    if (android || grabbing) return;
    grabbing = true;
    try {
      if (!desktop) { const blob = await grabShot(true); if (blob) shots.textDialog(await shots.fromBlob(blob)); return; }
      const png = await D.grabRegion(); if (!png) return;
      const img = await shots.fromBlob(new Blob([png], { type: 'image/png' }));
      if (!quick) { shots.textDialog(img); return; }
      const t = await shots.quickRead(img);
      if (t) await D.copyText(t);
      D.notify(T('Kopiuj tekst z ekranu'), t ? T('Skopiowano do schowka.') + ' ' + t.slice(0, 120) : T('Nie znaleziono tekstu.'));
    } catch (e) { const m = T('Nie udało się odczytać tekstu. Sprawdź połączenie z internetem (słownik języka).'); if (quick && desktop) D.notify(T('Kopiuj tekst z ekranu'), m); else toast(m, 4000); } finally { grabbing = false; }
  }
  async function screenshot(quick) {
    const blob = await grabShot(false); if (!blob) return;
    if (state === 'idle' && quick !== true) { shots.edit(blob); return; }
    const name = C.fileName(T('Zrzut ekranu'), 'png');
    const buf = await blob.arrayBuffer();
    if (desktop) {
      const it = await D.saveFile(name, buf); await D.copyImage(buf);
      toast(it ? T('Zrzut zapisany i skopiowany do schowka.') : T('Nie udało się zapisać pliku.'));
    } else {
      try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); } catch (e) { /* bez schowka */ }
      await saveBlobWeb(name, blob); toast(T('Zrzut zapisany i skopiowany do schowka.'));
    }
  }
  async function grabShot(whole) {
    if (android) return null;
    let blob = null;
    try {
      if (desktop) {
        const png = await D.capture(dispInfo ? dispInfo.id : '');
        if (!png) throw new Error('capture');
        blob = new Blob([png], { type: 'image/png' });
        if (dispInfo && dispInfo.crop && dispInfo.display) {
          const bmp = await createImageBitmap(blob); const r = C.scaleRect(dispInfo.crop, dispInfo.crop.dw || dispInfo.display.w, dispInfo.crop.dh || dispInfo.display.h, bmp.width, bmp.height);
          const c = document.createElement('canvas'); c.width = r.w; c.height = r.h; c.getContext('2d').drawImage(bmp, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
          blob = await new Promise((res) => c.toBlob(res, 'image/png'));
        }
      } else {
        let s = disp, tmp = false;
        if (!s) { s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }); tmp = true; }
        const v = document.createElement('video'); v.muted = true; v.srcObject = s; await v.play(); await waitVideo(v); await sleep(200);
        const cr = !whole && dispInfo && dispInfo.crop && !tmp ? dispInfo.crop : { x: 0, y: 0, w: v.videoWidth, h: v.videoHeight };
        const c = document.createElement('canvas'); c.width = cr.w; c.height = cr.h; c.getContext('2d').drawImage(v, cr.x, cr.y, cr.w, cr.h, 0, 0, cr.w, cr.h);
        v.srcObject = null; if (tmp) stopStream(s);
        blob = await new Promise((res) => c.toBlob(res, 'image/png'));
      }
    } catch (e) { if (!e || e.name !== 'NotAllowedError') toast(T('Nie udało się zrobić zrzutu ekranu.')); return null; }
    return blob;
  }

  /* ====================== panel ustawień ====================== */
  const TABS = android ? [['audio', 'Dźwięk'], ['quality', 'Jakość'], ['options', 'Opcje']]
    : [['audio', 'Dźwięk'], ['camera', 'Kamerka'], ['quality', 'Jakość'], ['options', 'Opcje']];
  if (!TABS.find((t) => t[0] === S.tab)) S.tab = 'audio';
  function renderTabs() {
    $('#tabs').innerHTML = TABS.map(([k, n]) => `<button type="button" data-tab="${k}" data-live="1" class="${S.tab === k ? 'on' : ''}">${esc(T(n))}</button>`).join('');
    $$('#tabs button').forEach((b) => { b.onclick = () => { S.tab = b.dataset.tab; save(); renderTabs(); renderPanel(); }; });
  }
  const sel = (id, opts, val) => `<select id="${id}">${opts.map(([v, n]) => `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  const chk = (id, label, on, dis, live) => `<label class="chk"><input type="checkbox" id="${id}"${on ? ' checked' : ''}${dis ? ' disabled' : ''}${live ? ' data-live="1"' : ''}><span>${esc(label)}</span></label>`;
  const slider = (id, label, v, min, max, unit, live) => `<label class="sl"><span>${esc(label)}</span><input type="range" id="${id}" min="${min}" max="${max}" value="${v}"${live ? ' data-live="1"' : ''}><output id="${id}O">${v}${unit || ''}</output></label>`;
  async function renderPanel() {
    const p = $('#panel'); const t = S.tab;
    if (t === 'audio') {
      if (android) {
        p.innerHTML = `<label class="fld">${esc(T('Dźwięk na nagraniu'))}${sel('aAudio', [['none', T('Bez dźwięku')], ['mic', T('Mikrofon')], ['internal', T('Dźwięk z telefonu')], ['both', T('Dźwięk z telefonu i mikrofon')]], S.aAudio)}</label>
          <p class="hint">${esc(T('Dźwięk z telefonu działa od Androida 10. Niektóre aplikacje (np. Netflix) blokują nagrywanie swojego dźwięku.'))}</p>`;
        $('#aAudio').onchange = (e) => { S.aAudio = e.target.value; save(); };
        return;
      }
      const sysOk = !(desktop && PLATFORM === 'linux');
      const mics = canMedia ? await devices('audioinput') : [];
      p.innerHTML = `<div id="sysBox">${chk('oSys', T('Dźwięk systemu (to, co słychać z głośników)'), S.sys && sysOk, !sysOk)}
        ${slider('oSysVol', T('Głośność'), S.sysVol, 0, 200, '%', true)}
        ${!sysOk ? `<p class="hint">${esc(T('Na Linuksie dźwięk systemu nie jest obsługiwany.'))}</p>` : web ? `<p class="hint">${esc(T('W oknie udostępniania zaznacz „Udostępnij dźwięk”.'))}</p>` : ''}
        <hr></div>${chk('oMic', T('Mikrofon'), S.mic, !canMedia)}
        <label class="fld">${sel('oMicId', [['', T('Domyślny mikrofon')]].concat(mics.filter((d) => d.deviceId && d.deviceId !== 'default').map((d, i) => [d.deviceId, d.label || T('Mikrofon {n}', { n: i + 1 })])), S.micId)}</label>
        ${slider('oMicVol', T('Głośność'), S.micVol, 0, 200, '%', true)}
        ${chk('oNoise', T('Redukcja szumów i echa'), S.noise)}`;
      $('#oSys').onchange = (e) => { S.sys = e.target.checked; save(); if (disp && !(state !== 'idle')) toast(T('Zmiana zadziała po ponownym wyborze ekranu.')); };
      $('#oSysVol').oninput = (e) => { S.sysVol = +e.target.value; $('#oSysVolO').textContent = S.sysVol + '%'; save(); if (rec && rec.mix && rec.mix.gains.sys) rec.mix.gains.sys.gain.value = S.sysVol / 100; };
      $('#oMic').onchange = async (e) => { S.mic = e.target.checked; save(); await acquireMic(); if (!S.mic) { stopStream(micStream); micStream = null; monitor(); } renderPanel(); };
      $('#oMicId').onchange = async (e) => { S.micId = e.target.value; save(); if (S.mic) await acquireMic(); };
      $('#oMicVol').oninput = (e) => { S.micVol = +e.target.value; $('#oMicVolO').textContent = S.micVol + '%'; save(); if (rec && rec.mix && rec.mix.gains.mic && rec.mix.gains.mic.gain.value) rec.mix.gains.mic.gain.value = S.micVol / 100; };
      $('#oNoise').onchange = async (e) => { S.noise = e.target.checked; save(); if (S.mic) await acquireMic(); };
    } else if (t === 'camera') {
      const cams = canMedia ? await devices('videoinput') : [];
      p.innerHTML = `${chk('oCam', T('Kamerka na nagraniu'), S.cam, !canMedia)}
        <label class="fld">${sel('oCamId', [['', T('Domyślna kamerka')]].concat(cams.filter((d) => d.deviceId).map((d, i) => [d.deviceId, d.label || T('Kamerka {n}', { n: i + 1 })])), S.camId)}</label>
        <div class="seg" id="oShape"><button type="button" data-v="circle" class="${S.camShape === 'circle' ? 'on' : ''}">${esc(T('Koło'))}</button><button type="button" data-v="rect" class="${S.camShape === 'rect' ? 'on' : ''}">${esc(T('Prostokąt'))}</button></div>
        ${slider('oCamSize', T('Rozmiar'), S.camSize, 10, 50, '%')}
        <div class="fld">${esc(T('Położenie'))}<div class="pos2" id="oPos">${['tl', 'tr', 'bl', 'br'].map((k) => `<button type="button" data-v="${k}" class="${S.camPos === k ? 'on' : ''}" title="${esc(T({ tl: 'Lewy górny róg', tr: 'Prawy górny róg', bl: 'Lewy dolny róg', br: 'Prawy dolny róg' }[k]))}"></button>`).join('')}</div></div>`;
      $('#oCam').onchange = async (e) => { S.cam = e.target.checked; save(); await acquireCam(); renderPanel(); };
      $('#oCamId').onchange = async (e) => { S.camId = e.target.value; save(); if (S.cam || S.mode === 'camera') await acquireCam(); };
      $$('#oShape button').forEach((b) => { b.onclick = () => { S.camShape = b.dataset.v; save(); renderPanel(); showPreview(); }; });
      $('#oCamSize').oninput = (e) => { S.camSize = +e.target.value; $('#oCamSizeO').textContent = S.camSize + '%'; save(); showPreview(); };
      $$('#oPos button').forEach((b) => { b.onclick = () => { S.camPos = b.dataset.v; save(); renderPanel(); showPreview(); }; });
    } else if (t === 'quality') {
      p.innerHTML = `<label class="fld">${esc(T('Rozdzielczość'))}${sel('oRes', [[0, T('Oryginalna')], [2160, '4K (2160p)'], [1440, '1440p'], [1080, 'Full HD (1080p)'], [720, 'HD (720p)'], [480, '480p']], S.res)}</label>
        <label class="fld">${esc(T('Klatki na sekundę'))}${sel('oFps', [[15, '15'], [24, '24'], [30, '30'], [60, '60']], S.fps)}</label>
        <label class="fld">${esc(T('Jakość'))}${sel('oQ', [[1, T('Niska (mały plik)')], [2, T('Średnia')], [3, T('Wysoka')], [4, T('Bardzo wysoka')]], S.q)}</label>
        ${android ? '' : `<label class="fld">${esc(T('Format pliku'))}${sel('oFmt', [['mp4', T('MP4 (otworzy każdy odtwarzacz)')], ['webm', 'WebM']], S.fmt)}</label>`}`;
      $('#oRes').onchange = (e) => { S.res = +e.target.value; save(); };
      $('#oFps').onchange = (e) => { S.fps = +e.target.value; save(); };
      $('#oQ').onchange = (e) => { S.q = +e.target.value; save(); };
      if ($('#oFmt')) $('#oFmt').onchange = (e) => { S.fmt = e.target.value; save(); };
    } else {
      const folderTxt = desktop ? D.folder() : android ? (window.PakerFolderAndroid ? window.PakerFolderAndroid.dir() : '') : webDir ? webDir.name : T('Pobrane pliki');
      p.innerHTML = `<label class="fld">${esc(T('Odliczanie przed startem'))}${sel('oCount', [[0, T('Bez odliczania')], [3, '3 s'], [5, '5 s'], [10, '10 s']], S.countdown)}</label>
        <label class="fld">${esc(T('Zatrzymaj automatycznie po'))}${sel('oAuto', [[0, T('Bez limitu')], [1, '1 min'], [5, '5 min'], [10, '10 min'], [15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h']], S.autoStop)}</label>
        ${desktop ? chk('oSmall', T('Mały pasek sterowania podczas nagrywania'), S.small) + chk('oProtect', T('Ukryj okno programu na nagraniu'), S.protect) + chk('oCursor', T('Podświetlaj kursor myszy'), S.cursor) : ''}
        <div class="fld">${esc(T('Folder nagrań'))}<div class="folder"><span title="${esc(folderTxt)}">${esc(folderTxt)}</span>${desktop || (web && window.showDirectoryPicker) ? `<button type="button" class="chip" id="oFolder">${esc(T('Zmień'))}</button>` : ''}</div></div>`;
      $('#oCount').onchange = (e) => { S.countdown = +e.target.value; save(); };
      $('#oAuto').onchange = (e) => { S.autoStop = +e.target.value; save(); };
      if ($('#oSmall')) $('#oSmall').onchange = (e) => { S.small = e.target.checked; save(); };
      if ($('#oProtect')) $('#oProtect').onchange = (e) => { S.protect = e.target.checked; save(); D.protect(S.protect); };
      if ($('#oCursor')) $('#oCursor').onchange = (e) => { S.cursor = e.target.checked; save(); };
      if ($('#oFolder')) $('#oFolder').onclick = async () => {
        if (desktop) { if (await D.pickFolder()) { renderPanel(); refreshLib(); } }
        else { try { webDir = await window.showDirectoryPicker({ mode: 'readwrite', id: 'paker-rec' }); await idbSet('dir', webDir); renderPanel(); refreshLib(); } catch (e) { /* anulowano */ } }
      };
    }
    if (state !== 'idle') $$('#panel input, #panel select, #panel button').forEach((x) => { x.disabled = !x.dataset.live; });
  }
  function renderModes() {
    $$('.modes button').forEach((b) => { b.classList.toggle('on', b.dataset.m === S.mode); b.title = b.textContent; });
  }
  $$('.modes button').forEach((b) => {
    b.onclick = async () => {
      if (state !== 'idle') return;
      const m = b.dataset.m; if (m === S.mode && (disp || m === 'audio' || m === 'camera')) return;
      S.mode = m; save(); renderModes();
      if (m === 'camera' || m === 'audio') { dropDisplay(); if (m === 'camera') await acquireCam(); showPreview(); }
      else { if (disp && dispInfo && ((m === 'window') !== (dispInfo.kind === 'window') || (m === 'region') !== !!dispInfo.crop)) dropDisplay(); showPreview(); if (desktop || m === 'region') acquireDisplay(m); }
    };
  });

  /* ====================== pasek stanu ====================== */
  function renderStatus() {
    const st = $('#status');
    const parts = [];
    if (state === 'rec') parts.push(`<span class="dot"></span><b>${esc(T('Nagrywanie'))}</b>`);
    else if (state === 'pause') parts.push(`<b>${esc(T('Pauza'))}</b>`);
    else if (state === 'save') parts.push(`<b>${esc(T('Zapisywanie…'))}</b>`);
    if (rec && rec.writer && state !== 'idle') parts.push(esc(C.fmtSize(rec.writer.bytes)));
    if (!android) parts.push(esc(T('{f} kl./s', { f: S.fps })) + ' · ' + esc(S.fmt.toUpperCase()));
    if (sched && sched.on) parts.push(`${ICO.clock}<span>${esc(T('Harmonogram: {t}', { t: dateFmt(sched.at) }))}</span>`);
    if (!android) parts.push(`<span class="keyhint">${esc(T('Start/stop: {k}', { k: 'Ctrl+Alt+R' }))}</span>`);
    st.innerHTML = parts.join('<i class="vs"></i>');
  }
  setInterval(() => { if (state === 'rec' || state === 'pause') renderStatus(); }, 2000);

  /* ====================== biblioteka nagrań ====================== */
  const thumbs = store.get('thumbs', {});
  const keyOf = (it) => (it.path || it.uri || it.name) + '|' + (it.mtime || 0);
  const urlOf = (it) => (it.url ? it.url : it.path && D ? D.mediaUrl(it.path) : it.uri ? AHOST + '/uri?u=' + encodeURIComponent(it.uri) : '');
  async function refreshLib() {
    try {
      if (desktop) items = await D.list();
      else if (android) items = JSON.parse(A.list() || '[]');
      else {
        const arr = webItems.slice();
        if (webDir) {
          try {
            if ((await webDir.queryPermission({ mode: 'read' })) === 'granted') {
              for await (const h of webDir.values()) {
                if (h.kind !== 'file' || !C.isMedia(h.name) || arr.find((x) => x.name === h.name)) continue;
                const f = await h.getFile(); arr.push({ name: h.name, size: f.size, mtime: f.lastModified, handle: h });
              }
            }
          } catch (e) { /* brak dostępu */ }
        }
        items = arr.sort((a, b) => b.mtime - a.mtime);
      }
    } catch (e) { items = []; }
    renderLib();
  }
  function renderLib() {
    const l = $('#lib'), n = items.length;
    if (!n) { l.innerHTML = `<div class="libh"><b>${esc(T('Ostatnie nagrania'))}</b></div><p class="hint none">${esc(T('Tu pojawią się Twoje nagrania.'))}</p>`; return; }
    const shown = libOpen ? items : items.slice(0, 3);
    l.innerHTML = `<div class="libh"><b>${esc(T('Ostatnie nagrania'))}</b>${desktop ? `<button type="button" class="chip" id="libFolder">${esc(T('Otwórz folder'))}</button>` : ''}</div>
      <div class="rl${libOpen ? ' open' : ''}">${shown.map((it, i) => `<button type="button" class="rc" data-i="${i}" title="${esc(it.path || it.name)}"><span class="th" data-k="${esc(keyOf(it))}">${thumbs[keyOf(it)] ? `<img src="${thumbs[keyOf(it)]}" alt="">` : C.isAudio(it.name) ? ICO.audio : /\.png$/i.test(it.name) ? ICO.shot : ICO.lib}</span><span class="rt"><span>${esc(it.name)}</span><small>${esc(dateFmt(it.mtime))} · ${esc(C.fmtSize(it.size))}</small></span></button>`).join('')}</div>
      ${n > 3 ? `<button type="button" class="more" id="libMore">${esc(libOpen ? T('Pokaż mniej') : T('Pokaż więcej'))}</button>` : ''}`;
    $$('.rc', l).forEach((b) => { b.onclick = () => playDlg(shown[+b.dataset.i]); });
    if ($('#libMore')) $('#libMore').onclick = () => { libOpen = !libOpen; renderLib(); };
    if ($('#libFolder')) $('#libFolder').onclick = () => D.openFolder();
    shown.forEach((it) => { if (!thumbs[keyOf(it)]) makeThumb(it); });
  }
  const thumbQ = []; let thumbBusy = false;
  function makeThumb(it) {
    if (thumbQ.includes(it) || C.isAudio(it.name)) return;
    thumbQ.push(it); if (!thumbBusy) nextThumb();
  }
  async function nextThumb() {
    const it = thumbQ.shift(); if (!it) { thumbBusy = false; return; }
    thumbBusy = true;
    try {
      let src;
      if (android) src = AHOST + '/thumb?u=' + encodeURIComponent(it.uri);
      let img;
      if (/\.(png|gif)$/i.test(it.name) || android) {
        img = new Image(); img.crossOrigin = 'anonymous';
        img.src = src || (it.handle && !it.url ? URL.createObjectURL(await it.handle.getFile()) : urlOf(it));
        await img.decode();
      } else {
        img = document.createElement('video'); img.muted = true; img.preload = 'auto'; img.crossOrigin = 'anonymous';
        img.src = it.handle && !it.url ? URL.createObjectURL(await it.handle.getFile()) : urlOf(it);
        await new Promise((res, rej) => { img.onloadeddata = res; img.onerror = rej; setTimeout(rej, 8000); });
        img.currentTime = Math.min(1, (img.duration && isFinite(img.duration) ? img.duration / 3 : 1));
        await new Promise((res) => { img.onseeked = res; setTimeout(res, 3000); });
      }
      const w = img.videoWidth || img.naturalWidth, h = img.videoHeight || img.naturalHeight;
      if (w && h) {
        const c = document.createElement('canvas'); c.width = 128; c.height = 72;
        const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 128, 72);
        const k = Math.min(128 / w, 72 / h); x.drawImage(img, (128 - w * k) / 2, (72 - h * k) / 2, w * k, h * k);
        thumbs[keyOf(it)] = c.toDataURL('image/jpeg', 0.7);
        const ks = Object.keys(thumbs); if (ks.length > 80) ks.slice(0, ks.length - 80).forEach((k2) => delete thumbs[k2]);
        store.set('thumbs', thumbs);
        const el = document.querySelector(`.th[data-k="${CSS.escape(keyOf(it))}"]`); if (el) el.innerHTML = `<img src="${thumbs[keyOf(it)]}" alt="">`;
      }
      if (img.tagName === 'VIDEO') { img.removeAttribute('src'); img.load(); }
    } catch (e) { /* brak miniatury */ }
    nextThumb();
  }
  async function srcUrl(it) { if (it.url) return it.url; if (it.handle) { const f = await it.handle.getFile(); it.url = URL.createObjectURL(f); return it.url; } return urlOf(it); }

  async function playDlg(it) {
    if (!it) return;
    const img = /\.(png|gif)$/i.test(it.name);
    const url = await srcUrl(it);
    const b = openDialog(it.name, `${img ? `<img class="player" src="${esc(url)}" alt="">` : `<video class="player" src="${esc(url)}" controls autoplay playsinline></video>`}
      <p class="hint">${esc(dateFmt(it.mtime))} · ${esc(C.fmtSize(it.size))}<span id="plDur"></span></p>
      <div class="row acts">
        ${!img && !C.isAudio(it.name) ? `<button type="button" class="btn off" id="plTrim">${ICO.cut}<span>${esc(T('Przytnij'))}</span></button><button type="button" class="btn off" id="plGif">${ICO.gif}<span>${esc(T('Zapisz jako GIF'))}</span></button>` : C.isAudio(it.name) ? `<button type="button" class="btn off" id="plTrim">${ICO.cut}<span>${esc(T('Przytnij'))}</span></button>` : ''}
        ${desktop ? `<button type="button" class="btn off" id="plShow">${ICO.folder}<span>${esc(T('Pokaż w folderze'))}</span></button><button type="button" class="btn off" id="plOpen">${ICO.open}<span>${esc(T('Otwórz w odtwarzaczu'))}</span></button><button type="button" class="btn off" id="plRen">${ICO.rename}<span>${esc(T('Zmień nazwę'))}</span></button>` : ''}
        ${android ? `<button type="button" class="btn off" id="plOpen">${ICO.open}<span>${esc(T('Otwórz w odtwarzaczu'))}</span></button><button type="button" class="btn off" id="plShare">${ICO.share}<span>${esc(T('Udostępnij'))}</span></button>` : ''}
        ${web && it.url ? `<button type="button" class="btn off" id="plDl">${ICO.folder}<span>${esc(T('Pobierz'))}</span></button>` : ''}
        ${desktop || android ? `<button type="button" class="btn off danger" id="plDel">${ICO.trash}<span>${esc(T('Usuń'))}</span></button>` : ''}
      </div>`, 'wide');
    const v = $('video.player', b);
    if (v) v.onloadedmetadata = () => { if (isFinite(v.duration)) $('#plDur', b).textContent = ' · ' + C.fmtTime(v.duration * 1000); };
    const on = (id, f) => { const x = $('#' + id, b); if (x) x.onclick = f; };
    on('plTrim', () => trimDlg(it, url));
    on('plGif', () => gifDlg(it, url));
    on('plShow', () => D.showFile(it.path));
    on('plOpen', () => { if (desktop) D.openPath(it.path); else A.play(it.uri); });
    on('plShare', () => A.share(it.uri));
    on('plDl', () => download(it.url, it.name));
    on('plRen', async () => {
      const n = await prompt2(T('Zmień nazwę'), T('Nowa nazwa'), it.name); if (!n) return;
      const nn = C.safeName(C.stem(n)) + '.' + C.ext(it.name);
      const p = await D.rename(it.path, nn); if (!p) toast(T('Nie udało się zmienić nazwy.')); refreshLib();
    });
    on('plDel', async () => {
      const r = await ask(T('Usuń'), T('Usunąć „{n}”?', { n: it.name }), [T('Usuń'), T('Anuluj')]);
      if (r !== 0) return;
      const ok = desktop ? await D.trash(it.path) : A.del(it.uri);
      toast(ok ? T('Usunięto.') : T('Nie udało się usunąć.')); refreshLib();
    });
  }

  /* przycinanie: odtwarza fragment i nagrywa go ponownie (komputer, przeglądarka); Android – bez ponownego kodowania */
  let making = 0; // przycinanie albo GIF trwa, także po zamknięciu okienka
  function trimDlg(it, url) {
    const b = openDialog(T('Przytnij'), `<video class="player" id="tv" src="${esc(url)}" controls playsinline preload="auto"></video>
      <div class="grid2"><label>${esc(T('Początek'))}<div class="tt"><input id="tS" type="text" value="00:00"><button type="button" class="chip" id="tSn">${esc(T('Teraz'))}</button></div></label>
      <label>${esc(T('Koniec'))}<div class="tt"><input id="tE" type="text" value=""><button type="button" class="chip" id="tEn">${esc(T('Teraz'))}</button></div></label></div>
      <div id="bp" hidden><progress max="1" value="0"></progress><span></span></div>
      <div class="row end"><button type="button" class="btn" id="tGo">${ICO.cut}<span>${esc(T('Zapisz przycięte'))}</span></button></div>`, 'wide');
    const v = $('#tv', b), s = $('#tS', b), e = $('#tE', b);
    const parse = (x) => { const p = String(x).trim().split(':').map(Number); if (p.some(isNaN)) return NaN; return p.reduce((a, n) => a * 60 + n, 0); };
    const fmt = (sec) => C.fmtTime(sec * 1000) + (sec % 1 ? '.' + Math.round((sec % 1) * 10) : '');
    v.onloadedmetadata = () => { if (isFinite(v.duration)) e.value = fmt(v.duration); };
    $('#tSn', b).onclick = () => { s.value = fmt(Math.round(v.currentTime * 10) / 10); };
    $('#tEn', b).onclick = () => { e.value = fmt(Math.round(v.currentTime * 10) / 10); };
    $('#tGo', b).onclick = async () => {
      const a = parse(s.value), z = parse(e.value);
      if (!(z > a) || isNaN(a)) { toast(T('Podaj poprawny początek i koniec.')); return; }
      const out = C.safeName(C.stem(it.name) + ' ' + T('(przycięte)')) + '.' + (android ? 'mp4' : C.ext(it.name));
      if (android) {
        $('#tGo', b).disabled = true;
        const r = await androidCall((id) => A.trim(it.uri, Math.round(a * 1000), Math.round(z * 1000), out, id));
        closeDialog(); toast(r && r.ok ? T('Zapisano „{n}”.', { n: r.name || out }) : T('Nie udało się przyciąć nagrania.')); refreshLib(); return;
      }
      $('#tGo', b).disabled = true; $('#bp', b).hidden = false; making++;
      try {
        const blob = await reRecord(url, a, z, (p) => { $('#bp progress', b).value = p; $('#bp span', b).textContent = Math.round(p * 100) + '%'; });
        const saved = await saveOutput(out, blob);
        closeDialog(); toast(saved ? T('Zapisano „{n}”.', { n: saved.name }) : T('Nie udało się zapisać pliku.')); refreshLib();
      } catch (er) { toast(T('Nie udało się przyciąć nagrania.')); $('#tGo', b).disabled = false; $('#bp', b).hidden = true; } finally { making--; }
    };
  }
  async function saveOutput(name, blob) {
    if (desktop) {
      let data = await blob.arrayBuffer();
      return D.saveFile(name, data);
    }
    return saveBlobWeb(name, blob);
  }
  function reRecord(url, a, z, prog) {
    return new Promise((res, rej) => {
      const v = document.createElement('video'); v.src = url; v.crossOrigin = 'anonymous'; v.playsInline = true; v.preload = 'auto';
      v.onerror = () => rej(new Error('load'));
      v.onloadedmetadata = async () => {
        try {
          const a2 = ac(); const src = a2.createMediaElementSource(v), dst = a2.createMediaStreamDestination(); src.connect(dst);
          v.currentTime = a; await new Promise((r) => { v.onseeked = r; });
          const vs = v.captureStream ? v.captureStream() : v.mozCaptureStream();
          const audioOnly = !v.videoWidth;
          const tracks = (audioOnly ? [] : vs.getVideoTracks()).concat(dst.stream.getAudioTracks());
          const pm = C.pickMime((m) => MediaRecorder.isTypeSupported(m), /webm|weba/.test(url) || /webm|weba/i.test(C.ext(url)) ? 'webm' : S.fmt, audioOnly);
          const mr = new MediaRecorder(new MediaStream(tracks), Object.assign({ audioBitsPerSecond: 160000 }, pm.mime ? { mimeType: pm.mime } : {}, audioOnly ? {} : { videoBitsPerSecond: C.bitrate(v.videoWidth, v.videoHeight, 30, 4) }));
          const parts = []; mr.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
          mr.onstop = async () => {
            src.disconnect(); let blob = new Blob(parts, { type: parts[0] ? parts[0].type : pm.mime });
            if (/webm/.test(pm.mime)) { try { const head = new Uint8Array(await blob.slice(0, 65536).arrayBuffer()); const f = C.fixWebm(head, (z - a) * 1000); if (f) blob = new Blob([f, blob.slice(head.length)], { type: blob.type }); } catch (e) { /* bez czasu */ } }
            v.removeAttribute('src'); v.load(); res(blob);
          };
          const tick = ticker(100, () => { prog(Math.min(1, (v.currentTime - a) / (z - a))); if (v.currentTime >= z || v.ended) { tick(); v.pause(); if (mr.state !== 'inactive') mr.stop(); } });
          mr.start(1000); await v.play();
        } catch (e) { rej(e); }
      };
    });
  }

  /* GIF: klatki z filmu, gifenc */
  const libs = {};
  function loadScript(src) {
    if (!libs[src]) libs[src] = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = src; sc.onload = res; sc.onerror = () => { delete libs[src]; rej(new Error(src)); }; document.head.appendChild(sc); });
    return libs[src];
  }
  function gifDlg(it, url) {
    const b = openDialog(T('Zapisz jako GIF'), `<video class="player" id="gv" src="${esc(url)}" controls playsinline preload="auto"></video>
      <div class="grid2"><label>${esc(T('Początek (s)'))}<input id="gS" type="number" min="0" step="0.1" value="0"></label><label>${esc(T('Długość (s)'))}<input id="gL" type="number" min="0.5" max="30" step="0.5" value="5"></label>
      <label>${esc(T('Szerokość'))}<select id="gW"><option>320</option><option selected>480</option><option>640</option><option>800</option></select></label><label>${esc(T('Klatki na sekundę'))}<select id="gF"><option>8</option><option selected>12</option><option>15</option><option>20</option></select></label></div>
      <p class="hint">${esc(T('GIF nie ma dźwięku i najlepiej nadaje się do krótkich fragmentów (do 30 s).'))}</p>
      <div id="bp" hidden><progress max="1" value="0"></progress><span></span></div>
      <div class="row end"><button type="button" class="btn" id="gGo">${ICO.gif}<span>${esc(T('Utwórz GIF'))}</span></button></div>`, 'wide');
    const v = $('#gv', b);
    v.ontimeupdate = () => { if (v.paused) $('#gS', b).value = (Math.round(v.currentTime * 10) / 10).toFixed(1); };
    $('#gGo', b).onclick = async () => {
      const start = +$('#gS', b).value || 0, len = Math.min(30, Math.max(0.5, +$('#gL', b).value || 5)), W = +$('#gW', b).value, fps = +$('#gF', b).value;
      $('#gGo', b).disabled = true; $('#bp', b).hidden = false; making++;
      try {
        await loadScript('lib/gifenc.js'); const G = window.gifenc;
        const w = document.createElement('video'); w.src = url; w.muted = true; w.crossOrigin = 'anonymous'; w.preload = 'auto';
        await new Promise((r, j) => { w.onloadeddata = r; w.onerror = j; });
        const end = Math.min(isFinite(w.duration) ? w.duration : start + len, start + len);
        const H = Math.round(W * w.videoHeight / w.videoWidth / 2) * 2;
        const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
        const enc = G.GIFEncoder(); const n = Math.max(1, Math.round((end - start) * fps));
        for (let i = 0; i < n; i++) {
          w.currentTime = start + i / fps; await new Promise((r) => { w.onseeked = r; setTimeout(r, 2000); });
          x.drawImage(w, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data;
          const pal = G.quantize(d, 256, { format: 'rgb444' }); enc.writeFrame(G.applyPalette(d, pal, 'rgb444'), W, H, { palette: pal, delay: Math.round(1000 / fps) });
          $('#bp progress', b).value = (i + 1) / n; $('#bp span', b).textContent = Math.round((i + 1) / n * 100) + '%';
        }
        enc.finish(); w.removeAttribute('src'); w.load();
        const bytes = enc.bytes(); const name = C.safeName(C.stem(it.name)) + '.gif';
        let saved;
        if (android) saved = await androidCall((id) => A.saveFile(name, 'image/gif', b64(bytes), id));
        else saved = await saveOutput(name, new Blob([bytes], { type: 'image/gif' }));
        closeDialog(); toast(saved && saved.ok !== false ? T('Zapisano „{n}”.', { n: saved.name || name }) : T('Nie udało się zapisać pliku.')); refreshLib();
      } catch (e) { toast(T('Nie udało się utworzyć GIF-a.')); $('#gGo', b).disabled = false; $('#bp', b).hidden = true; } finally { making--; }
    };
  }
  function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  const pending = new Map(); let cbSeq = 0;
  function androidCall(f) { return new Promise((res) => { const id = ++cbSeq; pending.set(id, res); f(id); }); }
  window.RecApp = { cb(id, json) { const f = pending.get(id); pending.delete(id); if (f) { let v = null; try { v = JSON.parse(json); } catch (e) { /* null */ } f(v); } } };

  /* ====================== harmonogram ====================== */
  function schedDlg() {
    const now = new Date(Date.now() + 5 * 60000); now.setSeconds(0, 0);
    const local = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const at = sched && sched.at ? sched.at : local(now);
    const b = openDialog(T('Nagrywanie z harmonogramu'), `<p class="hint">${esc(T('Program sam zacznie nagrywać o wybranej godzinie z obecnymi ustawieniami. Zostaw program włączony.'))}</p>
      <label class="fld">${esc(T('Start'))}<input type="datetime-local" id="scAt" value="${esc(at)}"></label>
      <label class="fld">${esc(T('Czas nagrania (minuty)'))}<input type="number" id="scDur" min="1" max="1440" value="${esc((sched && sched.min) || 30)}"></label>
      <div class="row end">${sched && sched.on ? `<button type="button" class="btn off" id="scOff">${esc(T('Wyłącz harmonogram'))}</button>` : ''}<button type="button" class="btn" id="scOn">${ICO.clock}<span>${esc(T('Zaplanuj'))}</span></button></div>`);
    $('#scOn', b).onclick = () => {
      const v = $('#scAt', b).value, m = Math.max(1, +$('#scDur', b).value || 30);
      if (!(C.msUntil(v) > 0)) { toast(T('Wybierz godzinę w przyszłości.')); return; }
      sched = { on: true, at: v, min: m }; store.set('sched', sched); closeDialog(); renderStatus();
      toast(T('Nagrywanie zaplanowane na {t}.', { t: dateFmt(v) }));
    };
    if ($('#scOff', b)) $('#scOff', b).onclick = () => { sched = null; store.set('sched', null); closeDialog(); renderStatus(); };
  }
  setInterval(async () => {
    if (!sched || !sched.on || state !== 'idle') return;
    const left = C.msUntil(sched.at);
    if (left <= 0 && left > -60000) {
      const min = sched.min; sched = null; store.set('sched', null); renderStatus();
      if (S.mode === 'window' || S.mode === 'region') { if (!disp) { S.mode = 'screen'; renderModes(); } }
      if (desktop && !disp && S.mode === 'screen') {
        const list = await D.sources(); const s = list.find((x) => x.kind === 'screen' && x.display && x.display.primary) || list.find((x) => x.kind === 'screen');
        if (s) { await D.choose(s.id, S.sys && PLATFORM !== 'linux'); try { disp = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: +S.fps || 30 }, audio: S.sys && PLATFORM !== 'linux' }); dispInfo = { id: s.id, name: T('Cały ekran'), kind: 'screen', display: s.display, crop: null }; showPreview(); } catch (e) { /* brak */ } }
      }
      startRec({ stopAfter: min * 60000, noCount: true });
    } else if (left <= -60000) { sched = null; store.set('sched', null); renderStatus(); }
  }, 1000);

  /* ====================== skróty ====================== */
  const KEYS = [['Ctrl+Alt+R', 'Rozpocznij / zatrzymaj nagrywanie'], ['Ctrl+Alt+P', 'Pauza / wznów'], ['Ctrl+Alt+S', 'Zrzut ekranu'], ['Ctrl+Alt+T', 'Kopiuj tekst z ekranu'], ['Ctrl+Alt+D', 'Rysuj po ekranie'], ['Esc', 'Zakończ rysowanie']];
  function keysDlg() {
    openDialog(T('Skróty klawiszowe'), `<table class="info keys">${KEYS.filter((k) => desktop || !/D$|Esc/.test(k[0])).map((k) => `<tr><th><kbd>${esc(k[0])}</kbd></th><td>${esc(T(k[1]))}</td></tr>`).join('')}</table>
      <p class="hint">${esc(desktop ? T('Skróty działają także wtedy, gdy program jest schowany.') : T('W przeglądarce skróty działają, gdy karta programu jest aktywna.'))}</p>`);
  }
  function hotkey(a) {
    if (a === 'toggle') { if (state === 'idle') startRec(); else stopRec(); }
    else if (a === 'pause') pauseRec();
    else if (a === 'shot') screenshot(desktop);
    else if (a === 'text') screenText(desktop);
    else if (a === 'draw') setDraw(!tool.on);
    else if (a === 'drawOff') setDraw(false);
  }
  if (D && D.onHotkey) D.onHotkey(hotkey);
  document.addEventListener('keydown', (e) => {
    if (!$('#dlg').hidden) { if (e.key === 'Escape') closeDialog(); return; }
    if (desktop) return; // na komputerze skróty są globalne
    if (e.ctrlKey && e.altKey) { const k = { r: 'toggle', p: 'pause', s: 'shot', t: 'text' }[e.key.toLowerCase()]; if (k) { e.preventDefault(); hotkey(k); } }
  });

  /* ====================== instrukcja „Jak to działa” (wspólna: pakersoft.com/pomoc) ====================== */
  $('#howTo').onclick = () => {
    if (!navigator.onLine) { toast(T('Do obejrzenia instrukcji potrzebny jest internet.')); return; }
    const g = S.mode === 'camera' ? 2 : 0, title = T('Jak to działa');
    openDialog(title, `<iframe title="${esc(title)}" src="${SITE}pomoc/?app=recorder&amp;embed=1&amp;g=${g}&amp;lang=${LANG}&amp;theme=${document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'}"></iframe>`, 'guide').querySelector('.x').focus();
  };
  /* przycisk Wstecz na Androidzie zamyka otwarte okno */
  window.pakerBack = () => { if ($('#dlg').hidden) return false; closeDialog(); return true; };

  /* ====================== o programie ====================== */
  function about() {
    const lnk = (u, t) => `<a href="${u}" target="_blank" rel="noopener" data-u="${u}">${esc(t)}</a>`;
    const d = openDialog(T('O programie'), `<div class="about"><img class="anim big" src="icon-anim.webp" alt=""><h2>${esc(NAME)}</h2>
      <p>${T('Wersja {v}', { v: esc(VERSION) })}</p><p>${T('Autor: {a}', { a: 'pakersoft.com' })}</p><p>${T('Licencja: GNU GPL v3')}</p>
      <p class="src">${esc(T('Nagrania powstają i zostają tylko na Twoim urządzeniu – nic nie jest wysyłane do internetu. Bez znaku wodnego i bez limitu czasu.'))}</p>
      <p class="links">${lnk(SITE, T('Strona programu'))} · ${lnk('https://github.com/' + REPO, T('Kod źródłowy'))}</p>
      ${web ? `<p class="links">${lnk('https://github.com/' + REPO + '/releases/latest', T('Pobierz program'))}</p>` : ''}</div>`);
    d.querySelectorAll('a[data-u]').forEach((a) => a.addEventListener('click', (e) => { if (!web) { e.preventDefault(); openUrl(a.dataset.u); } }));
  }

  /* ====================== przyciski ====================== */
  $('#about').onclick = about;
  $('#bRec').onclick = () => { if (state === 'idle') startRec(); else stopRec(); };
  $('#bPause').onclick = pauseRec;
  const on = (id, f) => { const b = $('#' + id); if (b) b.onclick = f; };
  on('bLib', () => { libOpen = true; refreshLib(); $('#lib').scrollIntoView({ block: 'nearest' }); });
  on('bShot', () => screenshot()); on('bText', () => screenText()); on('bSched', schedDlg); on('bFolder', () => D.openFolder()); on('bKeys', keysDlg);

  /* ====================== nowa wersja ====================== */
  async function checkUpdate() {
    if (web) return;
    const last = store.get('updAt', 0); if (Date.now() - last < 12 * 3600e3) { const v = store.get('updV', ''); if (v && C.newer(v, VERSION)) showUpdate(v); return; }
    try {
      const r = await fetch('https://api.github.com/repos/' + REPO + '/releases/latest', { cache: 'no-store', credentials: 'omit' });
      if (!r.ok) return;
      const j = await r.json(); const v = String(j.tag_name || '').replace(/^v/, '');
      store.set('updAt', Date.now()); store.set('updV', v);
      if (v && C.newer(v, VERSION)) showUpdate(v);
    } catch (e) { /* bez internetu */ }
  }
  function showUpdate(v) {
    const u = $('#update'); u.hidden = false;
    const file = android ? 'Recorder-Android-Paker.apk' : PLATFORM === 'linux' ? 'Recorder-Linux.AppImage' : PLATFORM === 'darwin' ? 'Recorder-macOS-AppleSilicon.dmg' : 'Recorder-Windows.exe';
    u.innerHTML = `<span>${T('Dostępna nowa wersja {v}.', { v: esc(v) })}</span><button type="button" class="btn" id="upd">${T('Pobierz')}</button><button type="button" class="ic" id="updx" title="${esc(T('Zamknij'))}">${ICO.x}</button>`;
    $('#upd').onclick = () => openUrl('https://github.com/' + REPO + '/releases/latest/download/' + file);
    $('#updx').onclick = () => { u.hidden = true; };
  }

  /* ====================== pierwsze uruchomienie na Androidzie ====================== */
  function splash() {
    const s = $('#splash'); s.hidden = false;
    s.innerHTML = `<img class="anim big" src="icon-anim.webp" alt=""><h1>${esc(NAME)}</h1>`;
    setTimeout(() => {
      const codes = Object.keys(I.NAMES);
      s.innerHTML = `<img class="anim" src="icon-anim.webp" alt=""><h2>${T('Wybierz język')}</h2><div class="langs">${codes.map((c) => `<button type="button" class="lb${c === LANG ? ' sel' : ''}" data-c="${c}">${I.NAMES[c]}</button>`).join('')}</div>`;
      s.querySelector('.langs').addEventListener('click', (e) => {
        const b = e.target.closest('.lb'); if (!b) return;
        store.set('welcomed', true);
        if (b.dataset.c !== LANG) { try { localStorage.setItem('paker-lang', b.dataset.c); } catch (er) { /* ignoruj */ } location.reload(); }
        else s.hidden = true;
      });
    }, 1600);
  }

  /* ====================== IndexedDB: folder w przeglądarce ====================== */
  function idb() { return new Promise((res, rej) => { const r = indexedDB.open('paker-rec', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  async function idbSet(k, v) { try { const db = await idb(); await new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = res; }); } catch (e) { /* brak */ } }
  async function idbGet(k) { try { const db = await idb(); return await new Promise((res) => { const t = db.transaction('kv').objectStore('kv').get(k); t.onsuccess = () => res(t.result); t.onerror = () => res(null); }); } catch (e) { return null; } }

  /* ====================== zamknięcie w trakcie nagrywania ====================== */
  window.addEventListener('beforeunload', (e) => { if (web && state !== 'idle') { e.preventDefault(); e.returnValue = ''; } });
  if (D && D.onClose) D.onClose(async () => {
    if (state === 'idle') { D.closeNow(); return; }
    if (small()) { D.compact(false); html.classList.remove('compact'); }
    const r = await ask(T('Nagrywanie trwa'), T('Zatrzymać i zapisać nagranie przed zamknięciem?'), [T('Zapisz i zamknij'), T('Anuluj')]);
    if (r === 0) { await stopRec(); D.closeNow(); } else if (small() && state !== 'idle') { html.classList.add('compact'); D.compact(true, 380, BAR_H); }
  });

  /* ====================== start ====================== */
  if (desktop) D.protect(S.protect);
  renderModes(); renderTabs(); renderPanel(); setState('idle'); showPreview(); renderStatus();
  if (web && window.showDirectoryPicker) idbGet('dir').then((h) => { if (h) { webDir = h; renderPanel(); } refreshLib(); }); else refreshLib();
  if (S.mic && canMedia) acquireMic();
  if ((S.cam || S.mode === 'camera') && canMedia) acquireCam();
  /* komunikaty z Androida (tłumaczone tutaj) */
  void ['Brak zgody na nagrywanie ekranu.', 'Nie udało się rozpocząć nagrywania.', 'Nie udało się zapisać nagrania.', 'Brak dostępu do mikrofonu.'];
  if (android) { pollAndroid(); if (!store.get('welcomed', false)) splash(); }
  setTimeout(checkUpdate, 4000);
  /* aktualizacja otwartego programu (desktop/wznowienie.js): czy niczego nie przerwiemy. Harmonogram jest zapamiętany, ale start za chwilę musi zastać program. */
  window.RecApp.mayClose = () => {
    const d = $('#dlg'), left = sched && sched.on ? C.msUntil(sched.at) : 0;
    return state === 'idle' && !making && !grabbing && !(sched && sched.on && left < 10 * 60000) && (d.hidden || !d.querySelector('input, select, textarea, progress, canvas'));
  };
  window.RecApp.test = { get state() { return state; }, get S() { return S; }, refreshLib };
})();
