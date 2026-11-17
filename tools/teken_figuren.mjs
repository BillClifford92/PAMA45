/* =====================================================================
   Tekent twee alternatieve sets voor Opa en Oma (naar de foto's):
   - B "realistisch":  echte verhoudingen (Opa groot en breed, Oma slank)
   - C "karikatuur":   groot hoofd en gezicht, herkenbaar op klein formaat
   Elk blad: 8 kolommen x 2 rijen van 24x40 (rij 0 = Opa, rij 1 = Oma).
   Vakjes: 0 staan, 1-4 lopen, 5 springen, 6 vallen, 7 duwen.
   Voeten staan op rij 36 van het vakje (zelfde botsdoos als de huidige set).

   Gebruik:  node tools/teken_figuren.mjs
   Maakt in tools/uitvoer/:
   - figuren_b.png, figuren_c.png            de bladen (op 1x)
   - figuren_vergelijking.png                A, B en C naast elkaar, vergroot
   - figuren_voorbeeld.html                  open in de browser: lopen, springen, duwen bewegend
   ===================================================================== */
import { nieuw, lees, schrijf, zet, haal, hex, plak, vergroot } from './png.mjs';
import { writeFileSync } from 'node:fs';

const UIT = 'tools/uitvoer/', OUT = hex('#2b1e3c');
const K = {
  huid: '#f4c7a3', huidS: '#dc9f7c', wang: '#f0a08e', oog: '#2b1e3c', mond: '#9a2a3a', tand: '#ffffff',
  haar: '#f5f5fa', haarM: '#d6d9e6', haarD: '#a3a8bd',
  brilO: '#5a6178', brilA: '#b8c0d8', glas: '#e4f3ff',
  colb: '#243066', colbL: '#3a4a96', colbD: '#161d45', shirt: '#ffffff', shirtS: '#d5dcee', broek: '#1c2552', broekL: '#2c3770',
  schoen: '#16121f', schoenL: '#4a4060', top: '#1d2450', topL: '#34407a', topD: '#121736',
  rok: '#c7b26c', rokL: '#e2d18e', rokD: '#9f8a48', ketting: '#e6e9f4', goud: '#e8c45a', goudD: '#b38f2e'
};
const HOUDINGEN = ['staan', 'lopen1', 'lopen2', 'lopen3', 'lopen4', 'springen', 'vallen', 'duwen'];

/* ---- tekenhulp voor één vakje van 24x40; daarna automatisch een rand eromheen ---- */
function vakje(teken) {
  const im = nieuw(24, 40);
  const P = (x, y, c) => zet(im, x, y, K[c] || c);
  const R = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, c); };
  const E = (cx, cy, rx, ry, c) => { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) P(x, y, c); };
  teken(P, R, E);
  const rand = nieuw(24, 40); rand.d.set(im.d);
  for (let y = 0; y < 40; y++) for (let x = 0; x < 24; x++) if (!haal(im, x, y)[3] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => haal(im, x + a, y + b)[3])) zet(rand, x, y, OUT);
  return rand;
}
/* per houding: welk been omhoog, armzwaai, lichaam op/neer, voorover */
function houding(h) {
  return {
    staan:   { tilL: 0, tilR: 0, spreid: 0, arm: 0, op: 0, voor: 0 },
    lopen1:  { tilL: 2, tilR: 0, spreid: 1, arm: 1, op: 0, voor: 0 },
    lopen2:  { tilL: 0, tilR: 0, spreid: 0, arm: 0, op: -1, voor: 0 },
    lopen3:  { tilL: 0, tilR: 2, spreid: 1, arm: -1, op: 0, voor: 0 },
    lopen4:  { tilL: 0, tilR: 0, spreid: 0, arm: 0, op: -1, voor: 0 },
    springen: { tilL: 3, tilR: 3, spreid: 1, arm: 2, op: -1, voor: 0 },
    vallen:  { tilL: 0, tilR: 0, spreid: 2, arm: 3, op: 0, voor: 0 },
    duwen:   { tilL: 0, tilR: 0, spreid: 2, arm: 4, op: 0, voor: 1 }
  }[h];
}

/* ============================ OPA ============================
   kop: [x-links, y-boven, breedte, hoogte]; romp: [x, y, breedte, hoogte]; benen tot rij 36 */
function opa(h, maat) {
  const H = houding(h), C = maat === 'c';
  return vakje((P, R, E) => {
    const v = H.voor, o = H.op;
    // --- benen en schoenen ---
    const heup = C ? 29 : 26, bx = C ? [7, 13] : [7, 13], bb = 4;
    [[bx[0] - H.spreid, H.tilL], [bx[1] + H.spreid, H.tilR]].forEach(([x, til], i) => {
      R(x, heup, bb, 35 - heup - til, i ? 'broek' : 'broekL'); R(x + (i ? bb - 1 : 0), heup, 1, 35 - heup - til, i ? 'colbD' : 'broek');
      R(x - (i ? 0 : 1), 35 - til, bb + 1, 2, 'schoen'); P(x + 1, 35 - til, 'schoenL');
    });
    // --- romp: open colbert met wit overhemd ---
    const rx = (C ? 5 : 6) + v, ry = (C ? 16 : 14) + o, rb = C ? 14 : 12, rh = heup - ry + 2;
    R(rx + 1, ry, rb - 2, 1, 'colb'); R(rx, ry + 1, rb, rh - 1, 'colb');
    R(rx, ry + 1, 1, rh - 1, 'colbL'); R(rx + rb - 1, ry + 1, 1, rh - 1, 'colbD');
    const mx = rx + Math.floor(rb / 2);
    for (let j = 0; j < (C ? 8 : 7); j++) { const w = Math.max(1, 4 - Math.floor(j / 2)); R(mx - Math.floor(w / 2) - (w % 2 ? 0 : 0), ry + j, w, 1, j < 2 ? 'shirtS' : 'shirt'); }   // overhemd in de V
    P(mx - 2, ry + 1, 'shirt'); P(mx + 1, ry + 1, 'shirt');                                // kraagpunten
    for (let j = 1; j < (C ? 7 : 6); j++) { P(mx - 2 - Math.floor(j / 3), ry + j + 1, 'colbD'); P(mx + 1 + Math.floor(j / 3), ry + j + 1, 'colbD'); }   // revers
    P(mx, ry + (C ? 9 : 8), 'colbD'); P(mx, ry + (C ? 11 : 10), 'colbL');                  // knoop
    R(mx + 2, ry + rh - 5, 3, 1, 'colbD');                                                 // zakklep
    P(rx + rb - 3, ry + 3, 'haarM');                                                       // speldje op de revers
    // --- armen (mouwen + handen) ---
    const arm = (zijde, x) => {
      const zwaai = zijde * H.arm;
      if (H.arm === 4) {   // duwen: beide armen vooruit (naar rechts)
        R(rx + rb - 2, ry + 3 + (zijde < 0 ? 3 : 0), 6, 3, zijde < 0 ? 'colbD' : 'colb'); R(rx + rb + 4, ry + 3 + (zijde < 0 ? 3 : 0), 2, 3, 'huid'); return;
      }
      if (H.arm === 2) { R(x, ry - 3, 2, 6, 'colb'); R(x, ry - 5, 2, 2, 'huid'); return; }   // springen: armen omhoog
      if (H.arm === 3) { R(x + zijde, ry + 2, 2, 6, 'colb'); R(x + zijde, ry + 8, 2, 2, 'huid'); return; }   // vallen: armen iets opzij
      const lang = (C ? 9 : 10) - (zwaai > 0 ? 1 : 0);
      R(x, ry + 1, 2, lang, zijde < 0 ? 'colbL' : 'colbD'); R(x, ry + 1 + lang, 2, 2, zijde < 0 ? 'huid' : 'huidS');
    };
    arm(-1, rx - 2); arm(1, rx + rb);
    // --- hoofd ---
    const [kx, ky, kb, kh] = C ? [5 + v, 1 + o, 14, 14] : [7 + v, 3 + o, 10, 11];
    const kcx = kx + (kb - 1) / 2, kcy = ky + (kh - 1) / 2 + 1;
    P(kx - 1, kcy, 'huidS'); P(kx - 1, kcy + 1, 'huidS'); P(kx + kb, kcy, 'huidS'); P(kx + kb, kcy + 1, 'huidS');   // oren
    E(kcx, kcy, kb / 2, (kh - 1) / 2, 'huid');
    for (let y = ky; y < ky + kh; y++) P(kx + kb - 1, y, haal ? 'huidS' : 'huidS');          // schaduwkant
    E(kcx, kcy, kb / 2 - 0.5, (kh - 1) / 2 - 0.5, 'huid');
    for (let y = Math.round(kcy - 2); y < ky + kh - 1; y++) P(Math.round(kcx + kb / 2 - 1), y, 'huidS');
    // haar: kort, wit-grijs, zijscheiding links
    const hb = C ? 5 : 3;
    for (let y = ky - 1; y < ky + hb; y++) for (let x = kx; x < kx + kb; x++) {
      const d = ((x - kcx) / (kb / 2 + 0.3)) ** 2 + ((y - (ky + hb)) / (hb + 1)) ** 2;
      if (d <= 1) P(x, y, y === ky - 1 ? 'haarM' : (x === kx + 2 ? 'haarD' : (x > kcx + 2 ? 'haarM' : 'haar')));
    }
    R(kx, ky + hb - 1, 1, C ? 4 : 3, 'haarM'); R(kx + kb - 1, ky + hb - 1, 1, C ? 3 : 2, 'haarD');   // bakkebaarden
    // bril: rechthoekig, dun montuur
    const by = ky + hb + (C ? 2 : 1), lb = C ? 4 : 3, lh = C ? 3 : 3;
    const l1 = Math.round(kcx) - lb - (C ? 1 : 0), l2 = Math.round(kcx) + (C ? 1 : 1);
    for (const lx of [l1, l2]) { R(lx, by, lb, 1, 'brilO'); R(lx, by + lh - 1, lb, 1, 'brilO'); P(lx, by + 1, 'brilO'); P(lx + lb - 1, by + 1, 'brilO'); if (lb > 3) R(lx + 1, by + 1, lb - 2, 1, 'glas'); }
    R(l1 + lb, by, l2 - l1 - lb, 1, 'brilO');
    P(l1 + Math.floor(lb / 2), by + 1, 'oog'); P(l2 + Math.floor(lb / 2) - (lb > 3 ? 1 : 0) + (lb > 3 ? 1 : 0), by + 1, 'oog');
    // neus en brede glimlach
    const my = by + lh + (C ? 1 : 0);
    if (C) { P(Math.round(kcx), my - 1, 'huidS'); }
    const mb = C ? 7 : 4, mx0 = Math.round(kcx - mb / 2 + 0.5);
    R(mx0, my, mb, 1, 'mond'); R(mx0 + 1, my, mb - 2, 1, 'tand'); R(mx0 + 1, my + 1, mb - 2, 1, 'mond');
    if (C) { P(mx0 - 1, my - 1, 'wang'); P(mx0 + mb, my - 1, 'wang'); }
    // hals
    R(Math.round(kcx) - 1, ky + kh, 3, ry - (ky + kh) > 0 ? ry - (ky + kh) : 0, 'huidS');
  });
}

/* ============================ OMA ============================ */
function oma(h, maat) {
  const H = houding(h), C = maat === 'c';
  return vakje((P, R, E) => {
    const v = H.voor, o = H.op;
    // --- schoenen (loafers met goud gespje), onder de rok ---
    const sx = [8 - H.spreid, 13 + H.spreid];
    [[sx[0], H.tilL], [sx[1], H.tilR]].forEach(([x, til]) => {
      if (til >= 2) return;                                     // voet omhoog: onder de rok
      R(x - 1, 35, 5, 2, 'schoen'); P(x + 1, 35, 'goud'); P(x, 35, 'schoenL');
    });
    // --- lange rok met strikceintuur ---
    const top = C ? 23 : 23, onder = 34, mid = 11.5 + v;
    const zwaai = H.tilL ? 1 : H.tilR ? -1 : 0, wijd = H.arm === 2 ? 1 : H.arm === 3 ? 2 : 0;
    for (let y = top; y <= onder; y++) {
      const t = (y - top) / (onder - top), half = (C ? 5 : 4.5) + t * (2.2 + wijd), s = y > onder - 4 ? zwaai : 0;
      const x0 = Math.round(mid - half + s), x1 = Math.round(mid + half + s);
      R(x0, y, x1 - x0 + 1, 1, 'rok'); P(x0, y, 'rokL'); P(x1, y, 'rokD');
      if (y > top + 3) { P(Math.round(mid - 2 + s), y, 'rokD'); P(Math.round(mid + 2.5 + s + t), y, 'rokD'); }   // plooien
      if (y === onder) R(x0, y, x1 - x0 + 1, 1, 'rokD');
    }
    R(Math.round(mid) - 4, top, 9, 1, 'rokD');                                                                  // ceintuur
    P(Math.round(mid) - 1, top + 1, 'rokL'); P(Math.round(mid) + 1, top + 1, 'rokL'); P(Math.round(mid), top + 1, 'rokD');   // strik
    R(Math.round(mid) - 1, top + 2, 1, 4, 'rokD'); R(Math.round(mid) + 1, top + 2, 1, 5, 'rokL');               // linten
    // --- marineblauwe top met lange mouwen ---
    const rb = C ? 11 : 10, rx = Math.round(mid - rb / 2 + 0.5), ry = (C ? 17 : 16) + o;
    R(rx + 1, ry, rb - 2, 1, 'top'); R(rx, ry + 1, rb, top - ry - 1, 'top'); R(rx, ry + 1, 1, top - ry - 1, 'topL'); R(rx + rb - 1, ry + 1, 1, top - ry - 1, 'topD');
    const nx = Math.round(mid);
    R(nx - 2, ry, 5, 1, 'huid'); R(nx - 1, ry + 1, 3, 1, 'huid');                                               // ronde hals
    // ketting (zilver) met gouden hanger van twee stenen
    P(nx - 3, ry, 'ketting'); P(nx + 3, ry, 'ketting'); P(nx - 2, ry + 1, 'ketting'); P(nx + 2, ry + 1, 'ketting'); P(nx - 1, ry + 2, 'ketting'); P(nx + 1, ry + 2, 'ketting');
    R(nx - 1, ry + 3, 2, 2, 'goud'); R(nx + 1, ry + 3, 2, 2, 'goud'); P(nx + 2, ry + 4, 'goudD'); P(nx, ry + 4, 'goudD'); P(nx - 1, ry + 3, '#fff2b0');
    // armen
    const arm = (zijde, x) => {
      if (H.arm === 4) { R(rx + rb - 2, ry + 2 + (zijde < 0 ? 3 : 0), 5, 2, zijde < 0 ? 'topD' : 'top'); R(rx + rb + 3, ry + 2 + (zijde < 0 ? 3 : 0), 2, 2, 'huid'); return; }
      if (H.arm === 2) { R(x, ry - 4, 2, 6, 'top'); R(x, ry - 6, 2, 2, 'huid'); return; }
      if (H.arm === 3) { R(x + zijde * 2, ry + 2, 2, 6, 'top'); R(x + zijde * 2, ry + 8, 2, 2, 'huid'); return; }
      const lang = (C ? 7 : 8) - (zijde * H.arm > 0 ? 1 : 0);
      R(x, ry + 1, 2, lang, zijde < 0 ? 'topL' : 'topD'); R(x, ry + 1 + lang, 2, 2, zijde < 0 ? 'huid' : 'huidS');
    };
    arm(-1, rx - 2); arm(1, rx + rb);
    // --- hoofd: haar naar achteren met knotje, rond brilletje ---
    const [kx, ky, kb, kh] = C ? [6 + v, 4 + o, 12, 12] : [8 + v, 7 + o, 8, 9];
    const kcx = kx + (kb - 1) / 2, kcy = ky + (kh - 1) / 2 + 0.5;
    E(kx + 0.5, ky + kh / 2, C ? 2 : 1.5, C ? 2 : 1.5, 'haarM'); P(kx, ky + kh / 2 - 1, 'haar');   // knotje laag achter op het hoofd
    E(kcx, kcy, kb / 2, kh / 2, 'haar');                                                         // haar (achterhoofd)
    E(kcx + 0.5, kcy + (C ? 1.5 : 1), kb / 2 - 1, kh / 2 - (C ? 1.5 : 1), 'huid');              // gezicht
    for (let y = Math.round(kcy); y < ky + kh; y++) P(Math.round(kcx + kb / 2 - 1), y, 'huidS');
    R(kx + 1, ky, kb - 2, 1, 'haarM'); R(kx + 2, ky + 1, kb - 3, 1, 'haar');                     // naar achteren gekamd
    P(kx + kb - 1, ky + (C ? 4 : 3), 'haarM'); P(kx + kb, ky + (C ? 5 : 4), 'haarD');             // losse lok
    R(kx, ky + 2, 1, kh - 4, 'haarD');
    // ronde bril
    const by = ky + (C ? 5 : 4), l1 = Math.round(kcx) - (C ? 3 : 2), l2 = Math.round(kcx) + (C ? 1 : 1);
    for (const lx of [l1, l2]) { P(lx + 1, by, 'brilA'); P(lx, by + 1, 'brilA'); P(lx + 2, by + 1, 'brilA'); P(lx + 1, by + 2, 'brilA'); P(lx + 1, by + 1, 'oog'); }
    P(l2 - 1 + (C ? 1 : 0), by + 1, 'brilA');
    // glimlach
    const my = by + (C ? 4 : 3), mb = C ? 5 : 4, mx0 = Math.round(kcx - mb / 2 + 1);
    R(mx0, my, mb, 1, 'mond'); R(mx0 + 1, my, mb - 2, 1, 'tand'); if (C) { R(mx0 + 1, my + 1, mb - 2, 1, 'mond'); P(mx0 - 1, my - 1, 'wang'); P(mx0 + mb, my - 1, 'wang'); }
    R(Math.round(kcx), ky + kh, 2, Math.max(0, ry - (ky + kh)), 'huidS');                        // hals
  });
}

/* ---- bladen samenstellen ---- */
function blad(maat) {
  const b = nieuw(192, 80);
  HOUDINGEN.forEach((h, i) => { plak(b, opa(h, maat), i * 24, 0); plak(b, oma(h, maat), i * 24, 40); });
  return b;
}
const B = blad('b'), Cb = blad('c');
schrijf(UIT + 'figuren_b.png', B); schrijf(UIT + 'figuren_c.png', Cb);

/* ---- vergelijking: A (huidig, 4 vakjes per figuur) | B | C, met letters uit het bitmaplettertype ---- */
const A = lees('public/assets/sprites/characters.png');
const FONT = lees('public/assets/font/letters_5x7.png'), TEKENS = ' !"%&\'()*+,-./0123456789:;<=>?ABCDEFGHIJKLMNOPQRSTUVWXYZ[]_abcdefghijklmnopqrstuvwxyz';
function letters(im, s, x, y) { for (const ch of s) { const k = TEKENS.indexOf(ch); if (k >= 0) for (let j = 0; j < 11; j++) for (let i = 0; i < 6; i++) { const c = haal(FONT, (k % 16) * 6 + i, Math.floor(k / 16) * 11 + j); if (c[3]) zet(im, x + i, y + j, '#2b1e3c'); } x += 6; } }
const verg = nieuw(8 + 192 + 8, 3 * 96);
for (let y = 0; y < verg.h; y++) for (let x = 0; x < verg.w; x++) zet(verg, x, y, y < 96 ? '#dfe8f4' : y < 192 ? '#e8f0e0' : '#f4ece0');
letters(verg, 'A', 1, 2); letters(verg, 'B', 1, 98); letters(verg, 'C', 1, 194);
// A: staan, lopen1, lopen2, springen op de plekken van staan, lopen1, lopen3, springen
[[0, 0], [1, 1], [2, 3], [3, 5]].forEach(([van, naar]) => { plak(verg, A, 8 + naar * 24, 8, van * 24, 0, 24, 40); plak(verg, A, 8 + naar * 24, 50, van * 24, 40, 24, 40); });
plak(verg, B, 8, 104); plak(verg, Cb, 8, 200);
schrijf(UIT + 'figuren_vergelijking.png', vergroot(verg, 4));

/* ---- voorbeeldpagina met beweging (alleen om te beoordelen, geen onderdeel van het spel) ---- */
const b64 = im => { const p = UIT + '_tmp.png'; schrijf(p, im); return 'data:image/png;base64,' + Buffer.from(require_fs().readFileSync(p)).toString('base64'); };
function require_fs() { return { readFileSync: (p) => lees_bytes(p) }; }
import { readFileSync } from 'node:fs';
function lees_bytes(p) { return readFileSync(p); }
const html = `<!doctype html><html lang="nl"><meta charset="utf-8"><title>Figuren vergelijken</title>
<style>body{background:#1a1630;color:#fff;font:14px system-ui;margin:20px}canvas{image-rendering:pixelated;background:#7fc8f8;display:block;margin:6px 0 18px}h2{margin:0}</style>
<h1>Opa en Oma: set A (huidig), B (realistisch), C (karikatuur)</h1>
<p>Elke strook: lopen (heen en weer), stilstaan, springen, vallen en duwen. 4x vergroot, op spelsnelheid.</p>
<div id="s"></div>
<script>
const SETS = { A: { src: '${b64(A)}', lopen: [1, 2], staan: 0, springen: 3, vallen: 3, duwen: 1, stap: 16 },
               B: { src: '${b64(B)}', lopen: [1, 2, 3, 4], staan: 0, springen: 5, vallen: 6, duwen: 7, stap: 9 },
               C: { src: '${b64(Cb)}', lopen: [1, 2, 3, 4], staan: 0, springen: 5, vallen: 6, duwen: 7, stap: 9 } };
for (const [naam, s] of Object.entries(SETS)) {
  const h = document.createElement('h2'); h.textContent = 'Set ' + naam; document.getElementById('s').append(h);
  const c = document.createElement('canvas'); c.width = 480; c.height = 64; c.style.width = '1920px'; c.style.height = '256px';
  document.getElementById('s').append(c); s.img = new Image(); s.img.src = s.src; s.c = c;
}
let t = 0;
function teken() {
  t++;
  for (const s of Object.values(SETS)) {
    const g = s.c.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 480, 64);
    g.fillStyle = '#c47a50'; g.fillRect(0, 54, 480, 10);
    const fase = t % 600, loopt = fase < 300, x = loopt ? 20 + (fase < 150 ? fase : 300 - fase) * 1.9 : 0;
    const links = loopt && fase >= 150;
    [0, 1].forEach(rij => {
      let vak, px = rij ? x - 26 : x;
      if (loopt) vak = s.lopen[Math.floor(Math.abs(x) / s.stap) % s.lopen.length];
      else { const d = fase - 300; vak = d < 60 ? s.staan : d < 120 ? s.springen : d < 180 ? s.vallen : d < 240 ? s.duwen : s.staan; px = 300 + rij * 40; }
      const y = (!loopt && fase - 300 >= 60 && fase - 300 < 120) ? 6 - 14 : (!loopt && fase - 300 >= 120 && fase - 300 < 180 ? 6 - 7 : 6 + 9);
      g.save(); if (links) { g.translate(px + 24, 0); g.scale(-1, 1); g.drawImage(s.img, vak * 24, rij * 40, 24, 40, 0, y, 24, 40); }
      else g.drawImage(s.img, vak * 24, rij * 40, 24, 40, px, y, 24, 40); g.restore();
    });
  }
  requestAnimationFrame(teken);
}
requestAnimationFrame(teken);
</script></html>`;
writeFileSync(UIT + 'figuren_voorbeeld.html', html);
console.log('Klaar: tools/uitvoer/figuren_vergelijking.png en figuren_voorbeeld.html');
