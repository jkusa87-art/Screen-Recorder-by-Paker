/* Nagrywanie ekranu by Paker — komputer (Electron).
   Okno pokazuje wspólny interfejs (app/). Proces główny: wybór ekranu/okna, dźwięk systemu, zapis nagrań na dysk,
   mały pasek sterowania (niewidoczny na nagraniu), nakładka do zaznaczania obszaru i rysowania po ekranie, skróty globalne. */
const { app, BrowserWindow, ipcMain, Menu, shell, dialog, session, desktopCapturer, screen, protocol, net, globalShortcut, clipboard, nativeImage, powerSaveBlocker } = require('electron');
require('./menu-pol.js'); // Wklej pod prawym przyciskiem
const idle = require('./zajete.js'); // przed pierwszym ipcMain.handle
const { pathToFileURL } = require('url');
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
  { scheme: 'media', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, bypassCSP: true } },
]);
const fs = require('fs');
const path = require('path');
const saveDir = require('./paker-folder')('Nagrywanie ekranu', 'Screen Recorder', { get: () => cfg().folder, set: (d) => setCfg('folder', d) }); // Pulpit/Paker/<nazwa>, do zmiany w ustawieniach

let win = null, overlay = null, curLang = '', closing = false;
let chosen = { id: '', audio: false };
let normalBounds = null, compact = false, protect = true;
let wasMax = false, compactMid = null;
let cursorTimer = null, overlayDisplay = null, selectResolve = null, psb = -1;
const OK_URL = /^(https?:|mailto:)/i;
const MEDIA = ['mp4', 'webm', 'mkv', 'm4v', 'mov', 'gif', 'm4a', 'weba', 'ogg', 'mp3', 'wav'];
const isMedia = (p) => MEDIA.includes(path.extname(p).slice(1).toLowerCase());

function i18n() { try { return require(path.join(__dirname, 'app', 'i18n.js')); } catch { return null; } }
function appTitle(l) { const I = i18n(); return I ? I.APP_NAMES[l || I.pick('', [app.getLocale()])] || I.APP_NAMES.en : 'Screen Recorder by Paker'; }
function tr(k) { const I = i18n(); return I ? I.translator(curLang || I.pick('', [app.getLocale()]))(k) : k; }

/* ---------- ustawienia procesu głównego (folder nagrań) ---------- */
const CFG = () => path.join(app.getPath('userData'), 'config.json');
function cfg() { try { return JSON.parse(fs.readFileSync(CFG(), 'utf8')); } catch { return {}; } }
function setCfg(k, v) { const c = cfg(); c[k] = v; try { fs.writeFileSync(CFG(), JSON.stringify(c)); } catch { /* brak zapisu */ } }
function folder() {
  return saveDir();
}
function unique(dir, name) {
  const ext = path.extname(name), base = name.slice(0, name.length - ext.length);
  let p = path.join(dir, name), k = 2;
  while (fs.existsSync(p)) p = path.join(dir, `${base} (${k++})${ext}`);
  return p;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1180, height: 760, minWidth: 360, minHeight: 64, backgroundColor: '#0b101b',
    title: appTitle(), icon: path.join(__dirname, 'icon.png'), show: false,
    /* pasek tytułowy rysuje strona (32 px), dzięki temu podczas nagrywania przyciski okna mieszczą się w jednym rzędzie z resztą */
    ...(process.platform === 'darwin' ? {} : { titleBarStyle: 'hidden', titleBarOverlay: { color: '#141b2a', symbolColor: '#f3f6fb', height: 32 } }),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false },
  });
  win.setContentProtection(protect);
  win.once('ready-to-show', () => { win.show(); });
  /* próba w budowaniu: czy przyciski paska nagrywania mieszczą się w małym oknie */
  if (process.env.PAKER_BAR_TEST) win.webContents.once('did-finish-load', async () => {
    const out = process.env.PAKER_BAR_TEST, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    try {
      await wait(1500);
      const r = await win.webContents.executeJavaScript('window.pakerBarTest()');
      fs.writeFileSync(out + '.png', (await win.webContents.capturePage()).toPNG());
      win.maximize(); await wait(1200);
      r.big = await win.webContents.executeJavaScript("!document.documentElement.classList.contains('compact') && document.getElementById('recbar').hidden && document.querySelector('#main').getClientRects().length > 0");
      fs.writeFileSync(out + '-big.png', (await win.webContents.capturePage()).toPNG());
      fs.writeFileSync(out, JSON.stringify(r));
    } catch (err) { fs.writeFileSync(out, JSON.stringify({ error: String(err) })); }
    closing = true; app.quit();
  });
  win.loadURL('app://recorder/index.html');
  win.webContents.setWindowOpenHandler(({ url }) => { if (OK_URL.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { e.preventDefault(); if (OK_URL.test(url)) shell.openExternal(url); });
  win.on('close', (e) => { if (closing) return; e.preventDefault(); win.webContents.send('closeReq'); setTimeout(() => { if (win && !closing && win.webContents.isCrashed()) { closing = true; win.close(); } }, 2000); });
  win.on('maximize', () => { if (compact) win.webContents.send('bigReq'); }); // powiększony pasek = pełne okno programu
  win.on('closed', () => { win = null; closeOverlay(); for (const w of BrowserWindow.getAllWindows()) w.destroy(); });
}

/* ---------- nakładka: zaznaczanie obszaru, rysowanie, podświetlenie kursora ---------- */
function displayById(id) { const all = screen.getAllDisplays(); return all.find((d) => String(d.id) === String(id)) || screen.getDisplayNearestPoint(screen.getCursorScreenPoint()); }
function openOverlay(display, mode, opts) {
  closeOverlay();
  overlayDisplay = display;
  const b = display.bounds;
  overlay = new BrowserWindow({
    x: b.x, y: b.y, width: b.width, height: b.height, frame: false, transparent: true, resizable: false, movable: false,
    skipTaskbar: true, alwaysOnTop: true, focusable: mode === 'select', hasShadow: false, enableLargerThanScreen: true, show: false, backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'overlay-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false },
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlay.setBounds(b);
  if (mode !== 'select') overlay.setIgnoreMouseEvents(true, { forward: true });
  const q = new URLSearchParams({ mode, lang: curLang || '', cursor: opts && opts.cursor ? '1' : '' });
  overlay.loadURL('app://recorder/overlay.html?' + q.toString());
  overlay.once('ready-to-show', () => { if (!overlay) return; if (mode === 'select') { overlay.show(); overlay.focus(); } else overlay.showInactive(); });
  overlay.on('closed', () => { overlay = null; stopCursor(); if (selectResolve) { selectResolve(null); selectResolve = null; } });
  if (opts && opts.cursor) startCursor();
}
function closeOverlay() { stopCursor(); if (overlay) { const o = overlay; overlay = null; try { o.destroy(); } catch { /* już zamknięta */ } } }
function startCursor() {
  stopCursor();
  cursorTimer = setInterval(() => {
    if (!overlay || !overlayDisplay) return;
    const p = screen.getCursorScreenPoint(), b = overlayDisplay.bounds;
    overlay.webContents.send('cursor', { x: p.x - b.x, y: p.y - b.y });
  }, 16);
}
function stopCursor() { if (cursorTimer) clearInterval(cursorTimer); cursorTimer = null; }

/* ---------- pliki: odtwarzanie przez media:// z obsługą zakresów (przewijanie) ---------- */
const MIME = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', gif: 'image/gif', m4a: 'audio/mp4', weba: 'audio/webm', ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', png: 'image/png' };
function serveFile(req) {
  const u = new URL(req.url);
  const f = decodeURIComponent(u.searchParams.get('p') || '');
  let st; try { st = fs.statSync(f); } catch { return new Response('', { status: 404 }); }
  if (!st.isFile() || !(isMedia(f) || /\.png$/i.test(f))) return new Response('', { status: 403 });
  const type = MIME[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream';
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
  const toWeb = (s) => new ReadableStream({
    start(ctrl) { s.on('data', (c) => ctrl.enqueue(new Uint8Array(c))); s.on('end', () => ctrl.close()); s.on('error', (e) => ctrl.error(e)); },
    cancel() { s.destroy(); },
  });
  if (range) {
    let a = range[1] === '' ? Math.max(0, st.size - +range[2]) : +range[1];
    let z = range[1] !== '' && range[2] !== '' ? +range[2] : st.size - 1;
    z = Math.min(z, st.size - 1);
    if (a > z || a >= st.size) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${st.size}` } });
    return new Response(toWeb(fs.createReadStream(f, { start: a, end: z })), { status: 206, headers: { 'Content-Type': type, 'Content-Length': String(z - a + 1), 'Content-Range': `bytes ${a}-${z}/${st.size}`, 'Accept-Ranges': 'bytes' } });
  }
  return new Response(toWeb(fs.createReadStream(f)), { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(st.size), 'Accept-Ranges': 'bytes' } });
}

/* ---------- zapis nagrania kawałkami ---------- */
const writers = new Map(); let wid = 0;
async function finishWebm(part, ms) {
  /* dopisuje czas trwania do pliku WebM (nowy początek + reszta pliku) */
  const C = require(path.join(__dirname, 'app', 'core.js'));
  const fd = await fs.promises.open(part, 'r');
  const head = Buffer.alloc(Math.min(65536, (await fd.stat()).size));
  await fd.read(head, 0, head.length, 0); await fd.close();
  const fixed = C.fixWebm(new Uint8Array(head), ms);
  if (!fixed) return part;
  const out = part + '.fix';
  await new Promise((res, rej) => {
    const w = fs.createWriteStream(out);
    w.on('error', rej); w.on('finish', res);
    w.write(Buffer.from(fixed));
    const r = fs.createReadStream(part, { start: head.length });
    r.on('error', rej); r.pipe(w);
  });
  await fs.promises.rename(out, part);
  return part;
}

/* Aktualizacja otwartego programu (wznowienie.js). Nagrania, zrzuty i ustawienia są już na dysku; false = trwa nagranie, zapis, zaznaczanie albo edycja. */
async function saveWork() {
  if (!win || win.isDestroyed()) return true;
  if (writers.size || overlay || !(await idle())) return false;
  if (!(await win.webContents.executeJavaScript('window.RecApp && window.RecApp.mayClose ? window.RecApp.mayClose() : false'))) return false;
  win.webContents.session.flushStorageData();
  await new Promise((r) => setTimeout(r, 1000)); // Chromium zapisuje localStorage na dysk w osobnym procesie
  return !writers.size && !overlay && idle(0) && win.webContents.executeJavaScript('window.RecApp.mayClose()');
}

Menu.setApplicationMenu(null);
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });

  ipcMain.on('sync', (e, k) => {
    e.returnValue = k === 'version' ? app.getVersion() : k === 'platform' ? process.platform : k === 'folder' ? folder() : null;
  });
  ipcMain.on('setLang', (e, l) => { curLang = String(l); if (win) win.setTitle(appTitle(curLang)); });
  ipcMain.on('openUrl', (e, u) => { if (OK_URL.test(String(u))) shell.openExternal(String(u)); });
  ipcMain.on('closeNow', () => { closing = true; closeOverlay(); if (win) win.close(); });

  /* źródła: ekrany i okna z miniaturami */
  ipcMain.handle('sources', async () => {
    try {
      const ds = screen.getAllDisplays(), prim = screen.getPrimaryDisplay();
      const src = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 320, height: 180 }, fetchWindowIcons: true });
      const own = new Set([win, overlay].filter(Boolean).map((w) => w.getMediaSourceId()));
      return src.filter((x) => !own.has(x.id) && (x.id.startsWith('screen:') || (x.name && !x.thumbnail.isEmpty()))).map((x) => {
        const d = x.display_id ? ds.find((y) => String(y.id) === String(x.display_id)) : null;
        return {
          id: x.id, name: x.name, kind: x.id.startsWith('screen:') ? 'screen' : 'window', thumb: x.thumbnail.isEmpty() ? '' : x.thumbnail.toDataURL(),
          icon: x.appIcon && !x.appIcon.isEmpty() ? x.appIcon.toDataURL() : '', display: d ? { id: d.id, w: d.size.width, h: d.size.height, scale: d.scaleFactor, primary: d.id === prim.id } : null,
        };
      });
    } catch { return []; }
  });
  ipcMain.handle('choose', (e, id, audio) => { chosen = { id: String(id), audio: !!audio }; return true; });
  ipcMain.handle('displays', () => screen.getAllDisplays().map((d) => ({ id: d.id, w: d.size.width, h: d.size.height, scale: d.scaleFactor, primary: d.id === screen.getPrimaryDisplay().id })));

  /* folder nagrań i pliki */
  ipcMain.handle('pickFolder', async () => {
    const r = await dialog.showOpenDialog(win, { defaultPath: folder(), properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled || !r.filePaths[0]) return null;
    setCfg('folder', r.filePaths[0]); return folder();
  });
  ipcMain.handle('list', () => {
    /* nagrania z wcześniejszych wersji (Wideo/Paker) zostają na liście */
    return [...new Set([folder(), path.join(app.getPath('videos'), 'Paker')])].flatMap((dir) => {
      try {
        return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isFile() && isMedia(d.name))
          .map((d) => { const p = path.join(dir, d.name); const st = fs.statSync(p); return { path: p, name: d.name, size: st.size, mtime: st.mtimeMs }; });
      } catch { return []; }
    }).sort((a, b) => b.mtime - a.mtime);
  });
  ipcMain.handle('recOpen', async (e, name) => {
    const final = unique(folder(), path.basename(String(name)));
    const part = final + '.part';
    const fd = await fs.promises.open(part, 'w');
    const id = ++wid; writers.set(id, { fd, part, final, q: Promise.resolve(), size: 0 });
    if (psb < 0) psb = powerSaveBlocker.start('prevent-display-sleep');
    return id;
  });
  ipcMain.handle('recWrite', (e, id, data) => {
    const w = writers.get(id); if (!w) return false;
    const buf = Buffer.from(data);
    w.q = w.q.then(() => w.fd.write(buf)).then(() => { w.size += buf.length; });
    return w.q.then(() => w.size, () => -1);
  });
  ipcMain.handle('recClose', async (e, id, ms, webm) => {
    const w = writers.get(id); if (!w) return null;
    writers.delete(id);
    if (psb >= 0 && !writers.size) { powerSaveBlocker.stop(psb); psb = -1; }
    try {
      await w.q; await w.fd.close();
      if (!w.size) { await fs.promises.unlink(w.part).catch(() => {}); return null; }
      if (webm) await finishWebm(w.part, +ms || 0).catch(() => {});
      const final = fs.existsSync(w.final) ? unique(path.dirname(w.final), path.basename(w.final)) : w.final;
      await fs.promises.rename(w.part, final);
      const st = fs.statSync(final);
      return { path: final, name: path.basename(final), size: st.size, mtime: st.mtimeMs };
    } catch { return null; }
  });
  ipcMain.handle('saveFile', async (e, name, data) => {
    try { const p = unique(folder(), path.basename(String(name))); await fs.promises.writeFile(p, Buffer.from(data)); const st = fs.statSync(p); return { path: p, name: path.basename(p), size: st.size, mtime: st.mtimeMs }; } catch { return null; }
  });
  ipcMain.handle('trash', async (e, p) => { try { await shell.trashItem(String(p)); return true; } catch { return false; } });
  ipcMain.handle('rename', async (e, p, n) => {
    const src = String(p), name = path.basename(String(n)), dst = path.join(path.dirname(src), name);
    if (!name || fs.existsSync(dst)) return null;
    try { await fs.promises.rename(src, dst); return dst; } catch { return null; }
  });
  ipcMain.on('showFile', (e, f) => { try { shell.showItemInFolder(String(f)); } catch { /* brak pliku */ } });
  ipcMain.on('openFolder', () => { shell.openPath(folder()); });
  ipcMain.on('openPath', (e, f) => { const p = String(f); if (isMedia(p)) shell.openPath(p); });
  ipcMain.handle('copyImage', (e, data) => { try { clipboard.writeImage(nativeImage.createFromBuffer(Buffer.from(data))); return true; } catch { return false; } });

  ipcMain.handle('copyText', (e, t) => { try { clipboard.writeText(String(t)); return true; } catch { return false; } });
/* własna mała chmurka zamiast powiadomień systemu: działa tak samo wszędzie i nie zabiera skupienia */
  let note = null, noteTm = null;
  ipcMain.on('notify', (e, title, body) => {
    clearTimeout(noteTm); if (note) note.destroy();
    const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea, w = 360, h = 104;
    const n = note = new BrowserWindow({ x: a.x + a.width - w - 16, y: a.y + a.height - h - 16, width: w, height: h, frame: false, resizable: false, movable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true, show: false, backgroundColor: '#141b2a', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
    n.setAlwaysOnTop(true, 'screen-saver');
    n.loadURL('app://recorder/note.html?' + new URLSearchParams({ t: String(title).slice(0, 80), b: String(body).slice(0, 220) }));
    n.once('ready-to-show', () => { if (!n.isDestroyed()) n.showInactive(); });
    n.on('closed', () => { if (note === n) note = null; });
    noteTm = setTimeout(() => { if (!n.isDestroyed()) n.destroy(); }, 4500);
  });
  /* fragment ekranu, na którym jest kursor (do odczytu tekstu); okno wraca tylko wtedy, gdy było widoczne */
  ipcMain.handle('grabRegion', async () => {
    if (overlay || !win) return null; // trwa rysowanie albo inne zaznaczanie
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()), back = win.isVisible() && !win.isMinimized() && !compact;
    if (back) win.hide();
    try {
      const r = await new Promise((res) => { selectResolve = res; openOverlay(d, 'select', {}); });
      if (!r) return null;
      await new Promise((ok) => setTimeout(ok, 250));
      const src = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) } });
      const s = src.find((x) => String(x.display_id) === String(d.id)) || (src.length === 1 ? src[0] : null);
      if (!s || s.thumbnail.isEmpty()) return null;
      const z = s.thumbnail.getSize(), kx = z.width / d.size.width, ky = z.height / d.size.height;
      const x = Math.max(0, Math.round(r.x * kx)), y = Math.max(0, Math.round(r.y * ky));
      return s.thumbnail.crop({ x, y, width: Math.min(z.width - x, Math.round(r.w * kx)), height: Math.min(z.height - y, Math.round(r.h * ky)) }).toPNG();
    } catch { return null; } finally { if (back && win) win.show(); }
  });

  /* zrzut ekranu w pełnej rozdzielczości */
  ipcMain.handle('capture', async (e, id) => {
    const wasVisible = win && win.isVisible() && !compact;
    try {
      if (wasVisible) win.hide();
      await new Promise((r) => setTimeout(r, 350));
      const all = screen.getAllDisplays();
      const sid = String(id || '');
      const big = (d) => ({ width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) });
      const maxD = all.reduce((a, d) => (d.size.width * d.scaleFactor > a.size.width * a.scaleFactor ? d : a), all[0]);
      const kind = sid.startsWith('window:') ? 'window' : 'screen';
      const src = await desktopCapturer.getSources({ types: [kind], thumbnailSize: big(maxD) });
      const pick = src.find((x) => x.id === sid) || (kind === 'screen' ? (src.find((x) => String(x.display_id) === String(screen.getPrimaryDisplay().id)) || src[0]) : null);
      return pick && !pick.thumbnail.isEmpty() ? pick.thumbnail.toPNG() : null;
    } catch { return null; }
    finally { if (wasVisible && win) { win.show(); } }
  });

  /* mały pasek sterowania podczas nagrywania */
  const barSize = (w, h) => {
    const W = Math.max(200, +w | 0), H = Math.max(28, +h | 0), o = win.getBounds(), c = win.getContentBounds();
    const top = Math.max(0, c.y - o.y), mid = compactMid === null ? c.x + c.width / 2 : compactMid; compactMid = null;
    win.setContentBounds({ x: Math.round(mid - W / 2), y: o.y + top, width: W, height: H });
    const n = win.getContentBounds(); // skala ekranu potrafi zgubić kilka pikseli
    if (n.height < H || n.width < W) { const b = win.getBounds(); win.setBounds({ x: b.x, y: b.y, width: b.width + Math.max(0, W - n.width), height: b.height + Math.max(0, H - n.height) }); }
  };
  ipcMain.on('compact', (e, on, w, h) => {
    if (!win) return;
    if (on && !compact) {
      wasMax = win.isMaximized(); normalBounds = win.getNormalBounds();
      const d = screen.getDisplayMatching(win.getBounds()).workArea;
      if (win.isFullScreen()) win.setFullScreen(false);
      if (wasMax) win.unmaximize();
      compact = true; compactMid = d.x + d.width / 2;
      win.setMinimumSize(200, 28);
      win.setPosition(Math.round(d.x + d.width / 2 - 190), d.y + 4);
      barSize(w || 380, h || 30);
      win.setAlwaysOnTop(true, 'screen-saver'); win.setSkipTaskbar(false);
    } else if (!on && compact) {
      compact = false; win.setAlwaysOnTop(false); win.setMinimumSize(360, 64);
      if (win.isMaximized()) win.unmaximize();
      if (normalBounds) win.setBounds(normalBounds);
      if (wasMax) win.maximize();
      win.show(); win.focus();
    }
  });
  ipcMain.on('compactSize', (e, w, h) => { if (win && compact && !win.isMaximized() && !win.isMinimized()) barSize(w, h); });
  ipcMain.on('titleBar', (e, color, symbolColor, height) => { try { if (win && process.platform !== 'darwin') win.setTitleBarOverlay({ color, symbolColor, height }); } catch { /* system bez takiego paska */ } });
  ipcMain.on('protect', (e, on) => { protect = !!on; if (win) win.setContentProtection(protect); });
  ipcMain.on('minimize', () => { if (win) win.minimize(); });
  ipcMain.on('focusMain', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });

  /* nakładka */
  ipcMain.handle('selectRegion', (e, displayId) => new Promise((res) => {
    const d = displayById(displayId);
    selectResolve = (r) => res(r ? Object.assign(r, { display: d.id, dw: d.size.width, dh: d.size.height }) : null);
    if (win && !compact) win.hide();
    openOverlay(d, 'select', {});
  }).finally(() => { if (win && !compact) win.show(); }));
  ipcMain.on('regionDone', (e, r) => { const f = selectResolve; selectResolve = null; closeOverlay(); if (f) f(r && r.w > 4 && r.h > 4 ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) } : null); });
  ipcMain.on('overlayOpen', (e, displayId, cursor) => { openOverlay(displayById(displayId), 'draw', { cursor: !!cursor }); });
  ipcMain.on('overlayClose', () => closeOverlay());
  ipcMain.on('overlayDraw', (e, on, tool, color) => {
    if (!overlay) return;
    overlay.setIgnoreMouseEvents(!on, { forward: true });
    overlay.setFocusable(!!on);
    if (on) overlay.focus();
    overlay.webContents.send('draw', { on: !!on, tool: String(tool || 'pen'), color: String(color || '#ff3b30') });
  });
  ipcMain.on('overlayClear', () => { if (overlay) overlay.webContents.send('clear'); });
  ipcMain.on('overlayExit', () => { if (win) win.webContents.send('hotkey', 'drawOff'); });

  /* skróty globalne */
  const KEYS = { 'CommandOrControl+Alt+R': 'toggle', 'CommandOrControl+Alt+P': 'pause', 'CommandOrControl+Alt+S': 'shot', 'CommandOrControl+Alt+T': 'text', 'CommandOrControl+Alt+D': 'draw' };
  function regKeys() { for (const [k, a] of Object.entries(KEYS)) { try { globalShortcut.register(k, () => { if (win) win.webContents.send('hotkey', a); }); } catch { /* skrót zajęty */ } } }

  app.whenReady().then(() => {
    const root = path.join(__dirname, 'app');
    protocol.handle('app', (req) => {
      const u = new URL(req.url); const f = path.normalize(path.join(root, decodeURIComponent(u.pathname)));
      if (!f.startsWith(root)) return new Response('', { status: 403 });
      return net.fetch(pathToFileURL(f).toString());
    });
    protocol.handle('media', serveFile);
    const ses = session.defaultSession;
    ses.setPermissionRequestHandler((wc, permission, cb) => cb(['media', 'display-capture', 'clipboard-sanitized-write', 'clipboard-read', 'fullscreen'].includes(permission)));
    ses.setPermissionCheckHandler((wc, permission) => ['media', 'display-capture', 'clipboard-sanitized-write', 'clipboard-read', 'fullscreen'].includes(permission));
    ses.setDisplayMediaRequestHandler(async (req, cb) => {
      try {
        const src = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 0, height: 0 } });
        const s = src.find((x) => x.id === chosen.id) || src.find((x) => x.id.startsWith('screen:'));
        if (!s) return cb({});
        const out = { video: s };
        if (chosen.audio && req.audioRequested !== false && process.platform !== 'linux') out.audio = 'loopback';
        cb(out);
      } catch { cb({}); }
    });
    createWindow();
    regKeys();
    require('./wznowienie.js')(app, saveWork);
  });
  app.on('will-quit', () => { globalShortcut.unregisterAll(); });
  app.on('window-all-closed', () => app.quit());
}
