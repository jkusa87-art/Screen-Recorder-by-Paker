/* Zapis GIF by Paker: napisany od zera według specyfikacji GIF89a (pakersoft.com).
   Użycie: const g = PakerGif.nowy({ powtarzaj: true }); g.klatka(rgba, szer, wys, czasMs); const bajty = g.koniec();
   Każda klatka ma własną paletę do 256 kolorów. Gdy obraz ma ich nie więcej, zapis jest bezstratny.
   oszczednie: true (filmy): mniejszy plik, bo odcieni jest mniej, a z następnych klatek zapisujemy tylko to, co się zmieniło. */
var PakerGif = (function () {
  'use strict';

  // --- paleta ---
  // Kolory zbieramy w 65 536 przegródkach (5-6-5 bitów), ale liczymy na pełnych wartościach, więc odcienie się nie przesuwają.
  const ILE = 65536, licz = new Uint32Array(ILE), sr = new Float64Array(ILE), sg = new Float64Array(ILE), sb = new Float64Array(ILE), numer = new Uint8Array(ILE);

  function dokladna(px, max) { // dokładna paleta, gdy kolorów nie ma więcej niż max
    const mapa = new Map(), pal = [], ix = new Uint8Array(px.length);
    let ost = -1, n = 0;
    for (let i = 0; i < px.length; i++) {
      const k = px[i] & 0xFFFFFF;
      if (k !== ost) {
        let v = mapa.get(k);
        if (v === undefined) { if (pal.length === max) return null; v = pal.length; mapa.set(k, v); pal.push([k & 255, k >> 8 & 255, k >> 16]); }
        ost = k; n = v;
      }
      ix[i] = n;
    }
    return { pal, ix };
  }

  // Pudełko to zakres [od, do) tablicy „kolejność”. Dzielimy zawsze to, w którym błąd da się najbardziej zmniejszyć.
  function zmierz(p, kol, r, g, b, w) {
    let n = 0, a = 0, c = 0, d = 0, a2 = 0, c2 = 0, d2 = 0;
    for (let i = p.od; i < p.doo; i++) { const k = kol[i], m = w[k]; n += m; a += m * r[k]; c += m * g[k]; d += m * b[k]; a2 += m * r[k] * r[k]; c2 += m * g[k] * g[k]; d2 += m * b[k] * b[k]; }
    const er = a2 - a * a / n, eg = c2 - c * c / n, eb = d2 - d * d / n;
    p.n = n; p.sr = [a / n, c / n, d / n]; p.blad = p.doo - p.od > 1 ? er + eg + eb : 0;
    p.os = eg >= er && eg >= eb ? g : er >= eb ? r : b;
    return p;
  }
  function podziel(p, kol, w) {
    const os = p.os, cz = kol.subarray(p.od, p.doo);
    // sortowanie przez zliczanie po wartości osi (0-255)
    const ile = new Uint32Array(257);
    for (let i = 0; i < cz.length; i++) ile[Math.round(os[cz[i]]) + 1]++;
    for (let i = 0; i < 256; i++) ile[i + 1] += ile[i];
    const kop = cz.slice();
    for (let i = 0; i < kop.length; i++) cz[ile[Math.round(os[kop[i]])]++] = kop[i];
    let suma = 0, n = 0, cala = 0, naj = -1, gdzie = 1;
    for (let i = 0; i < cz.length; i++) cala += w[cz[i]] * os[cz[i]];
    for (let i = 0; i < cz.length - 1; i++) { // miejsce podziału o najmniejszym błędzie
      n += w[cz[i]]; suma += w[cz[i]] * os[cz[i]];
      const m = p.n - n, zysk = suma * suma / n + (cala - suma) * (cala - suma) / m;
      if (zysk > naj) { naj = zysk; gdzie = i + 1; }
    }
    return p.od + gdzie;
  }

  function najblizszy(pal, r, g, b) {
    let naj = Infinity, k = 0;
    for (let i = 0; i < pal.length; i++) {
      const p = pal[i], y = g - p[1]; let d = y * y; if (d >= naj) continue;
      const x = r - p[0]; d += x * x; if (d >= naj) continue;
      const z = b - p[2]; d += z * z; if (d < naj) { naj = d; k = i; }
    }
    return k;
  }

  function dobierz(px, max, malo) {
    licz.fill(0); sr.fill(0); sg.fill(0); sb.fill(0);
    const kosz = new Uint16Array(px.length);
    for (let i = 0; i < px.length; i++) {
      const v = px[i], r = v & 255, g = v >> 8 & 255, b = v >> 16 & 255, k = malo ? (r >> 4) << 8 | (g >> 4) << 4 | b >> 4 : (r >> 3) << 11 | (g >> 2) << 5 | b >> 3;
      kosz[i] = k; licz[k]++; sr[k] += r; sg[k] += g; sb[k] += b;
    }
    let m = 0; const ktore = new Uint32Array(Math.min(ILE, px.length));
    for (let k = 0; k < ILE; k++) if (licz[k]) ktore[m++] = k;
    const r = new Float64Array(m), g = new Float64Array(m), b = new Float64Array(m), w = new Float64Array(m), kol = new Uint32Array(m);
    for (let i = 0; i < m; i++) { const k = ktore[i], n = licz[k]; w[i] = n; r[i] = sr[k] / n; g[i] = sg[k] / n; b[i] = sb[k] / n; kol[i] = i; }
    const pud = [zmierz({ od: 0, doo: m }, kol, r, g, b, w)];
    while (pud.length < max) {
      let j = 0; for (let i = 1; i < pud.length; i++) if (pud[i].blad > pud[j].blad) j = i;
      const p = pud[j]; if (p.blad <= 0) break;
      const c = podziel(p, kol, w);
      pud[j] = zmierz({ od: p.od, doo: c }, kol, r, g, b, w); pud.push(zmierz({ od: c, doo: p.doo }, kol, r, g, b, w));
    }
    let pal = pud.map((p) => p.sr);
    const gdzie = new Uint8Array(m);
    for (let t = 0; t < 2; t++) { // dociągnięcie kolorów do średnich tego, co naprawdę opisują
      const s = pal.map(() => [0, 0, 0, 0]);
      for (let i = 0; i < m; i++) { const q = s[najblizszy(pal, r[i], g[i], b[i])]; q[0] += w[i] * r[i]; q[1] += w[i] * g[i]; q[2] += w[i] * b[i]; q[3] += w[i]; }
      pal = s.map((q, i) => (q[3] ? [q[0] / q[3], q[1] / q[3], q[2] / q[3]] : pal[i]));
    }
    pal = pal.map((p) => p.map(Math.round));
    for (let i = 0; i < m; i++) { gdzie[i] = najblizszy(pal, r[i], g[i], b[i]); numer[ktore[i]] = gdzie[i]; }
    const ix = new Uint8Array(px.length);
    for (let i = 0; i < px.length; i++) ix[i] = numer[kosz[i]];
    return { pal, ix };
  }

  // --- kompresja LZW ---
  const nast = new Uint16Array(4096 * 256), uzyte = new Uint32Array(4096);
  function lzw(wy, ix, bity) {
    wy.bajt(bity);
    const CZYSC = 1 << bity, KONIEC = CZYSC + 1;
    let wolny = KONIEC + 1, szer = bity + 1, zap = 0, ile = 0, uz = 0;
    const blok = new Uint8Array(255); let bl = 0;
    const oddaj = (v) => { blok[bl++] = v; if (bl === 255) { wy.bajt(255); wy.bajty(blok); bl = 0; } };
    const kod = (k) => { zap |= k << ile; ile += szer; while (ile >= 8) { oddaj(zap & 255); zap >>>= 8; ile -= 8; } };
    const zeruj = () => { for (let i = 0; i < uz; i++) nast[uzyte[i]] = 0; uz = 0; };
    kod(CZYSC);
    let cur = ix[0];
    for (let i = 1; i < ix.length; i++) {
      const m = cur << 8 | ix[i], n = nast[m];
      if (n) { cur = n; continue; }
      kod(cur);
      if (wolny < 4096) {
        if (wolny === 1 << szer) szer++;
        nast[m] = wolny++; uzyte[uz++] = m;
      } else { kod(CZYSC); zeruj(); wolny = KONIEC + 1; szer = bity + 1; }
      cur = ix[i];
    }
    kod(cur);
    if (wolny < 4096 && wolny === 1 << szer) szer++; // odczytujący dopisze jeszcze jedno hasło po ostatnim kodzie
    kod(KONIEC); if (ile) oddaj(zap & 255);
    zeruj();
    if (bl) { wy.bajt(bl); wy.bajty(blok.subarray(0, bl)); }
    wy.bajt(0);
  }

  function bufor() {
    let b = new Uint8Array(65536), n = 0;
    const miejsce = (x) => { if (n + x > b.length) { const c = new Uint8Array(Math.max(b.length * 2, n + x)); c.set(b.subarray(0, n)); b = c; } };
    return {
      bajt(v) { miejsce(1); b[n++] = v; }, bajty(a) { miejsce(a.length); b.set(a, n); n += a.length; },
      slowo(v) { this.bajt(v & 255); this.bajt(v >> 8 & 255); }, tekst(s) { for (const z of s) this.bajt(z.charCodeAt(0)); },
      wynik() { return b.slice(0, n); }
    };
  }

  // Najmniejszy prostokąt ze zmianami i same zmienione punkty; null = nic się nie zmieniło
  function zmiany(px, bylo, szer, wys) {
    let x0 = szer, x1 = -1, y0 = wys, y1 = -1, n = 0;
    for (let y = 0, i = 0; y < wys; y++) for (let x = 0; x < szer; x++, i++) if (px[i] !== bylo[i]) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
    if (!n) return null;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, punkty = new Uint32Array(n), gdzie = new Uint32Array(n);
    for (let y = 0, k = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j++) { const i = (y + y0) * szer + x + x0; if (px[i] !== bylo[i]) { punkty[k] = px[i]; gdzie[k++] = j; } }
    return { x: x0, y: y0, w, h, punkty, gdzie };
  }

  function nowy({ powtarzaj = true, oszczednie = false } = {}) {
    const wy = bufor(); let klatek = 0, bylo = null, wymiar = '';
    // Jeden obraz: pusty >= 0 to numer koloru przezroczystego, czyli „zostaje to, co było”
    function obraz(o, ms) {
      const d = bufor(); let p = 1; while (1 << p < o.pal.length + (o.pusty < 0 ? 0 : 1)) p++;
      d.bajty([0x21, 0xF9, 4, o.pusty < 0 ? 4 : 5]); d.slowo(Math.min(65535, Math.round((ms || 0) / 10))); d.bajty([o.pusty < 0 ? 0 : o.pusty, 0]);
      d.bajt(0x2C); d.slowo(o.x); d.slowo(o.y); d.slowo(o.w); d.slowo(o.h); d.bajt(0x80 | p - 1);
      for (let i = 0; i < 1 << p; i++) d.bajty(o.pal[i] || [0, 0, 0]);
      lzw(d, o.ix, Math.max(2, p));
      return d.wynik();
    }
    const KOLORY = oszczednie ? 128 : 256;
    const paleta = (p) => dokladna(p, oszczednie ? 64 : 256) || dobierz(p, KOLORY, oszczednie);
    return {
      klatka(rgba, szer, wys, ms) {
        if (rgba.length !== szer * wys * 4 || !szer || !wys || szer > 65535 || wys > 65535) throw new Error('GIF: rozmiar klatki');
        const px = rgba.byteOffset % 4 ? new Uint32Array(rgba.slice().buffer) : new Uint32Array(rgba.buffer, rgba.byteOffset, szer * wys);
        let dane = null;
        if (oszczednie && bylo && wymiar === szer + 'x' + wys) {
          const z = zmiany(px, bylo, szer, wys);
          if (!z) dane = obraz({ x: 0, y: 0, w: 1, h: 1, pal: [], ix: new Uint8Array(1), pusty: 0 }, ms);
          else {
            const { pal, ix } = paleta(z.punkty), pusty = pal.length, caly = new Uint8Array(z.w * z.h).fill(pusty);
            for (let i = 0; i < z.gdzie.length; i++) caly[z.gdzie[i]] = ix[i];
            dane = obraz({ x: z.x, y: z.y, w: z.w, h: z.h, pal, ix: caly, pusty }, ms);
          }
        }
        // Gdy zmieniło się dużo (przewijanie, film), cała klatka bywa mniejsza niż same zmiany; zostaje krótszy zapis.
        if (!dane || dane.length > 2000) { const c = obraz(Object.assign({ x: 0, y: 0, w: szer, h: wys, pusty: -1 }, paleta(px)), ms); if (!dane || c.length < dane.length) dane = c; }
        if (oszczednie) { bylo = px.slice(); wymiar = szer + 'x' + wys; }
        if (!klatek++) {
          wy.tekst('GIF89a'); wy.slowo(szer); wy.slowo(wys); wy.bajt(0x70); wy.bajt(0); wy.bajt(0);
          if (powtarzaj) { wy.bajty([0x21, 0xFF, 11]); wy.tekst('NETSCAPE2.0'); wy.bajty([3, 1, 0, 0, 0]); }
        }
        wy.bajty(dane);
      },
      koniec() { if (klatek) wy.bajt(0x3B); return wy.wynik(); }
    };
  }
  return { nowy };
})();
if (typeof module !== 'undefined') module.exports = PakerGif;
