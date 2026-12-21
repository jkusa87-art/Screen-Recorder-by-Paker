/* Nagrywanie ekranu by Paker — funkcje bez interfejsu (czas, rozmiary, formaty, WebM, układ kamerki).
   GPL-3.0, (C) 2026 PakerSoft (pakersoft.com) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PakerRec = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const pad = (n, w) => String(n).padStart(w || 2, '0');

  /** 65000 -> "01:05", 3723000 -> "1:02:03" */
  function fmtTime(ms) {
    const s = Math.max(0, Math.floor((+ms || 0) / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return h ? `${h}:${pad(m)}:${pad(x)}` : `${pad(m)}:${pad(x)}`;
  }

  function fmtSize(b) {
    b = +b || 0;
    if (b < 1024) return b + ' B';
    const u = ['KB', 'MB', 'GB', 'TB']; let i = -1;
    do { b /= 1024; i++; } while (b >= 1024 && i < u.length - 1);
    return b.toFixed(b < 10 ? 2 : b < 100 ? 1 : 0) + ' ' + u[i];
  }

  /** czy wersja a jest nowsza niż b (1.0.10 > 1.0.9) */
  function newer(a, b) {
    const x = String(a).split('.').map((n) => parseInt(n, 10) || 0), y = String(b).split('.').map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; }
    return false;
  }

  /** nazwa pliku bez znaków niedozwolonych w Windows */
  function safeName(s) {
    return String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 150) || 'video';
  }

  /** "Nagranie 2026-12-19 17-05-03.mp4" */
  function fileName(prefix, ext, d) {
    d = d || new Date();
    const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
    return safeName(prefix + ' ' + stamp) + '.' + ext;
  }

  const VIDEO_EXT = ['mp4', 'webm', 'mkv', 'm4v', 'mov', 'gif', 'm4a', 'weba', 'ogg', 'mp3', 'wav'];
  const ext = (n) => { const m = /\.([^.\\/]+)$/.exec(String(n || '')); return m ? m[1].toLowerCase() : ''; };
  const isMedia = (n) => VIDEO_EXT.includes(ext(n));
  const isAudio = (n) => ['m4a', 'weba', 'ogg', 'mp3', 'wav'].includes(ext(n));
  const stem = (n) => String(n || '').replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '');

  /** Wybiera format nagrania obsługiwany przez przeglądarkę.
      want: 'mp4' | 'webm'; audioOnly: tylko dźwięk. Zwraca { mime, ext }. */
  function pickMime(supported, want, audioOnly) {
    const ok = (m) => { try { return !!supported(m); } catch (e) { return false; } };
    const MP4 = audioOnly
      ? ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4;codecs=opus', 'audio/mp4']
      : ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.4d0033,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1,opus', 'video/mp4;codecs=avc1', 'video/mp4'];
    const WEBM = audioOnly
      ? ['audio/webm;codecs=opus', 'audio/webm']
      : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const order = want === 'webm' ? WEBM.concat(MP4) : MP4.concat(WEBM);
    for (const m of order) if (ok(m)) return { mime: m, ext: /mp4/.test(m) ? (audioOnly ? 'm4a' : 'mp4') : (audioOnly ? 'weba' : 'webm') };
    return { mime: '', ext: audioOnly ? 'weba' : 'webm' };
  }

  /** bitrate wideo (bit/s) dla jakości 1..4 */
  function bitrate(w, h, fps, q) {
    const bpp = [0.04, 0.07, 0.11, 0.18][Math.min(3, Math.max(0, (q | 0) - 1))];
    return Math.round(Math.min(80e6, Math.max(1e6, w * h * (fps || 30) * bpp)));
  }

  /** rozmiar po ograniczeniu wysokości (0 = oryginał), zawsze parzysty */
  function fitSize(w, h, maxH) {
    w = Math.max(2, w | 0); h = Math.max(2, h | 0);
    if (maxH && h > maxH) { w = Math.round(w * maxH / h); h = maxH; }
    return { w: w - (w % 2), h: h - (h % 2) };
  }

  /** Miejsce kamerki na nagraniu W×H. pos: tl|tr|bl|br, size: 10..40 (% krótszego boku), ratio: proporcje obrazu z kamerki */
  function camRect(W, H, pos, size, shape, ratio) {
    const base = Math.min(W, H) * Math.min(60, Math.max(8, +size || 25)) / 100;
    let w, h;
    if (shape === 'circle') { w = h = base; } else { h = base; w = base * (ratio || 16 / 9); }
    const m = Math.round(Math.min(W, H) * 0.025);
    const x = /l$/.test(pos) ? m : W - w - m;
    const y = /^t/.test(pos) ? m : H - h - m;
    return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
  }

  /** zaznaczenie w pikselach ekranu (DIP) -> piksele obrazu wideo; wynik w granicach i parzysty */
  function scaleRect(r, srcW, srcH, vidW, vidH) {
    const kx = vidW / srcW, ky = vidH / srcH;
    let x = Math.round(r.x * kx), y = Math.round(r.y * ky), w = Math.round(r.w * kx), h = Math.round(r.h * ky);
    x = Math.max(0, Math.min(vidW - 2, x)); y = Math.max(0, Math.min(vidH - 2, y));
    w = Math.max(2, Math.min(vidW - x, w)); h = Math.max(2, Math.min(vidH - y, h));
    return { x, y, w: w - (w % 2), h: h - (h % 2) };
  }

  /* ---------------- WebM: dopisanie czasu trwania ----------------
     MediaRecorder zapisuje WebM bez czasu trwania (odtwarzacze nie pozwalają przewijać).
     fixWebm(head, ms) dostaje początek pliku (z całym elementem Info) i zwraca nowy początek,
     którym należy zastąpić te bajty. Gdy nie da się poprawić – null. */
  function readVint(b, p, keepMarker) {
    const first = b[p]; if (first === undefined || first === 0) return null;
    let len = 1, mask = 0x80;
    while (!(first & mask)) { len++; mask >>= 1; }
    if (p + len > b.length) return null;
    let v = keepMarker ? first : first & (mask - 1), allOnes = (first & (mask - 1)) === mask - 1;
    for (let i = 1; i < len; i++) { v = v * 256 + b[p + i]; if (b[p + i] !== 0xff) allOnes = false; }
    return { v, len, unknown: !keepMarker && allOnes };
  }
  function fixWebm(head, ms) {
    const b = head instanceof Uint8Array ? head : new Uint8Array(head);
    let p = 0;
    const ebml = readVint(b, p, true); if (!ebml || ebml.v !== 0x1a45dfa3) return null;
    const es = readVint(b, p + ebml.len); if (!es) return null;
    p += ebml.len + es.len + es.v;
    const seg = readVint(b, p, true); if (!seg || seg.v !== 0x18538067) return null;
    const ss = readVint(b, p + seg.len); if (!ss) return null;
    p += seg.len + ss.len;
    while (p < b.length) {
      const id = readVint(b, p, true); if (!id) return null;
      const sz = readVint(b, p + id.len); if (!sz || sz.unknown) return null;
      const dataStart = p + id.len + sz.len, end = dataStart + sz.v;
      if (id.v === 0x114d9b74) return null; // SeekHead: przesunięcie zepsułoby odnośniki
      if (id.v === 0x1549a966) {
        if (end > b.length) return null;
        let scale = 1e6, q = dataStart; const kids = [];
        while (q < end) {
          const cid = readVint(b, q, true), cs = readVint(b, q + (cid ? cid.len : 0));
          if (!cid || !cs) return null;
          const ce = q + cid.len + cs.len + cs.v;
          if (cid.v === 0x2ad7b1) { let v = 0; for (let i = q + cid.len + cs.len; i < ce; i++) v = v * 256 + b[i]; scale = v || 1e6; }
          if (cid.v !== 0x4489) kids.push(b.subarray(q, ce));
          q = ce;
        }
        const dur = new Uint8Array(11); dur[0] = 0x44; dur[1] = 0x89; dur[2] = 0x88;
        new DataView(dur.buffer).setFloat64(3, ms * 1e6 / scale);
        const bodyLen = kids.reduce((n, k) => n + k.length, 0) + dur.length;
        const info = new Uint8Array(4 + 8 + bodyLen);
        info.set([0x15, 0x49, 0xa9, 0x66], 0);
        info[4] = 0x01; let L = bodyLen; for (let i = 11; i >= 5; i--) { info[i] = L & 255; L = Math.floor(L / 256); }
        let o = 12; for (const k of kids) { info.set(k, o); o += k.length; } info.set(dur, o);
        const out = new Uint8Array(p + info.length + (b.length - end));
        out.set(b.subarray(0, p), 0); out.set(info, p); out.set(b.subarray(end), p + info.length);
        return out;
      }
      if (id.v === 0x1f43b675 || id.v === 0x1654ae6b) return null; // Cluster/Tracks przed Info – nietypowy plik
      p = end;
    }
    return null;
  }

  /** Harmonogram: ms do startu (ujemne = już minęło). when: "2026-12-19T18:30" */
  function msUntil(when, now) {
    const t = new Date(when).getTime();
    return isNaN(t) ? NaN : t - (now == null ? Date.now() : now);
  }

  /** Słowniki inne niż angielski nie znają znaku „@” i czytają go jako Q, G lub ©: poprawia adresy e-mail. */
  function fixMail(t) { return String(t).replace(/([\p{Ll}\d._-])(?:[QG][©®]|[QG©®])\s?(?=[\p{Ll}\d-]+(?:\.[\p{Ll}\d-]+)*\.[a-z]{2,6}(?![\p{L}\d]))/gu, '$1@'); }
  /** Dane, które zwykle trzeba ukryć na zrzucie: e-mail, telefon, numer karty, konta, PESEL, NIP.
   lines: wiersze słów {t,x,y,w,h}. Zwraca prostokąty do zakrycia. Woli zakryć za dużo niż za mało. */
  function sensitive(lines) {
    const out = [];
    const box = (ws) => { const x = Math.min(...ws.map((w) => w.x)), y = Math.min(...ws.map((w) => w.y)); return { x, y, w: Math.max(...ws.map((w) => w.x + w.w)) - x, h: Math.max(...ws.map((w) => w.y + w.h)) - y }; };
    for (const l of lines || []) {
      let i = 0;
      while (i < l.length) {
        const t = String(l[i].t);
        if (/@/.test(t)) { // „jan @ firma.pl” też bywa rozdzielone
          let a = i, z = i; if (/^@/.test(t) && a > 0) a--; if (/@$/.test(t) && z < l.length - 1) z++;
          out.push(box(l.slice(a, z + 1))); i = z + 1; continue;
        }
        const num = (s) => /^[(+]?[A-Z]{0,2}[\d\s().\-/]*\d[\d().\-/]*[,.;:)]?$/.test(s) && !/^\d{1,4}[./-]\d{1,2}[./-]\d{1,4}[,.;:]?$/.test(s); // bez dat
        let z = i, digits = 0;
        while (z < l.length && num(String(l[z].t))) { digits += String(l[z].t).replace(/\D/g, '').length; z++; }
        if (z > i) { if (digits >= 9) out.push(box(l.slice(i, z))); i = z; } else i++;
      }
    }
    return out;
  }
  return { sensitive, fixMail, fmtTime, fmtSize, newer, safeName, fileName, ext, stem, isMedia, isAudio, pickMime, bitrate, fitSize, camRect, scaleRect, fixWebm, readVint, msUntil };
});
