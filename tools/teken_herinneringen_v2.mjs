/* =====================================================================
   VOORSTEL 2 voor de grote tas-afbeeldingen (naast voorstel 1, tools/teken_herinneringen.mjs):
   - Ha-Ra en RC Sproul: zelf getekend (vlakke kleuren, licht linksboven, schaduw rechtsonder);
   - Rivella, heggenzaag, Houten Speelbal: afgeleid van het plaatje (omgezet, vereenvoudigd).
   Maat: Opa en Oma zijn 18-20 x 33 px; de afbeeldingen zijn ca. 2,5-3x zo hoog, zodat de pixels even grof ogen.
   Naast voorstel 1 (tools/teken_herinneringen.mjs); de beste kiezen we later.

   Bronplaatjes: tools/Object_input_afbeeldingen/<Naam in het spel>.png
   Gebruik:   node tools/teken_herinneringen_v2.mjs
   Maakt:     tools/uitvoer/herinneringen_v2/<naam>.png
              tools/uitvoer/voorbeeld_herinneringen_v2.png  (voorstel 1 en 2 naast elkaar, 3x vergroot)
   ===================================================================== */
import { mkdirSync, existsSync } from 'node:fs';
import { nieuw, lees, schrijf, zet, haal, blok, plak, hex, vergroot } from './png.mjs';
import { OUT, LEEG, omzetten, witWeg, bijsnijden, knip, vereenvoudig, tekst, tekstBreed, tekstVerdeeld, kaart, vul, ellips, rondRecht, vorm, rondje, rand, hsh, boek, glyf } from './teken_hulp.mjs';

const BRON = 'tools/Object_input_afbeeldingen/', UIT = 'tools/uitvoer/herinneringen_v2/';
mkdirSync(UIT, { recursive: true });
const KLAAR = {};
const R = (im, x, y, w, h, c) => blok(im, x, y, w, h, hex(c));

/* =====================================================================
   RIVELLA: afgeleid van de foto (omgezet), met de kleuren van het icoon in het spel, 44x124
   Ca. 3x zo hoog als Opa en Oma (33 px), zodat de pixels even grof ogen als de figuren.
   ===================================================================== */
{
  const im = omzetten(bijsnijden(lees(BRON + 'Rivella.png'), 2), 'rivella_v3', 44, 124, false);
  vereenvoudig(im, [
    '#3a64e0', '#2346b8', '#6a8cf0',                 // dop
    '#1f3a9e', '#142a78',                            // donkerblauw etiket
    '#ffffff', '#eaf6ff', '#b8d4ea', '#8fd0f6',      // wit en lichtblauw
    '#ffe28a', '#ffd84a', '#ffc53a', '#e8961a', '#c87a10',   // inhoud
    OUT
  ], undefined, 2);
  // 'rivella' scherp op de donkerblauwe band (1 pixel tussen de letters)
  let band = -1;
  for (let y = 0; y < im.h && band < 0; y++) { let n = 0; for (let x = 0; x < im.w; x++) { const c = haal(im, x, y); if (c[0] === 0x1f && c[2] === 0x9e) n++; } if (n > im.w * 0.5) band = y; }
  if (band >= 0) {
    // letters van het lettertype, maar i en l zonder schreefjes (alleen de staander): smaller, past op de fles
    const letters = [...'rivella'].map(t => {
      const g = glyf(t); if (t !== 'i' && t !== 'l') return g;
      const tel = {}; for (const [q] of g.px) tel[q] = (tel[q] || 0) + 1;
      const staander = +Object.entries(tel).sort((a, b) => b[1] - a[1])[0][0];
      return { px: g.px.filter(([q]) => q === staander), l: staander, b: 1 };
    });
    const tw = letters.reduce((w, g) => w + g.b + 1, -1);
    // band onder de tekst egaal blauw (witte restjes van het omgezette logo weg); de rand van de fles blijft staan
    for (let y = band + 1; y < band + 9; y++) for (let x = 0; x < im.w; x++) {
      const c = haal(im, x, y);
      if (c[3] && haal(im, x - 1, y)[3] && haal(im, x + 1, y)[3] && (c[0] === 255 || c[2] > 200)) zet(im, x, y, x > im.w - 8 ? '#142a78' : '#1f3a9e');
    }
    const los = nieuw(im.w, im.h);
    let lx = Math.round(im.w / 2 - tw / 2);
    for (const g of letters) { for (const [q, j] of g.px) zet(los, lx + q - g.l, band + j, '#ffffff'); lx += g.b + 1; }
    for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (haal(los, x, y)[3] && haal(im, x, y)[3] && haal(im, x - 1, y)[3] && haal(im, x + 1, y)[3]) zet(im, x, y, '#ffffff');   // alleen binnen de fles
  }
  KLAAR.rivella = im;
}

/* =====================================================================
   HA-RA fles (Hans Raab): 80x184
   ===================================================================== */
{
  const W = 80, H = 184, im = nieuw(W, H), mx = W / 2;
  const N = '#1c2a52', NL = '#2c4070', NLL = '#4a64a0', ND = '#141e3e', NDD = '#0c1228', WIT = '#ffffff', GR = '#9aa6c4';
  const breedte = y => y < 4 ? 8 : y < 13 ? 14 : y < 31 ? 26 : y < 41 ? 30 : y < 57 ? 30 + Math.round(Math.sin((y - 41) / 16 * Math.PI / 2) * 46) : y < H - 11 ? 76 : 76 - rondje(H - 2 - y, 10) * 2;
  vorm(im, mx, 1, H - 1, breedte, (x, y, b) => {
    if (y < 4) return x < 2 ? '#3a5a98' : x >= b - 2 ? '#10244a' : '#1d3a68';                      // tuitje
    if (y < 13) return x < 2 ? '#3a5a98' : x >= b - 3 ? '#10244a' : y === 8 ? '#2a4a80' : '#1d3a68';
    if (y < 31) {                                                                                   // witte kraag met ribbels
      if (y === 13 || y === 30) return '#b8bccc';
      if (x < 3) return WIT; if (x >= b - 5) return '#c8ccd8'; return y % 5 === 0 ? '#dde0ea' : '#eef0f6';
    }
    if (x < 2) return NL; if (x === 2 || x === 3) return NLL; if (x === 6) return NL;
    if (x >= b - 3) return NDD; if (x >= b - 8) return ND;
    return N;
  });
  // 'Hans' gedraaid (leest van onder naar boven), lettertype van het spel
  const hans = nieuw(30, 11); tekst(hans, 'Hans', 0, 0, WIT);
  for (let y = 0; y < 11; y++) for (let x = 0; x < 30; x++) if (haal(hans, x, y)[3]) zet(im, 4 + (y - 1), 94 - x, WIT);
  // groot 'Raab' (eigen letters, 2x)
  const GROOT = {
    R: ['XXXXXX..', 'XXXXXXX.', 'XX...XXX', 'XX....XX', 'XX....XX', 'XX...XXX', 'XXXXXXX.', 'XXXXXX..', 'XX..XXX.', 'XX...XX.', 'XX...XXX', 'XX....XX', 'XX....XX'],
    a: ['', '', '', '', '.XXXXX.', 'XXXXXXX', '.....XX', '.XXXXXX', 'XXXXXXX', 'XX...XX', 'XX..XXX', 'XXXXXXX', '.XXX.XX'],
    b: ['XX.....', 'XX.....', 'XX.....', 'XX.....', 'XXXXXX.', 'XXXXXXX', 'XX...XX', 'XX...XX', 'XX...XX', 'XX...XX', 'XX...XX', 'XXXXXXX', 'XXXXXX.']
  };
  let rx = 13;
  for (const t of 'Raab') { kaart(im, rx, 69, GROOT[t], { X: WIT }, 2); rx += (Math.max(...GROOT[t].map(r => r.length)) + 1) * 2; }
  R(im, 6, 98, 68, 1, '#c8d0e4');                                                                // streep onder Raab
  tekst(im, 'Vollpflege', Math.round(mx - tekstBreed('Vollpflege') / 2), 99, '#dde2f0');           // 'Konzentrierte Vollpflege'
  for (let x = 10; x < 70; x++) if (x % 4 !== 3) { zet(im, x, 110, '#6a7aa4'); if (x > 14 && x < 66) zet(im, x, 112, '#6a7aa4'); }
  // drupje met blad (2x), sterretjes
  kaart(im, 25, 116, [
    '.......X.......', '......XXX......', '.....XX.XX.....', '....XX...XX....', '...XX.....XX...', '..XX...X...XX..',
    '..X...XXX...X..', '.XX..XX.XX..XX.', '.X..XX.X.XX..X.', 'XX..X.XXX.X..XX', 'X...X..X..X...X', 'X...XX.X.XX...X',
    'X....X.X.X....X', 'X....XXXXX....X', 'XX.....X.....XX', '.X.....X.....X.', '.XX.........XX.', '..XXX.....XXX..', '....XXXXXXX....'
  ], { X: WIT }, 2);
  for (const [sx, sy, g] of [[62, 117, 3], [69, 123, 2], [58, 128, 2], [18, 150, 1]]) {
    zet(im, sx, sy, WIT); for (let k = 1; k <= g; k++) { zet(im, sx - k, sy, WIT); zet(im, sx + k, sy, WIT); zet(im, sx, sy - k, WIT); zet(im, sx, sy + k, WIT); }
  }
  // rij van zes rondjes met een symbooltje erin
  const RONDJE = ['..XXX..', '.X...X.', 'X.....X', 'X..o..X', 'X.....X', '.X...X.', '..XXX..'];
  for (let i = 0; i < 6; i++) kaart(im, 8 + i * 11, 157, RONDJE, { X: GR, o: '#c8d0e4' });
  // Ha-Ra met veertje en ORIGINAL
  for (const [x, y] of [[24, 167], [23, 168], [22, 169], [22, 170], [22, 171], [23, 172], [24, 173], [25, 169], [25, 170], [26, 168]]) zet(im, x, y, WIT);
  tekst(im, 'Ha-Ra', 29, 166, WIT);
  for (let x = 29; x < 29 + tekstBreed('Ha-Ra'); x++) if (x % 2) zet(im, x, 176, GR);
  KLAAR.hara = rand(im);
}

/* =====================================================================
   HEGGENZAAG: tussen voorstel 1 (144x60) en het icoon in: omgezet uit dezelfde foto,
   kleiner (100x42) en alleen met de kleuren van het icoon, losse pixels weg. Gespiegeld.
   ===================================================================== */
{
  const bron = witWeg(knip(lees('bronnen/heggenzaag.png'), 0, 0, 1024, 417, true));
  const im = omzetten(bron, 'heggenzaag_v3', 100, 42, false);
  vereenvoudig(im, [
    '#1e1b26', '#3a3546', '#6a6478',                 // zwart (handgrepen)
    '#0f7a8a', '#1ba6bb', '#6fd6e2',                 // turquoise
    '#5f6f88', '#a9b8cc',                            // rookglas
    '#8c95a3', '#dfe4ea', '#6a7280',                 // zaagblad
    OUT
  ], undefined, 3);
  KLAAR.heggenzaag = im;
}

/* =====================================================================
   DE HOUTEN SPEELBAL: zoals voorstel 1 (omslag omgezet), maar kleiner: 80x120
   ===================================================================== */
KLAAR.houten_speelbal = omzetten(lees('bronnen/houten_speelbal.png'), 'houten_speelbal_v3', 80, 120, true);

/* =====================================================================
   RC SPROUL - The Righteous Shall Live by Faith (Romans): zelf getekend, als boek (80x120,
   zelfde maat als De Houten Speelbal)
   ===================================================================== */
{
  const w = 76, h = 117, om = nieuw(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = hsh(x, y); zet(om, x, y, r > 0.93 ? '#dadad4' : r < 0.05 ? '#f6f6f2' : '#ebebe6'); }   // papier met korreltjes
  tekstVerdeeld(om, 'RC SPROUL', 6, 71, 4, '#1e1e22', { sx: 1, sy: 2, vet: true });
  tekstVerdeeld(om, 'THE RIGHTEOUS', 6, 71, 20, '#bdbdb6', { tussen: 0 });
  const groot = { sx: 2, sy: 3 };
  tekstVerdeeld(om, 'SHALL', 6, 71, 27, '#c4c4bd', groot);
  tekstVerdeeld(om, 'LIVE BY', 6, 71, 48, '#c4c4bd', groot);
  tekstVerdeeld(om, 'FAITH', 6, 71, 69, '#c4c4bd', groot);
  tekstVerdeeld(om, 'ROMANS', 6, 71, 91, '#5a8a2a', { sx: 2, sy: 2 });
  // logo (zwart rondje met lotus) en de regel 'ST ANDREW'S EXPOSITIONAL COMMENTARY'
  for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y <= 17) zet(om, 10 + x, 110 + y, '#1e1e22');
  kaart(om, 8, 108, ['..X..', 'X.X.X', '.XXX.'], { X: '#ffffff' });
  let tx = 17; for (const woord of [5, 9, 11]) { for (let x = 0; x < woord * 2; x++) if (x % 2 === 0) zet(om, tx + x, 110, '#5a5a5e'); tx += woord * 2 + 3; }
  KLAAR.rc_sproul = rand(boek(om, '#9a9a94'));
}

/* Scherpe tekst op het Kruidvat-doosje (omgezet wordt die onleesbaar).
   kaartNaar(sx, sy) rekent een punt in het bronplaatje om naar het kleine plaatje; p = plekken in de bron. */
function kruidvatTekst(im, kaartNaar, p) {
  const P = (x, y) => kaartNaar(x, y).map(Math.round);
  const rood = '#d82820', wit = '#ffffff', blauw = '#203a8a';
  // logo: rode pil met wit rondje en 'Kruidvat'
  { const [cx, cy] = P(...p.logo), tw = tekstBreed('Kruidvat'), bw = tw + 11, x0 = Math.round(cx - bw / 2);
    for (let y = cy - 4; y <= cy + 4; y++) for (let x = x0; x < x0 + bw; x++) if (!((y === cy - 4 || y === cy + 4) && (x === x0 || x === x0 + bw - 1))) zet(im, x, y, rood);
    kaart(im, x0 + 2, cy - 2, ['.XXX.', 'X.X.X', 'XX.XX', 'X.X.X', '.XXX.'], { X: wit });
    tekst(im, 'Kruidvat', x0 + 9, cy - 4, wit); }
  // 'hoesttabletten' (rechts uitgelijnd) en het regeltje eronder
  { const [rx, cy] = P(...p.naam), tw = tekstBreed('hoesttabletten');
    blok(im, rx - tw - 1, cy - 3, tw + 2, 8, hex(rood)); tekst(im, 'hoesttabletten', rx - tw, cy - 4, wit); }
  { const [x0, cy] = P(...p.regel), [x1] = P(p.naam[0], 0);
    blok(im, x0, cy - 2, x1 - x0, 6, hex(rood));
    for (let x = x0; x < x1; x++) zet(im, x, cy, x % 4 === 3 || x % 11 === 0 ? rood : '#ffb0a0'); }
  { const [x0, cy] = P(...p.boven), [x1] = P(p.bovenEind, 0);
    blok(im, x0, cy - 1, x1 - x0, 3, hex(wit));
    for (let x = x0; x < x1; x++) zet(im, x, cy, x % 3 === 2 || x % 13 === 0 ? wit : '#e86050'); }
  // '30' linksonder en de blauwe regeltjes op het gele vlak
  { const [x, y] = P(...p.dertig); tekst(im, '30', x, y - 1, blauw); }
  for (const r of p.geel) { const [x0, cy] = P(r[0], r[1]), [x1] = P(r[2], 0); blok(im, x0, cy - 2, x1 - x0, 5, hex('#ffd84a')); }
  for (const r of p.geel) { const [x0, cy] = P(r[0], r[1]), [x1] = P(r[2], 0); for (let x = x0; x < x1; x++) if (x % 3 !== 2 && x % 17) zet(im, x, cy, blauw); }
}
// zelfde omrekening als bijsnijden(marge) + omzetten (passen binnen de maat, midden, onderkant)
function omreken(x0, y0, x1, y1, marge, W, H) {
  const bw = x1 - x0 + 1 + 2 * marge, bh = y1 - y0 + 1 + 2 * marge, s = Math.min((W - 2) / bw, (H - 2) / bh);
  const ox = Math.floor((W - Math.round(bw * s)) / 2), oy = H - 1 - Math.round(bh * s);
  return (sx, sy) => [ox + (sx - x0 + marge) * s, oy + (sy - y0 + marge) * s];
}

/* =====================================================================
   MOLENTJE (mama's hakmolen): afgeleid van de foto, blauw en wit, 96x88
   ===================================================================== */
{
  const im = omzetten(bijsnijden(knip(lees(BRON + 'Molentje.png'), 100, 0, 340, 375), 2), 'molentje', 96, 88, false);   // los vlekje links in de foto niet meenemen
  vereenvoudig(im, [
    '#123f80', '#1a5ab0', '#2a7ad8', '#5a9ef0', '#9ac4f6', '#d0e4fa',   // blauw (bak, knop)
    '#4a78b8', '#6e98d0', '#94b6e2', '#bcd2ee',                         // lichtblauw deksel
    '#ffffff', '#e4eaf2', '#c4ccd8',                                    // witte slinger
    OUT
  ], undefined, 2);
  KLAAR.molentje = im;
}

/* =====================================================================
   KRUIDVAT-kleuren (voor het doosje bij Pillen & Vitamines)
   ===================================================================== */
const KRUIDVAT = [
  '#fff27a', '#ffd84a', '#f5b820', '#e89020',             // geel
  '#f0503a', '#d82820', '#a81818', '#701010',             // rood
  '#ffffff', '#ece8e4', '#b8b2ac',                        // wit, karton
  '#203a8a', '#c87850', '#3a2a30', OUT
];

/* =====================================================================
   PILLEN & VITAMINES: strip met rode pillen en het doosje ervoor, 112x80
   ===================================================================== */
{
  const im = omzetten(bijsnijden(lees(BRON + 'Pillen&Vitamines.png'), 2), 'pillen_vitamines', 112, 80, false);
  vereenvoudig(im, [...KRUIDVAT, '#e8ecf0', '#c4c8d0', '#9298a4', '#e86070', '#b01828', '#7a0c18'], undefined, 1);
  kruidvatTekst(im, omreken(76, 29, 810, 591, 2, 112, 80), { logo: [545, 347], naam: [748, 430], regel: [340, 472], boven: [330, 298], bovenEind: 790, dertig: [182, 520], geel: [[270, 536, 630], [270, 562, 630]] });
  KLAAR.pillen_vitamines = im;
}

/* =====================================================================
   SINAASAPPELSAP: glas met sinaasappels, afgeleid van de foto, 100x96.
   Het glas boven het sap wordt na het omzetten schoongemaakt: rand, wanden en schuimlaagje.
   ===================================================================== */
{
  const im = omzetten(bijsnijden(lees(BRON + 'Sinaasappelsap.png'), 2), 'sinaasappelsap', 100, 96, false);
  const SAP = ['#fff6d8', '#ffe28a', '#ffd040', '#ffc53a', '#f5a820', '#e8961a'];
  vereenvoudig(im, [...SAP,
    '#f08a1a', '#d86a10', '#a84a08', '#ffb040', '#fff0c8',   // schil, vruchtvlees, wit
    '#eef6fb', '#c8dcec', '#98b0c4',                         // glas
    '#3a8a2a', '#6ab040', '#20581c',                         // blaadjes
    OUT
  ], undefined, 1);
  const naar = omreken(28, 29, 539, 527, 2, 100, 96), P = (x, y) => naar(x, y).map(Math.round);
  const [g0, top] = P(157, 31), [g1, schuim] = P(396, 80), [, bodem] = P(0, 470);
  const isSap = c => SAP.some(k => hex(k).join() === c.join());
  // leeg stuk glas boven het sap: witte rand bovenaan, achterrand, wanden, licht van binnen
  for (let y = top; y < schuim; y++) for (let x = g0; x <= g1; x++) {
    let k = x === g0 || x === g1 ? '#98b0c4' : x === g0 + 1 ? '#ffffff' : x === g1 - 1 ? '#c8dcec' : '#eef6fb';
    if (y === top) k = x === g0 || x === g1 ? '#98b0c4' : '#ffffff';
    if (y === top + 1 && x > g0 + 1 && x < g1 - 1) k = '#c8dcec';
    zet(im, x, y, k);
  }
  for (let x = g0 + 1; x < g1; x++) { zet(im, x, schuim, '#fff6d8'); zet(im, x, schuim + 1, '#ffe28a'); }   // schuim op het sap
  // glaswanden langs het sap (alleen waar sap is, de sinaasappels blijven ervoor)
  for (let y = schuim; y < bodem; y++) { if (isSap(haal(im, g0, y))) zet(im, g0, y, '#fff6d8'); if (isSap(haal(im, g1, y))) zet(im, g1, y, '#e8961a'); }
  KLAAR.sinaasappelsap = im;
}

/* =====================================================================
   BESSOLA: kartonnen pak schuin van voren (Bessola_1), afgeleid van de foto, 76x160.
   Geen tekst erover: het logo staat zo in hetzelfde perspectief als de foto.
   ===================================================================== */
{
  const im = omzetten(bijsnijden(lees(BRON + 'Bessola_1.png'), 2), 'bessola', 76, 160, false);
  vereenvoudig(im, [
    '#fdfafc', '#f4e8f2', '#ead6e8', '#dcc0da', '#c8a8c8', '#ac8cb2', '#8a6c98',   // karton van licht naar donker
    '#b8287e', '#d060a0', '#8a2a80', '#5a2a6a',                                   // paars logo en band
    '#d02838', '#f06a50', '#4a6ab0', '#5a9a3a', '#a0c860', '#c89a5a',             // bessen, kaneel, groen
    '#203a8a', '#ffffff', OUT
  ], undefined, 1);
  KLAAR.bessola = im;
}

/* =====================================================================
   MAKITA: accuboormachine, afgeleid van de foto, 84x120
   ===================================================================== */
{
  const im = omzetten(bijsnijden(lees(BRON + 'Makita.png'), 2), 'makita', 84, 120, false);
  vereenvoudig(im, [
    '#0b5563', '#0f7a8a', '#1ba6bb', '#6fd6e2',                         // turquoise
    '#16141c', '#24212c', '#34303e', '#4a4658', '#6a6478', '#9a96a8',   // zwart en grijs
    '#c8ced8', '#eef1f5', '#8c95a3', '#ffffff', OUT                     // metaal, wit
  ], undefined, 1);
  KLAAR.makita = im;
}

/* =====================================================================
   STEKKERDOOSJE: witte stekkerdoos (schuin, met snoer en stekker), afgeleid van de foto, 108x108
   ===================================================================== */
{
  const im = omzetten(bijsnijden(lees(BRON + 'Stekkerdoosje.png'), 2), 'stekkerdoosje', 108, 108, false);
  vereenvoudig(im, [
    '#ffffff', '#eef1f5', '#dde1e8', '#c4c9d2', '#a6acb8', '#868c9a', '#5e6472',   // wit plastic van licht naar schaduw
    '#e02838', '#b01828', '#7a1020', '#ff7a88',                                   // rode schakelaar en rode puntjes
    '#3a2a30', '#9aa0aa', OUT                                                     // rand van de schakelaar, metaal
  ], undefined, 1);
  KLAAR.stekkerdoosje = im;
}

/* =====================================================================
   DE BLAUWE KRAT: blauwe AH-klapkrat, afgeleid van de foto (Blauwe Krat_1), 120x90,
   zonder logo (op het icoon in het spel staat het AH-logo wel).
   ===================================================================== */
{
  const W_ = 120, H_ = 90;
  const im = omzetten(bijsnijden(lees(BRON + 'Blauwe Krat_1.png'), 2), 'blauwe_krat', W_, H_, false);
  vereenvoudig(im, [
    '#0e2a52', '#1a4a8a', '#2a70c0', '#3f8fe0', '#6cb4ee', '#b8dcf8', OUT   // gat, schaduw, blauw van donker naar licht
  ], undefined, 2);
  // geen AH-logo erop: rechte letters passen niet bij het perspectief van de krat (het icoon heeft het logo wel)
  KLAAR.blauwe_krat = im;
}

/* ---------- wegschrijven en vergelijken met voorstel 1 ---------- */
const V1 = 'tools/uitvoer/herinneringen/';
const rijen = Object.entries(KLAAR).map(([naam, im]) => [existsSync(V1 + naam + '.png') ? lees(V1 + naam + '.png') : null, im, naam]);
const vw = rijen.reduce((s, [a, b]) => s + (a ? a.w + 6 : 0) + b.w + 16, 8), vh = Math.max(...rijen.map(([a, b]) => Math.max(a ? a.h : 0, b.h))) + 8;
const voorbeeld = nieuw(vw, vh); blok(voorbeeld, 0, 0, vw, vh, hex('#2c3478'));
let bx = 8;
for (const [v1, im, naam] of rijen) {
  schrijf(UIT + naam + '.png', im);
  if (v1) { plak(voorbeeld, v1, bx, 4); bx += v1.w + 6; }
  plak(voorbeeld, im, bx, 4); bx += im.w + 16;
  blok(voorbeeld, bx - 9, 0, 1, vh, hex('#5a62a8'));
  console.log(`${naam}.png  ${im.w}x${im.h}`);
}
schrijf('tools/uitvoer/voorbeeld_herinneringen_v2.png', vergroot(voorbeeld, 3));
console.log('Klaar: zie tools/uitvoer/herinneringen_v2/');
