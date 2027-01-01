// Testy bez zależności: czas, rozmiary, formaty, WebM, układ kamerki, tłumaczenia.
globalThis.self = globalThis;
const assert = require('assert');
const C = require('../shared/core.js');
const I = require('../shared/i18n.js');
assert.strictEqual(C.fmtTime(65000), '01:05');
assert.strictEqual(C.fmtTime(3723000), '1:02:03');
assert.strictEqual(C.fmtTime(-5), '00:00');
assert.strictEqual(C.fmtSize(1536), '1.50 KB');
assert.ok(C.newer('1.0.10', '1.0.9') && !C.newer('1.0.0', '1.0.0'));
assert.strictEqual(C.safeName('a/b:c*?'), 'a_b_c_');
assert.strictEqual(C.fileName('Nagranie', 'mp4', new Date(2026, 11, 19, 7, 5, 3)), 'Nagranie 2026-12-19 07-05-03.mp4');
assert.ok(C.isMedia('x.MP4') && C.isMedia('a.webm') && !C.isMedia('a.txt') && C.isAudio('a.m4a'));
assert.strictEqual(C.stem('C:\\Filmy\\nagranie.1.mp4'), 'nagranie.1');
// wybór formatu
const sup = (list) => (m) => list.includes(m);
assert.deepStrictEqual(C.pickMime(sup(['video/webm;codecs=vp9,opus']), 'mp4'), { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' });
assert.deepStrictEqual(C.pickMime(sup(['video/mp4;codecs=avc1,mp4a.40.2', 'video/webm']), 'mp4'), { mime: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' });
assert.deepStrictEqual(C.pickMime(sup(['video/mp4', 'video/webm;codecs=vp8,opus']), 'webm'), { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' });
assert.deepStrictEqual(C.pickMime(sup(['audio/webm;codecs=opus']), 'mp4', true), { mime: 'audio/webm;codecs=opus', ext: 'weba' });
assert.ok(C.bitrate(1920, 1080, 30, 3) > 4e6 && C.bitrate(320, 200, 15, 1) === 1e6);
assert.deepStrictEqual(C.fitSize(2560, 1440, 1080), { w: 1920, h: 1080 });
assert.deepStrictEqual(C.fitSize(1365, 767, 0), { w: 1364, h: 766 });
const r = C.camRect(1920, 1080, 'br', 25, 'circle');
assert.strictEqual(r.w, 270); assert.strictEqual(r.x + r.w, 1920 - 27); assert.strictEqual(r.y + r.h, 1080 - 27);
assert.deepStrictEqual(C.scaleRect({ x: 100, y: 50, w: 200, h: 100 }, 1280, 720, 2560, 1440), { x: 200, y: 100, w: 400, h: 200 });
assert.deepStrictEqual(C.scaleRect({ x: 1270, y: 0, w: 200, h: 100 }, 1280, 720, 1280, 720), { x: 1270, y: 0, w: 10, h: 100 });
// WebM: nagłówek EBML + Segment (rozmiar nieznany) + Info bez Duration + Cluster
const ebml = [0x1a, 0x45, 0xdf, 0xa3, 0x84, 0x42, 0x86, 0x81, 0x01];
const info = [0x15, 0x49, 0xa9, 0x66, 0x88, 0x2a, 0xd7, 0xb1, 0x83, 0x0f, 0x42, 0x40, 0x00].slice(0, 12);
info[4] = 0x80 | 7; // 7 bajtów: TimecodeScale = 1000000
const seg = [0x18, 0x53, 0x80, 0x67, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff];
const cluster = [0x1f, 0x43, 0xb6, 0x75, 0x81, 0x00];
const file = new Uint8Array([].concat(ebml, seg, info, cluster));
const fixed = C.fixWebm(file, 12345);
assert.ok(fixed && fixed.length === file.length + 8 + 11 - 1);
// znajdź Duration i sprawdź wartość
let p = -1; for (let i = 0; i < fixed.length - 1; i++) if (fixed[i] === 0x44 && fixed[i + 1] === 0x89) { p = i; break; }
assert.ok(p > 0 && fixed[p + 2] === 0x88);
assert.strictEqual(new DataView(fixed.buffer, fixed.byteOffset).getFloat64(p + 3), 12345);
assert.deepStrictEqual(Array.from(fixed.slice(-6)), cluster);
// drugi raz: Duration zastąpione, długość ta sama
const fixed2 = C.fixWebm(fixed, 999);
assert.strictEqual(fixed2.length, fixed.length);
assert.strictEqual(C.fixWebm(new Uint8Array([1, 2, 3]), 1), null);
assert.ok(Math.abs(C.msUntil('2026-01-01T00:01', new Date('2026-01-01T00:00').getTime()) - 60000) < 1);
// tłumaczenia
assert.strictEqual(I.pick('', ['cs-CZ']), 'cs');
assert.strictEqual(I.pick('', ['ja-JP']), 'en');
assert.strictEqual(I.translator('de')('Zatrzymaj'), 'Stopp');
assert.strictEqual(I.translator('en')('Zapisano „{n}”.', { n: 'a.mp4' }), 'Saved “a.mp4”.');
for (const k of Object.keys(I.D)) assert.strictEqual(I.D[k].length, 13, k);
assert.strictEqual(Object.keys(I.APP_NAMES).length, 14);
console.log('Testy OK');
// dane do ukrycia na zrzucie
const L = (s) => [s.split(' ').map((t, i) => ({ t, x: i * 50, y: 10, w: 45, h: 12 }))];
const hid = (s) => C.sensitive(L(s)).map((q) => [q.x, q.w]);
assert.deepStrictEqual(hid('Kontakt: jan.kowalski@firma.pl teraz'), [[50, 45]]);
assert.deepStrictEqual(hid('jan @ firma.pl'), [[0, 145]]);
assert.deepStrictEqual(hid('tel. +48 600 100 200'), [[50, 195]]);
assert.deepStrictEqual(hid('Konto 61 1090 1014 0000 0712 1981 2874'), [[50, 345]]);
assert.deepStrictEqual(hid('Karta 4111-1111-1111-1111, ważna'), [[50, 45]]);
assert.deepStrictEqual(hid('PESEL 90010112345'), [[50, 45]]);
assert.deepStrictEqual(hid('NIP: PL5265877635'), [[50, 45]]);
for (const s of ['Faktura FV/1/12/2026 z dnia 2026-12-21', 'Kwota 1 143,65 zł', 'Windows 11 24H2', 'godz. 12:30 21.12.2026', '']) assert.deepStrictEqual(hid(s), [], s);
assert.strictEqual(C.fixMail('jan.kowalskiQfirma.pl, anna-nowakQ©example.com biuroG sklep24.pl x©a.b.com.pl'), 'jan.kowalski@firma.pl, anna-nowak@example.com biuro@sklep24.pl x@a.b.com.pl');
for (const s of ['© firma.pl', 'IQ test.', 'Zobacz GUS.pl', 'wersja 2.0 Q4.', 'LG firma.pl']) assert.strictEqual(C.fixMail(s), s, s);
// GIF: zapis i odczyt z powrotem (mały odczyt tylko do testów)
{
  const G = require('../shared/lib/paker-gif.js');
  const czytaj = (b) => {
    const s = (i) => b[i] | b[i + 1] << 8, W = s(6), H = s(8), ek = new Uint8Array(W * H * 3), kl = []; let p = 13, pusty = -1, czas = 0, petla = false;
    assert.strictEqual(String.fromCharCode(...b.slice(0, 6)), 'GIF89a');
    while (b[p] !== 0x3B) {
      if (b[p] === 0x21) { if (b[p + 1] === 0xF9) { pusty = b[p + 3] & 1 ? b[p + 6] : -1; czas = s(p + 4) * 10; } else petla = true; p += 2; while (b[p]) p += b[p] + 1; p++; continue; }
      assert.strictEqual(b[p], 0x2C); const x = s(p + 1), y = s(p + 3), w = s(p + 5), h = s(p + 7), n = 2 << (b[p + 9] & 7), pal = b.slice(p + 10, p + 10 + n * 3); p += 10 + n * 3;
      const m = b[p++], dane = []; while (b[p]) { dane.push(...b.slice(p + 1, p + 1 + b[p])); p += b[p] + 1; } p++;
      let bit = 0, sz = m + 1, t, st = null; const C0 = 1 << m, wy = [], zeruj = () => { t = []; for (let i = 0; i < C0 + 2; i++) t.push([i]); sz = m + 1; st = null; };
      zeruj();
      for (;;) {
        let k = 0; for (let i = 0; i < sz; i++, bit++) k |= (dane[bit >> 3] >> (bit & 7) & 1) << i;
        if (k === C0) { zeruj(); continue; } if (k === C0 + 1) break;
        assert.ok(k < t.length || k === t.length && st, 'kod LZW');
        const c = k < t.length ? t[k] : st.concat(st[0]); for (const v of c) wy.push(v);
        if (st && t.length < 4096) { t.push(st.concat(c[0])); } if (t.length === 1 << sz && sz < 12) sz++; st = c;
      }
      assert.strictEqual(wy.length, w * h);
      wy.forEach((v, i) => { if (v !== pusty) ek.set(pal.slice(v * 3, v * 3 + 3), ((y + (i / w | 0)) * W + x + i % w) * 3); });
      kl.push({ ek: ek.slice(), czas });
    }
    return { W, H, petla, kl };
  };
  const W = 61, H = 47, obraz = (f) => { const d = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { const c = f(i % W, i / W | 0); d.set([c[0], c[1], c[2], 255], i * 4); } return d; };
  const blad = (d, e) => { let s = 0; for (let i = 0; i < W * H; i++) for (let j = 0; j < 3; j++) s += (d[i * 4 + j] - e[i * 3 + j]) ** 2; return Math.sqrt(s / (W * H * 3)); };
  let los = 7; const rnd = () => (los = los * 16807 % 2147483647) & 255;
  const male = [0, 1, 2].map((k) => obraz((x, y) => [(x >> 3) * 30, (y >> 3) * 40, k && x === y + k ? 255 : 0]));
  const duze = [0, 1].map((k) => obraz((x, y) => [x * 4, y * 5, (x + y + k * 9) * 2])), szum = obraz(() => [rnd(), rnd(), rnd()]);
  for (const oszczednie of [false, true]) {
    const klatki = [...male, male[2], ...duze, szum], g = G.nowy({ powtarzaj: !oszczednie, oszczednie });
    klatki.forEach((d, i) => g.klatka(d, W, H, 80 + i * 10)); const o = czytaj(g.koniec());
    assert.deepStrictEqual([o.W, o.H, o.petla, o.kl.length], [W, H, !oszczednie, klatki.length]); assert.deepStrictEqual(o.kl.map((k) => k.czas), klatki.map((_, i) => 80 + i * 10));
    klatki.forEach((d, i) => { const r = blad(d, o.kl[i].ek); assert.ok(r <= (i < 4 ? 0 : i < 6 ? 8 : 25), `GIF ${oszczednie} klatka ${i}: ${r}`); });
  }
}
console.log('Testy zrzutów OK');
