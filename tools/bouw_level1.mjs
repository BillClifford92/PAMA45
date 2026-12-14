/* =====================================================================
   BOUWT LEVEL 1: "Thuis in Middelharnis" -> kade, haven met havenhoofd, strandje, luchtpad en terug door het dorp.
   Dit script is de BRON van het level. Het maakt:
   - public/assets/tiles/level1.tmj          (het levelbestand dat het spel leest; ook te openen in Tiled)
   - tools/uitvoer/level1_overzicht.png      (het hele level als één plaatje, om te bekijken)

   Gebruik:  node tools/bouw_level1.mjs
   Wijzigen: vraag het in gewone taal (bijv. "zet een extra herinnering op het tweede schuurtje"),
   dan past Claude hieronder het juiste stuk aan. Maten in TEGELS (16 px), tenzij er 'px' staat.

   Hoogtes (handig om te weten):
   - G = rij van de straat. Opa springt ruim 3 tegels hoog, Oma ruim 4 (met Rivella iets meer).
   - Een gat van 4 tegels breed springen ze allebei; breder kan alleen met een platform of bootje.
   ===================================================================== */
import { writeFileSync } from 'node:fs';
import { lees, nieuw, schrijf, haal, plak, zet, blok as vlak } from './png.mjs';
import { TEGELS, TEGEL, OBJECTEN, OBJECT, OBJ_CEL, OBJ_KOL } from './lijsten.mjs';
import { SPEL } from '../src/config.js';

const MW = 440, MH = 34, T = 16, G = 32;               // breedte, hoogte (tegels), straat op rij 32 (1 rij aarde eronder)
const LH = MH * T, GROND = G * T;                       // levelhoogte en y van de straat in pixels
const WATERNIVEAU = GROND + 28;                          // valt je voet hieronder: plons (terug naar de vlag)
const CAM_ONDER = LH - 270;                              // camerahoogte als je op de straat staat

/* ---------- tilesets (gid = firstgid + vakje) ---------- */
const GID_T = 1, GID_O = 1 + TEGELS.length, GID_W = GID_O + OBJECTEN.length;
const t = naam => GID_T + TEGEL[naam];
const o = naam => GID_O + OBJECT[naam];

/* ---------- lagen ---------- */
const leeg = () => new Array(MW * MH).fill(0);
const ACHTER = leeg(), GRONDLAAG = leeg(), VOOR = leeg(), OBJ = [], VERTE = [];
const zetT = (laag, x, y, naam) => { if (x >= 0 && x < MW && y >= 0 && y < MH) laag[y * MW + x] = t(naam); };
const g = (x, y, naam) => zetT(GRONDLAAG, x, y, naam), a = (x, y, naam) => zetT(ACHTER, x, y, naam), v = (x, y, naam) => zetT(VOOR, x, y, naam);
let id = 1;
const px = x => x * T;                                   // tegel -> pixel

/* ---------- bouwstenen voor de vloer ---------- */
// straat met klinkers: bovenrij klinkers, daaronder aarde (randen bij een gat)
function straat(x0, x1, randL = true, randR = true) {
  for (let x = x0; x <= x1; x++) {
    const l = randL && x === x0, r = randR && x === x1;
    g(x, G, l ? 'straat_lb' : r ? 'straat_rb' : 'straat_b');
    g(x, G + 1, l ? 'aarde_l' : r ? 'aarde_r' : 'aarde');
  }
}
// verhoogd stuk straat (bovenkant op rij 'top'), tot op de straat
function verhoogd(x0, x1, top) {
  for (let x = x0; x <= x1; x++) {
    const l = x === x0, r = x === x1;
    g(x, top, l ? 'straat_lb' : r ? 'straat_rb' : 'straat_b');
    for (let y = top + 1; y < G; y++) g(x, y, l ? 'blok_l' : r ? 'blok_r' : 'blok');
  }
}
// zand (strand), met randen bij een gat; gras = graszoom aan het begin
function zand(x0, x1, randL = true, randR = true, gras = 0) {
  for (let x = x0; x <= x1; x++) {
    const l = randL && x === x0, r = randR && x === x1;
    g(x, G, x < x0 + gras ? 'gras_zand' : l ? 'zand_lb' : r ? 'zand_rb' : 'zand_b');
    g(x, G + 1, l ? 'zand_l' : r ? 'zand_r' : (x % 5 === 2 ? 'zand_schelp' : 'zand'));
  }
}
// duin: verhoogd zand met helmgras erop (achter de figuren)
function duin(x0, x1, top) {
  for (let x = x0; x <= x1; x++) {
    const l = x === x0, r = x === x1;
    g(x, top, l ? 'zand_lb' : r ? 'zand_rb' : 'zand_b');
    for (let y = top + 1; y < G; y++) g(x, y, l ? 'zand_l' : r ? 'zand_r' : 'zand');
    if (x % 3 !== 1) a(x, top - 1, 'duingras');
  }
}
// basalt (havenhoofd): bovenkant op rij 'top', gevuld tot de onderkant
function basalt(x0, x1, top) {
  for (let x = x0; x <= x1; x++) { g(x, top, x === x0 ? 'basalt_lb' : x === x1 ? 'basalt_rb' : 'basalt_b'); for (let y = top + 1; y < MH; y++) g(x, y, 'basalt'); }
}
// trap van basalt naar beneden (elke kolom een tegel lager)
function trapAf(x0, top, treden) { for (let i = 0; i < treden; i++) { const x = x0 + i, y0 = top + i; g(x, y0, 'basalt_rb'); for (let y = y0 + 1; y < MH; y++) g(x, y, 'basalt'); } }
// heg: x0, breedte, hoogte (op de straat)
function heg(x0, w, h) {
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
    const x = x0 + i, y = G - h + j, l = i === 0, r = i === w - 1, b = j === 0, o = j === h - 1;
    g(x, y, 'heg_' + (b ? (l ? 'lb' : r ? 'rb' : 'b') : o ? (l ? 'lo' : r ? 'ro' : 'o') : (l ? 'l' : r ? 'r' : 'm')));
  }
}
// rij steigerplanken (platform) op rij y, eventueel met palen eronder tot in het water
function planken(x0, x1, y, palen = []) { for (let x = x0; x <= x1; x++) g(x, y, 'plank'); for (const p of palen) for (let j = y + 1; j < MH; j++) a(p, j, 'paal'); }
// schuurtje: muren (achter de figuren) en een plat dak waar je op kunt staan; hoogte h tegels incl. dak
function schuur(x0, w, h, raam = true) {
  for (let i = 0; i < w; i++) {
    const x = x0 + i;
    g(x, G - h, i === 0 ? 'schuurdak_l' : i === w - 1 ? 'schuurdak_r' : 'schuurdak');
    for (let y = G - h + 1; y < G; y++) a(x, y, raam && i === Math.floor(w / 2) && y === G - h + 2 ? 'schuurwand_raam' : 'schuurwand');
  }
}
const kist = (x, y) => g(x, y, 'kist');
const los = (x, y) => g(x, y, 'basalt_los');

/* ---------- objecten ---------- */
const ob = (o2) => OBJ.push({ id: id++, name: '', type: '', rotation: 0, visible: true, x: 0, y: 0, width: 0, height: 0, ...o2 });
const eig = (p) => Object.entries(p).map(([name, value]) => ({ name, type: typeof value === 'number' ? (Number.isInteger(value) ? 'int' : 'float') : typeof value === 'boolean' ? 'bool' : 'string', value }));
// object met een plaatje uit objecten.png; xm = midden (px), yv = waar het op staat (px)
function plaatsObj(naam, xm, yv, extra = {}) {
  const zak = OBJECTEN[OBJECT[naam]].zak || 0;
  ob({ gid: o(naam), x: Math.round(xm - OBJ_CEL / 2), y: yv + zak, width: OBJ_CEL, height: OBJ_CEL, ...extra });
}
const decor = (naam, x, y = GROND, voor = false) => plaatsObj(naam, px(x) + 8, y, voor ? { properties: eig({ voor: true }) } : {});
const hint = (sleutel, x, y = GROND) => plaatsObj('hintpaal', px(x) + 8, y, { type: 'hint', name: sleutel });
const vlag = (x, y = GROND) => { ob({ type: 'checkpoint', name: 'vlag', x: px(x), y, point: true }); plaatsObj('vlag', px(x) + 8, y); };
// voorwerp: midden op (x, y) in tegels; ligt 'hoogte' tegels boven een vloer op rij 'rij'
const voorwerp = (naam, x, rij, hoogte = 1) => ob({ type: 'voorwerp', name: naam, x: px(x) + 8, y: px(rij) - hoogte * T + 2, point: true });
// bewegend platform: x (tegel, midden), y (px van de onderkant van het plaatje), dx/dy in px, tijd in seconden
const platform = (naam, x, yOnder, dx, dy, tijd) => plaatsObj(naam, px(x) + 8, yOnder, { type: 'platform', name: naam, properties: eig({ dx, dy, tijd }) });

/* =====================================================================
   DEEL 1: DE KADE (kolom 0-95) - huizen, sloot, schuurtjes, kliko
   ===================================================================== */
ob({ type: 'start', name: 'start', x: px(3), y: GROND, point: true });
straat(0, 17, false, true);
// sloot met een steigertje (planken 2 tegels boven de straat)
planken(18, 21, G - 2, [18, 21]);
straat(22, 43, true, false);
// de blauwe krat: het eerste voorwerp, vlak na de start; pas daarna kun je herinneringen verzamelen
voorwerp('blauwe_krat', 6, G);
hint('zoeken', 7); hint('steiger', 14);
decor('struik', 2); decor('huis_lantaarn', 10); decor('paaltje', 15);
// verhoogd stuk stoep met een Rivella erop
verhoogd(27, 32, G - 1); verhoogd(29, 30, G - 2);
voorwerp('rivella', 30, G - 2);
vlag(25);
decor('huis_rond', 34);
// hoge heg: te hoog voor Opa, Oma springt eroverheen
hint('oma_hoger', 35, GROND);
heg(38, 2, 4);
straat(44, 61, false, true);
decor('huis_vlag', 42); decor('lantaarn', 52);
// schuurtje met een kist ernaast; op het dak herinnering 1, en via zwevende planken naar boven: herinnering 2
kist(45, G - 1);
schuur(46, 5, 4);
voorwerp('floppy', 48, G - 4);
planken(52, 54, G - 8);
planken(56, 59, G - 11);
voorwerp('houten_speelbal', 58, G - 11);
vlag(55);
// brede sloot met een vlot dat heen en weer drijft
planken(62, 62, G - 1, [62]);
platform('vlot', 64, GROND + 20, 56, 0, 5);
straat(69, 95, true, false);
decor('huis_lamp', 72);
// herinnering 3 verstopt achter een struik (de struik staat vóór de figuren)
voorwerp('molentje', 77, G);
decor('struik2', 77, GROND, true);
decor('huis_groot', 82); decor('bankje', 89);
ob({ type: 'vijand', name: 'koffiemachine', x: px(80), y: GROND, point: true, properties: eig({ van: px(70), tot: px(88) }) });
// de kliko: Opa duwt hem tegen het havenhoofd, dan kan Oma erop en erover
hint('kliko', 86);
plaatsObj('kliko', px(91) + 8, GROND, { type: 'duwblok', name: 'kliko' });

/* =====================================================================
   DEEL 2: DE HAVEN (kolom 96-170) - havenhoofd, havenlicht, bootje, vlot omhoog
   ===================================================================== */
const HOOFD = G - 6;                                     // bovenkant havenhoofd (6 tegels boven de straat)
basalt(96, 120, HOOFD);
// klimbeugels in de kademuur (kolom 121, van opzij gezien): vanaf het bootje terug omhoog naar het havenhoofd (omhoog/omlaag = klimmen)
a(121, HOOFD, 'kaaibeugel_boven'); for (let y = HOOFD + 1; y <= G + 1; y++) a(121, y, 'kaaibeugel');
vlag(99, px(HOOFD));
decor('meerpaal', 102, px(HOOFD)); decor('meerpaal', 110, px(HOOFD));
voorwerp('heggenzaag', 106, HOOFD);   // (hier lag een hartje; harten verzamelen kan niet meer)
decor('havenlicht', 117, px(HOOFD));
// zwevende basaltblokken omhoog langs het havenlicht: herinnering 4 helemaal bovenin
los(112, HOOFD - 4); los(113, HOOFD - 4);
los(115, HOOFD - 7); los(116, HOOFD - 7);
los(118, HOOFD - 10); los(119, HOOFD - 10);
voorwerp('hara', 119, HOOFD - 10);
hint('bootje', 119, px(HOOFD));
// havenbekken (water van kolom 121 tot 140): bootje heen en weer
platform('bootje', 124, GROND + 22, px(11), 0, 9);
// vlot dat op en neer gaat naar een hoge steiger: herinnering 5
platform('vlot', 138, GROND + 20, 0, -px(6) - 4, 6);
planken(132, 136, G - 8, [132, 136]);
voorwerp('rc_sproul', 134, G - 8);
// overkant: lage steiger en de kade
planken(140, 145, G - 1, [141, 144]);
straat(146, 170, true, true);
vlag(150);
decor('huis_lantaarn', 153); decor('lantaarn', 158);
// stapel kisten naar een zwevende plank: herinnering 6
kist(161, G - 1); kist(162, G - 1); kist(162, G - 2); kist(163, G - 1); kist(163, G - 2); kist(163, G - 3);
planken(165, 168, G - 7);
voorwerp('pillen_vitamines', 167, G - 7);
decor('struik', 160);

/* =====================================================================
   DEEL 3: HET STRANDJE (kolom 171-296) - duinen, steiger, zwevende planken
   ===================================================================== */
zand(171, 212, true, true, 4);
decor('infobord', 175);
duin(180, 186, G - 2);
voorwerp('rivella', 183, G - 2);
duin(195, 205, G - 3);
// herinnering 7: op het duin, half achter het helmgras (vóór de figuren)
voorwerp('sinaasappelsap', 201, G - 3);
v(200, G - 4, 'duingras'); v(201, G - 4, 'duingras'); v(202, G - 4, 'duingras');
vlag(198, px(G - 3));
decor('riet', 208); decor('strandstoel', 191);
// water met een steiger (te breed om over te springen)
planken(212, 221, G - 2, [214, 219]);
zand(221, 296, true, true);
// zwevende planken omhoog: herinnering 8 bovenin
hint('hoog', 223);
planken(226, 228, G - 4);
planken(231, 233, G - 7);
planken(236, 238, G - 10);
planken(241, 244, G - 13);
voorwerp('bessola', 243, G - 13);
ob({ type: 'vijand', name: 'meeuw', x: px(240), y: GROND - 90, point: true, properties: eig({ van: px(226), tot: px(262) }) });
decor('riet', 250); decor('strandstoel', 258); decor('struik', 265); decor('riet', 284); decor('infobord', 290);
vlag(230);
vlag(292);

/* =====================================================================
   DEEL 4: LUCHTPAD EN TERUG DOOR HET DORP (kolom 297-439)
   planken hoog boven het water, straat met huizen en balken in de lucht,
   de TE HOGE HEG (alleen te snoeien met de heggenzaag), sloot met vlot, tijdcapsule
   ===================================================================== */
// luchtpad: planken in een boog over het water; bovenin een Rivella
planken(298, 300, G - 2);
planken(303, 305, G - 5);
planken(308, 310, G - 8);
planken(313, 315, G - 11);
planken(318, 321, G - 14);
voorwerp('rivella', 320, G - 14);
planken(324, 326, G - 11);
planken(329, 331, G - 8);
planken(334, 336, G - 5);
// het dorp
straat(339, 400, true, false);
vlag(342);
decor('huis_lantaarn', 345); decor('lantaarn', 351); decor('huis_vlag', 357); decor('struik2', 364);
// balken in de lucht boven de huizen (heen en terug)
planken(350, 352, G - 4);
planken(354, 356, G - 7);
planken(350, 352, G - 10);
planken(355, 358, G - 13);
planken(361, 364, G - 16);
voorwerp('makita', 362, G - 16);   // de beloning bovenin de balken
planken(365, 367, G - 12);   // niet dichter bij de heg: anders springt Oma met Rivella eroverheen
// de te hoge heg: 8 tegels hoog (Oma met Rivella komt nog niet verder dan 6). Bewust zonder hint. Met de heggenzaag (E)
// wordt hij 2 tegels hoog. Het object 'snoeiheg' zegt het spel waar de heg staat en hoe laag hij wordt.
heg(379, 3, 8);
ob({ type: 'snoeiheg', name: 'heg', x: px(379), y: px(G - 8), width: px(3), height: px(8), properties: eig({ laag: 2 }) });
decor('huis_groot', 388); decor('bankje', 395);
vlag(384);
// sloot met een vlot; erboven een losse plank met herinnering 11 (springen vanaf het plankje links of vanaf het vlot)
planken(401, 401, G - 1, [401]);
platform('vlot', 403, GROND + 20, 56, 0, 5);
planken(403, 405, G - 4);
voorwerp('stekkerdoosje', 404, G - 4);
straat(408, MW - 1, true, false);
decor('lantaarn', 412); decor('struik', 418); decor('huis_rond', 424); decor('struik', 437);
vlag(415);
// de tijdcapsule: gaat pas open als alle herinneringen gevonden zijn
decor('tijdcapsule', 432);
ob({ type: 'einde', name: 'tijdcapsule', x: px(432) + 8, y: GROND, point: true });

/* =====================================================================
   ACHTERGRONDEN (afbeeldingslagen) EN DE VERTE (windmolens)
   ontworpen voor de camera op straathoogte; parallax x/y = hoe snel ze meeschuiven
   ===================================================================== */
const ZAK = 30;   // de straat staat 30 px lager in beeld dan vroeger: achtergronden zakken mee
const beeld = (naam, bestand, pxf, yScherm, extra = {}) => ({
  type: 'imagelayer', name: naam, image: '../achtergrond/' + bestand, parallaxx: pxf, parallaxy: pxf,
  offsetx: extra.offsetx || 0, offsety: Math.round(yScherm + ZAK + CAM_ONDER * pxf), repeatx: !!extra.herhaal, opacity: 1, visible: true,
  ...(extra.drift ? { properties: eig({ drift: extra.drift }) } : {})
});
// middengrond per stuk: bomen langs de kade, vanaf de haven de dijk met masten
const HAVEN_VANAF = Math.round(480 + (px(96) - 480) * 0.5);   // waar de haven in de middengrondlaag begint
const achtergronden = [
  beeld('lucht', 'lucht.png', 0.03, 0, { herhaal: true }),
  beeld('zee', 'zee.png', 0.05, 112, { herhaal: true }),
  beeld('zee_glinster', 'zee_glinster.png', 0.05, 112, { herhaal: true, drift: 4 }),
  null,   // plek voor de verte-laag (windmolens)
  beeld('bomen_ver', 'bomen_ver.png', 0.22, 0, { herhaal: true }),
  beeld('bomen_midden', 'bomen_midden.png', 0.5, 0, { offsetx: 0 }),
  beeld('bomen_midden_2', 'bomen_midden.png', 0.5, 0, { offsetx: HAVEN_VANAF - 760 }),
  // de dijk met masten herhaald tot het eind van het level (bij parallax 0,5 schuift de laag half zo snel)
  ...Array.from({ length: Math.ceil((480 + (px(MW) - 480) * 0.5 - HAVEN_VANAF) / 760) }, (_, k) =>
    beeld(k ? 'haven_midden_' + (k + 1) : 'haven_midden', 'haven_midden.png', 0.5, 0, { offsetx: HAVEN_VANAF + 760 * k }))
];
// windmolens in de verte (objectlaag met parallax 0,1); de tegel heeft een draai-animatie
for (let x = 40, i = 0; x < 480 + (px(MW) - 480) * 0.1 + 40; x += 105 + (i * 37) % 30, i++)
  VERTE.push({ id: id++, gid: GID_W, name: 'windmolen', type: '', rotation: 0, visible: true, x, y: Math.round(110 + ZAK + CAM_ONDER * 0.1), width: 40, height: 48 });

/* =====================================================================
   WEGSCHRIJVEN: level1.tmj
   ===================================================================== */
const lucht = lees('public/assets/achtergrond/lucht.png'), lk = haal(lucht, 5, 0);
const hex2 = n => n.toString(16).padStart(2, '0');
const luchtKleur = '#' + hex2(lk[0]) + hex2(lk[1]) + hex2(lk[2]);
const tegelEig = TEGELS.map(([, e], i) => e ? { id: i, properties: [{ name: e, type: 'bool', value: true }] } : null).filter(Boolean);
const tegellaag = (lid, name, data) => ({ data, height: MH, id: lid, name, opacity: 1, type: 'tilelayer', visible: true, width: MW, x: 0, y: 0 });
let lid = 1;
const lagen = [];
for (const b of achtergronden) {
  if (b) lagen.push({ id: lid++, ...b, x: 0, y: 0 });
  else lagen.push({ id: lid++, type: 'objectgroup', name: 'Verte', draworder: 'topdown', objects: VERTE, parallaxx: 0.1, parallaxy: 0.1, opacity: 1, visible: true, x: 0, y: 0 });
}
lagen.push(tegellaag(lid++, 'Achter', ACHTER), tegellaag(lid++, 'Grond', GRONDLAAG), tegellaag(lid++, 'Botsing', leeg()), tegellaag(lid++, 'Voorgrond', VOOR));
lagen.push({ id: lid++, type: 'objectgroup', name: 'Objecten', draworder: 'topdown', objects: OBJ, opacity: 1, visible: true, x: 0, y: 0 });
const level = {
  type: 'map', version: '1.10', tiledversion: '1.12.2', orientation: 'orthogonal', renderorder: 'right-down', infinite: false,
  width: MW, height: MH, tilewidth: T, tileheight: T, backgroundcolor: luchtKleur, compressionlevel: -1,
  nextlayerid: lid, nextobjectid: id,
  properties: eig({ naam: 'Thuis in Middelharnis', waterniveau: WATERNIVEAU, gemaakt_door: 'tools/bouw_level1.mjs (niet met de hand bewerken)' }),
  tilesets: [
    { firstgid: GID_T, name: 'tegels', image: 'tegels.png', imagewidth: 64, imageheight: Math.ceil(TEGELS.length / 4) * T, columns: 4, tilecount: TEGELS.length, tilewidth: T, tileheight: T, margin: 0, spacing: 0, tiles: tegelEig },
    { firstgid: GID_O, name: 'objecten', image: '../sprites/objecten.png', imagewidth: OBJ_CEL * OBJ_KOL, imageheight: OBJ_CEL * Math.ceil(OBJECTEN.length / OBJ_KOL), columns: OBJ_KOL, tilecount: OBJECTEN.length, tilewidth: OBJ_CEL, tileheight: OBJ_CEL, margin: 0, spacing: 0 },
    { firstgid: GID_W, name: 'windmolen', image: '../achtergrond/windmolen.png', imagewidth: 320, imageheight: 48, columns: 8, tilecount: 8, tilewidth: 40, tileheight: 48, margin: 0, spacing: 0,
      tiles: [{ id: 0, animation: Array.from({ length: 8 }, (_, k) => ({ tileid: k, duration: 117 })) }] }
  ],
  layers: lagen
};
writeFileSync('public/assets/tiles/level1.tmj', JSON.stringify(level, null, 1));

/* =====================================================================
   OVERZICHTSKAART: het hele level als één plaatje (zonder parallax-lagen)
   ===================================================================== */
const TG = lees('public/assets/tiles/tegels.png'), OB = lees('public/assets/sprites/objecten.png'), IC = lees('public/assets/sprites/objects.png');
const kaart = nieuw(MW * T, LH);
for (let y = 0; y < LH; y++) for (let x = 0; x < MW * T; x++) zet(kaart, x, y, y >= WATERNIVEAU - 12 ? '#2a7fd8' : '#9fd8ff');
const tegelPlak = (laag) => laag.forEach((gg, i) => { if (!gg) return; const k = gg - GID_T, x = (i % MW) * T, y = Math.floor(i / MW) * T; plak(kaart, TG, x, y, (k % 4) * T, Math.floor(k / 4) * T, T, T); });
const objPlak = (oo) => { const k = oo.gid - GID_O; plak(kaart, OB, oo.x, oo.y - OBJ_CEL, (k % OBJ_KOL) * OBJ_CEL, Math.floor(k / OBJ_KOL) * OBJ_CEL, OBJ_CEL, OBJ_CEL); };
OBJ.filter(oo => oo.gid && oo.type !== 'duwblok' && oo.type !== 'platform').forEach(objPlak);
tegelPlak(ACHTER); tegelPlak(GRONDLAAG);
OBJ.filter(oo => oo.type === 'duwblok' || oo.type === 'platform').forEach(oo => {
  objPlak(oo);
  const p = oo.properties ? Object.fromEntries(oo.properties.map(q => [q.name, q.value])) : {};
  if (p.dx || p.dy) for (let s = 0; s <= 1; s += 0.01) zet(kaart, oo.x + 48 + p.dx * s, oo.y - 10 + p.dy * s, '#ff3b5c');   // route
});
// icoon uit objects.png, vakje volgens config.js (voorwerpen zonder regel daar worden overgeslagen, net als in het spel)
OBJ.filter(oo => oo.type === 'voorwerp' && SPEL.voorwerpen[oo.name]).forEach(oo => { const k = SPEL.voorwerpen[oo.name].vakje; plak(kaart, IC, oo.x - 16, oo.y - 16, (k % 5) * 32, Math.floor(k / 5) * 32, 32, 32); });
tegelPlak(VOOR);
const merk = (x, y, kleur) => { vlak(kaart, x - 3, y - 40, 6, 40, kleur); vlak(kaart, x - 8, y - 46, 16, 8, kleur); };
OBJ.filter(oo => oo.type === 'start').forEach(oo => merk(oo.x, oo.y, '#3fa21a'));
OBJ.filter(oo => oo.type === 'einde').forEach(oo => merk(oo.x, oo.y, '#ff3b5c'));
schrijf('tools/uitvoer/level1_overzicht.png', kaart);
const tel = OBJ.filter(oo => oo.type === 'voorwerp').reduce((m, oo) => (m[oo.name] = (m[oo.name] || 0) + 1, m), {});
console.log(`Klaar: public/assets/tiles/level1.tmj (${MW}x${MH} tegels, ${OBJ.length} objecten) en tools/uitvoer/level1_overzicht.png`);
console.log('Voorwerpen:', JSON.stringify(tel));
