// Aktualizacja otwartego programu: w czasie nagrania, zaznaczania i edycji program odmawia, a w spokoju zamyka się i niczego nie gubi.
// Uruchomienie: xvfb-run -a node tests/wznowienie.cjs
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('node:assert/strict'), { spawn } = require('child_process');
const desk = path.join(__dirname, '..', 'desktop');
if (!process.versions.electron) {
  const electron = require(require.resolve('electron', { paths: [desk] })), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'paker-wznow-'));
  const step = (n) => new Promise((ok) => { spawn(electron, ['--no-sandbox', __filename, n], { stdio: 'inherit', env: { ...process.env, PROBA: tmp, PAKER_WZNOWIENIE: path.join(tmp, 'prosby') } }).on('exit', ok); });
  (async () => { for (const n of ['praca', 'powrot']) { assert.equal(await step(n), 0, 'krok: ' + n); console.log('✓', n); } fs.rmSync(tmp, { recursive: true, force: true }); })().catch((e) => { console.error(e.message); process.exit(1); });
} else {
  const { app, BrowserWindow } = require('electron'), tmp = process.env.PROBA, step = process.argv.at(-1), sleep = (n) => new Promise((r) => setTimeout(r, n));
  const asks = process.env.PAKER_WZNOWIENIE, data = path.join(tmp, 'dane'), id = path.basename(process.execPath).replace(/\.exe$/i, '');
  app.setPath('userData', data); app.setPath('desktop', path.join(tmp, 'pulpit')); process.argv.splice(1, process.argv.length, desk);
  setTimeout(() => { console.error('za długo'); app.exit(9); }, 90000);
  const wait = async (f, what) => { for (let i = 0; i < 400; i++) { try { if (await f()) return; } catch { /* jeszcze nie */ } await sleep(60); } throw new Error('czas minął: ' + what); };
  const js = (s) => BrowserWindow.getAllWindows()[0].webContents.executeJavaScript(s);
  const ask = () => { const f = path.join(asks, id + '-' + Date.now() + '.zamknij'); fs.writeFileSync(f, ''); return f; }; // po zgodzie program sam kończy się kodem 0
  const refuses = async (what) => { const f = ask(); await wait(() => !fs.existsSync(f), what); await sleep(400); }; // skasowana prośba = odmowa, program działa dalej
  require(path.join(desk, 'main.js'));
  app.whenReady().then(async () => {
    await wait(() => fs.existsSync(path.join(asks, id + '.gotowy')), 'gotowy');
    await wait(() => js('!!(window.RecApp && RecApp.mayClose)'), 'program');
    const dlg = (h) => js(`(()=>{const d=document.querySelector('#dlg');d.innerHTML=${JSON.stringify(h)};d.hidden=!d.innerHTML})()`);
    if (step === 'praca') {
      const rec = await js("paker.recOpen('Nagranie.webm')"); await refuses('odmowa w czasie nagrania'); await js(`paker.recWrite(${rec}, new Uint8Array(2000))`); const it = await js(`paker.recClose(${rec}, 1000, false)`); assert.equal(fs.statSync(it.path).size, 2000);
      await dlg('<canvas></canvas>'); await refuses('odmowa w czasie edycji zrzutu'); await dlg('');
      const region = js("paker.selectRegion('')"); await sleep(300); await refuses('odmowa w czasie zaznaczania'); BrowserWindow.getAllWindows().filter((w) => /overlay/.test(w.webContents.getURL())).forEach((w) => w.close()); assert.equal(await region, null);
      await js("localStorage.setItem('proba', 'zostaje')"); await dlg('<p>Zapisano</p>'); ask();
    } else { assert.equal(await js("localStorage.getItem('proba')"), 'zostaje', 'ustawienia zapisane'); assert.equal((await js('paker.list()')).length, 1, 'nagranie jest na liście'); app.exit(0); }
  }).catch((e) => { console.error(e); app.exit(1); });
}
