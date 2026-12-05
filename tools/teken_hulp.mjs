/* =====================================================================
   Gedeelde tekenhulpjes voor de grote afbeeldingen (tools/teken_herinneringen_v2.mjs).
   Alles op 1x, pixel voor pixel; kleuren als '#rrggbb'.
   ===================================================================== */
import { execFileSync } from 'node:child_process';
import { nieuw, lees, schrijf, zet, haal, blok, hex } from './png.mjs';

export const OUT = '#2b1e3c', LEEG = [0, 0, 0, 0];

// stuk uit een plaatje knippen (x, y, breedte, hoogte), eventueel gespiegeld
export function knip(im, x0, y0, w, h, spiegel) {
  const b = nieuw(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) zet(b, spiegel ? w - 1 - x : x, y, haal(im, x0 + x, y0 + y));
  return b;
}
// tools/omzetten.mjs aanroepen (zelfde stappen als met de hand); tijdelijke bestanden in tools/uitvoer/
export function omzetten(im, naam, w, h, foto) {
  const pad = 'tools/uitvoer/tmp_' + naam + '.png', uit = 'tools/uitvoer/tmp_' + naam + '_om.png';
  schrijf(pad, im);
  execFileSync('node', ['tools/omzetten.mjs', pad, String(w), String(h), uit, ...(foto ? ['--foto'] : [])]);
  return lees(uit);
}
// vereenvoudigen: pixels in het gebied (x0,y0,w,h) naar de dichtstbijzijnde kleur uit een klein palet,
// daarna losse pixels (geen enkele buur met dezelfde kleur) opvullen met de meest voorkomende buurkleur
export function vereenvoudig(im, palet, gebied = [0, 0, im.w, im.h], rondes = 2) {
  const P = palet.map(hex), [gx, gy, gw, gh] = gebied;
  for (let y = gy; y < gy + gh; y++) for (let x = gx; x < gx + gw; x++) {
    const c = haal(im, x, y); if (!c[3]) continue;
    let best = P[0], bd = 1e9;
    for (const p of P) { const d = 2 * (c[0] - p[0]) ** 2 + 4 * (c[1] - p[1]) ** 2 + 3 * (c[2] - p[2]) ** 2; if (d < bd) { bd = d; best = p; } }
    zet(im, x, y, best);
  }
  const zelfde = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
  for (let r = 0; r < rondes; r++) {
    const kopie = nieuw(im.w, im.h); kopie.d.set(im.d);
    for (let y = gy; y < gy + gh; y++) for (let x = gx; x < gx + gw; x++) {
      const c = haal(kopie, x, y); if (!c[3]) continue;
      const buren = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => haal(kopie, x + a, y + b)).filter(b => b[3]);
      if (!buren.length || buren.some(b => zelfde(b, c))) continue;
      const tel = new Map(); for (const b of buren) { const k = b.join(); tel.set(k, (tel.get(k) || 0) + 1); }
      zet(im, x, y, [...tel].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number));
    }
  }
  return im;
}

/* ---------- tekst met het lettertype van het spel (proportioneel) ---------- */
const FONT = lees('public/assets/font/letters_5x7.png');
const TEKENS = ' !"%&\'()*+,-./0123456789:;<=>?ABCDEFGHIJKLMNOPQRSTUVWXYZ[]_abcdefghijklmnopqrstuvwxyz';
export function glyf(t) {
  const i = TEKENS.indexOf(t), fx = (i % 16) * 6, fy = Math.floor(i / 16) * 11, px = [];
  if (i < 0) return { px, l: 0, b: 3 };
  for (let j = 0; j < 11; j++) for (let q = 0; q < 6; q++) { const c = haal(FONT, fx + q, fy + j); if (c[3] > 128 && c[0] > 200) px.push([q, j]); }
  if (!px.length) return { px, l: 0, b: 3 };
  const l = Math.min(...px.map(p => p[0])), r = Math.max(...px.map(p => p[0]));
  return { px, l, b: r - l + 1 };
}
// tekst(im, s, x, y, kleur, {sx, sy, tussen, vet}): sx/sy = vergroting, tussen = ruimte tussen letters, vet = dikker
export function tekst(im, s, x, y, kleur, o = {}) {
  const sx = o.sx || 1, sy = o.sy || sx, tussen = o.tussen ?? sx;
  for (const t of s) {
    const g = glyf(t);
    for (const [q, j] of g.px) blok(im, x + (q - g.l) * sx, y + j * sy, sx + (o.vet ? 1 : 0), sy, hex(kleur));
    x += g.b * sx + tussen + (o.vet ? 1 : 0);
  }
}
export const tekstBreed = (s, o = {}) => { const sx = o.sx || 1, tussen = o.tussen ?? sx; return [...s].reduce((w, t) => w + glyf(t).b * sx + tussen + (o.vet ? 1 : 0), -tussen); };
// letters gelijkmatig verdeeld tussen x0 en x1 (zoals de grote woorden op een omslag)
export function tekstVerdeeld(im, s, x0, x1, y, kleur, o = {}) {
  const sx = o.sx || 1, gl = [...s].map(glyf), totaal = gl.reduce((w, g) => w + g.b * sx, 0);
  const ruimte = (x1 - x0 - totaal) / Math.max(1, s.length - 1);
  let x = x0;
  [...s].forEach((t, i) => { tekst(im, t, Math.round(x), y, kleur, o); x += gl[i].b * sx + ruimte; });
}

/* ---------- vormen ---------- */
// pixelkaart: één letter per pixel, '.' = niets; sc = vergroting
export function kaart(im, x0, y0, rijen, kleuren, sc = 1) {
  rijen.forEach((r, y) => [...r].forEach((t, x) => { if (t !== '.' && kleuren[t]) blok(im, x0 + x * sc, y0 + y * sc, sc, sc, hex(kleuren[t])); }));
}
// vorm vullen met licht (linksboven) en schaduw (rechtsonder): binnen(x, y) zegt of een pixel erbij hoort
// k = { L: licht, B: basis, D: donker, LL/DD optioneel voor een tweede rand }
export function vul(im, binnen, k, x0 = 0, y0 = 0, x1 = im.w, y1 = im.h) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!binnen(x, y)) continue;
    const boven = !binnen(x, y - 1) || !binnen(x - 1, y), onder = !binnen(x, y + 1) || !binnen(x + 1, y);
    const boven2 = !binnen(x, y - 2) || !binnen(x - 2, y), onder2 = !binnen(x, y + 2) || !binnen(x + 2, y);
    zet(im, x, y, onder ? k.D : boven ? k.L : (onder2 && k.DD) ? k.DD : (boven2 && k.LL) ? k.LL : k.B);
  }
}
export const ellips = (cx, cy, rx, ry) => (x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
export const rondRecht = (x0, y0, x1, y1, r) => (x, y) => {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const dx = x < x0 + r ? x0 + r - x : x > x1 - r ? x - (x1 - r) : 0, dy = y < y0 + r ? y0 + r - y : y > y1 - r ? y - (y1 - r) : 0;
  return dx * dx + dy * dy <= r * r + r * 0.5;
};
// fles/vorm van boven naar beneden: breedte(y) per rij, kleur(x, y, b) per pixel (x = 0..b-1)
export function vorm(im, mx, y0, y1, breedte, kleur) {
  for (let y = y0; y < y1; y++) { const b = breedte(y); if (!b) continue; const x0 = Math.round(mx - b / 2); for (let x = 0; x < b; x++) { const c = kleur(x, y, b); if (c) zet(im, x0 + x, y, c); } }
}
// afgeronde hoeken: hoeveel pixels er per rij van de rand af gaan (d = afstand tot de rand, r = straal)
export const rondje = (d, r) => d >= r ? 0 : Math.round(r - Math.sqrt(r * r - (r - d - 0.5) ** 2));
// 1 pixel rand om alles wat niet doorzichtig is
export function rand(im) {
  const r = nieuw(im.w, im.h); r.d.set(im.d);
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++)
    if (!haal(im, x, y)[3] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => haal(im, x + a, y + b)[3])) zet(r, x, y, OUT);
  return r;
}
// stabiele pseudo-toeval op coördinaten (voor korreltjes in papier)
export function hsh(x, y) { let n = (Math.round(x) * 374761393 + Math.round(y) * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }
// boek: omslag (breedte w, hoogte h) met rug links en bladzijden rechts en onder; geeft een nieuw plaatje
export function boek(omslag, rugKleur) {
  const w = omslag.w, h = omslag.h, im = nieuw(w + 4, h + 3);
  for (let y = 3; y < h + 3; y++) for (let x = w; x < w + 4; x++) zet(im, x, y, (y + x) % 3 === 0 ? '#d8d0bc' : '#f2ecdc');   // bladzijden rechts
  for (let x = 3; x < w + 3; x++) for (let y = h; y < h + 3; y++) zet(im, x, y, y === h + 2 ? '#c8bea8' : '#ebe4d2');            // bladzijden onder
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) zet(im, x, y, haal(omslag, x, y));
  for (let y = 0; y < h; y++) { zet(im, 0, y, rugKleur); zet(im, 1, y, rugKleur); zet(im, 3, y, '#ffffff'); }   // rug met een lichte vouw
  return im;
}
// bijna-wit overal doorzichtig maken (ook in gaten die niet aan de rand vastzitten, zoals een handgreep)
export function witWeg(im, grens = 232) {
  for (let i = 0; i < im.d.length; i += 4) if (im.d[i] > grens && im.d[i + 1] > grens && im.d[i + 2] > grens) im.d[i + 3] = 0;
  return im;
}
// alleen het deel dat niet doorzichtig is (plus een marge)
export function bijsnijden(im, marge = 0) {
  let x0 = im.w, y0 = im.h, x1 = -1, y1 = -1;
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (haal(im, x, y)[3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return knip(im, x0 - marge, y0 - marge, x1 - x0 + 1 + 2 * marge, y1 - y0 + 1 + 2 * marge);
}
