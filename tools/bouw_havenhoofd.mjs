/* =====================================================================
   EENMALIG: zet level1.tmj om naar de nieuwe opzet en breidt het uit
   met het havenhoofd en het strandje. Schrijft level1_haven.tmj
   (het origineel blijft staan). Daarna bewerk je level1_haven.tmj
   gewoon verder in Tiled; dit script hoef je niet opnieuw te draaien.

   Wat het doet:
   - tilesets krijgen eigenschappen per tegel: massief / platform
     (de laag Botsing is dan alleen nog nodig voor onzichtbare muren)
   - nieuwe tilesets: haven.png (tegels) en decor_objecten.png (objecten)
   - lagen: Achter, Grond, Botsing (leeg), Voorgrond, Objecten
   - heg en steigerpalen als tegels, het bordje wordt een hint-object
   - level van 64 naar 140 tegels breed: kade met kliko, havenhoofd van
     basalt, trap naar het strandje, steiger over het water, tijdcapsule

   Gebruik:  node tools/bouw_havenhoofd.mjs
   ===================================================================== */
import { readFileSync, writeFileSync } from 'node:fs';

const BRON = 'public/assets/tiles/level1.tmj', DOEL = 'public/assets/tiles/level1_haven.tmj';
const oud = JSON.parse(readFileSync(BRON, 'utf8'));
const OW = oud.width, H = oud.height, W = 140;

/* gid-hulpjes per tileset */
const S = id => 1 + id;        // straat.png  (firstgid 1)
const HV = id => 25 + id;      // haven.png   (firstgid 25)
const D = id => 49 + id;       // decor_objecten.png (firstgid 49)
const DECOR = { hintpaal: 0, kliko: 1, bankje: 3, infobord: 4, havenlicht: 5, riet: 6, meerpaal: 7, strandstoel: 8, tijdcapsule: 9, vlag: 10, struik: 11 };

const eig = (ids, naam) => ids.map(id => ({ id, properties: [{ name: naam, type: 'bool', value: true }] }));
const reeks = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const tilesets = [
  { ...oud.tilesets[0], tiles: [...eig(reeks(0, 19), 'massief'), ...eig([20], 'platform')] },
  { columns: 4, firstgid: 25, image: 'haven.png', imagewidth: 64, imageheight: 96, margin: 0, spacing: 0, name: 'haven', tilecount: 24, tilewidth: 16, tileheight: 16,
    tiles: eig([0, 1, 2, 4, 5, 6, 8, 9, 10, 7, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23].sort((a, b) => a - b), 'massief') },
  { columns: 6, firstgid: 49, image: '../sprites/decor_objecten.png', imagewidth: 288, imageheight: 128, margin: 0, spacing: 0, name: 'decor_objecten', tilecount: 12, tilewidth: 48, tileheight: 64 }
];

/* lagen opbouwen op de nieuwe breedte */
const leeg = () => new Array(W * H).fill(0);
const laagData = n => oud.layers.find(l => l.name === n).data;
const grond = leeg(), achter = leeg(), voor = leeg();
const oudGrond = laagData('Grond');
for (let y = 0; y < H; y++) for (let x = 0; x < OW; x++) grond[y * W + x] = oudGrond[y * OW + x];
const zetG = (x, y, g) => { grond[y * W + x] = g; }, zetA = (x, y, g) => { achter[y * W + x] = g; }, zetV = (x, y, g) => { voor[y * W + x] = g; };

/* --- bestaande kade: heg en steigerpalen als tegels --- */
// heg van 2 breed en 4 hoog op kolom 36-37 (waar hij in decor.png stond)
[[HV(0), HV(2)], [HV(4), HV(6)], [HV(4), HV(6)], [HV(8), HV(10)]].forEach(([l, r], i) => { zetG(36, 9 + i, l); zetG(37, 9 + i, r); });
// steigerpalen onder de planken (kolom 19 en 21), in de laag Achter
for (let y = 12; y < H; y++) { zetA(19, y, HV(3)); zetA(21, y, HV(3)); }

/* --- kade doortrekken tot kolom 71 --- */
const kadeKolom = (x, randRechts) => {
  zetG(x, 13, randRechts ? S(2) : S(1)); zetG(x, 14, randRechts ? S(14) : S(13));
  for (let y = 15; y < H; y++) zetG(x, y, randRechts ? S(18) : S(17));
};
for (let x = 63; x <= 71; x++) kadeKolom(x, x === 71);

/* --- havenhoofd van basalt: kolom 72-91, bovenkant op rij 7 (6 tegels boven de straat) --- */
for (let x = 72; x <= 91; x++) { zetG(x, 7, x === 72 ? HV(20) : HV(21)); for (let y = 8; y < H; y++) zetG(x, y, HV(23)); }
// trap naar beneden: kolom 92-96, telkens een tegel lager
for (let i = 0; i < 5; i++) { const x = 92 + i, top = 8 + i; zetG(x, top, HV(22)); for (let y = top + 1; y < H; y++) zetG(x, y, HV(23)); }

/* --- strandje: kolom 97-139, met water (kolom 110-113) en een steiger --- */
for (let x = 97; x < W; x++) {
  if (x >= 110 && x <= 113) continue;                     // water
  const randR = x === 109, randL = x === 114;
  zetG(x, 13, x <= 99 ? HV(15) : randR ? HV(14) : randL ? HV(12) : HV(13));
  for (let y = 14; y < H; y++) zetG(x, y, randR ? HV(18) : randL ? HV(16) : ((x * 7 + y * 3) % 11 === 0 ? HV(19) : HV(17)));
}
for (let x = 109; x <= 114; x++) zetG(x, 11, S(20));      // steigerplanken (platform)
for (let y = 12; y < H; y++) { zetA(110, y, HV(3)); zetA(113, y, HV(3)); }
// riet: achter de figuren en vóór de figuren (laat de lagen zien)
[98, 103, 125].forEach(x => zetA(x, 12, HV(11)));
[100, 131].forEach(x => zetV(x, 12, HV(11)));

/* --- objecten --- */
let volgId = oud.nextobjectid || 100;
const obj = (o) => ({ id: volgId++, name: '', type: '', rotation: 0, visible: true, x: 0, y: 0, width: 0, height: 0, ...o });
const tegelObj = (soort, voetX, grondY, extra = {}) => obj({ gid: D(DECOR[soort]), x: voetX - 24, y: grondY, width: 48, height: 64, ...extra });
const punt = (type, name, x, y, props) => obj({ type, name, x, y, point: true, ...(props ? { properties: props } : {}) });
const p = (name, value) => ({ name, type: typeof value === 'number' ? 'int' : 'string', value });

const objecten = oud.layers.find(l => l.name === 'Objecten').objects
  .filter(o => o.type !== 'heg' && o.type !== 'einde' && o.type !== 'bord')
  .map(o => {
    if (o.name === 'meeuw') return { ...o, x: 1950, y: 150, properties: [p('van', 1850), p('tot', 2100)] };
    if (o.type === 'voorwerp' && o.name === 'schelp') return { ...o, x: 2010, y: 190 };
    return o;
  });
const STRAAT = 208, HOOFD = 112;   // y van de grond op de kade en op het havenhoofd
objecten.push(
  // het oude bordje wordt een hint-paaltje (tekst staat in config.js onder hints)
  tegelObj('hintpaal', 536, STRAAT, { type: 'hint', name: 'oma_hoger' }),
  // kade: hint, kliko (duwblok) en een bankje
  tegelObj('hintpaal', 1000, STRAAT, { type: 'hint', name: 'kliko' }),
  tegelObj('kliko', 1064, STRAAT, { type: 'duwblok', name: 'kliko' }),
  tegelObj('bankje', 1110, STRAAT),
  // havenhoofd
  punt('checkpoint', 'vlag', 1200, 96),
  tegelObj('vlag', 1196, HOOFD),
  tegelObj('meerpaal', 1260, HOOFD), tegelObj('meerpaal', 1350, HOOFD),
  tegelObj('havenlicht', 1430, HOOFD),
  obj({ type: 'voorwerp', name: 'hart', x: 1320, y: 96, point: true }),
  // strandje
  tegelObj('infobord', 1600, STRAAT),
  punt('checkpoint', 'vlag', 1620, 192), tegelObj('vlag', 1640, STRAAT),
  tegelObj('hintpaal', 1700, STRAAT, { type: 'hint', name: 'steiger' }),
  tegelObj('riet', 1745, STRAAT),
  tegelObj('strandstoel', 1900, STRAAT), tegelObj('struik', 2060, STRAAT),
  obj({ type: 'voorwerp', name: 'koffie', x: 1790, y: 150, point: true }),
  tegelObj('tijdcapsule', 2168, STRAAT),
  punt('einde', 'tijdcapsule', 2168, STRAAT)
);

const tegellaag = (id, name, data) => ({ data, height: H, id, name, opacity: 1, type: 'tilelayer', visible: true, width: W, x: 0, y: 0 });
const nieuw = {
  ...oud, width: W, nextobjectid: volgId, nextlayerid: 6, tilesets,
  layers: [
    tegellaag(1, 'Achter', achter),
    tegellaag(2, 'Grond', grond),
    tegellaag(3, 'Botsing', leeg()),
    tegellaag(4, 'Voorgrond', voor),
    { draworder: 'topdown', id: 5, name: 'Objecten', objects: objecten, opacity: 1, type: 'objectgroup', visible: true, x: 0, y: 0 }
  ]
};
writeFileSync(DOEL, JSON.stringify(nieuw, null, 1));
console.log(`Klaar: ${DOEL} (${W}x${H} tegels, ${objecten.length} objecten)`);
