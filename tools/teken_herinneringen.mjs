/* =====================================================================
   Maakt de GROTE afbeeldingen van voorwerpen, die je in de tas ziet
   (ENTER = BEKIJK). Het kleine icoon voor in het level staat in
   objects.png (zie tools/teken_assets.mjs, deel 5).

   Stijl: pixelart zoals de rest van het spel, alleen groter en met meer
   detail dan het icoon. Niet fotografisch: weinig kleuren, vaste schaduwkant
   (licht van linksboven), 1 pixel rand.

   Bronplaatjes staan in bronnen/ met als bestandsnaam de sleutel uit config.js
   (bijv. bronnen/houten_speelbal.png). Drie manieren:
   - omzetten als 'plaatje' (boekomslag): tools/omzetten.mjs, vlak gevuld;
   - omzetten en vereenvoudigen (heggenzaag): naar een klein eigen palet,
     losse pixels weg;
   - zelf getekend naar het bronplaatje (floppy, Rivella, Ha-Ra fles).

   Gebruik:   node tools/teken_herinneringen.mjs
   Maakt:     tools/uitvoer/herinneringen/<naam>.png  (op 1x, voor public/assets/herinneringen/)
              tools/uitvoer/voorbeeld_herinneringen.png  (alles 3x vergroot naast elkaar)
   De uitvoer gaat nooit vanzelf naar assets: na goedkeuring kopiëren (aanpassingen in Aseprite blijven zo bewaard).
   In config.js bij het voorwerp:  afbeelding: 'assets/herinneringen/<naam>.png'
   Maximaal ca. 300x80 (komt boven de tekst) of 110x180 (hoger dan 84: links naast de tekst).
   ===================================================================== */
import { mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { nieuw, lees, schrijf, zet, haal, blok, plak, hex, vergroot } from './png.mjs';

const UIT = 'tools/uitvoer/herinneringen/', TMP = 'tools/uitvoer/tmp_';
mkdirSync(UIT, { recursive: true });
const OUT = '#2b1e3c', LEEG = [0, 0, 0, 0];

/* =====================================================================
   HULPJES
   ===================================================================== */
// stuk uit een plaatje knippen (x, y, breedte, hoogte), eventueel gespiegeld
function knip(im, x0, y0, w, h, spiegel) {
  const b = nieuw(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) zet(b, spiegel ? w - 1 - x : x, y, haal(im, x0 + x, y0 + y));
  return b;
}
// bijna-wit overal doorzichtig maken (ook in gaten die niet aan de rand vastzitten, zoals een handgreep)
function witWeg(im, grens = 232) {
  for (let i = 0; i < im.d.length; i += 4) if (im.d[i] > grens && im.d[i + 1] > grens && im.d[i + 2] > grens) im.d[i + 3] = 0;
  return im;
}
// omzetten.mjs aanroepen (zelfde stappen als met de hand)
function omzetten(im, naam, w, h, foto) {
  const pad = TMP + naam + '.png', uit = TMP + naam + '_om.png';
  schrijf(pad, im);
  execFileSync('node', ['tools/omzetten.mjs', pad, String(w), String(h), uit, ...(foto ? ['--foto'] : [])]);
  return lees(uit);
}
// vereenvoudigen: elke pixel naar de dichtstbijzijnde kleur uit een klein palet,
// daarna losse pixels (geen enkele buur met dezelfde kleur) opvullen met de meest voorkomende buurkleur
function vereenvoudig(im, palet, rondes = 2) {
  const P = palet.map(hex);
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    const c = haal(im, x, y); if (!c[3]) continue;
    let best = P[0], bd = 1e9;
    for (const p of P) { const d = 2 * (c[0] - p[0]) ** 2 + 4 * (c[1] - p[1]) ** 2 + 3 * (c[2] - p[2]) ** 2; if (d < bd) { bd = d; best = p; } }
    zet(im, x, y, best);
  }
  const zelfde = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
  for (let r = 0; r < rondes; r++) {
    const kopie = nieuw(im.w, im.h); kopie.d.set(im.d);
    for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
      const c = haal(kopie, x, y); if (!c[3]) continue;
      const buren = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => haal(kopie, x + a, y + b)).filter(b => b[3]);
      if (!buren.length || buren.some(b => zelfde(b, c))) continue;
      const tel = new Map(); for (const b of buren) { const k = b.join(); tel.set(k, (tel.get(k) || 0) + 1); }
      zet(im, x, y, [...tel].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number));
    }
  }
  return im;
}
// tekst met het lettertype van het spel, proportioneel (smalle letters als i en l nemen minder ruimte)
const FONT = lees('public/assets/font/letters_5x7.png');
const TEKENS = ' !"%&\'()*+,-./0123456789:;<=>?ABCDEFGHIJKLMNOPQRSTUVWXYZ[]_abcdefghijklmnopqrstuvwxyz';
function glyf(t) {
  const i = TEKENS.indexOf(t), fx = (i % 16) * 6, fy = Math.floor(i / 16) * 11, px = [];
  if (i < 0) return { px, l: 0, b: 3 };
  for (let j = 0; j < 11; j++) for (let q = 0; q < 6; q++) { const c = haal(FONT, fx + q, fy + j); if (c[3] > 128 && c[0] > 200) px.push([q, j]); }
  if (!px.length) return { px, l: 0, b: 3 };
  const l = Math.min(...px.map(p => p[0])), r = Math.max(...px.map(p => p[0]));
  return { px, l, b: r - l + 1 };
}
function tekst(im, s, x, y, kleur) {
  for (const t of s) { const g = glyf(t); for (const [q, j] of g.px) zet(im, x + q - g.l, y + j, kleur); x += g.b + 1; }
}
const tekstBreed = s => [...s].reduce((w, t) => w + glyf(t).b + 1, -1);
// pixelkaart: één letter per pixel, '.' = niets
function kaart(im, x0, y0, rijen, kleuren) {
  rijen.forEach((r, y) => [...r].forEach((t, x) => { if (t !== '.' && kleuren[t]) zet(im, x0 + x, y0 + y, kleuren[t]); }));
}
// 1 pixel rand om alles wat niet doorzichtig is
function rand(im) {
  const r = nieuw(im.w, im.h); r.d.set(im.d);
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++)
    if (!haal(im, x, y)[3] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => haal(im, x + a, y + b)[3])) zet(r, x, y, OUT);
  return r;
}
// fles/vorm van boven naar beneden: breedte(y) geeft de breedte per rij, kleur(x, y, b) de kleur (x = 0..b-1)
function vorm(im, mx, y0, y1, breedte, kleur) {
  for (let y = y0; y < y1; y++) { const b = breedte(y); if (!b) continue; const x0 = Math.round(mx - b / 2); for (let x = 0; x < b; x++) { const c = kleur(x, y, b); if (c) zet(im, x0 + x, y, c); } }
}
// afgeronde hoeken: hoeveel pixels er per rij van de rand af gaan (r = straal)
const rondje = (d, r) => d >= r ? 0 : Math.round(r - Math.sqrt(r * r - (r - d - 0.5) ** 2));

const KLAAR = {};

/* =====================================================================
   DE HOUTEN SPEELBAL: de omslag omgezet (vlak gevuld), 96x144
   ===================================================================== */
KLAAR.houten_speelbal = omzetten(lees('bronnen/houten_speelbal.png'), 'houten_speelbal', 96, 144, true);

/* =====================================================================
   HEGGENZAAG (Makita): omgezet en vereenvoudigd, gespiegeld (zaagkant naar rechts), 144x60
   ===================================================================== */
{
  const bron = witWeg(knip(lees('bronnen/heggenzaag.png'), 0, 0, 1024, 417, true));
  const im = omzetten(bron, 'heggenzaag', 144, 60, false);
  vereenvoudig(im, [
    '#0b5563', '#0f7a8a', '#1ba6bb', '#6fd6e2',     // turquoise behuizing
    '#1e1b26', '#3a3546', '#6a6478',                // zwarte handgrepen
    '#5a6070', '#8c95a3', '#c8ced8', '#eef1f5',     // zaagblad
    '#4a5670', '#7a8aa6',                           // rookglas beschermkap
    OUT
  ]);
  KLAAR.heggenzaag = im;
}

/* =====================================================================
   FLOPPY: zelf getekend, 52x52 (blauw, schuif met venstertje, etiket)
   ===================================================================== */
{
  const S = 52, im = nieuw(S, S), R = (x, y, w, h, c) => blok(im, x, y, w, h, hex(c));
  const B = '#2a8ae0', B2 = '#2479cc', L = '#5ab8f4', LL = '#9ad8fa', D = '#1a5ab0', DD = '#123f80';
  R(0, 0, S, S, B);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (x + y > 60) zet(im, x, y, B2);     // iets donkerder naar rechtsonder
  R(0, 0, S, 1, LL); R(0, 0, 1, S, LL); R(1, 1, S - 2, 1, L); R(1, 1, 1, S - 2, L);               // rand: licht links/boven
  R(0, S - 1, S, 1, DD); R(S - 1, 0, 1, S, DD); R(1, S - 2, S - 2, 1, D); R(S - 2, 1, 1, S - 2, D);   // donker rechts/onder
  for (let y = 0; y < 6; y++) { blok(im, S - 6 + y, y, 6 - y, 1, LEEG); zet(im, S - 7 + y, y, DD); }   // schuine hoek rechtsboven
  // metalen schuif met venstertje
  R(11, 0, 28, 17, '#8a92a4'); R(12, 0, 26, 16, '#c8cedb'); R(12, 0, 26, 1, '#ffffff');
  for (let x = 13; x < 38; x += 3) R(x, 2, 1, 13, '#d8dde8');                                     // glans van het metaal
  R(12, 15, 26, 1, '#a8b0c0');
  R(28, 3, 6, 11, DD); R(29, 4, 4, 9, '#2a6ad0'); R(29, 4, 1, 9, '#5a9af4');                      // venstertje
  R(6, 0, 5, 17, D); R(7, 0, 3, 16, B2);                                                           // uitsparing naast de schuif
  R(10, 17, 30, 1, D);                                                                             // groef onder de schuif
  // etiket
  R(7, 25, 38, 24, '#9aa4b8'); R(8, 25, 36, 23, '#f4f6fa'); R(8, 25, 36, 1, '#ffffff'); R(43, 26, 1, 22, '#d8dde8'); R(8, 47, 36, 1, '#d8dde8');
  R(8, 26, 36, 3, '#e8463a');                                                                      // gekleurde strook bovenaan
  for (const ly of [33, 38, 43]) R(11, ly, 30, 1, '#c8d0e0');                                     // schrijflijntjes
  // vierkantjes in de hoeken onderaan (schrijfbeveiliging)
  R(2, 44, 4, 4, DD); R(3, 45, 2, 2, '#0c2a5a'); R(S - 6, 44, 4, 4, DD); R(S - 5, 45, 2, 2, '#0c2a5a');
  KLAAR.floppy = rand(im);
}

/* =====================================================================
   RIVELLA: zelf getekend naar het icoon, 40x100 (blauwe dop, blauw etiket, gele inhoud)
   ===================================================================== */
{
  const W = 40, H = 100, im = nieuw(W, H), mx = W / 2;
  const breedte = y => y < 9 ? 14 : y < 11 ? 16 : y < 22 ? 12 : y < 34 ? 12 + Math.round(Math.sin((y - 22) / 12 * Math.PI / 2) * 26) : y < H - 6 ? 38 : 38 - rondje(H - 1 - y, 6) * 2;
  vorm(im, mx, 1, H - 1, breedte, (x, y, b) => {
    if (y < 9) return x < 2 ? '#6a8cf0' : x >= b - 3 ? '#2346b8' : (x % 3 === 1 ? '#2a50c8' : '#3a64e0');     // dop met ribbels
    if (y < 11) return x < 2 ? '#6a8cf0' : x >= b - 2 ? '#1a3aa0' : '#2346b8';                              // ring onder de dop
    if (y < 17) return x < 2 ? '#ffffff' : x >= b - 3 ? '#b8d4ea' : '#eaf6ff';                              // lege hals (doorzichtig)
    const licht = x < 3 ? '#ffe28a' : x >= b - 5 ? '#e8961a' : '#ffc53a';                                   // inhoud
    if (y < 22) return y === 17 ? '#fff0b0' : licht;
    if (x === 4 && y > 30 && y < 88) return '#fff6d0';                                                      // glansstreep
    return licht;
  });
  const R = (x, y, w, h, c) => blok(im, x, y, w, h, hex(c));
  // etiket
  R(1, 40, 38, 24, '#1f3a9e'); R(1, 40, 38, 1, '#3a64e0'); R(1, 63, 38, 1, '#142a78'); R(34, 41, 5, 22, '#182e88');
  R(1, 41, 2, 22, '#2a4ab4');
  tekst(im, 'Rivella', Math.round(mx - tekstBreed('Rivella') / 2), 43, '#ffffff');
  R(7, 55, 26, 1, '#8fd0f6'); R(10, 57, 20, 1, '#8fd0f6');                                                // golfjes
  R(1, 64, 38, 3, '#8fd0f6'); R(1, 64, 38, 1, '#ffffff'); R(34, 64, 5, 3, '#5ab0e0');                     // lichtblauwe band
  // bubbeltjes
  for (const [bx, by] of [[14, 74], [24, 79], [18, 86], [28, 71], [11, 90], [26, 90], [21, 69], [15, 31], [24, 27]]) { zet(im, bx, by, '#fff0b0'); zet(im, bx + 1, by, '#ffe28a'); }
  // voetjes onderaan
  for (const fx of [8, 17, 26]) R(fx, H - 3, 5, 1, '#c87a10');
  KLAAR.rivella = rand(im);
}

/* =====================================================================
   HA-RA FLES (Hans Raab): zelf getekend naar de foto, 50x118
   Tekst: 'Hans' (gedraaid), groot 'Raab', streep, drupje met blad, rij rondjes, 'Ha-Ra'
   ===================================================================== */
{
  const W = 50, H = 118, im = nieuw(W, H), mx = W / 2;
  const N = '#1c2a52', NL = '#2c4070', NLL = '#4a64a0', ND = '#121a36', WIT = '#ffffff', GR = '#9aa6c4';
  const breedte = y => y < 3 ? 6 : y < 9 ? 10 : y < 20 ? 18 : y < 27 ? 20 : y < 38 ? 20 + Math.round(Math.sin((y - 27) / 11 * Math.PI / 2) * 28) : y < H - 6 ? 48 : 48 - rondje(H - 1 - y, 7) * 2;
  vorm(im, mx, 1, H - 1, breedte, (x, y, b) => {
    if (y < 9) return x < 2 ? '#3a5a98' : x >= b - 2 ? '#10244a' : '#1d3a68';                 // tuitje
    if (y < 20) return y === 9 || y === 19 ? '#c8ccd8' : x < 3 ? WIT : x >= b - 4 ? '#c8ccd8' : '#eef0f6';   // witte kraag
    if (x === 0 || x === 1) return NL;
    if (x === 2) return NLL;
    if (x >= b - 4) return ND;
    return N;
  });
  // 'Hans' gedraaid (leest van onder naar boven), kleine letters van 3x5
  const KLEIN = {
    H: ['X.X', 'X.X', 'XXX', 'X.X', 'X.X'], a: ['...', 'XX.', '..X', 'XXX', 'XXX'],
    n: ['...', 'XX.', 'X.X', 'X.X', 'X.X'], s: ['...', '.XX', 'XX.', '..X', 'XX.']
  };
  const hansX = 6, hansY = 56;   // linksonder van het gedraaide woord
  [...'Hans'].forEach((t, i) => KLEIN[t].forEach((r, j) => [...r].forEach((p, q) => { if (p === 'X') zet(im, hansX + j, hansY - (i * 4 + q), WIT); })));
  // groot 'Raab' (eigen letters, zoals het logo)
  const GROOT = {
    R: ['XXXXXX..', 'XXXXXXX.', 'XX...XXX', 'XX....XX', 'XX....XX', 'XX...XXX', 'XXXXXXX.', 'XXXXXX..', 'XX..XXX.', 'XX...XX.', 'XX...XXX', 'XX....XX', 'XX....XX'],
    a: ['', '', '', '', '.XXXXX.', 'XXXXXXX', '.....XX', '.XXXXXX', 'XXXXXXX', 'XX...XX', 'XX..XXX', 'XXXXXXX', '.XXX.XX'],
    b: ['XX.....', 'XX.....', 'XX.....', 'XX.....', 'XXXXXX.', 'XXXXXXX', 'XX...XX', 'XX...XX', 'XX...XX', 'XX...XX', 'XX...XX', 'XXXXXXX', 'XXXXXX.']
  };
  let rx = 13;
  for (const t of 'Raab') { GROOT[t].forEach((r, j) => [...r].forEach((p, q) => { if (p === 'X') zet(im, rx + q, 44 + j, WIT); })); rx += Math.max(...GROOT[t].map(r => r.length)) + 1; }
  const R = (x, y, w, h, c) => blok(im, x, y, w, h, hex(c));
  R(5, 59, 39, 1, GR);                                                                    // streep onder Raab
  for (let x = 7; x < 43; x++) if (x % 4 !== 3) zet(im, x, 62, GR);                       // 'Konzentrierte Vollpflege'
  for (let x = 10; x < 40; x++) if (x % 3 !== 2) zet(im, x, 64, '#5a6a94');               // kleine regel eronder
  // drupje met blad, en sterretjes
  kaart(im, 17, 68, [
    '.......X.......',
    '......XXX......',
    '.....XX.XX.....',
    '....XX...XX....',
    '...XX.....XX...',
    '..XX...X...XX..',
    '..X...XXX...X..',
    '.XX..XX.XX..XX.',
    '.X..XX.X.XX..X.',
    'XX..X.XXX.X..XX',
    'X...X..X..X...X',
    'X...XX.X.XX...X',
    'X....X.X.X....X',
    'X....XXXXX....X',
    'XX.....X.....XX',
    '.X.....X.....X.',
    '.XX.........XX.',
    '..XXX.....XXX..',
    '....XXXXXXX....'
  ], { X: WIT });
  for (const [sx, sy, g] of [[35, 69, 2], [39, 73, 1], [33, 76, 1], [12, 84, 1]]) {         // sterretjes
    zet(im, sx, sy, WIT); for (let k = 1; k <= g; k++) { zet(im, sx - k, sy, WIT); zet(im, sx + k, sy, WIT); zet(im, sx, sy - k, WIT); zet(im, sx, sy + k, WIT); }
  }
  // rij van zes rondjes (de gebruikssymbolen)
  for (let i = 0; i < 6; i++) kaart(im, 8 + i * 6, 91, ['.X.', 'X.X', '.X.'].map(r => r), { X: GR });
  // Ha-Ra met veertje
  for (const [x, y] of [[14, 101], [13, 102], [12, 103], [12, 104], [13, 105], [14, 106], [15, 103], [15, 104]]) zet(im, x, y, WIT);
  tekst(im, 'Ha-Ra', 18, 99, WIT);
  for (let x = 18; x < 18 + tekstBreed('Ha-Ra'); x++) if (x % 2 === 0) zet(im, x, 109, GR);   // 'ORIGINAL'
  KLAAR.hara = rand(im);
}

/* ---------- wegschrijven ---------- */
let bx = 4, hoogst = 0;
for (const im of Object.values(KLAAR)) hoogst = Math.max(hoogst, im.h);
const voorbeeld = nieuw(Object.values(KLAAR).reduce((s, im) => s + im.w + 8, 4), hoogst + 8);
blok(voorbeeld, 0, 0, voorbeeld.w, voorbeeld.h, hex('#2c3478'));
for (const [naam, im] of Object.entries(KLAAR)) {
  schrijf(UIT + naam + '.png', im);
  plak(voorbeeld, im, bx, 4, 0, 0, im.w, im.h); bx += im.w + 8;
  console.log(`${naam}.png  ${im.w}x${im.h}`);
}
schrijf('tools/uitvoer/voorbeeld_herinneringen.png', vergroot(voorbeeld, 3));
console.log('Klaar: zie tools/uitvoer/herinneringen/');
