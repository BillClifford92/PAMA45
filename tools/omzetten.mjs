/* =====================================================================
   Zet een eigen afbeelding (PNG, bijv. een foto of tekening) om naar
   pixelart in de stijl van het spel.

   Gebruik:
     node tools/omzetten.mjs <invoer.png> <breedte> <hoogte> [uitvoer.png]

   Voorbeelden:
     node tools/omzetten.mjs bronnen/trouwfoto.png 96 64 --foto
         -> grote afbeelding voor de tas, hele vlak gevuld (zet in config.js bij het voorwerp:
            afbeelding: 'assets/herinneringen/trouwfoto.png')
     node tools/omzetten.mjs bronnen/fiets.png 28 28
         -> icoon; plak het daarna in een vrij vakje (32x32) van objects.png

   Wat het doet:
   1. achtergrond weg: doorzichtig blijft doorzichtig; anders wordt de kleur
      in de hoeken (en alles wat daarop lijkt en eraan vastzit) doorzichtig
   2. verkleinen naar precies breedte x hoogte (gemiddelde per blok, verhouding blijft)
   3. kleuren terugbrengen naar het palet van de bestaande sprites
   4. een rand van 1 pixel in de omlijningskleur eromheen
   Het resultaat komt in tools/uitvoer/ (tenzij je zelf een uitvoer opgeeft).
   Bekijk het, schaaf bij in Aseprite/LibreSprite/Piskel, en zet het dan in assets.

   Tip: foto's werken het best als het onderwerp groot in beeld staat tegen
   een rustige achtergrond. Alleen PNG wordt gelezen (sla een JPG eerst op als PNG).
   ===================================================================== */
import { lees, schrijf, nieuw, haal, zet, hex, vergroot } from './png.mjs';
import { basename } from 'node:path';

const FOTO = process.argv.includes('--foto');   // --foto: hele vlak vullen, achtergrond houden, geen rand (het spel tekent een lijstje)
const [, , invoer, bw, bh, uitvoer] = process.argv.filter(a => a !== '--foto');
if (!invoer || !bw || !bh) { console.log('Gebruik: node tools/omzetten.mjs <invoer.png> <breedte> <hoogte> [uitvoer.png] [--foto]'); process.exit(1); }
const DW = +bw, DH = +bh, UIT = uitvoer || 'tools/uitvoer/' + basename(invoer, '.png') + `_${DW}x${DH}.png`;
const OUT = hex('#2b1e3c');
const bron = lees(invoer);

/* 1. achtergrond weg (alleen als het plaatje geen eigen doorzichtigheid heeft) */
const heeftAlpha = (() => { for (let i = 3; i < bron.d.length; i += 4) if (bron.d[i] < 250) return true; return false; })();
if (!heeftAlpha && !FOTO) {
  const afstand = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const gezien = new Uint8Array(bron.w * bron.h), stapel = [];
  for (const [x, y] of [[0, 0], [bron.w - 1, 0], [0, bron.h - 1], [bron.w - 1, bron.h - 1]]) stapel.push([x, y, haal(bron, x, y)]);
  while (stapel.length) {
    const [x, y, ref] = stapel.pop();
    if (x < 0 || y < 0 || x >= bron.w || y >= bron.h || gezien[y * bron.w + x]) continue;
    const c = haal(bron, x, y); if (afstand(c, ref) > 60) continue;
    gezien[y * bron.w + x] = 1; bron.d[(y * bron.w + x) * 4 + 3] = 0;
    stapel.push([x + 1, y, ref], [x - 1, y, ref], [x, y + 1, ref], [x, y - 1, ref]);
  }
}

/* 2. verkleinen: binnen de doelmaat passen (min 1 px rand), verhouding behouden, gemiddelde per blok */
// foto: zo schalen dat het hele vlak gevuld is (wat uitsteekt valt weg, midden blijft); anders: passen binnen de maat
const schaal = FOTO ? Math.max(DW / bron.w, DH / bron.h) : Math.min((DW - 2) / bron.w, (DH - 2) / bron.h);
const nw = FOTO ? DW : Math.max(1, Math.round(bron.w * schaal)), nh = FOTO ? DH : Math.max(1, Math.round(bron.h * schaal));
const sx0 = FOTO ? Math.floor((bron.w - DW / schaal) / 2) : 0, sy0 = FOTO ? Math.floor((bron.h - DH / schaal) / 2) : 0;
const klein = nieuw(DW, DH), ox = FOTO ? 0 : Math.floor((DW - nw) / 2), oy = FOTO ? 0 : DH - 1 - nh;   // icoon: onderkant op de grond, midden
for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
  const x0 = sx0 + Math.floor(x / schaal), x1 = Math.max(x0 + 1, sx0 + Math.floor((x + 1) / schaal)), y0 = sy0 + Math.floor(y / schaal), y1 = Math.max(y0 + 1, sy0 + Math.floor((y + 1) / schaal));
  let r = 0, g = 0, b = 0, n = 0, tot = 0;
  for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const c = haal(bron, i, j); tot++; if (c[3] > 128) { r += c[0]; g += c[1]; b += c[2]; n++; } }
  if (n / tot >= 0.5) zet(klein, ox + x, oy + y, [Math.round(r / n), Math.round(g / n), Math.round(b / n), 255]);
}

/* 3. palet uit de bestaande sprites (alle kleuren die er minstens een paar keer in voorkomen) */
const palet = new Map();
for (const pad of ['public/assets/sprites/objects.png', 'public/assets/sprites/characters.png', 'public/assets/sprites/decor_objecten.png', 'public/assets/achtergrond/decor_kade.png']) {
  try { const im = lees(pad); for (let i = 0; i < im.d.length; i += 4) if (im.d[i + 3] === 255) { const k = (im.d[i] << 16) | (im.d[i + 1] << 8) | im.d[i + 2]; palet.set(k, (palet.get(k) || 0) + 1); } } catch (e) {}
}
const kleuren = [...palet].filter(([, n]) => n >= 3).map(([k]) => [k >> 16, (k >> 8) & 255, k & 255]);
const dichtsbij = c => { let best = kleuren[0], bd = 1e9; for (const p of kleuren) { const d = 2 * (c[0] - p[0]) ** 2 + 4 * (c[1] - p[1]) ** 2 + 3 * (c[2] - p[2]) ** 2; if (d < bd) { bd = d; best = p; } } return best; };
for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { const c = haal(klein, x, y); if (c[3]) zet(klein, x, y, [...dichtsbij(c), 255]); }

/* 4. rand van 1 pixel */
const rand = nieuw(DW, DH); rand.d.set(klein.d);
for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) {
  if (haal(klein, x, y)[3]) continue;
  if (!FOTO && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => haal(klein, x + a, y + b)[3])) zet(rand, x, y, OUT);
}
schrijf(UIT, rand);
schrijf(UIT.replace(/\.png$/, '_groot.png'), vergroot(rand, 4));
console.log(`Klaar: ${UIT}  (${kleuren.length} paletkleuren; vergrote versie: *_groot.png om te bekijken)`);
