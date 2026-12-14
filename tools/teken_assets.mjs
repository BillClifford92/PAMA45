/* =====================================================================
   Tekent pixelart (op 1x) en stelt de twee verzamelbladen samen:
   - tegels.png    alle tegels van 16x16 (zie TEGELS in tools/lijsten.mjs)
   - objecten.png  alle losse objecten in vakjes van 96x96 (zie OBJECTEN)

   Uitvoer gaat naar tools/uitvoer/ en NIET direct naar public/assets:
   je bekijkt het eerst, daarna kopieer je het naar assets.
   Wat al in assets staat, neemt het script ONGEWIJZIGD over (ook als je het
   in Aseprite hebt bijgewerkt); alleen nieuwe nummers worden bijgetekend.
   Nieuwe tegels/objecten: tekening hieronder toevoegen + naam ACHTERAAN in lijsten.mjs.

   Gebruik:   node tools/teken_assets.mjs
   Maakt:
   - tools/uitvoer/tegels.png, objecten.png, haven_midden.png
   - tools/uitvoer/voorbeeld_*.png      vergrote versies om te bekijken
   ===================================================================== */
import { existsSync } from 'node:fs';
import { nieuw, lees, schrijf, zet, haal, blok, plak, hex, vergroot } from './png.mjs';
import { TEGELS, OBJECTEN, OBJECT, OBJ_CEL, OBJ_KOL } from './lijsten.mjs';

const UIT = 'tools/uitvoer/';
const OUT = '#2b1e3c';

/* Stabiele pseudo-toeval op coördinaten (zelfde als in de oude testversie) */
function hsh(x, y) { let n = (Math.round(x) * 374761393 + Math.round(y) * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }
const mod = (a, n) => ((a % n) + n) % n;

/* ---------- bladerdek (zoals de heg en bomen in de bestaande plaatjes) ----------
   periode > 0: patroon herhaalt zich elke 'periode' pixels (naadloze tegels) */
const G_MAIN = ['#0d3f16', '#177a18', '#3fa21a', '#8acc08', '#c8f05a'];
const G_DEEP = ['#08362c', '#0f6040', '#1c8a42', '#4cb23a', '#8fd45a'];
function blad(x, y, cel, periode, licht) {
  const gx = Math.floor(x / cel), gy = Math.floor(y / cel), n = periode ? periode / cel : 0;
  let best = 1e9, tweede = 1e9, bx = 0, by = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const hx = n ? mod(gx + i, n) : gx + i, hy = n ? mod(gy + j, n) : gy + j;
    const cx = (gx + i + 0.2 + hsh(hx, hy) * 0.6) * cel, cy = (gy + j + 0.2 + hsh(hy, hx + 99) * 0.6) * cel;
    const d = (cx - x) ** 2 + (cy - y) ** 2;
    if (d < best) { tweede = best; best = d; bx = cx; by = cy; } else if (d < tweede) tweede = d;
  }
  const lokaal = -((x - bx) + (y - by)) / cel;
  let v = 0.75 * lokaal + licht + (hsh(n ? mod(x, periode) : x, n ? mod(y, periode) : y) - 0.5) * 0.25;
  let idx = v > 0.95 ? 4 : v > 0.3 ? 3 : v > -0.3 ? 2 : 1;
  if (Math.sqrt(tweede) - Math.sqrt(best) < 0.9) idx = Math.max(1, idx - 1);
  return idx;
}
/* Vlak vullen met bladerdek binnen een vorm; de rand wordt donker (index 0) */
function bladVorm(im, ox, oy, w, h, binnen, pal, cel, lichtFn) {
  const bin = (x, y) => x >= 0 && y >= 0 && x < w && y < h && binnen(x, y);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!binnen(x, y)) continue;
    const rand = !bin(x - 1, y) || !bin(x + 1, y) || !bin(x, y - 1) || !bin(x, y + 1);
    zet(im, ox + x, oy + y, pal[rand ? 0 : blad(x, y, cel, 0, lichtFn(x, y))]);
  }
}

/* =====================================================================
   1. TEGELS (tegels.png, 4 per rij). Nummers hieronder tellen vanaf 24
   (0-23 zijn de straattegels uit de oorspronkelijke tileset.png):
   0 heg LB  1 heg B   2 heg RB  3 steigerpaal
   4 heg L   5 heg M   6 heg R   7 kaderand (stoeprand)
   8 heg LO  9 heg O  10 heg RO 11 riet (alleen versiering)
  12 zand LB 13 zand B 14 zand RB 15 gras op zand
  16 zand L 17 zand   18 zand R  19 zand met schelpjes
  20 basalt LB 21 basalt B 22 basalt RB 23 basalt
  24 schuurdak L 25 schuurdak 26 schuurdak R 27 schuurwand
  28 los basaltblok 29 kist 30 schuurwand met raam 31 duingras
   ===================================================================== */
const T = 16, VANAF = 24;
const tegels = nieuw(64, Math.ceil(TEGELS.length / 4) * T);
function tegel(id, fn) { id += VANAF; const ox = (id % 4) * T, oy = Math.floor(id / 4) * T; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const c = fn(x, y); if (c) zet(tegels, ox + x, oy + y, c); } }

/* Heg: 9 stukken. Het bladpatroon herhaalt elke 16 px, dus alles sluit naadloos aan. */
function heg(id, links, boven, rechts, onder) {
  const bultB = x => boven ? 2 + Math.round(1.2 + Math.sin(x * 0.785) * 1.2) : -1;   // bobbelige bovenkant
  const bultL = y => links ? 1 + Math.round(0.8 + Math.sin(y * 0.785 + 1) * 0.8) : -1;
  const bultR = y => rechts ? 1 + Math.round(0.8 + Math.sin(y * 0.785 + 2) * 0.8) : -1;
  const binnen = (x, y) => {
    if (y < bultB(x) || x < bultL(y) || x > T - 1 - bultR(y)) return false;
    if (boven && links && (x - 5) ** 2 + (y - 5) ** 2 > 25 && x < 5 && y < 5) return false;   // ronde hoeken
    if (boven && rechts && (x - 10) ** 2 + (y - 5) ** 2 > 25 && x > 10 && y < 5) return false;
    return true;
  };
  tegel(id, (x, y) => {
    if (!binnen(x, y)) return null;
    const rand = !binnen(x, y - 1) && (boven || y > 0) || (links && !binnen(x - 1, y)) || (rechts && !binnen(x + 1, y)) || (onder && y === T - 1);
    if (rand) return G_MAIN[0];
    let licht = 0;
    if (boven) licht += Math.max(0, (6 - y) / 6) * 0.9;      // bovenkant vangt licht
    if (links) licht += Math.max(0, (4 - x) / 4) * 0.4;
    if (rechts) licht -= Math.max(0, (x - 11) / 4) * 0.5;
    if (onder) licht -= Math.max(0, (y - 9) / 6) * 0.8;
    return G_MAIN[blad(x, y, 4, 16, licht - 0.1)];
  });
}
heg(0, 1, 1, 0, 0); heg(1, 0, 1, 0, 0); heg(2, 0, 1, 1, 0);
heg(4, 1, 0, 0, 0); heg(5, 0, 0, 0, 0); heg(6, 0, 0, 1, 0);
heg(8, 1, 0, 0, 1); heg(9, 0, 0, 0, 1); heg(10, 0, 0, 1, 1);

/* Steigerpaal: houten paal van 4 px breed, naadloos onder elkaar */
tegel(3, (x, y) => {
  if (x < 6 || x > 10) return null;
  if (x === 6 || x === 10) return '#4a2810';
  if (x === 7) return '#b06a30';
  return (y % 8 === 5) ? '#6a3a18' : '#8b4c1c';
});
/* Kaderand: grijze stoeprand-steen bovenop (massief) */
tegel(7, (x, y) => {
  if (y === 0) return '#e0dcea'; if (y === 1) return '#c8c2d4';
  if (y < 6) return x % 8 === 7 ? '#574d67' : '#8a8296';
  if (y === 6) return '#574d67';
  return hsh(x, y) > 0.8 ? '#5a3442' : '#3d2430';
});
/* Riet: halmen met pluimen, staat op de grond (alleen versiering) */
tegel(11, (x, y) => {
  for (let i = 0; i < 6; i++) {
    const hx = 1 + i * 2.6 + hsh(i, 3) * 1.5, hy = 3 + hsh(i, 7) * 6;
    if (Math.abs(x - hx) < 0.6 && y >= hy) return i % 2 ? '#b8935a' : '#e0c080';
    if (Math.abs(x - hx) < 1.1 && y >= hy - 4 && y < hy) return '#8a5a2a';
  }
  return null;
});
/* Zand */
const ZAND = ['#e8c470', '#d0a450', '#fff2c4', '#f6d98a'];
const zandKorrel = (x, y, schelp) => {
  const v = hsh(x + 31, y + 17);
  if (schelp && hsh(Math.floor(x / 4), Math.floor(y / 4) + 5) > 0.78 && (x % 4 < 2) && (y % 4 < 2)) return (x + y) % 2 ? '#ffe0c8' : '#ff9e7a';
  return v > 0.9 ? ZAND[1] : v > 0.8 ? ZAND[2] : v > 0.7 ? ZAND[3] : ZAND[0];
};
function zand(id, links, boven, rechts, schelp) {
  tegel(id, (x, y) => {
    if (boven && links && x + y < 2) return null;
    if (boven && rechts && (15 - x) + y < 2) return null;
    if ((links && x === 0) || (rechts && x === 15)) return OUT;
    if (boven && y === 0) return OUT;
    if (boven && y < 3) return '#fbe8b0';
    if ((links && x === 1) || (rechts && x === 14)) return ZAND[1];
    return zandKorrel(x, y, schelp);
  });
}
zand(12, 1, 1, 0); zand(13, 0, 1, 0); zand(14, 0, 1, 1);
zand(16, 1, 0, 0); zand(17, 0, 0, 0); zand(18, 0, 0, 1); zand(19, 0, 0, 0, true);
/* Gras op zand (overgang van de straat naar het strandje) */
tegel(15, (x, y) => {
  const spriet = hsh(x, 1) * 4;
  if (y < 5 && y >= 5 - spriet) return hsh(x, 2) > 0.5 ? '#8acc08' : '#3fa21a';
  if (y < 5) return null;
  if (y === 5) return '#177a18';
  if (y < 8) return hsh(x, y) > 0.5 ? '#3fa21a' : '#8acc08';
  return zandKorrel(x, y);
});
/* Basalt (havenhoofd): blokken in metselverband, bovenop een lichte rand met mos */
function basalt(id, links, boven, rechts) {
  tegel(id, (x, y) => {
    if ((links && x === 0) || (rechts && x === 15)) return OUT;
    if (boven && y === 0) return hsh(x, 9) > 0.6 ? '#8acc08' : OUT;
    if (boven && y === 1) return hsh(x, 10) > 0.7 ? '#3fa21a' : '#9aa2c0';
    if (boven && y === 2) return '#7a82a0';
    const rij = Math.floor(y / 4), schuif = rij % 2 ? 4 : 0;
    if (y % 4 === 3 || (x + schuif) % 8 === 7) return '#2a2e40';
    if (y % 4 === 0) return '#6b7390';
    return hsh(Math.floor((x + schuif) / 8), rij) > 0.5 ? '#4f5670' : '#454c64';
  });
}
basalt(20, 1, 1, 0); basalt(21, 0, 1, 0); basalt(22, 0, 1, 1); basalt(23, 0, 0, 0);

/* Schuurdak: plat geteerd dak met een houten boeiboord (platform: je staat erop, springt er van onderen doorheen) */
function schuurdak(id, links, rechts) {
  tegel(id, (x, y) => {
    if (y > 7) return null;
    if ((links && x === 0) || (rechts && x === 15) || y === 0 || y === 7) return OUT;
    if (y === 1) return '#6a6480';
    if (y < 4) return hsh(x, y) > 0.85 ? '#5a5470' : '#3a3448';
    return y === 4 ? '#c07a40' : '#8b4c1c';
  });
}
schuurdak(24, 1, 0); schuurdak(25, 0, 0); schuurdak(26, 0, 1);
/* Schuurwand: verticale planken (alleen beeld, je loopt erlangs) */
const plankWand = (x, y) => x % 5 === 4 ? '#4a2810' : x % 5 === 0 ? '#b06a30' : (hsh(Math.floor(x / 5), y >> 3) > 0.5 ? '#8b4c1c' : '#7a4218');
tegel(27, plankWand);
tegel(30, (x, y) => {
  if (x >= 3 && x <= 12 && y >= 3 && y <= 11) {
    if (x === 3 || x === 12 || y === 3 || y === 11) return '#f6f1e4';
    if (x === 7 || x === 8 || y === 7) return '#f6f1e4';
    return y < 6 ? '#7fd0ff' : '#1f5fb0';
  }
  return plankWand(x, y);
});
/* Los basaltblok (zwevend): rand rondom, mos bovenop */
tegel(28, (x, y) => {
  if (x === 0 || x === 15 || y === 15) return OUT;
  if (y === 0) return hsh(x, 9) > 0.6 ? '#8acc08' : OUT;
  if (y === 1) return hsh(x, 10) > 0.7 ? '#3fa21a' : '#9aa2c0';
  if (y === 2) return '#7a82a0';
  if (y === 14) return '#2a2e40';
  const rij = Math.floor(y / 4), schuif = rij % 2 ? 4 : 0;
  if (y % 4 === 3 || (x + schuif) % 8 === 7) return '#2a2e40';
  return hsh(Math.floor((x + schuif) / 8), rij) > 0.5 ? '#4f5670' : '#454c64';
});
/* Kist: houten krat met schoor, om op te klimmen */
tegel(29, (x, y) => {
  if (x === 0 || x === 15 || y === 0 || y === 15) return OUT;
  if (x === 1 || x === 14 || y === 1 || y === 14) return '#6a3518';
  if (Math.abs(x - y) <= 1) return '#d48a48';
  return y % 4 === 1 ? '#a0602a' : '#c07a40';
});
/* Duingras: helmgras op het zand (alleen beeld; zet het in de laag Achter of Voorgrond) */
tegel(31, (x, y) => {
  for (let i = 0; i < 7; i++) {
    const bx = 1 + i * 2.2, top = 2 + hsh(i, 5) * 7, buig = (hsh(i, 6) - 0.5) * 0.5;
    if (y >= top && Math.round(bx + (y - 15) * buig) === x) return i % 2 ? '#a8c060' : '#7a9a3a';
  }
  return null;
});

/* Touwladder (32 en 33): twee gedraaide touwen met houten sporten om de 4 px; de bovenste hangt aan twee ijzeren haken.
   Hangt in kolom 121 tegen de kadewand van het havenhoofd (laag Achter, eigenschap 'ladder'). */
function touwladder(id, boven) {
  tegel(id, (x, y) => {
    const touwL = x === 2 || x === 3, touwR = x === 12 || x === 13;
    if (boven && y < 4) {   // haak: grijs boogje om de touwen, vast op de kaderand
      if ((x >= 1 && x <= 4) || (x >= 11 && x <= 14)) { if (y === 0) return OUT; if (y === 1) return (x === 1 || x === 4 || x === 11 || x === 14) ? '#574d67' : '#c8c2d4'; return (x === 1 || x === 4 || x === 11 || x === 14) ? '#8a8296' : null; }
      return null;
    }
    if (touwL || touwR) return (x === 2 || x === 12) ? ((y + (touwR ? 1 : 0)) % 3 === 0 ? '#a8844a' : '#d8b878') : ((y % 3 === 1) ? '#5a3a1a' : '#a8844a');
    if (x >= 4 && x <= 11) { if (y % 4 === 1) return '#c07a40'; if (y % 4 === 2) return '#6a3a18'; }
    if ((x === 1 || x === 14) && y % 4 <= 2 && !(boven && y < 4)) return null;
    return null;
  });
}
touwladder(32, true); touwladder(33, false);
/* Klimbeugels (34 en 35): ijzeren beugels in de kademuur, VAN OPZIJ gezien. Ze steken links in de tegel uit de muur
   (de muur zelf is de tegel links ernaast); om de 8 px een beugel met een opstaand puntje, de rest doorzichtig.
   De bovenste tegel heeft bovenaan een beugel die over de rand van de kade grijpt. Hangt in kolom 121 (laag Achter). */
function kaaibeugel(id, boven) {
  tegel(id, (x, y) => {
    if (boven && y <= 2) {   // greep over de kaderand: korte stang omhoog langs de muur
      if (x === 0 && y >= 1) return '#8a8296'; if (x === 1 && y >= 1) return OUT; return null;
    }
    const p = (y + 6) % 8;   // beugels op y = 2, 10 (en de bovenste greep sluit erop aan)
    if (p === 0) return x <= 4 ? OUT : null;                                        // bovenrand
    if (p === 1) return x <= 3 ? '#e0dcea' : x === 4 ? '#8a8296' : x === 5 ? OUT : null;   // licht bovenvlak, puntje
    if (p === 2) return x <= 4 ? '#8a8296' : x === 5 ? OUT : null;
    if (p === 3) return x <= 5 ? OUT : null;                                        // onderrand
    if (p === 7 && (x === 4)) return OUT;                                           // puntje steekt omhoog
    if (p === 7 && x === 5) return null;
    return null;
  });
}
kaaibeugel(34, true); kaaibeugel(35, false);

/* =====================================================================
   2. OBJECTEN (objecten.png): vakjes van 96x96, 8 per rij, volgorde = OBJECTEN in lijsten.mjs.
   Elk object staat midden-onder in zijn vakje (onderste rij = de grond).
   ===================================================================== */
const CW = OBJ_CEL, CH = OBJ_CEL;
const decor = nieuw(CW * OBJ_KOL, CH * Math.ceil(OBJECTEN.length / OBJ_KOL));
function vak(n) { return { x: (n % OBJ_KOL) * CW, y: Math.floor(n / OBJ_KOL) * CH }; }
/* tekenen relatief aan het midden-onder van vakje n */
function teken(n, fn) { const v = vak(n), mx = v.x + CW / 2, by = v.y + CH - 1; fn((x, y, w, h, c) => blok(decor, mx + x, by + y, w, h, c)); }

/* 0: hintpaal met uitroepteken (een teken, geen tekst) */
teken(0, R => {
  R(-2, -22, 5, 23, OUT); R(-1, -22, 3, 23, '#8b4c1c'); R(-1, -22, 1, 23, '#b06a30');
  R(-9, -36, 19, 16, OUT); R(-8, -35, 17, 14, '#d99a52'); R(-8, -35, 17, 1, '#f2c27e'); R(-8, -23, 17, 2, '#b07a3a');
  R(0, -33, 2, 6, OUT); R(0, -26, 2, 2, OUT);   // het !-teken
  R(-4, 0, 9, 1, '#574d67');
});
/* 1 en 2: kliko (grijze container met groene deksel, zoals in Middelharnis) */
function kliko(n, duw) {
  teken(n, R => {
    const s = duw ? 1 : 0;
    // romp (iets smaller naar onder)
    for (let y = -29; y <= -4; y++) { const t = (y + 29) / 25, hw = Math.round(11 - t * 1.5); R(-hw - 1, y, hw * 2 + 3, 1, OUT); R(-hw, y, hw * 2 + 1, 1, '#7a8094'); R(-hw, y, 2, 1, '#a8afc4'); R(hw - 2, y, 3, 1, '#565b6e'); }
    for (let x = -6; x <= 6; x += 4) R(x, -26, 1, 20, '#5f6478');            // ribbels
    R(-10, -4, 21, 1, '#4a4f5e');
    // deksel met handvat aan de achterkant
    R(-13, -33, 27, 5, OUT); R(-12, -32, 25, 3, '#2f8a3a'); R(-12, -32, 25, 1, '#6ad078'); R(-12, -30, 25, 1, '#1f6a2c');
    R(10, -35, 5, 3, OUT); R(11, -34, 3, 1, '#2f8a3a');
    // gele sticker
    R(-6, -21, 7, 5, OUT); R(-5, -20, 5, 3, '#ffd23f'); R(-4, -19, 3, 1, '#c8901a');
    // wiel achter, voetje voor
    R(5, -6, 8, 7, OUT); R(6, -5, 6, 5, '#1a1426'); R(8 + (s ? 1 : 0), -4 + (s ? 1 : 0), 2, 2, '#a0a4b8');
    R(-10, -3, 4, 4, OUT); R(-9, -2, 2, 2, '#3a3a48');
    if (duw) { R(-16, -2, 2, 1, '#e8d8b0'); R(-19, -4, 2, 1, '#e8d8b0'); R(-17, -6, 1, 1, '#e8d8b0'); }   // stofje
  });
}
kliko(1, false); kliko(2, true);
/* 3: bankje (groen, zoals op de kade) */
teken(3, R => {   // bankje: zithoogte tot de knie, rugleuning tot de heup van Opa/Oma (19 px hoog)
  R(-14, -8, 2, 8, '#8a8296'); R(12, -8, 2, 8, '#8a8296');                                      // pootjes
  R(-16, -11, 33, 4, OUT); R(-15, -10, 31, 2, '#1f5a3f'); R(-15, -10, 31, 1, '#3f8a5f');      // zitting
  R(-16, -19, 33, 4, OUT); R(-15, -18, 31, 2, '#1f5a3f'); R(-15, -18, 31, 1, '#3f8a5f');      // rugleuning boven
  R(-16, -15, 33, 4, OUT); R(-15, -14, 31, 2, '#1f5a3f'); R(-15, -14, 31, 1, '#3f8a5f');      // rugleuning onder
  R(-13, -19, 2, 9, '#c8c8d0'); R(11, -19, 2, 9, '#c8c8d0');                                   // staanders
});
/* 4: blauw infobord met kaartje */
teken(4, R => {
  R(-12, -30, 3, 31, '#1d3fb0'); R(10, -30, 3, 31, '#1d3fb0');
  R(-18, -44, 37, 20, OUT); R(-17, -43, 35, 18, '#2a5fe0'); R(-17, -43, 35, 1, '#5a8af0');
  R(-14, -40, 15, 11, '#8acc08'); R(-12, -38, 6, 4, '#3fa21a'); R(-14, -33, 15, 3, '#5cbcff');
  R(4, -40, 11, 2, '#ffffff'); R(4, -36, 8, 2, '#ffffff'); R(4, -32, 10, 2, '#ffffff');
});
/* 5: havenlicht (rood-wit torentje met lamp) */
teken(5, R => {
  R(-8, -4, 17, 5, OUT); R(-7, -3, 15, 3, '#8a8296');
  for (let y = -50; y < -3; y++) { const hw = Math.round(4 + (y + 50) / 47 * 2); R(-hw - 1, y, hw * 2 + 3, 1, OUT); R(-hw, y, hw * 2 + 1, 1, Math.floor((y + 50) / 8) % 2 ? '#ffffff' : '#e8303a'); R(-hw, y, 1, 1, Math.floor((y + 50) / 8) % 2 ? '#ffffff' : '#ff7a7a'); R(hw - 1, y, 2, 1, Math.floor((y + 50) / 8) % 2 ? '#c8ccd8' : '#a01c28'); }
  R(-6, -60, 13, 11, OUT); R(-5, -59, 11, 9, '#2b2b3a'); R(-4, -58, 9, 7, '#ffd23f'); R(-3, -57, 4, 3, '#fff6b0');
  R(-7, -63, 15, 4, OUT); R(-6, -62, 13, 2, '#1d6a3a'); R(-1, -64, 3, 2, OUT);
  R(-8, -50, 17, 2, OUT);
});
/* 6: rietpol */
teken(6, R => {
  for (let i = 0; i < 12; i++) {
    const x = -14 + i * 2.5 + hsh(i, 4) * 2, h = 18 + hsh(i, 8) * 16;
    R(x, -h, 1, h + 1, i % 3 ? '#e0c080' : '#b8935a');
    if (i % 3 === 0) R(x - 1, -h - 5, 3, 6, '#8a5a2a');
  }
  R(-15, -2, 31, 3, '#3fa21a'); R(-13, -3, 27, 1, '#8acc08');
});
/* 7: meerpaal met touw */
teken(7, R => {
  R(-5, -13, 11, 14, OUT); R(-4, -12, 9, 13, '#2a2e40'); R(-4, -12, 2, 13, '#4f5670');
  R(-6, -16, 13, 4, OUT); R(-5, -15, 11, 2, '#454c64');
  R(-5, -8, 11, 2, '#d8b070'); R(-5, -7, 11, 1, '#a07840');
});
/* 8: strandstoel met strepen */
teken(8, R => {
  R(-12, -16, 2, 17, '#8b4c1c'); R(10, -10, 2, 11, '#8b4c1c'); R(-6, -8, 2, 9, '#8b4c1c');
  for (let i = 0; i < 14; i++) { const x = -11 + i, y = -24 + Math.round(i * 0.9); R(x, y, 2, 12 - Math.round(i * 0.4), OUT); }
  for (let i = 0; i < 12; i++) { const x = -10 + i, y = -23 + Math.round(i * 0.9); R(x, y, 1, 10 - Math.round(i * 0.4), i % 4 < 2 ? '#2a5fe0' : '#ffffff'); }
  R(-8, -9, 20, 2, OUT); R(-7, -9, 18, 1, '#c07a40');
});
/* 9: tijdcapsule (dicht), met gouden banden en een hartje */
teken(9, R => {
  R(-17, -21, 35, 22, OUT); R(-16, -20, 33, 20, '#6f80a8'); R(-16, -20, 33, 2, '#9fb0d6'); R(10, -20, 7, 20, '#4d5a80');
  R(-12, -20, 4, 20, '#ffd23f'); R(8, -20, 4, 20, '#ffd23f'); R(-12, -20, 1, 20, '#fff2a0');
  R(-18, -28, 37, 9, OUT); R(-17, -27, 35, 7, '#8496c0'); R(-17, -27, 35, 2, '#c0ccec'); R(-12, -27, 4, 7, '#ffd23f'); R(8, -27, 4, 7, '#ffd23f');
  // hartje
  R(-3, -15, 2, 1, '#ff3b5c'); R(1, -15, 2, 1, '#ff3b5c'); R(-4, -14, 7, 2, '#ff3b5c'); R(-3, -12, 5, 1, '#ff3b5c'); R(-2, -11, 3, 1, '#ff3b5c'); R(-1, -10, 1, 1, '#ff3b5c'); R(-3, -14, 1, 1, '#ffffff');
});
/* 10-19: uitgeknipt uit de oude lange decor-afbeelding van de kade (huizen, lantaarns, struiken).
   Alleen nodig zolang objecten.png nog niet bestaat; daarna staan ze in objecten.png zelf. */
const KADE = 'public/assets/achtergrond/decor_kade.png';
const oudDecor = existsSync(KADE) ? lees(KADE) : null;
function knip(n, sx, sy, w, h) { if (!oudDecor) return; const v = vak(n); plak(decor, oudDecor, v.x + Math.round((CW - w) / 2), v.y + CH - h, sx, sy, w, h); }
knip(10, 389, 182, 17, 29);    // vlag
knip(11, 54, 195, 30, 16);     // struik
knip(12, 125, 149, 81, 62);    // huis met lantaarn
knip(13, 417, 141, 88, 70);    // huis met dakkapel
knip(14, 621, 150, 79, 61);    // huis met vlag en struik
knip(15, 751, 154, 73, 57);    // huis met lamp
knip(16, 861, 138, 95, 73);    // groot huis
knip(17, 549, 156, 8, 54);     // lantaarn
knip(18, 246, 199, 4, 11);     // paaltje
knip(19, 975, 195, 29, 16);    // struik 2
/* 20: roeibootje (bewegend platform): wit boord, blauwe romp, houten bankje */
teken(20, R => {
  for (let y = -12; y <= -1; y++) { const t = (y + 12) / 11, hw = Math.round(23 - t * t * 8); R(-hw - 1, y, hw * 2 + 3, 1, OUT); R(-hw, y, hw * 2 + 1, 1, y < -9 ? '#ffffff' : y < -7 ? '#e8303a' : '#2a5fe0'); if (y >= -7) R(-hw, y, 2, 1, '#5a8af0'); }
  R(-22, -14, 45, 3, OUT); R(-21, -13, 43, 1, '#c07a40');
  R(-6, -18, 13, 4, OUT); R(-5, -17, 11, 2, '#8b4c1c');
  R(14, -24, 2, 11, '#8b4c1c'); R(16, -24, 5, 2, '#c07a40');   // riem
});
/* 21: vlot van boomstammen (bewegend platform) */
teken(21, R => {
  for (let i = 0; i < 4; i++) { const x = -17 + i * 9; R(x, -9, 9, 9, OUT); R(x + 1, -8, 7, 7, '#a0602a'); R(x + 1, -8, 7, 2, '#d48a48'); R(x + 3, -5, 2, 2, '#6a3518'); }
  R(-18, -6, 37, 2, '#d8b070');   // touw
});

/* =====================================================================
   3. MIDDENGROND HAVEN: haven_midden.png (760x270, boven doorzichtig)
   Sluit links aan op bomen_midden.png: eerst nog wat bomen, daarna de
   dijk met riet, masten van bootjes en het havenlicht in de verte.
   ===================================================================== */
const MW = 760, MH = 270, haven = nieuw(MW, MH);
const dijkTop = x => Math.round(188 + Math.sin(x * 0.013) * 3 + Math.sin(x * 0.05) * 1.5);
// masten van zeilbootjes (achter de dijk)
for (const [mx, mh] of [[250, 70], [292, 58], [430, 76], [470, 62], [640, 68]]) {
  for (let y = dijkTop(mx) - mh; y < dijkTop(mx); y++) { zet(haven, mx, y, '#e8ecf6'); zet(haven, mx + 1, y, '#9aa2b8'); }
  for (let i = 0; i < 16; i++) zet(haven, mx + 1 + i, dijkTop(mx) - mh * 0.35 + i * 0.1, '#c8ccd8');   // giek
  for (let i = 0; i < mh * 0.55; i++) { const w = Math.round(i * 0.35); for (let k = 0; k < w; k++) zet(haven, mx + 2 + k, dijkTop(mx) - mh + 6 + i, (k + i) % 9 === 0 ? '#d8dcec' : '#f4f6fc'); }   // zeil
}
// havenlicht in de verte
{ const lx = 560, top = dijkTop(lx) - 54;
  for (let y = top; y < dijkTop(lx); y++) { const c = Math.floor((y - top) / 7) % 2 ? '#f4f6fc' : '#d6402f'; blok(haven, lx - 3, y, 7, 1, c); zet(haven, lx + 3, y, '#9aa2b8'); }
  blok(haven, lx - 4, top - 6, 9, 6, '#2b2b3a'); blok(haven, lx - 3, top - 5, 7, 4, '#ffd23f'); blok(haven, lx - 5, top - 8, 11, 2, '#1d6a3a'); }
// bomen aan de linkerkant (overgang vanaf bomen_midden)
const bomen = [[10, 170, 22], [42, 176, 18], [70, 182, 16], [96, 188, 12]];
bladVorm(haven, 0, 140, 130, 130, (x, y) => { const X = x, Y = y + 140; if (Y > 196 && X < 100 - (Y - 196) * 0) return X < 110; return bomen.some(b => (X - b[0]) ** 2 + (Y - b[1]) ** 2 <= b[2] * b[2]); }, G_DEEP, 6, (x, y) => -(y - 30) / 60);
// de dijk zelf
for (let x = 0; x < MW; x++) {
  const t = dijkTop(x);
  for (let y = t; y < MH; y++) {
    const d = y - t;
    const c = d === 0 ? G_DEEP[0] : d < 3 ? G_DEEP[4] : d < 7 ? G_DEEP[3] : d < 16 ? G_DEEP[2] : G_DEEP[1];
    zet(haven, x, y, hsh(x, y) > 0.92 && d > 2 ? G_DEEP[Math.max(1, G_DEEP.indexOf(c) - 1)] : c);
  }
  if (hsh(x, 3) > 0.55) for (let k = 1; k <= 1 + hsh(x, 4) * 3; k++) zet(haven, x, t - k, hsh(x, 5) > 0.5 ? G_DEEP[3] : G_DEEP[4]);   // grassprieten
}
// rietpollen op de dijk
for (let x = 140; x < MW; x += 60 + Math.round(hsh(x, 1) * 50)) for (let i = 0; i < 9; i++) {
  const hx = x + i * 2, h = 10 + hsh(hx, 2) * 10, t = dijkTop(hx);
  for (let y = t - h; y < t; y++) zet(haven, hx, y, i % 3 ? '#e0c080' : '#b8935a');
  if (i % 3 === 0) blok(haven, hx - 1, t - h - 4, 2, 4, '#8a5a2a');
}
schrijf(UIT + 'haven_midden.png', haven);

/* =====================================================================
   4. SAMENSTELLEN: wat al in assets staat blijft ongewijzigd, alleen nieuwe nummers erbij.
   ===================================================================== */
// tegels: eerst het bestaande blad (of de oorspronkelijke straat-tileset), daarna de getekende nieuwe tegels
const TEGELS_ASSET = 'public/assets/tiles/tegels.png', STRAAT = 'public/assets/tiles/tileset.png';
const tegelBasis = existsSync(TEGELS_ASSET) ? lees(TEGELS_ASSET) : lees(STRAAT);
const tegelsKlaar = nieuw(64, Math.max(tegels.h, tegelBasis.h));
plak(tegelsKlaar, tegels, 0, 0);
// per vakje: wat in assets staat gaat voor; een vakje dat daar (nog) leeg is, krijgt de nieuwe tekening
let overgenomen = 0, nieuwGetekend = 0;
for (let n = 0; n < (tegelBasis.h / T) * 4; n++) {
  const ox = (n % 4) * T, oy = Math.floor(n / 4) * T;
  let leeg = true; for (let j = 0; j < T && leeg; j++) for (let i = 0; i < T; i++) if (haal(tegelBasis, ox + i, oy + j)[3]) { leeg = false; break; }
  if (leeg) { if (n < TEGELS.length) nieuwGetekend++; continue; }
  overgenomen++; for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) tegelsKlaar.d.set(haal(tegelBasis, ox + i, oy + j), ((oy + j) * 64 + ox + i) * 4);
}
schrijf(UIT + 'tegels.png', tegelsKlaar);
console.log(`tegels.png: ${overgenomen} tegels uit assets overgenomen, ${nieuwGetekend + Math.max(0, TEGELS.length - (tegelBasis.h / T) * 4)} nieuw getekend (totaal ${TEGELS.length})`);

// objecten: bestaande vakjes uit assets overnemen, de rest is hierboven getekend.
// OPNIEUW: vakjes die toch uit de tekening hierboven komen (eenmalig; na het overzetten naar assets weer leeg maken,
// anders gaan handmatige aanpassingen in die vakjes verloren). 6 dec 2026: bankje (3) kleiner.
const OPNIEUW = [];   // (14 dec 2026: bankje (3) overgezet naar assets, dus weer leeg)
const OBJ_ASSET = 'public/assets/sprites/objecten.png';
let bestaand = 0;
if (existsSync(OBJ_ASSET)) {
  const oud = lees(OBJ_ASSET); bestaand = Math.min(OBJECTEN.length, (oud.w / CW) * (oud.h / CH));
  for (let n = 0; n < bestaand; n++) { if (OPNIEUW.includes(n)) continue; const v = vak(n); blok(decor, v.x, v.y, CW, CH, [0, 0, 0, 0]); for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) decor.d.set(haal(oud, v.x + i, v.y + j), ((v.y + j) * decor.w + v.x + i) * 4); }
}
/* Reparaties aan uitgeknipte huizen (14 dec 2026). Alleen lege pixels worden gevuld, dus opnieuw draaien kan geen kwaad.
   - huis_rond (13): rechts miste een stuk dakrand en muur (in de oude kade-afbeelding stond daar iets overheen).
     Het huis is symmetrisch rond x = 50: lege pixels rechts worden gevuld met het gespiegelde linkerdeel.
   - huis_vlag (14): losse oranje pixeltjes in de bovenste rij van het vakje (rietpluimen van het vakje erboven) weg. */
{
  const c13 = vak(OBJECT.huis_rond);
  for (const y of [58, 59, 60, 61, 62, 63, 64, 65, 66, 82]) for (let x = 85; x < CW; x++) {
    const spiegel = haal(decor, c13.x + 100 - x, c13.y + y);
    if (!haal(decor, c13.x + x, c13.y + y)[3] && spiegel[3]) decor.d.set(spiegel, ((c13.y + y) * decor.w + c13.x + x) * 4);
  }
  const c14 = vak(OBJECT.huis_vlag);
  for (let x = 0; x < CW; x++) decor.d.set([0, 0, 0, 0], (c14.y * decor.w + c14.x + x) * 4);
}
schrijf(UIT + 'objecten.png', decor);
console.log(`objecten.png: ${bestaand} bestaande objecten overgenomen, ${OBJECTEN.length - bestaand} nieuw (totaal ${OBJECTEN.length})`);

/* Vergrote voorbeelden om te bekijken */
schrijf(UIT + 'voorbeeld_tegels.png', vergroot(tegelsKlaar, 4));
schrijf(UIT + 'voorbeeld_objecten.png', vergroot(decor, 2));
console.log('Klaar: zie tools/uitvoer/');

/* =====================================================================
   5. VOORWERP-ICONEN: objects.png (vakjes 32x32, 5 per rij, zie 'vakje' in src/config.js)
   Het bestaande blad uit assets wordt overgenomen; een icoon hieronder wordt alleen
   in een LEEG vakje gezet (nooit over iets heen). Uitvoer: tools/uitvoer/objects.png.
   Tekening als pixelkaart: één letter per pixel, '.' = doorzichtig.
   De omlijning (#2b1e3c) komt er vanzelf omheen.
   ===================================================================== */
const ICOON_ASSET = 'public/assets/sprites/objects.png', IC = 32, IC_KOL = 5;
/* Ster voor bovenin, naar tools/Object_input_afbeeldingen/Ster.png (17x17): zelfde vorm en dunne rand,
   maar bredere vlakken licht (linksboven) en schaduw (rechtsonder) in plaats van fijne lijntjes. 17x17. */
const STER = [
  '........K........',
  '.......KyK.......',
  '.......KyK.......',
  '......KyyOK......',
  '......KyYOK......',
  '.KKKKKyyYOOKKKKK.',
  'KyyyyyyYYYOOOOOOK',
  '.KyyyYYYYYYYOOOK.',
  '..KyyYYYYYYYOOK..',
  '...KyyYYYYYOOK...',
  '....KyYYYYOOK....',
  '....KyYYYYOOK....',
  '...KyyYYYYYOOK...',
  '...KyYOOKYYOOK...',
  '..KyyOKK.KKYOOK..',
  '..KyOK.....KYOK..',
  '...KK.......KK...'
];
const ICONEN = [
  { vakje: 0, naam: 'floppy',
    kleuren: { B: '#2a8ae0', L: '#5ab8f4', D: '#1a5ab0', G: '#dfe3ec', g: '#a8b0c0', K: '#164a94', k: '#4a8af0', W: '#f4f6fa', w: '#d0d6e2' },
    kaart: [
      'LLLLGGGGGGGGGGLL..',
      'LBBBGGGGGGKkGGBBD.',
      'LBBBGGGGGGKkGGBBBD',
      'LBBBGGGGGGKkGGBBBD',
      'LBBBgggggggggggBBD',
      'LBBBBBBBBBBBBBBBBD',
      'LBBBBBBBBBBBBBBBBD',
      'LBBWWWWWWWWWWWWBBD',
      'LBBWwwwwwwwwwwWBBD',
      'LBBWWWWWWWWWWWWBBD',
      'LBBWwwwwwwwwwwWBBD',
      'LBBWWWWWWWWWWWWBBD',
      'LKBWWWWWWWWWWWWBKD',
      'DDDDDDDDDDDDDDDDDD'
    ] },
  { vakje: 1, naam: 'houten_speelbal',   // voorleesboek: rode H en S van de titel, figuren en leeuw eronder
    kleuren: { r: '#8a1f2e', c: '#f4efe4', C: '#d8d0c0', n: '#7a7088', m: '#8a1f4a', p: '#e0483a', s: '#a8b8d0', w: '#ffffff',
               k: '#f0b888', g: '#7a9a2a', G: '#2f9a3a', b: '#b0402a', y: '#e0a040', Y: '#a86a2a', R: '#c02020', K: '#2b1e3c' },
    kaart: [
      'rccccccccccccccccccC',
      'rcnnnnnncccccccccccC',
      'rcccccccccmcccmccccC',
      'rcccccccccmcccmccccC',
      'rcccpcppccmmmmmccccC',
      'rcccppppccmcccmppppC',
      'rcccccccccmcccmpcpcC',
      'rccccccccccccccccccC',
      'rccpppcccccccccccccC',
      'rcpccccccccccccccccC',
      'rccppccccccccccccccC',
      'rccccpcpcppcppcppcpC',
      'rcpppccppppppppppppC',
      'rsssscccmmcmmmcmmccC',
      'rssssccccmmmcmmmmmcC',
      'rsssswwsssssGGGssssC',
      'rssswwksssssGkkssssC',
      'rsswwggsssssbbbbkksC',
      'rswgggggssssbbbbsssC',
      'rsggggggssssbbbbbssC',
      'rsgggkgggssbbyyyyssC',
      'rggggggggsbbyYYYYysC',
      'rgggggggggsbyYKYKYyC',
      'rggggggggggsyYYRYYyC'
    ] },
  { vakje: 2, naam: 'hara',   // fles Hans Raab / Ha-Ra (de tekst staat leesbaar op de grote afbeelding)
    kleuren: { N: '#1c2a52', n: '#3a4e80', D: '#121a36', W: '#ffffff', w: '#9aa6c4', B: '#1d3a68' },
    kaart: [
      '.....BB.....',
      '....BBBB....',
      '....BBBB....',
      '...WWWWWW...',
      '...wWWWWw...',
      '...nNNNND...',
      '..nNNNNNND..',
      '.nNNNNNNNND.',
      'nNNNNNNNNNND',
      'nNWNWWNNNWND',
      'nNWNWNWWNWWD',
      'nNWNWWWNWWWD',
      'nNWNWNWWNWWD',
      'nNNNWWWWWWND',
      'nNNwwwwwwwND',
      'nNNNNNNNNNND',
      'nNNNNWNNNNND',
      'nNNNWWWNNNND',
      'nNNWWNWWNNND',
      'nNNWNWNWNNND',
      'nNNWWWWWNNND',
      'nNNNWWWNNNND',
      'nNNNNNNNNNND',
      'nNwNwNwNwNND',
      'nNNNNNNNNNND',
      'nNWWWWWWWNND',
      'nNNNNNNNNNND',
      '.nNNNNNNNND.'
    ] },
  { vakje: 3, naam: 'rc_sproul',   // boek RC Sproul: lichtgrijs papier, zwarte naam, grote grijze woorden, groen ROMANS
    kleuren: { r: '#9a9a94', c: '#ebebe6', C: '#d8d0bc', k: '#1e1e22', g: '#b4b4ac', G: '#5a8a2a', n: '#7a7a7e', w: '#ffffff' },
    kaart: [
      'rccccccccccccccccccC',
      'rkkkckkcckkkkkkkkkcC',
      'rkckckcckckckkckkkcC',
      'rccccccccccccccccccC',
      'rcgcgcgcgcgcgcgcgccC',
      'rccccccccccccccccccC',
      'rggcgcgcgcggcgccgccC',
      'rcgcgggcgcgcgccgcccC',
      'rggcgcgcgcgcggcggccC',
      'rccccccccccccccccccC',
      'rgccgcgcgcggcgggcgcC',
      'rgccgcgcgcgccgcccgcC',
      'rggcgccgccggcgccgccC',
      'rccccccccccccccccccC',
      'rgggcggcgcgggcgcgccC',
      'rgccgcgcgccgccgggccC',
      'rgccgcgcgccgccgcgccC',
      'rccccccccccccccccccC',
      'rGGcGGcGcGcGGcGcGGcC',
      'rGcGGcGcGGcGcGGcGccC',
      'rccccccccccccccccccC',
      'rccccccccccccccccccC',
      'rkkkcccccccccccccccC',
      'rkwkcncnncnnncnncncC',
      'rkkkcccccccccccccccC',
      'rccccccccccccccccccC'
    ] },
  { vakje: 10, naam: 'molentje',   // mama's hakmolen: blauwe bak, lichtblauw deksel, witte slinger met blauwe knop
    kleuren: { K: '#1a5ab0', k: '#5a9ef0', W: '#ffffff', w: '#c4ccd8', L: '#94b6e2', M: '#6e98d0', N: '#4a78b8', B: '#2a7ad8', b: '#5a9ef0', D: '#1a5ab0', d: '#123f80' },
    kaart: [
      '...............kKKK...',
      '...............KKKK...',
      '................WW....',
      '...........WWWWWWw....',
      '..........WWWWWWw.....',
      '..........WWw.........',
      '..........WWw.........',
      '.........NMMN.........',
      '......LLLLLMMMMN......',
      '....LLLLMMMMMMMMNN....',
      '...LLMMMMMMMMMMMMMN...',
      '..LMMMMMMMMMMMMMMMMN..',
      '..NNNNNNNNNNNNNNNNNN..',
      '..bBBBBBBBBBBBBBBBBD..',
      '...bbBBBBBBBBBBBBBD...',
      '...bbBBBBBBBBBBBBDD...',
      '....bBBBBBBBBBBBBD....',
      '....bBBBBBBBBBBBDD....',
      '.....DDDDDDDDDDDD.....'
    ] },
  { vakje: 12, naam: 'pillen_vitamines',   // strip met rode pillen, doosje ervoor
    kleuren: { Y: '#ffd84a', y: '#fff27a', O: '#e89020', R: '#d82820', r: '#a81818', W: '#ffffff', w: '#ece8e4', b: '#203a8a', S: '#c4c8d0', s: '#9298a4', P: '#b01828', p: '#e86070' },
    kaart: [
      'SSSSSSSSSSs.............',
      'SpPSpPSpPSs.............',
      'SPPSPPSPPSs.............',
      'SSSSSSSSSSs.............',
      'SpPSpPSpPSs.............',
      'SPPSPPSPPSs.............',
      'SSSSSSSSSSs.............',
      'SpPSpPSpPSs.............',
      'SPPSPPSPPSs.............',
      'SSSSSSSSSSs.............',
      'SpPSpwwwwwwwwwwwwwwwwwww',
      'SPPSPYyYYRRRRRRRRRRRRRRr',
      'SSSSSYYYRRRRRWWWWWWWWWWr',
      'SpPSpYYYRRRRWRRRRRRRWWWr',
      'SPPSPYYYRRRRWRWRWRWRWWWr',
      'SSSSSYYYRRRRRRRRRRRRRRRr',
      'SpPSpYYYRRRWWRWWWRWWWRRr',
      'SPPSPWWYYRRRRRRRRRRRRRRr',
      'SSSSSbbYYYbbbbbbbbYYYYYO',
      'SpPSpWWYYYYYYYYYYYYYYYYO',
      'sssssOOOOOOOOOOOOOOOOOOO'
    ] },
  { vakje: 11, naam: 'sinaasappelsap',   // glas sinaasappelsap met een halve sinaasappel en blaadje
    kleuren: { G: '#e8f4fa', g: '#98b0c4', J: '#ffc53a', j: '#ffe28a', d: '#e8961a', O: '#f08a1a', o: '#ffb040', I: '#ffd070', w: '#fff0c8', L: '#3a8a2a', l: '#6ab040' },
    kaart: [
      '..gGGGGGGGGg........',
      '..gGjjjjjjGg........',
      '..gjJJJJJJJg........',
      '..gjJJJJJJdg........',
      '..gjJJJJJJdg........',
      '..gjJJJJJJdg........',
      '..gjJJJJJJdg........',
      '..gjJJJJJJdg........',
      '..gjJJJJJJdg........',
      '..gjJJJJJJdg........',
      '..gjJJJJJJdg........',
      '..gjJJJJJOOOOO......',
      '..gjJJJJOoIIIIOO....',
      '..gjJJJOoIIwIIIIO...',
      '..gjJJJOIIIwIIIIIO..',
      '..gjJJOoIwwwwwIIIO..',
      '..gjJJOIIIIwIIIIIO..',
      'lL.gjJOIIIIwIIIIIO..',
      'LLlgGGOoIIIIIIIIOO..',
      '.LLLgGGOOIIIIIOOO...',
      '..LLLggGOOOOOOOO....'
    ] },
  { vakje: 13, naam: 'bessola',   // pak Bessola schuin van voren: zijkant links donkerder, witte vouw, paars logo, bessen
    kleuren: { T: '#f4ecf4', t: '#cdb0d0', F: '#fbf6fa', f: '#f0e0ee', S: '#cdb0d0', s: '#b496bc', w: '#ffffff', P: '#a0287a', W: '#fbf6fa',
               g: '#5a9a3a', G: '#5a9a3a', B: '#8e3a8a', R: '#d02838', b: '#4a6ab0', Y: '#e86a3a' },
    kaart: [
      '.....TTTTTTTTTTT.',
      '.....tttttttttttt',
      '...ssFFFFFFFFFFFF',
      '..sSSFFFFFFFFFFFF',
      '.sSSSFFFFFFFFFFFF',
      'sSSSSwFFFFFFFFFFF',
      'sSSSSwFFgggggFFFF',
      'sSSSSwPPPPPPPPPPF',
      'sSSSSwPWPPWPPWPPF',
      'sSSSSwFFFFFGGFFFF',
      'sSSSSwBBBBBBBBBBF',
      'sSSSSwFFFFFFFFFFF',
      'sSSSSwFFFRRFFFFFF',
      'sSSSSwFFRRRRYFFFF',
      'sSSSSwFFRbRRRRFFF',
      'sSSSSwFFFRRbRRFFF',
      'sSSSSwFFFRRRRbFFF',
      'sSSSSwFFFFRRRFFFF',
      'sSSSSwffFFFFFFFff',
      'sSSSSwfffffffffff',
      'sSSSSwffPPPPPPfff',
      'sSSSSwfffffffffff',
      'ssssssfffffffffff'
    ] },
  { vakje: 14, naam: 'makita',   // accuboormachine: boorkop links, turquoise en zwart, accu onderaan
    kleuren: { k: '#2e2a36', K: '#1e1b26', h: '#6a6478', T: '#1ba6bb', t: '#0f7a8a', M: '#c8ced8', m: '#8c95a3', W: '#ffffff' },
    kaart: [
      '..........kkkkkkkkkk.',
      '.......hhkkTTTTTTTTkk',
      '..mmMMkkkkTWWWWWTTTk.',
      '.MMMMMkkkkTTTTTTTTTk.',
      '..mmMMkkkkTTTTTTTTTk.',
      '.......kkktTTTTTTTkk.',
      '..........kkkTTTkkk..',
      '..........kkkkTTk....',
      '...........kkkTTk....',
      '...........kkkkTk....',
      '...........kkkkTk....',
      '............kkkTk....',
      '............kkkTk....',
      '...........kkkkTTk...',
      '........kkkTTTTTTTkk.',
      '........ttTTTTTTTTMt.',
      '........KkkkkkkkkkMk.',
      '........KWWkkkkkkkMk.',
      '........KkkkkkkkkkMk.',
      '........KKKKKKKKKKKK.'
    ] },
  { vakje: 9, naam: 'heggenzaag',   // elektrische heggenzaag (zoals de Makita), zaagkant naar rechts
    kleuren: { k: '#3a3546', h: '#6a6478', t: '#0f7a8a', T: '#1ba6bb', L: '#6fd6e2', W: '#ffffff',
               o: OUT, V: '#a9b8cc', v: '#5f6f88', s: '#dfe4ea', g: '#8c95a3', b: '#6a7280' },
    kaart: [
      '.hhhhh...hhhh.................',
      'kkkkkkk.kkkkkk................',
      'ToooTLLLkLLLkk................',
      'ToooTTWWkTTTkk................',
      'ToooTTTTkTTTkk..s..s..s..s..s.',
      'tTTTTTTTkVVVkkssbssssbssssbssk',
      '.tttttt.kvvvkkVggggggggggggggk',
      '.......vvvvvvvvv.g..g..g..g...',
      '........vvvvvvv...............'
    ] },
  { vakje: 15, naam: 'stekkerdoosje',   // witte stekkerdoos met 4 contacten en rode schakelaar, snoer met stekker erboven
    kleuren: { W: '#ffffff', w: '#e6e9ef', g: '#bcc2cc', s: '#8a90a0', c: '#9aa0aa', P: '#c8ced8', k: '#e02838',
               r: '#3a2a30', R: '#e02838', p: '#ff7a88' },
    kaart: [
      '..wWWWWg......................',
      'PPWWWWWWg.....................',
      '..wWWWWWgwwwwwwwwwwwwwwwwww...',
      '..wWWWWWggggggggggggggggggwg..',
      'PPwwwwwwg.................wwg.',
      '..gggggg...................wg.',
      '...........................wg.',
      '...........................wg.',
      '...........................wg.',
      '..........................wwg.',
      'wWWWWWWWWWWWWWWWWWWWWWWWWWWWWg',
      'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwg',
      'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwg',
      'wwssswwwssswwwssswwwssswwrrrrg',
      'wsgcgswsgcgswsgcgswsgcgswrpRrg',
      'wskgkswskgkswskgkswskgkswrRRrg',
      'wsgggswsgggswsgggswsgggswrRRrg',
      'wwssswwwssswwwssswwwssswwrrrrg',
      'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwg',
      'gggggggggggggggggggggggggggggs',
      'ssssssssssssssssssssssssssssss'
    ] },
  // sterren voor bovenin het scherm (in plaats van hartjes): 16 = vol, 17 = leeg (kwijt).
  // Kaart: STER (17x17, naar het voorbeeld van de gebruiker); de rand zit al in de kaart.
  { vakje: 16, naam: 'ster_vol', rand: false,
    kleuren: { K: OUT, y: '#fbec91', Y: '#f6d923', O: '#f7ae23' }, kaart: STER },
  { vakje: 17, naam: 'ster_leeg', rand: false,
    kleuren: { K: OUT, y: '#6a72b8', Y: '#4a5290', O: '#363c70' }, kaart: STER },
  { vakje: 18, naam: 'blauwe_krat',   // blauwe AH-klapkrat: binnenkant van boven, voorkant met gaatjes, scharnier, AH-logo
    kleuren: { L: '#6cb4ee', B: '#3f8fe0', D: '#2a70c0', d: '#1a4a8a', h: '#0e2a52', a: '#00a0e2', w: '#ffffff' },
    kaart: [
      '...LLLLLLLLLLLLLLLLLLLL.',
      '..LddddddddddddddddddDL.',
      '.LddddddddddddddddddDDL.',
      'LLLLLLLLLLLLLLLLLLLLLLL.',
      'DDBBBBBBBBBBBBBBBBBBBBD.',
      'DDBBBBBaaaaaaaaaBBBBBBD.',
      'DDBhhBBaaaaawaaaBBhhBBD.',
      'DDBhhBBaawwawwaaBBhhBBD.',
      'DDBBBBBawawawawaBBBBBBD.',
      'DDBBBBBaawwawawaBBBBBBD.',
      'DDBBBBBaaaaaaaaaBBBBBBD.',
      'DDDDDDDDDDDDDDDDDDDDDDD.',
      'DDBBBBBBBBBBBBBBBBBBBBD.',
      'DDBhhBBhhBBhhBBhhBBhhBD.',
      'DDBhhBBhhBBhhBBhhBBhhBD.',
      'DDBBBBBBBBBBBBBBBBBBBBD.',
      'DDDDDDDDDDDDDDDDDDDDDDD.'
    ] }
];
// bestaand blad overnemen; is er een vakje voorbij de onderste rij, dan komt er een rij bij (config.js: 'cellen' aanpassen)
const icoonBasis = existsSync(ICOON_ASSET) ? lees(ICOON_ASSET) : nieuw(IC * IC_KOL, IC * 2);
const icoonRijen = Math.max(icoonBasis.h / IC, ...ICONEN.map(ic => Math.floor(ic.vakje / IC_KOL) + 1));
const iconen = nieuw(IC * IC_KOL, IC * icoonRijen); plak(iconen, icoonBasis, 0, 0);
// vakjes van weggehaalde voorwerpen leegmaken (foto, ringen, koffie, schelp: 5 dec 2026)
// LET OP: na het overzetten naar assets deze lijst weer leeg maken, anders worden ook
// handmatige aanpassingen in die vakjes steeds weggehaald.
const WEG = [];   // bijv. [0, 1]. (11 dec 2026: 16 en 17 vier keer geleegd voor nieuwe sterren; overgezet, dus weer leeg)
for (const n of WEG) blok(iconen, (n % IC_KOL) * IC, Math.floor(n / IC_KOL) * IC, IC, IC, [0, 0, 0, 0]);
for (const ic of ICONEN) {
  const kw = ic.kaart[0].length, kh = ic.kaart.length;
  const ox = (ic.vakje % IC_KOL) * IC + Math.floor((IC - kw) / 2), oy = Math.floor(ic.vakje / IC_KOL) * IC + Math.floor((IC - kh) / 2);
  if (oy + kh + 1 > iconen.h) { console.log(`objects.png: vakje ${ic.vakje} (${ic.naam}) valt buiten het blad, overgeslagen`); continue; }
  let leeg = true;
  for (let y = 0; y < IC; y++) for (let x = 0; x < IC; x++) if (haal(iconen, (ic.vakje % IC_KOL) * IC + x, Math.floor(ic.vakje / IC_KOL) * IC + y)[3] > 0) leeg = false;
  if (!leeg) { console.log(`objects.png: vakje ${ic.vakje} is al gevuld, ${ic.naam} overgeslagen`); continue; }
  const vol = (x, y) => y >= 0 && y < kh && x >= 0 && x < kw && ic.kaart[y][x] !== '.';
  for (let y = -1; y <= kh; y++) for (let x = -1; x <= kw; x++) {
    if (vol(x, y)) zet(iconen, ox + x, oy + y, ic.kleuren[ic.kaart[y][x]]);
    else if (ic.rand !== false && (vol(x - 1, y) || vol(x + 1, y) || vol(x, y - 1) || vol(x, y + 1))) zet(iconen, ox + x, oy + y, OUT);   // rand: false = rand zit al in de kaart
  }
  console.log(`objects.png: ${ic.naam} getekend in vakje ${ic.vakje}`);
}
schrijf(UIT + 'objects.png', iconen);
schrijf(UIT + 'voorbeeld_iconen.png', vergroot(iconen, 6));

/* =====================================================================
   6. KNOPPEN VOOR AANRAAKSCHERMEN: knoppen.png (vakjes 24x24; rij 0 = normaal, rij 1 = ingedrukt)
   en draai.png (melding 'draai je telefoon'). Alleen plaatjes, geen woorden op de knoppen.
   Volgorde van de vakjes (niet verplaatsen, alleen achteraan toevoegen; zie ook index.html):
   0 links, 1 rechts, 2 springen (groen), 3 gebruiken (geel), 4 wissel, 5 tas, 6 menu.
   Geen omhoog/omlaag: in het menu en de tas tik je direct op wat je kiest; van een steiger loop je af.
   Staat knoppen.png al in assets, dan wordt het overgenomen (ook handmatige aanpassingen).
   ===================================================================== */
import { tekst as fontTekst, tekstBreed as fontBreed } from './teken_hulp.mjs';
{
  const KN = 24, KNOP_ASSET = 'public/assets/sprites/knoppen.png';
  const KLEUR = {
    blauw: { L: '#7a82c8', B: '#4a5290', D: '#2c3478' },
    groen: { L: '#8acc08', B: '#3fa21a', D: '#20581c' },
    geel:  { L: '#fff27a', B: '#ffd23f', D: '#c87a10' },
    wit:   { L: '#ffffff', B: '#dfe4ea', D: '#9aa0aa' }
  };
  // driehoek die naar rechts wijst (7 breed, 13 hoog); de andere richtingen door te draaien
  const DRIE = Array.from({ length: 13 }, (_, i) => '.'.repeat(0) + 'X'.repeat(7 - Math.abs(i - 6)).padEnd(7, '.'));
  const draai = (k, n) => { let r = k; for (let t = 0; t < n; t++) r = [...r[0]].map((_, x) => r.map(rij => rij[x]).reverse().join('')); return r; };
  const PIJL_OP = ['....XX....', '...XXXX...', '..XXXXXX..', '.XXXXXXXX.', 'XXXXXXXXXX', '...XXXX...', '...XXXX...', '...XXXX...', '...XXXX...'];
  const ICOON = {
    rechts: draai(PIJL_OP, 1), links: draai(PIJL_OP, 3),   // zelfde pijl als springen, gedraaid
    springen: PIJL_OP,
    gebruiken: ['...XX.....', '...XX.....', '...XX.....', '...XXXXXX.', '.X.XXXXXXX', '.XXXXXXXXX', '.XXXXXXXXX', '..XXXXXXXX', '..XXXXXXX.', '...XXXXXX.'],
    wissel: ['........X...', '........XX..', 'XXXXXXXXXXX.', '........XX..', '........X...', '...X........', '..XX........', '.XXXXXXXXXXX', '..XX........', '...X........'],
    tas: ['....XXXX....', '...X....X...', '...X....X...', '.XXXXXXXXXX.', '.XXXXXXXXXX.', '.XXXX..XXXX.', '.XXXXXXXXXX.', '.XXXXXXXXXX.', '.XXXXXXXXXX.', '..XXXXXXXX..'],
    krat: { kleuren: { L: '#6cb4ee', B: '#3f8fe0', D: '#1a4a8a', d: '#123468', h: '#0e2a52', a: '#00a0e2' },   // blauwe krat (in kleur)
      kaart: ['..LLLLLLLLLLLL', '.LddddddddddDL', 'LLLLLLLLLLLLLD', 'DBBBBBBBBBBBBD', 'DBhhBBaaBBhhBD', 'DBhhBBaaBBhhBD', 'DDDDDDDDDDDDDD',
              'DBBBBBBBBBBBBD', 'DBhhBhhBhhBhhD', 'DBBBBBBBBBBBBD', 'DDDDDDDDDDDDDD'] },
    menu: ['XXXXXXXXXX', 'XXXXXXXXXX', '..........', '..........', 'XXXXXXXXXX', 'XXXXXXXXXX', '..........', '..........', 'XXXXXXXXXX', 'XXXXXXXXXX']
  };
  const KNOPPEN = [['links', 'groen'], ['rechts', 'groen'], ['springen', 'groen'], ['gebruiken', 'geel'], ['wissel', 'blauw'], ['tas', 'blauw'], ['menu', 'blauw'], ['krat', 'wit']];   // 7 = blauwe krat (vervangt de tas op het scherm)
  // ronde knop: rand, licht linksboven, schaduw rechtsonder; ingedrukt = 1 pixel lager en donkerder, zonder licht
  function knop(im, ox, oy, k, icoon, in_) {
    const cx = 11.5, cy = 11, r = 10, dy = in_ ? 1 : 0;   // rand blijft binnen het vakje, ook ingedrukt
    const binnen = (x, y) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r;
    for (let y = 0; y < KN; y++) for (let x = 0; x < KN; x++) {
      if (!binnen(x, y - dy)) { if (binnen(x + 1, y - dy) || binnen(x - 1, y - dy) || binnen(x, y - dy + 1) || binnen(x, y - dy - 1)) zet(im, ox + x, oy + y, OUT); continue; }
      const yy = y - dy, rand1 = !binnen(x, yy - 2) || !binnen(x - 2, yy), rand2 = !binnen(x, yy + 2) || !binnen(x + 2, yy);
      zet(im, ox + x, oy + y, in_ ? (rand2 ? k.D : k.B) : rand2 ? k.D : rand1 ? k.L : k.B);
    }
    if (!in_) for (let x = 0; x < KN; x++) if (binnen(x, KN - 3)) zet(im, ox + x, oy + KN - 1, OUT);   // schaduwrandje onder
    // icoon in het midden: wit met donkere rand
    // icoon: lijst rijen ('X' = wit) of { kaart, kleuren } voor een icoon in kleur
    const kaart = icoon.kaart || icoon, kl = icoon.kleuren;
    const iw = kaart[0].length, ih = kaart.length, ix = ox + Math.round((KN - iw) / 2), iy = oy + Math.round((KN - ih) / 2) + dy - 1;
    const vol = (x, y) => y >= 0 && y < ih && x >= 0 && x < iw && kaart[y][x] !== '.';
    for (let y = -1; y <= ih; y++) for (let x = -1; x <= iw; x++) {
      if (vol(x, y)) zet(im, ix + x, iy + y, kl ? kl[kaart[y][x]] : in_ ? '#e4e8f0' : '#ffffff');
      else if (vol(x - 1, y) || vol(x + 1, y) || vol(x, y - 1) || vol(x, y + 1)) zet(im, ix + x, iy + y, OUT);
    }
  }
  // bestaande vakjes uit assets overnemen; alleen nieuwe vakjes (achteraan) bijtekenen
  const oud = existsSync(KNOP_ASSET) ? lees(KNOP_ASSET) : null, oudAantal = oud ? oud.w / KN : 0;
  const kn = nieuw(KN * Math.max(oudAantal, KNOPPEN.length), KN * 2); if (oud) plak(kn, oud, 0, 0);
  KNOPPEN.forEach(([naam, kleur], i) => { if (i < oudAantal) return; knop(kn, i * KN, 0, KLEUR[kleur], ICOON[naam], false); knop(kn, i * KN, KN, KLEUR[kleur], ICOON[naam], true); console.log('knoppen.png: ' + naam + ' getekend in vakje ' + i); });
  schrijf(UIT + 'knoppen.png', kn);
  schrijf(UIT + 'voorbeeld_knoppen.png', vergroot(lees(UIT + 'knoppen.png'), 6));

  // draai.png: telefoon staand -> pijl -> telefoon liggend, met tekst (lettertype van het spel, wit met rand)
  const DRAAI_ASSET = 'public/assets/sprites/draai.png';
  if (existsSync(DRAAI_ASSET)) schrijf(UIT + 'draai.png', lees(DRAAI_ASSET));
  else {
    const dw = 120, dh = 64, im = nieuw(dw, dh);
    const randTekst = (s, y) => { const x = Math.round((dw - fontBreed(s)) / 2);
      for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) fontTekst(im, s, x + a, y + b, OUT);
      fontTekst(im, s, x, y, '#ffffff'); };
    const telefoon = (x, y, w, h) => { blok(im, x - 1, y - 1, w + 2, h + 2, hex(OUT)); blok(im, x, y, w, h, hex('#c4c9d2')); blok(im, x + 2, y + 2, w - 4, h - 4, hex('#5ab8f4')); };
    telefoon(22, 4, 14, 24);            // staand
    telefoon(76, 9, 24, 14);            // liggend
    // pijl ertussen: steel en punt, geel met donkere rand
    const PIJL = ['.........X.....', '.........XX....', '.........XXX...', 'XXXXXXXXXXXXX..', 'XXXXXXXXXXXXXX.', 'XXXXXXXXXXXXX..', '.........XXX...', '.........XX....', '.........X.....'];
    const pv = (x, y) => y >= 0 && y < PIJL.length && x >= 0 && x < 15 && PIJL[y][x] === 'X';
    for (let y = -1; y <= PIJL.length; y++) for (let x = -1; x <= 15; x++) {
      if (pv(x, y)) zet(im, 47 + x, 12 + y, '#ffd23f');
      else if (pv(x - 1, y) || pv(x + 1, y) || pv(x, y - 1) || pv(x, y + 1)) zet(im, 47 + x, 12 + y, OUT);
    }
    randTekst('DRAAI JE TELEFOON', 36);
    randTekst('EEN KWARTSLAG', 49);
    schrijf(UIT + 'draai.png', im);
    console.log('draai.png getekend');
  }
  schrijf(UIT + 'voorbeeld_draai.png', vergroot(lees(UIT + 'draai.png'), 4));
}

/* =====================================================================
   7. ICOON VOOR HET BEGINSCHERM VAN DE TELEFOON (manifest.webmanifest): icoon.png, 192x192
   De tijdcapsule uit objecten.png, 4x vergroot op een donkere achtergrond.
   ===================================================================== */
{
  const ICOON_PAD = 'public/icoon.png';
  if (existsSync(ICOON_PAD)) schrijf(UIT + 'icoon.png', lees(ICOON_PAD));
  else {
    const blad = lees('public/assets/sprites/objecten.png'), n = OBJECTEN.findIndex(o => o.naam === 'tijdcapsule');
    const cel = nieuw(OBJ_CEL, OBJ_CEL); plak(cel, blad, 0, 0, (n % OBJ_KOL) * OBJ_CEL, Math.floor(n / OBJ_KOL) * OBJ_CEL, OBJ_CEL, OBJ_CEL);
    let x0 = 99, y0 = 99, x1 = -1, y1 = -1;
    for (let y = 0; y < OBJ_CEL; y++) for (let x = 0; x < OBJ_CEL; x++) if (haal(cel, x, y)[3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const klein = nieuw(48, 48); blok(klein, 0, 0, 48, 48, hex('#2c3478'));
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    plak(klein, cel, Math.floor((48 - bw) / 2), Math.floor((48 - bh) / 2), x0, y0, bw, bh);
    schrijf(UIT + 'icoon.png', vergroot(klein, 4));
    console.log(`icoon.png getekend (tijdcapsule ${bw}x${bh})`);
  }
}
