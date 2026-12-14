/* =====================================================================
   OPA & OMA - DE TIJDCAPSULE  ·  spelcode (KAPLAY 3001)
   ---------------------------------------------------------------------
   Opbouw van dit bestand:
   1. Starten: controleren, level en geluiden zoeken, KAPLAY opstarten
   2. Laden van plaatjes (met anims), lettertype en geluid
   3. Tekst-hulpjes (bitmaplettertype met omlijning) en component randTekst()
   4. Spelstatus en fysica (vaste stap van 60 per seconde)
   5. Wereld als KAPLAY-objecten (achtergrond, tegels, voorwerpen, figuren,
      koffiemachine, meeuw), HUD met fixed() en de pop-ups
   6. Invoer: KAPLAY buttons (toetsenbord en controller samen)
   7. Scenes: titel, spel, einde
   Keuzes:
   - Camera: setCamPos() op hele pixels. Achtergronden met diepte (parallax)
     zijn objecten met fixed() die zelf hun x uit de camera berekenen.
   - Eigen hulpfuncties heten blok() en plaatje(): KAPLAY maakt met
     global:true zelf rect() en sprite() aan, die mogen we niet overschrijven.
   - Botsing met de muren/vloer: rechtstreeks uit de laag 'Botsing' van het
     Tiled-bestand, in onze eigen fysica (zie de toelichting bij stap()).
     Botsing met voorwerpen, koffiemachine en meeuw: KAPLAY area()/onCollide.
   ===================================================================== */
import kaplay from 'kaplay';
import { SPEL } from './config.js';

const CFG = SPEL;
const W = 480, H = 270, STEP = 1 / 60;

/* ============================ 1. STARTEN ============================ */
async function bestaat(url) {
  try {
    let r = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    if (r.status === 405 || r.status === 501) r = await fetch(url, { cache: 'no-store' });
    return r.ok;
  } catch (e) { return false; }
}
/* Versie van deze build (vite.config.js) achter een adres: een nieuwe versie = altijd de nieuwe plaatjes en geluiden,
   nooit een oud plaatje uit het geheugen van de browser bij een nieuw level. */
const VERSIE = typeof __VERSIE__ !== 'undefined' ? __VERSIE__ : '';
const vers = pad => VERSIE ? pad + (pad.includes('?') ? '&' : '?') + 'v=' + VERSIE : pad;
function meld(html) { const m = document.getElementById('melding'); m.innerHTML = html; m.hidden = false; }

async function start() {
  let level;
  try { level = await (await fetch(vers(CFG.level), { cache: 'no-store' })).json(); }
  catch (e) { meld('Het level <b>' + CFG.level + '</b> kon niet worden gelezen.'); return; }

  const geluidAanwezig = {};
  await Promise.all(Object.entries(CFG.geluid).map(async ([naam, pad]) => { geluidAanwezig[naam] = await bestaat(pad); }));
  if ((level.tilesets || []).some(t => t.source)) { meld('Het level gebruikt een losse tileset (.tsx). Kies in Tiled bij de tileset <b>Inbedden in kaart</b> (Embed tileset).'); return; }
  // optionele grote afbeeldingen van voorwerpen (voor de tas); ontbreekt er een, dan wordt het icoon getoond
  await Promise.all(Object.entries(CFG.voorwerpen).filter(([, v]) => v.afbeelding).map(async ([id, v]) => { if (await bestaat(v.afbeelding)) AFBEELDING[id] = 'herinnering_' + id; }));

  const canvas = document.getElementById('spel');
  kaplay({
    width: W, height: H, canvas, crisp: true, texFilter: 'nearest', pixelDensity: 1,
    background: [18, 14, 36], global: true, debug: false, focus: true, loadingScreen: true,
    buttons: CFG.knoppen   // toetsenbord + controller per actie, zie config.js
  });
  pasSchermAan();
  window.addEventListener('resize', pasSchermAan);
  document.addEventListener('fullscreenchange', pasSchermAan);
  // aanraakmodus: aan op een telefoon/tablet of bij een echte aanraking; uit zodra iemand een toets of controllerknop gebruikt
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches) zetAanraak(true);
  window.addEventListener('touchstart', () => zetAanraak(true), { passive: true });
  window.addEventListener('keydown', () => zetAanraak(false));
  onGamepadButtonPress(() => zetAanraak(false));
  canvas.addEventListener('contextmenu', e => { if (aanraak) e.preventDefault(); });   // geen menu bij lang drukken
  maakAanraakKnoppen(canvas);
  document.getElementById('draai').style.backgroundImage = 'url(' + vers('assets/sprites/draai.png') + ')';

  laadAlles(level, geluidAanwezig);
  onLoad(() => {
    // vangnet: past een tegelblad niet bij het level (bijv. een oud plaatje uit de browser), dan een melding
    // in plaats van verschoven tegels
    for (const ts of level.tilesets) {
      // KAPLAY zet alle plaatjes op één groot blad; daarom de hoogte van één uitgesneden tegel meten (moet tileheight zijn)
      const d = getSprite('tegelset_' + ts.name)?.data, q = d && d.frames && d.frames[0];
      const tegelHoog = q && d.tex ? Math.round(q.h * d.tex.height * 100) / 100 : ts.tileheight;
      if (tegelHoog !== ts.tileheight) { meld('Het tegelblad hoort niet bij dit level (tegels ' + tegelHoog + ' in plaats van ' + ts.tileheight + ' pixels hoog).<br>Ververs de pagina met <b>Ctrl+F5</b>.'); return; }
    }
    bouwSpel(level, geluidAanwezig);
  });
}

/* ---- aanraakmodus (telefoon, tablet) ----
   Op een apparaat zonder aanraakscherm blijft alles zoals het was: geen knoppen, hele schaal.
   Aan: <body class="aanraak">; de knoppen (index.html) en de schaal (pasSchermAan) kijken daarnaar. */
let aanraak = false;
function zetAanraak(aan) {
  if (aan === aanraak) return;
  aanraak = aan; document.body.classList.toggle('aanraak', aan); pasSchermAan();
  if (!aan) { AANRAAK.vast = {}; document.querySelectorAll('#knoppen .in').forEach(el => el.classList.remove('in')); }
}
/* Knoppen op het scherm: welke knop welke acties geeft (namen zoals 'knoppen' in config.js).
   AANRAAK.vast = nu ingedrukt (lopen, springhoogte); gedrukt en tik gelden precies één beeld (zoals een toets). */
const KNOP_ACTIES = { links: ['links'], rechts: ['rechts'], springen: ['springen', 'bevestig'], gebruiken: ['gebruik'],
                      wissel: ['wissel'], tas: ['tas'], menu: ['menu', 'terug'] };
const AANRAAK = { vast: {}, gedrukt: {}, tik: null };
/* tekst voor een aanraakscherm (config.js: aanraakTeksten), anders de gewone tekst met toetsen */
const tt = (sleutel, gewoon) => (aanraak && CFG.aanraakTeksten && CFG.aanraakTeksten[sleutel]) || gewoon;
let wachtGedrukt = {}, wachtTik = null;
function aanraakBeeld() { AANRAAK.gedrukt = wachtGedrukt; wachtGedrukt = {}; AANRAAK.tik = wachtTik; wachtTik = null; }
function maakAanraakKnoppen(canvas) {
  const laag = document.getElementById('knoppen'), vingers = new Map();   // pointerId -> knop onder die vinger
  laag.querySelectorAll('[data-knop]').forEach(el => { el.style.backgroundImage = 'url(' + vers('assets/sprites/knoppen.png') + ')'; });
  const knopOnder = (x, y) => { const el = document.elementFromPoint(x, y), k = el && el.closest ? el.closest('[data-knop]') : null; return k ? k.dataset.knop : null; };
  const bijwerken = () => {
    const nu = new Set([...vingers.values()].filter(Boolean)), vast = {};
    nu.forEach(k => KNOP_ACTIES[k].forEach(a => { vast[a] = true; if (!AANRAAK.vast[a]) wachtGedrukt[a] = true; }));
    AANRAAK.vast = vast;
    laag.querySelectorAll('[data-knop]').forEach(el => el.classList.toggle('in', nu.has(el.dataset.knop)));
  };
  // meer vingers tegelijk (lopen en springen); schuif je je duim naar een andere knop, dan gaat die mee
  laag.addEventListener('pointerdown', e => {
    e.preventDefault(); zetAanraak(true);
    try { e.target.releasePointerCapture(e.pointerId); } catch (x) {}
    vingers.set(e.pointerId, knopOnder(e.clientX, e.clientY)); bijwerken();
  });
  window.addEventListener('pointermove', e => { if (vingers.has(e.pointerId)) { vingers.set(e.pointerId, knopOnder(e.clientX, e.clientY)); bijwerken(); } });
  const los = e => { if (vingers.delete(e.pointerId)) bijwerken(); };
  window.addEventListener('pointerup', los); window.addEventListener('pointercancel', los);
  // tikken op het spel zelf: plek in spelpixels (titel, tas, menu, snelbalk)
  canvas.addEventListener('pointerdown', e => {
    if (!aanraak || e.pointerType === 'mouse') return;
    const r = canvas.getBoundingClientRect();
    wachtTik = { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  });
}
/* Knoppen neerzetten (k = grootte in css-pixels). Links: pijl links en rechts naast elkaar. Rechts: één kolom met
   springen onderaan, gebruiken erboven en wissel daarboven, zodat de rechter zijbalk smal blijft. Menu en tas klein bovenin.
   Geeft de breedte van de linker en rechter zijbalk terug. (Een camera-uitsparing zit midden aan de rand, niet in de hoeken.) */
const KNOP_MARGE = 8, KNOP_TUSSEN = 6, KNOP_KOLOMMEN = 8;   // knoppen.png: 8 vakjes naast elkaar (7 = blauwe krat)
function zetKnoppen(k) {
  const plek = { links: ['l', 0, 0], rechts: ['l', 1, 0], springen: ['r', 0, 0], gebruiken: ['r', 0, 1], wissel: ['r', 0, 2] };
  document.querySelectorAll('#knoppen [data-knop]').forEach(el => {
    const naam = el.dataset.knop, vak = +el.dataset.vak, klein = naam === 'tas' || naam === 'menu', g = klein ? Math.round(k * 0.75) : k;
    Object.assign(el.style, { width: g + 'px', height: g + 'px', backgroundSize: (g * KNOP_KOLOMMEN) + 'px ' + (g * 2) + 'px',
      backgroundPositionX: (-vak * g) + 'px', left: '', right: '', top: '', bottom: '' });
    el.style.setProperty('--g', g + 'px');   // ingedrukt (klasse 'in'): onderste rij, zie index.html
    if (klein) { el.style.top = KNOP_MARGE + 'px'; el.style[naam === 'menu' ? 'left' : 'right'] = KNOP_MARGE + 'px'; return; }
    const [kant, kol, rij] = plek[naam];
    el.style[kant === 'l' ? 'left' : 'right'] = (KNOP_MARGE + kol * (k + KNOP_TUSSEN)) + 'px';
    el.style.bottom = (KNOP_MARGE + 4 + rij * (k + KNOP_TUSSEN)) + 'px';
  });
  return { links: KNOP_MARGE + 2 * k + KNOP_TUSSEN + KNOP_MARGE, rechts: KNOP_MARGE + k + KNOP_MARGE };
}

/* Computer: gehele schaal, elke spelpixel wordt precies N x N schermpixels, in het midden.
   Aanraakmodus: knoppen in de zijbalken, het spel zo groot mogelijk ertussen (gebroken schaal mag, anders blijft
   het op een telefoon 1x). Knopgrootte: config.js 'knopGrootte'. Staande telefoon: melding 'draai je telefoon'. */
function pasSchermAan() {
  const c = document.getElementById('spel'), bw = window.innerWidth, bh = window.innerHeight;
  let s, links = 0;
  if (aanraak) {
    const k = Math.round(Math.max(44, Math.min(110, bh * (CFG.knopGrootte || 0.195))));   // knopgrootte in css-pixels
    const z = zetKnoppen(k), vrij = bw - z.links - z.rechts;
    s = Math.min(vrij / W, bh / H);
    links = z.links + Math.floor((vrij - W * s) / 2);
  } else {
    s = Math.min(bw / W, bh / H);
    s = s >= 1 ? Math.floor(s) : s;
  }
  c.style.setProperty('width', Math.floor(W * s) + 'px', 'important');
  c.style.setProperty('height', Math.floor(H * s) + 'px', 'important');
  // aanraakmodus: spel tussen de (ongelijke) zijbalken; anders gewoon in het midden (flex in index.html)
  Object.assign(c.style, aanraak ? { position: 'fixed', left: links + 'px', top: Math.floor((bh - H * s) / 2) + 'px' } : { position: '', left: '', top: '' });
  document.body.classList.toggle('staand', aanraak && bh > bw);
}

/* ============================ 2. LADEN ============================ */
/* Animaties per plaatje: welke vakjes na elkaar en hoe snel (vakjes per seconde).
   De vakjesnummers komen uit config.js; daarna speelt een object ze af met play('naam'). */
/* (Opa en Oma hebben geen vaste animatiesnelheid meer: hun loopbeeld hangt af van de afgelegde afstand,
   zodat de benen nooit sneller gaan dan ze lopen. Zie zetFiguur.) */
function maakAnims() {
  return {
    koffiemachine: { rijden: { from: 0, to: 1, loop: true, speed: 10 }, slapen: { frames: [2] } },
    voorwerpen: { meeuw: { frames: CFG.meeuw, loop: true, speed: 60 / 9 } },
    water: { golf: { from: 0, to: 3, loop: true, speed: 5 } }
  };
}
const AFBEELDING = {};   // voorwerp-id -> spritenaam van de grote afbeelding (alleen als het bestand bestaat)
/* Elke tileset uit het Tiled-bestand wordt een sprite 'tegelset_<naam>' (vakjes = tegels). */
function laadAlles(level, geluidAanwezig) {
  for (const ts of level.tilesets) {
    loadSprite('tegelset_' + ts.name, vers(CFG.tegelmap + ts.image), { sliceX: ts.columns, sliceY: Math.ceil(ts.tilecount / ts.columns) });
  }
  for (const [id, naam] of Object.entries(AFBEELDING)) loadSprite(naam, vers(CFG.voorwerpen[id].afbeelding));
  // achtergronden: afbeeldingslagen uit het levelbestand (pad relatief aan het .tmj-bestand)
  for (const l of level.layers) if (l.type === 'imagelayer' && l.image) loadSprite('beeld_' + l.id, vers(CFG.tegelmap + l.image));
  const anims = maakAnims();
  for (const [naam, p] of Object.entries(CFG.plaatjes)) {
    const opt = p.cellen ? { sliceX: p.cellen[0], sliceY: p.cellen[1] } : {};
    if (anims[naam]) opt.anims = anims[naam];
    loadSprite(naam, vers(p.pad), opt);
  }
  const L = CFG.lettertype;
  loadBitmapFont('letters', vers(L.pad), L.cel[0], L.cel[1], { chars: L.tekens });
  for (const [naam, pad] of Object.entries(CFG.geluid)) if (geluidAanwezig[naam]) loadSound(naam, vers(pad));
}

/* ============================ 3. TEKST ============================ */
const KLEUR = {};
function kl(hex) { return KLEUR[hex] || (KLEUR[hex] = Color.fromHex(hex)); }
const OUT = '#2b1e3c';
const LW = 6;   // letterbreedte inclusief tussenruimte
function zonderAccenten(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function tekstBreedte(s, sc) { sc = sc || 1; return zonderAccenten(s).length * LW * sc - sc; }
/* Tekst met rand: de letter 8 keer 1 schaalpixel verschoven in de randkleur, daarna de vulling erbovenop. */
const RONDOM = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
function tekst(s, x, y, kleur, sc, rand) {
  sc = sc || 1; s = zonderAccenten(s); x = Math.round(x); y = Math.round(y) - sc;   // rij 0 van de cel is leeg
  const opt = { text: s, font: 'letters', size: 11 * sc };
  if (rand !== false) { const rk = kl(rand || OUT); RONDOM.forEach(([a, b]) => drawText({ ...opt, pos: vec2(x + a * sc, y + b * sc), color: rk })); }
  drawText({ ...opt, pos: vec2(x, y), color: kl(kleur || '#ffffff') });
}
function tekstM(s, cx, y, kleur, sc, rand) { tekst(s, Math.round(cx - tekstBreedte(s, sc) / 2), y, kleur, sc, rand); }
function afbreken(s, maxPx, sc) {
  const uit = []; let regel = '';
  zonderAccenten(s).split(' ').forEach(w => { const t = (regel + ' ' + w).trim(); if (tekstBreedte(t, sc) > maxPx && regel) { uit.push(regel); regel = w; } else regel = t; });
  if (regel) uit.push(regel); return uit;
}
function blok(x, y, w, h, hex, op) { drawRect({ pos: vec2(Math.round(x), Math.round(y)), width: Math.round(w), height: Math.round(h), color: kl(hex), opacity: op === undefined ? 1 : op }); }
function paneel(x, y, w, h) {
  blok(x - 1, y - 1, w + 2, h + 2, OUT); blok(x, y, w, h, '#22285e');
  blok(x, y, w, 2, '#ffd23f'); blok(x, y + h - 2, w, 2, '#ffd23f'); blok(x, y, 2, h, '#ffd23f'); blok(x + w - 2, y, 2, h, '#ffd23f'); blok(x + 2, y + 2, w - 4, 1, '#3a4290');
}
function plaatje(naam, frame, x, y, extra) { drawSprite({ sprite: naam, frame: frame || 0, pos: vec2(Math.round(x), Math.round(y)), ...(extra || {}) }); }

/* Component: tekst met rand in het bitmaplettertype, als onderdeel van een KAPLAY-object.
   inhoud en kleur mogen een functie zijn; die wordt elk beeld opnieuw gelezen (lege tekst = niets tekenen).
   uitlijn: 'links' (pos = linkerkant), 'midden' (pos = midden) of 'rechts' (pos = rechterkant). */
function randTekst(inhoud, o = {}) {
  return {
    id: 'randTekst', inhoud, tekstKleur: o.kleur || '#ffffff', tekstSchaal: o.sc || 1, tekstRand: o.rand, uitlijn: o.uitlijn || 'links',
    draw() {
      const s = typeof this.inhoud === 'function' ? this.inhoud() : this.inhoud; if (!s) return;
      const sc = this.tekstSchaal, b = tekstBreedte(s, sc);
      const x = this.uitlijn === 'midden' ? -Math.round(b / 2) : this.uitlijn === 'rechts' ? -b : 0;
      tekst(s, x, 0, typeof this.tekstKleur === 'function' ? this.tekstKleur() : this.tekstKleur, sc, this.tekstRand);
    }
  };
}

/* ============================ 4. SPEL ============================ */
function bouwSpel(level, geluidAanwezig) {
  const T = level.tilewidth, MW = level.width, MH = level.height, WORLD = MW * T;
  const laag = n => level.layers.find(l => l.name === n);
  const OBJ = (laag('Objecten') || { objects: [] }).objects;
  const prop = (o, n, d) => { const p = (o.properties || []).find(q => q.name === n); return p ? p.value : d; };
  const WATER = prop(level, 'waterniveau', (MH - 4) * T + 34);
  const LEVELNAAM = prop(level, 'naam', '');

  /* ---- tegels en tilesets ----
     Een gid (nummer in een tegellaag) hoort bij de tileset met de grootste firstgid <= gid.
     Eigenschappen per tegel (in Tiled bij de tileset ingesteld): massief, platform. */
  const GID = 0x1fffffff, SPIEGEL = 0x80000000;
  const SETS = level.tilesets.map(ts => {
    const eig = {}, anim = {};
    (ts.tiles || []).forEach(t => { eig[t.id] = {}; (t.properties || []).forEach(p => { eig[t.id][p.name] = p.value; }); if (t.animation) anim[t.id] = t.animation; });
    return { eerste: ts.firstgid, sprite: 'tegelset_' + ts.name, tw: ts.tilewidth, th: ts.tileheight, eig, anims: anim };
  }).sort((a, b) => b.eerste - a.eerste);
  const tegelVan = gid => { gid &= GID; if (!gid) return null; const s = SETS.find(q => gid >= q.eerste); if (!s) return null; const vak = gid - s.eerste; return { ...s, vak, e: s.eig[vak] || {}, anim: s.anims[vak] }; };
  const BOTS = laag('Botsing') ? laag('Botsing').data : null;
  const TEKENLAGEN = level.layers.filter(l => l.type === 'tilelayer' && l.name !== 'Botsing' && l.visible !== false);
  /* SOORT per vakje: 0 = leeg, 1 = massief, 2 = platform (van onderen doorheen, erop staan) */
  const SOORT = new Uint8Array(MW * MH);
  TEKENLAGEN.forEach(l => l.data.forEach((gid, i) => { const t = tegelVan(gid); if (!t) return; if (t.e.massief) SOORT[i] = 1; else if (t.e.platform && SOORT[i] !== 1) SOORT[i] = 2; }));
  // ladders (tegel-eigenschap 'ladder', bijv. de touwladder aan de kadewand): erop klimmen, zie klimmen()
  const LADDER = new Uint8Array(MW * MH);
  TEKENLAGEN.forEach(l => l.data.forEach((gid, i) => { const t = tegelVan(gid); if (t && t.e.ladder) LADDER[i] = 1; }));
  if (BOTS) BOTS.forEach((gid, i) => { if (gid) SOORT[i] = 1; });   // onzichtbare muren
  const vast = (tx, ty) => tx < 0 || tx >= MW ? true : ty < 0 || ty >= MH ? false : SOORT[ty * MW + tx] === 1;
  const plank = (tx, ty) => tx >= 0 && tx < MW && ty >= 0 && ty < MH && SOORT[ty * MW + tx] === 2;
  /* Voet van een object: tegel-objecten (met plaatje) staan met hun onderrand op y; punten/rechthoeken met hun onderkant. */
  const voet = o => o.gid ? { x: o.x + (o.width || 0) / 2, y: o.y } : { x: o.x + (o.width || 0) / 2, y: o.y + (o.height || 0) };
  const PW = 12, PH = 32, G = 0.34, F = CFG.figuren;
  /* EPS: een rand telt als 'geraakt' zodra je er een fractie in zit. Overal dezelfde regel
     (vroeger pas na een hele pixel: daardoor stond een figuur maar 1 op de 3 beelden 'op de grond'). */
  const EPS = 0.001, LH = MH * T;
  const rijVan = y => Math.floor(y / T), rijOnder = y => Math.floor((y - EPS) / T);   // onderrand y: rij waarin de laatste pixel valt
  const START = OBJ.find(o => o.type === 'start') || { x: 48, y: LH - 3 * T };
  const START_V = voet(START);
  const EINDE = OBJ.find(o => o.type === 'einde');
  const VLAGGEN = OBJ.filter(o => o.type === 'checkpoint').map(o => voet(o)).sort((a, b) => a.x - b.x);
  /* bovenkant van de eerste vaste grond/plank onder (x, vanaf y) */
  const grondY = (x, vanaf) => { const tx = Math.floor(x / T); for (let ty = Math.max(0, rijVan(vanaf || 0)); ty < MH; ty++) if (vast(tx, ty) || plank(tx, ty)) return ty * T; return LH; };
  const BLOKSOORT = OBJ.filter(o => o.type === 'duwblok' && CFG.duwblokken && CFG.duwblokken[o.name]);
  /* te hoge heggen (object 'snoeiheg' om de heg-tegels heen): met de heggenzaag worden ze 'laag' tegels hoog */
  const SNOEIHEGGEN = OBJ.filter(o => o.type === 'snoeiheg').map(o => ({
    x0: Math.round(o.x / T), x1: Math.round((o.x + o.width) / T) - 1, y0: Math.round(o.y / T), y1: Math.round((o.y + o.height) / T) - 1,
    laag: prop(o, 'laag', 2), gesnoeid: false }));
  /* Snoeien verandert de tegels zelf. Daarom bewaren we de heg zoals hij in het level staat
     en zetten hem bij elk nieuw spel (R, of opnieuw na de capsule) weer terug. */
  const HEG_ORIGINEEL = SNOEIHEGGEN.map(h => {
    const cellen = [];
    for (let y = h.y0; y <= h.y1; y++) for (let x = h.x0; x <= h.x1; x++) { const i = y * MW + x; cellen.push({ i, soort: SOORT[i], lagen: TEKENLAGEN.map(l => l.data[i]) }); }
    return cellen;
  });
  function herstelHeggen() {
    SNOEIHEGGEN.forEach((h, n) => {
      if (!h.gesnoeid) return;
      HEG_ORIGINEEL[n].forEach(c => { SOORT[c.i] = c.soort; TEKENLAGEN.forEach((l, k) => { l.data[c.i] = c.lagen[k]; }); });
      h.gesnoeid = false;
    });
  }
  const HINTS = OBJ.filter(o => o.type === 'hint' && CFG.hints && CFG.hints[o.name]).map(o => ({ ...voet(o), tekst: CFG.hints[o.name] }));

  /* ---- geluid ---- */
  const VOL = { ...CFG.volumeStart };
  try { Object.assign(VOL, JSON.parse(localStorage.getItem('opaoma_volume') || '{}')); } catch (e) {}
  if (typeof VOL.hints !== 'boolean') VOL.hints = !!CFG.hintsStart;   // hints aan/uit (menu), bewaard met de volumes
  const bewaarVolume = () => { try { localStorage.setItem('opaoma_volume', JSON.stringify(VOL)); } catch (e) {} };
  const v = p => Math.pow(p / 100, 1.6);
  let muziek = null, stem = null;
  function speel(naam, soort) {
    if (!geluidAanwezig[naam]) return null;
    const vol = soort === 'stem' ? v(VOL.stem) : v(VOL.geluid);
    if (vol <= 0) return null;
    try { return play(naam, { volume: vol }); } catch (e) { return null; }
  }
  /* Muziekstukken uit config.js; de keuze (VOL.stuk) wordt samen met de volumes bewaard. */
  const STUKKEN = (CFG.muziekstukken || [{ naam: 'MUZIEK', geluid: 'muziek' }]).filter(s => geluidAanwezig[s.geluid]);
  if (!(VOL.stuk >= 0 && VOL.stuk < STUKKEN.length)) VOL.stuk = 0;
  function startMuziek() {
    if (muziek || !STUKKEN.length) return;
    try { muziek = play(STUKKEN[VOL.stuk].geluid, { loop: true, volume: v(VOL.muziek) }); } catch (e) {}
  }
  function wisselMuziek(richting) {
    if (STUKKEN.length < 2) return;
    VOL.stuk = (VOL.stuk + richting + STUKKEN.length) % STUKKEN.length; bewaarVolume();
    if (muziek) { try { muziek.stop(); } catch (e) {} muziek = null; startMuziek(); }
  }
  function zetMuziekVolume() { if (muziek) muziek.volume = v(VOL.muziek); }
  function stilStem() { if (stem) { try { stem.stop(); } catch (e) {} stem = null; } }

  /* ---- status ---- */
  let S, tijd = 0;   // S = spelstatus van het huidige spel; tijd telt beelden (voor knipperen)
  let wereld = null;  // ouder-object van alles wat in de spelwereld staat (pauzeert bij pop-ups)
  function nieuwSpel() {
    herstelHeggen();   // gesnoeide heg uit een vorig spel weer hoog
    const ko = OBJ.find(o => o.name === 'koffiemachine'), me = OBJ.find(o => o.name === 'meeuw');
    S = {
      t: 0, wie: 'Opa', sterren: CFG.sterren, bonus: 0, punten: 0, krat: false, tas: {}, gezien: {}, boost: 0, flits: 0, cam: 0, uit: 0, klaar: false, demo: false,
      vlag: { x: START_V.x, y: START_V.y - PH },
      p: { x: START_V.x, y: START_V.y - PH, vx: 0, vy: 0, kant: 1, op: true, coy: 0, buf: 0, onkw: 0, door: 0, rit: null, afstand: 0, klim: false },
      camY: Math.max(0, LH - H), volg: null,
      gevonden: 0,
      spoor: [], deeltjes: [], popup: null,
      balk: new Array(CFG.snelbalkVakjes || 5).fill(null), keus: 0, keusT: -999,
      voorwerpen: OBJ.filter(o => o.type === 'voorwerp' && CFG.voorwerpen[o.name]).map(o => ({ id: o.name, x: o.x, y: o.y, weg: false })),
      vlaggenGehaald: {},
      // duwblokken (de kliko): eigen positie, valt en drijft, Opa kan hem schuiven
      blokken: BLOKSOORT.map(o => { const s = CFG.duwblokken[o.name], v = voet(o); return { naam: o.name, s, gid: o.gid, x: v.x - s.breedte / 2, y: v.y - s.hoogte, w: s.breedte, h: s.hoogte, vy: 0, duwT: 0 }; }),
      // bewegende platforms (bootje, vlot): gaan heen en weer tussen beginpunt en beginpunt + (dx, dy)
      platforms: PLATSOORT.map(o => {
        const s = CFG.platforms[o.name], v = voet(o);
        return { gid: o.gid, s, x0: v.x - s.breedte / 2, y0: v.y - s.boven, dx: prop(o, 'dx', 0), dy: prop(o, 'dy', 0), tijd: prop(o, 'tijd', 6), x: v.x - s.breedte / 2, y: v.y - s.boven, w: s.breedte, vx: 0, vy: 0 };
      }),
      melding: null, meldingGehad: {}, tegenBlok: 0, tegenMuur: 0, duwt: false,
      koffie: ko ? { x: ko.x, y: ko.y - 35, w: 28, h: 35, van: prop(ko, 'van', ko.x - 80), tot: prop(ko, 'tot', ko.x + 80), r: -1, zin: -1, slaapt: false } : null,
      meeuw: me ? { mx: (prop(me, 'van', me.x - 160) + prop(me, 'tot', me.x + 160)) / 2, br: (prop(me, 'tot', me.x + 160) - prop(me, 'van', me.x - 160)) / 2, y: me.y, x: me.x, yy: me.y, kant: 1, stil: 0 } : null
    };
    S.cam = Math.max(0, Math.min(WORLD - W, S.p.x - W / 2));
    S.camY = Math.max(0, Math.min(LH - H, S.p.y + PH - H + 40));
  }
  const PLATSOORT = OBJ.filter(o => o.type === 'platform' && o.gid && CFG.platforms && CFG.platforms[o.name]);
  /* hoeveel herinneringen liggen er in dit level? (voorwerpen in de tas, geen powerup en niet bruikbaar,
     tenzij 'herinnering: true', zoals de heggenzaag die je ook kunt gebruiken) */
  const isHerinnering = id => { const i = CFG.voorwerpen[id]; return i && !i.powerup && (i.herinnering || !i.bruikbaar) && CFG.tas.includes(id); };
  const HERINNERINGEN = OBJ.filter(o => o.type === 'voorwerp' && isHerinnering(o.name)).length;
  nieuwSpel();
  /* Mogen vijanden bewegen en botsen? Niet op het titelscherm, niet op het eindscherm en niet met een pop-up open. */
  const leeft = () => !S.demo && !S.klaar && !S.popup;

  function vonk(x, y, kleur, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = .6 + Math.random() * 1.6; S.deeltjes.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - .8, t: 24 + Math.random() * 14, k: kleur }); } }
  function wissel() {
    if (S.klaar) return; S.wie = S.wie === 'Opa' ? 'Oma' : 'Opa'; S.flits = 60; speel('wissel'); vonk(S.p.x + 6, S.p.y + 10, '#ffffff', 10);
  }
  /* Geraakt (vijand of water), zie 'sterren' in config.js.
     Water: altijd terug naar de laatste vlag en een ster kwijt (als je er nog een hebt).
     Vijand: een ster kwijt en teruggestoten; had je geen sterren meer, dan terug naar de laatste vlag. */
  function naarVlag(p) { p.x = S.vlag.x; p.y = S.vlag.y; p.vx = p.vy = 0; p.onkw = 90; p.klim = false; S.spoor = []; }
  function au(water) {
    const p = S.p;
    if (!water && p.onkw > 0) return;
    const hadSter = S.sterren > 0;
    if (hadSter) { S.sterren--; zweefTekst('-1', p.x + 6, p.y - 8, '#ffd23f'); }
    if (water) { speel('plons'); vonk(p.x + 6, WATER - 8, '#d9fbfe', 14); naarVlag(p); return; }
    speel('au'); vonk(p.x + 6, p.y + 10, '#ffd23f', 8);
    if (!hadSter) naarVlag(p);
    else { p.onkw = 90; p.vy = -3.6; p.vx = -p.kant * 2.6; }
  }

  /* ---- hulpjes voor botsen, platforms en duwblokken ----
     Eén regel voor alle randen: iets raakt zodra het er een fractie (EPS) in zit. */
  const raakt = (x, y, w, h, q) => x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + h > q.y;
  const kolommen = (x, w) => [Math.floor(x / T), Math.floor((x + w - EPS) / T)];
  /* zit er iets massiefs in deze rechthoek (tegels of duwblokken, behalve 'zelf')? */
  function botsVak(x, y, w, h, zelf) {
    const [x0, x1] = kolommen(x, w), y0 = rijVan(y), y1 = rijOnder(y + h);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (vast(tx, ty)) return true;
    return S.blokken.some(q => q !== zelf && raakt(x, y, w, h, q));
  }
  /* bovenkant van de hoogste steun (tegel, plank, duwblok, platform) tussen onderrand y en y + marge, of null */
  function steunOnder(x, w, y, marge, zelf) {
    let beste = null; const neem = s => { beste = beste === null ? s : Math.min(beste, s); };
    const [x0, x1] = kolommen(x, w);
    for (let ty = rijVan(y - EPS); ty <= rijVan(y + marge); ty++) for (let tx = x0; tx <= x1; tx++)
      if ((vast(tx, ty) || plank(tx, ty)) && ty * T >= y - EPS && ty * T <= y + marge) neem(ty * T);
    for (const q of S.blokken) if (q !== zelf && x < q.x + q.w && x + w > q.x && q.y >= y - EPS && q.y <= y + marge) neem(q.y);
    for (const q of S.platforms) if (x < q.x + q.w && x + w > q.x && q.y >= y - 2 && q.y <= y + marge) neem(q.y);
    return beste;
  }
  /* staat de speler op iets waar je doorheen naar beneden kunt (plank-tegel of bewegend platform)? */
  function staatOpPlank(p) {
    if (p.rit) return true;
    const ty = rijVan(p.y + PH), [x0, x1] = kolommen(p.x, PW);
    let ja = false; for (let x = x0; x <= x1; x++) { if (vast(x, ty)) return false; if (plank(x, ty)) ja = true; } return ja;
  }
  /* hoeveel pixels hoog is de muur vlak voor de speler, gerekend vanaf de voeten (0 = geen muur)? */
  function muurHoogte(p, richting) {
    const kol = Math.floor((richting > 0 ? p.x + PW + 0.5 : p.x - 0.5) / T);   // de tegelkolom direct naast de speler
    let ty = rijOnder(p.y + PH); if (!vast(kol, ty)) return 0;
    while (ty > 0 && vast(kol, ty - 1)) ty--;
    return p.y + PH - ty * T;
  }
  /* duwblok direct naast de speler in de looprichting */
  function blokNaast(p, richting) {
    return S.blokken.find(q => p.y + PH > q.y + 1 && p.y < q.y + q.h &&
      (richting > 0 ? Math.abs(p.x + PW - q.x) < 1.5 : Math.abs(p.x - (q.x + q.w)) < 1.5));
  }
  /* kan het blok dx opschuiven zonder in een muur of ander blok te komen (en staat het stil op iets)? */
  function blokVrij(q, dx) { return q.vy === 0 && !botsVak(q.x + dx, q.y, q.w, q.h, q); }
  /* zwaartekracht voor een duwblok; in het water blijft hij drijven (en is hij een opstapje) */
  function valBlok(q) {
    q.vy = Math.min(q.vy + G, 7);
    const s = steunOnder(q.x, q.w, q.y + q.h, q.vy, q);
    if (s !== null) { q.y = s - q.h; q.vy = 0; } else q.y += q.vy;
    const drijf = WATER + 6;
    if (q.y + q.h > drijf) { q.y = drijf - q.h; q.vy = 0; q.drijft = true; }
  }
  /* korte melding bovenin het scherm (tekst uit config.hints), niet te vaak dezelfde. {N} wordt ingevuld. */
  function toonHint(sleutel, invul) {
    let tekst = CFG.hints && CFG.hints[sleutel]; if (!tekst) return;
    if (!VOL.hints && !(CFG.altijdMelden || []).includes(sleutel)) return;   // hints uit in het menu
    if (S.meldingGehad[sleutel] && S.t - S.meldingGehad[sleutel] < 600) return;
    for (const [k, w] of Object.entries(invul || {})) tekst = tekst.replace('{' + k + '}', w);
    S.meldingGehad[sleutel] = S.t; S.melding = { tekst, t: 240 };
  }

  /* ---- invoer (wordt per vaste stap gelezen) ---- */
  let springDruk = false;
  const knopVast = n => { try { return isButtonDown(n) || !!AANRAAK.vast[n]; } catch (e) { return !!AANRAAK.vast[n]; } };   // toets, controller of knop op het scherm
  const stokX = () => { try { const s = getGamepadStick('left'); return s ? s.x : 0; } catch (e) { return 0; } };   // stick kan geen KAPLAY-button zijn
  const links = () => knopVast('links') || stokX() < -0.4;
  const rechts = () => knopVast('rechts') || stokX() > 0.4;
  const springVast = () => knopVast('springen');

  /* ---- klimmen op een ladder ----
     Op de ladder: geen zwaartekracht, omhoog (pijl omhoog/W of de springknop) klimt, omlaag zakt.
     Erop kom je als je de ladder raakt en: ertegen loopt (tegen de wand), erlangs valt zonder links/rechts,
     omhoog drukt, of bovenaan op de rand staat en omlaag drukt. Wie met vaart (links/rechts ingedrukt)
     langs springt, blijft er niet aan hangen. Opzij van de wand af = loslaten. Bovenaan stap je op de kade.
     Geeft true terug als de speler (nu) op de ladder is; dan slaat stap() het gewone lopen en vallen over. */
  const KLIM = CFG.klimSnelheid || 1.2;
  const ladderBij = (x, y) => { const kx = Math.floor(x / T), ky = Math.floor(y / T); return kx >= 0 && kx < MW && ky >= 0 && ky < MH && LADDER[ky * MW + kx] === 1; };
  function klimmen(p, tx) {
    const cx = p.x + PW / 2, midden = p.y + PH / 2, omhoog = knopVast('omhoog') || knopVast('springen'), omlaag = knopVast('omlaag');
    if (!p.klim) {
      const aan = ladderBij(cx, midden);
      const tegenWand = tx && vast(Math.floor((tx < 0 ? p.x - 1 : p.x + PW) / T), rijVan(midden));
      if ((aan && (omhoog || tegenWand || (p.vy > 0 && !tx && !p.op))) || (omlaag && p.op && ladderBij(cx, p.y + PH + 2))) p.klim = true;
      else return false;
    }
    const kol = Math.floor(cx / T);
    if (tx && !vast(kol + tx, rijVan(midden))) { p.klim = false; p.vx = tx * 1.6; p.vy = 0; return false; }   // opzij: loslaten
    p.x = kol * T + (T - PW) / 2; p.vx = 0; p.vy = 0; p.rit = null; p.op = false; p.coy = 0; p.buf = 0; springDruk = false;
    p.y += omhoog ? -KLIM : omlaag ? KLIM : 0;
    if (!ladderBij(p.x + PW / 2, p.y + PH - 1)) {   // boven de ladder uit: op de kade stappen (half over de rand)
      const top = Math.floor((p.y + PH - 1) / T) + 1, kant = vast(kol - 1, top) ? -1 : vast(kol + 1, top) ? 1 : 0;
      p.y = top * T - PH; if (kant) { p.x = kant < 0 ? kol * T - PW / 2 : (kol + 1) * T - PW / 2; p.kant = kant; }
      p.klim = false; p.op = true; p.coy = 6;
    }
    if (p.y + PH > WATER - 3) p.y = WATER - 3 - PH;   // niet het water in klimmen
    return true;
  }

  /* ---- één vaste stap ----
     Waarom eigen fysica en niet KAPLAY body() + setGravity()? (onderzocht, stap 7)
     - body() rekent in KAPLAY 3001 met een vaste stap van 50 per seconde; dat is niet
       in te stellen. Coyote time en sprongbuffer van "6 beelden" en alle sprong- en
       zwaartekrachtgetallen zouden dan anders aanvoelen.
     - Coyote time, sprongbuffer en variabele spronghoogte zitten niet in body();
       die zouden we er toch zelf omheen moeten schrijven.
     - Voor body() moet elke tegel uit 'Botsing' een los statisch object worden; op de
       naden tussen losse blokken kunnen figuren blijven haken.
     - Versnellen/afremmen en de stamp-sprongen zouden we toch met de hand op vel zetten.
     Conclusie: de fysica hieronder blijft; KAPLAY doet de botsing met voorwerpen en vijanden. */
  function stap() {
    if (S.popup) return;
    S.t++; const p = S.p; if (S.boost > 0) S.boost--; if (S.flits > 0) S.flits--;
    S.deeltjes.forEach(q => { q.x += q.vx; q.y += q.vy; q.vy += .05; q.t--; }); S.deeltjes = S.deeltjes.filter(q => q.t > 0);
    if (S.klaar) { if (S.t % 6 === 0) vonk(S.cam + Math.random() * W, S.camY + 10 + Math.random() * 80, ['#ffd23f', '#ff3b5c', '#5cbcff', '#ffffff'][S.t % 4], 6); return; }

    // bewegende platforms (vloeiend heen en weer); wie erop staat, gaat mee
    S.platforms.forEach(q => {
      const f = 0.5 - 0.5 * Math.cos(2 * Math.PI * S.t / 60 / q.tijd), nx = q.x0 + q.dx * f, ny = q.y0 + q.dy * f;
      q.vx = nx - q.x; q.vy = ny - q.y; q.x = nx; q.y = ny;
    });
    if (p.rit) p.y = p.rit.y - PH;

    const tx = (rechts() ? 1 : 0) - (links() ? 1 : 0), vast2 = springVast();
    if (!klimmen(p, tx)) {   // op een ladder: klimmen in plaats van lopen/springen/vallen
    const acc = p.op ? .3 : .2; p.vx += Math.max(-acc, Math.min(acc, tx * (S.boost > 0 ? 2.3 : 1.9) - p.vx)); if (tx) p.kant = tx;
    if (springDruk) { p.buf = 6; springDruk = false; } else if (p.buf > 0) p.buf--;
    if (p.op) p.coy = 6; else if (p.coy > 0) p.coy--;
    if (p.door > 0) p.door--;
    // OMLAAG + SPRINGEN op een steiger of platform: er doorheen naar beneden
    if (p.buf > 0 && p.coy > 0 && knopVast('omlaag') && staatOpPlank(p)) { p.door = 10; p.buf = 0; p.coy = 0; p.op = false; p.rit = null; p.y += 1; }
    if (p.buf > 0 && p.coy > 0) { p.vy = -F[S.wie].sprong * (S.boost > 0 ? 1.12 : 1); p.op = false; p.coy = 0; p.buf = 0; p.rit = null; speel('sprong'); }
    if (!vast2 && p.vy < -2.4) p.vy = -2.4;
    p.vy = Math.min(p.vy + G, 7);
    // duwen: tegen een duwblok aan lopen
    S.duwt = false;
    const b = tx ? blokNaast(p, tx) : null;
    if (b) {
      if (F[S.wie].duwen && p.op && blokVrij(b, tx * b.s.snelheid)) {
        b.x += tx * b.s.snelheid; p.vx = tx * b.s.snelheid; S.duwt = true; b.duwT++;
        if (b.duwT % 14 === 1) speel('duwen');
      } else {
        p.vx = 0;
        if (!F[S.wie].duwen && ++S.tegenBlok === 30) toonHint('te_zwaar');
      }
    } else S.tegenBlok = 0;
    // horizontaal: eigen snelheid + meevaren met een platform; daarna uit muren en blokken duwen
    const xVoor = p.x, dxTot = p.vx + (p.rit ? p.rit.vx : 0);
    p.x += dxTot;
    { const y0 = rijVan(p.y), y1 = rijOnder(p.y + PH);
      if (dxTot > 0) { const kol = Math.floor((p.x + PW - EPS) / T); for (let ty = y0; ty <= y1; ty++) if (vast(kol, ty)) { p.x = kol * T - PW; p.vx = 0; break; } }
      else if (dxTot < 0) { const kol = Math.floor(p.x / T); for (let ty = y0; ty <= y1; ty++) if (vast(kol, ty)) { p.x = (kol + 1) * T; p.vx = 0; break; } } }
    for (const q of S.blokken) if (raakt(p.x, p.y, PW, PH, q)) { if (xVoor + PW / 2 < q.x + q.w / 2) p.x = q.x - PW; else p.x = q.x + q.w; p.vx = 0; }
    if (p.op) p.afstand += Math.abs(p.x - xVoor);
    // te hoge muur? (na een tijdje ertegenaan lopen, als de muur hoger is dan dit figuur kan springen)
    if (tx && p.coy > 0 && muurHoogte(p, tx) > 0) {
      if (++S.tegenMuur === 50 && muurHoogte(p, tx) > F[S.wie].sprong ** 2 / (2 * G)) { if (!bijHeg(p)) toonHint('te_hoog'); }   // bij een snoeibare heg bewust geen hint
    } else if (!tx) S.tegenMuur = 0;
    // verticaal: massieve tegels, planken en platforms (alleen van boven), duwblokken
    const vorigOnder = p.y + PH;
    p.rit = null; p.y += p.vy; p.op = false;
    if (p.vy >= 0) {
      const [x0, x1] = kolommen(p.x, PW), ty = rijOnder(p.y + PH);
      for (let x = x0; x <= x1; x++) if (vast(x, ty) || (plank(x, ty) && !p.door && vorigOnder <= ty * T + EPS)) { p.y = ty * T - PH; p.vy = 0; p.op = true; break; }
      for (const q of S.blokken) if (raakt(p.x, p.y, PW, PH, q) && vorigOnder <= q.y + EPS) { p.y = q.y - PH; p.vy = 0; p.op = true; }
      if (!p.door) for (const q of S.platforms) if (p.x < q.x + q.w && p.x + PW > q.x && vorigOnder <= q.y - q.vy + EPS + 1 && p.y + PH >= q.y) { p.y = q.y - PH; p.vy = 0; p.op = true; p.rit = q; }
    } else {
      const [x0, x1] = kolommen(p.x, PW), ty = rijVan(p.y);
      for (let x = x0; x <= x1; x++) if (vast(x, ty)) { p.y = (ty + 1) * T; p.vy = 0; break; }
      for (const q of S.blokken) if (raakt(p.x, p.y, PW, PH, q)) { p.y = q.y + q.h; p.vy = 0; }
    }
    }
    if (p.y + PH > WATER) au(true);
    if (p.onkw > 0) p.onkw--;
    // duwblokken vallen (en drijven in het water)
    S.blokken.forEach(valBlok);
    if (S.melding && --S.melding.t <= 0) S.melding = null;

    // vlaggen: haal je door erlangs te lopen op (ongeveer) dezelfde hoogte
    VLAGGEN.forEach(f => {
      if (S.vlaggenGehaald[f.x] || !p.op || p.x < f.x || Math.abs(p.y + PH - f.y) > 48) return;
      S.vlaggenGehaald[f.x] = true; S.vlag = { x: f.x + 14, y: grondY(f.x + 14, f.y - 40) - PH }; speel('vlag'); vonk(f.x, f.y - 20, '#ffd23f', 10);
    });
    // (voorwerpen, koffiemachine en meeuw: zie hun objecten in deel 5, met onCollide)
    // einde: bij de tijdcapsule, die pas opengaat als alle herinneringen gevonden zijn
    if (EINDE && p.op) {
      const e = voet(EINDE);
      if (Math.abs(p.x + PW / 2 - e.x) < 14 && Math.abs(p.y + PH - e.y) < 20) {
        if (S.gevonden >= HERINNERINGEN) {
          S.klaar = true; stilStem(); speel('gewonnen');
          S.bonus = S.sterren * CFG.sterBonus; S.punten += S.bonus;   // bonus voor elke ster die je nog hebt
        }
        else toonHint('capsule_dicht', { N: HERINNERINGEN - S.gevonden });
      }
    }
    // volger: loopt het spoor van de speler na, maar staat altijd ergens op en nooit in een muur
    const beweegt = Math.abs(p.vx) > .3; S.spoor.push({ x: p.x, y: p.y, kant: p.kant, op: p.op, beweegt }); if (S.spoor.length > 40) S.spoor.shift();
    S.uit += ((beweegt ? 0 : -p.kant * 18) - S.uit) * .08;
    volgerStap();
    // camera: horizontaal vooruitkijken, verticaal met een dode zone (op hele pixels via camX/camY)
    const doel = Math.max(0, Math.min(WORLD - W, p.x + PW / 2 - W / 2 + p.kant * 24));
    S.cam += (doel - S.cam) * .1;
    // In de lucht: dode zone (camera springt niet mee). Staat de speler ergens op, dan kijkt de camera
    // zo laag mogelijk, met het hoofd van de speler minstens 80 px onder de bovenrand. Zo zie je vanaf
    // het havenhoofd of de planken wat er onder je is (water, bootje).
    let doelY = S.camY, snel = .15;
    if (p.op) { doelY = p.y - 80; snel = .06; }
    else if (p.y < S.camY + 70) doelY = p.y - 70; else if (p.y + PH > S.camY + H - 50) doelY = p.y + PH - (H - 50);
    doelY = Math.max(0, Math.min(LH - H, doelY));
    S.camY += (doelY - S.camY) * snel;
  }
  /* waar staat de volger? Op het spoor van ~15 stappen terug, iets achter de speler als die stilstaat.
     Past dat niet (muur) of is er geen steun (bijv. naast de smalle kliko), dan schuift hij naar het spoor zelf. */
  function volgerStap() {
    const p = S.p, sp = S.spoor[Math.max(0, S.spoor.length - 15)] || { x: p.x, y: p.y, kant: p.kant, op: p.op, beweegt: false };
    let vx = sp.x + S.uit, vy = sp.y;
    if (botsVak(vx, vy, PW, PH)) vx = sp.x;
    if (sp.op) {
      let s = steunOnder(vx, PW, vy + PH, 6);
      if (s === null && vx !== sp.x) { vx = sp.x; s = steunOnder(vx, PW, vy + PH, 6); }
      if (s !== null) vy = s - PH;
    }
    if (!S.volg || Math.abs(S.volg.x - vx) > 80 || Math.abs(S.volg.y - vy) > 80) S.volg = { x: vx, y: vy, afstand: 0 };
    const oud = S.volg.x;
    S.volg.x += (vx - S.volg.x) * .3; S.volg.y += (vy - S.volg.y) * .4;
    S.volg.afstand += Math.abs(S.volg.x - oud);
    S.volg.kant = sp.kant; S.volg.op = sp.op; S.volg.beweegt = Math.abs(S.volg.x - oud) > .3;
  }

  /* ============================ 5. OBJECTEN ============================ */
  const camX = () => Math.floor(S.cam), camY = () => Math.floor(S.camY);
  /* KAPLAY-camera op hele pixels: camPos is het midden van het scherm. */
  function camera() { setCamPos(vec2(camX() + W / 2, camY() + H / 2)); }
  /* geanimeerde tegel (in Tiled: Tile Animation Editor): welk vakje is nu aan de beurt? */
  function animVak(t) {
    if (!t.anim) return t.vak;
    const tot = t.anim.reduce((a, f) => a + f.duration, 0); let ms = (S.t * 1000 / 60) % tot;
    for (const f of t.anim) { if (ms < f.duration) return f.tileid; ms -= f.duration; }
    return t.vak;
  }
  const breedte = naam => { const s = getSprite(naam); return s && s.data ? s.data.width : W; };

  /* ---- de wereld: alle lagen uit het levelbestand, in de volgorde van het bestand ----
     - afbeeldingslaag: achtergrond met parallax x/y, herhalen en eventueel 'drift' (px per seconde)
     - objectlaag met parallax (bijv. 'Verte' met windmolens): losse plaatjes in de verte
     - tegellaag: Achter/Grond (achter de figuren) of Voorgrond (ervoor)
     - objectlaag 'Objecten': het spel zelf (voorwerpen, vijanden, versiering, enz.) */
  function bouwWereld() {
    if (level.backgroundcolor) {   // lucht boven de luchtafbeelding (Tiled: #rrggbb of #aarrggbb)
      const kleur = '#' + level.backgroundcolor.replace('#', '').slice(-6);
      add([fixed(), z(0), { draw() { blok(0, 0, W, H, kleur); } }]);
    }
    level.layers.forEach((l, i) => {
      if (l.visible === false) return;
      const px = l.parallaxx ?? 1, py = l.parallaxy ?? 1, diepte = 1 + i * 0.01;
      if (l.type === 'imagelayer' && l.image) {
        const naam = 'beeld_' + l.id, drift = prop(l, 'drift', 0);
        add([fixed(), z(diepte), opacity(l.opacity ?? 1), {
          draw() {
            const bw = breedte(naam), y = Math.round((l.offsety || 0) - camY() * py);
            const x0 = Math.round((l.offsetx || 0) - camX() * px - (drift ? Math.floor(S.t * drift / 60) : 0));
            if (!l.repeatx) { if (x0 < W && x0 + bw > 0) plaatje(naam, 0, x0, y); return; }
            for (let x = ((x0 % bw) + bw) % bw - bw; x < W; x += bw) plaatje(naam, 0, x, y);
          }
        }]);
      } else if (l.type === 'objectgroup' && (px !== 1 || py !== 1)) {
        add([fixed(), z(diepte), {
          draw() {
            (l.objects || []).forEach(o => {
              const t = o.gid && tegelVan(o.gid); if (!t) return;
              const x = Math.round(o.x - camX() * px), y = Math.round(o.y - t.th - camY() * py);
              if (x > -t.tw && x < W) plaatje(t.sprite, animVak(t), x, y, o.gid & SPIEGEL ? { flipX: true } : undefined);
            });
          }
        }]);
      }
    });

    // alles hieronder staat in wereldcoördinaten (de camera schuift eroverheen)
    wereld = add([pos(0, 0), z(10), 'wereld']);
    for (let x = 0; x < WORLD + 64; x += 64) wereld.add([sprite('water', { anim: 'golf' }), pos(x, WATER - 12), z(1)]);
    // tegellagen: alleen de tegels die in beeld zijn; 'Voorgrond' komt vóór de figuren
    TEKENLAGEN.forEach((l, i) => wereld.add([pos(0, 0), z(l.name === 'Voorgrond' ? 13 : 3 + i * 0.01), {
      draw() {
        const tx0 = Math.max(0, Math.floor(camX() / T)), tx1 = Math.min(MW - 1, Math.floor((camX() + W) / T));
        const ty0 = Math.max(0, Math.floor(camY() / T)), ty1 = Math.min(MH - 1, Math.floor((camY() + H) / T));
        for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
          const g = l.data[ty * MW + tx]; if (!g) continue;
          const t = tegelVan(g); if (t) plaatje(t.sprite, animVak(t), tx * T, ty * T, g & SPIEGEL ? { flipX: true } : undefined);
        }
      }
    }]));
    // versiering en hint-paaltjes: objecten met een plaatje (niet de duwblokken en platforms, die bewegen)
    OBJ.filter(o => o.gid && o.type !== 'duwblok' && o.type !== 'platform').forEach(o => {
      const t = tegelVan(o.gid); if (!t) return;
      const obj = wereld.add([sprite(t.sprite, { frame: t.vak, flipX: !!(o.gid & SPIEGEL) }), pos(Math.round(o.x), Math.round(o.y - t.th)), z(prop(o, 'voor', false) ? 13 : 2.5)]);
      if (t.anim) obj.onUpdate(() => { obj.frame = animVak(t); });
      if (o.type === 'hint') obj.onUpdate(() => { obj.hidden = !VOL.hints; });   // hint-paaltje weg als de hints uit staan
    });
    maakBlokken();
    maakPlatforms();
    maakHints();
    S.voorwerpen.forEach((it, i) => { if (!it.weg) maakVoorwerp(it, i); });
    const speler = maakFiguren();
    maakKoffie(speler);
    maakMeeuw(speler);
    speler.onCollide('voorwerp', pakOp);
    wereld.add([z(11), { draw() { S.deeltjes.forEach(q => blok(q.x, q.y, 1, 1, q.k)); } }]);   // vonkjes
    camera();
  }

  /* ---- duwblokken (kliko): plaatje uit het object zelf; het duwbeeld is het vakje direct erna ---- */
  function maakBlokken() {
    S.blokken.forEach(q => {
      const t = tegelVan(q.gid); if (!t) return;
      const obj = wereld.add([sprite(t.sprite, { frame: t.vak }), pos(), z(6)]);
      obj.onUpdate(() => {
        const dobber = q.drijft ? Math.round(Math.sin(S.t / 20)) : 0;
        obj.pos = vec2(Math.round(q.x + q.w / 2 - t.tw / 2), Math.round(q.y + q.h - t.th) + dobber);
        obj.frame = S.duwt && blokNaast(S.p, S.p.kant) === q && (S.t >> 3) % 2 ? t.vak + 1 : t.vak;
      });
    });
  }
  /* ---- bewegende platforms (bootje, vlot): het plaatje staat midden-onder, bovenkant = waar je op staat ---- */
  function maakPlatforms() {
    S.platforms.forEach(q => {
      const t = tegelVan(q.gid); if (!t) return;
      const obj = wereld.add([sprite(t.sprite, { frame: t.vak }), pos(), z(5)]);
      obj.onUpdate(() => { obj.pos = vec2(Math.round(q.x + q.w / 2 - t.tw / 2), Math.round(q.y + q.s.boven - t.th)); });
    });
  }
  /* ---- hint-paaltjes: tekstballon in bitmaptekst als je dichtbij staat ---- */
  function maakHints() {
    wereld.add([z(14), {
      draw() {
        if (S.demo || S.klaar || !VOL.hints) return;
        const p = S.p, mx = p.x + PW / 2;
        HINTS.forEach(h => {
          if (Math.abs(mx - h.x) > 40 || Math.abs(p.y + PH - h.y) > 70) return;
          const regels = afbreken(h.tekst, 150, 1), bw = Math.max(...regels.map(r => tekstBreedte(r))) + 10, bh = regels.length * 10 + 6;
          const cam = camX(), bx = Math.max(cam + 2, Math.min(cam + W - bw - 2, Math.round(h.x - bw / 2))), by = h.y - 42 - bh;
          blok(bx - 1, by - 1, bw + 2, bh + 2, OUT); blok(bx, by, bw, bh, '#fff8e0');
          blok(h.x - 2, by + bh + 1, 5, 2, OUT); blok(h.x - 1, by + bh, 3, 2, '#fff8e0');
          regels.forEach((r, i) => tekst(r, bx + 5, by + 4 + i * 10, OUT, 1, false));
        });
      }
    }]);
  }

  /* ---- voorwerpen ---- */
  function maakVoorwerp(it, i) {
    const info = CFG.voorwerpen[it.id];
    wereld.add([
      sprite('voorwerpen', { frame: info.vakje }), pos(it.x - 16, it.y - 16), opacity(1),
      area({ shape: new Rect(vec2(8, 7), 16, 18) }), z(4), 'voorwerp',
      {
        it, plop: -1,
        update() {
          if (this.plop < 0) { this.pos.y = Math.round(it.y - 16 + Math.sin((S.t + i * 17) / 16) * 2); return; }
          // opgepakt: snel omhoog en vervagen, daarna weg
          this.plop += dt(); const f = Math.min(1, this.plop / 0.4);
          this.pos.y = Math.round(it.y - 16 - 18 * (1 - (1 - f) * (1 - f)));
          this.opacity = 1 - f * f;
          if (f >= 1) destroy(this);
        }
      }
    ]);
  }
  /* Oppakken: punten, tas en snelbalk bijwerken; geen pop-up (bekijken kan in de tas met I). */
  function pakOp(obj) {
    const it = obj.it; if (it.weg || obj.plop >= 0 || !leeft()) return;
    const info = CFG.voorwerpen[it.id];
    if (!S.krat && !info.krat) return;   // zonder de blauwe krat kun je nog niets verzamelen
    it.weg = true; S.punten += info.punten;
    if (info.krat) {   // de blauwe krat: één keer het uitleg-kader, daarna kun je verzamelen en bekijken
      S.krat = true; S.melding = null; speel('oppakken'); vonk(it.x, it.y, '#6cb4ee', 14); obj.plop = 0;
      S.popup = { soort: 'vondst', id: it.id, t: 0 }; stilStem();
      return;
    }
    if (isHerinnering(it.id)) S.gevonden++;
    if (info.powerup) S.sterren = Math.min(CFG.sterren, S.sterren + 1); else S.tas[it.id] = (S.tas[it.id] || 0) + 1;
    if (info.bruikbaar && !S.balk.includes(it.id)) { const leeg = S.balk.indexOf(null); if (leeg >= 0) { S.balk[leeg] = it.id; if (!S.balk[S.keus]) { S.keus = leeg; } S.keusT = S.t; } }
    speel(info.powerup || info.bruikbaar ? 'powerup' : 'oppakken');
    S.gezien[it.id] = true; vonk(it.x, it.y, it.id === 'hart' ? '#ff3b5c' : '#ffd23f', 12);
    obj.plop = 0;
    if (info.punten) zweefTekst('+' + info.punten, it.x, it.y - 22, '#ffd23f');
    else if (info.powerup) zweefTekst('+1', it.x, it.y - 22, '#ffd23f');
  }
  /* Tekstje dat even omhoog zweeft (bijv. +50) en dan verdwijnt. */
  function zweefTekst(s, x, y, kleur) {
    let t = 0;
    wereld.add([pos(x, y), z(12), randTekst(s, { kleur, uitlijn: 'midden' }), {
      update() { t += dt(); this.pos.y = Math.round(y - Math.min(1, t / 0.8) * 14); if (t > 1) destroy(this); }
    }]);
  }

  /* ---- Opa en Oma: de speler en de volger ---- */
  /* plaatje kiezen: in de lucht springen/vallen, duwen, of lopen: elke F.stap pixels lopen het volgende loopbeeld */
  function zetFiguur(obj, wie, x, y, kant, op, beweegt, onkw, afstand, vy, duwt) {
    obj.pos = vec2(Math.round(x) + F.verschuiving[0], Math.round(y) + F.verschuiving[1]);
    obj.flipX = kant < 0;
    obj.hidden = onkw > 0 && ((onkw >> 2) & 1) === 1;   // knipperen na een tik
    const b = F[wie];
    obj.frame = !op ? (vy < 0 ? b.springen : (b.vallen ?? b.springen))
      : duwt && b.duw !== undefined ? b.duw
      : beweegt ? b.lopen[Math.floor((afstand || 0) / (F.stap || 16)) % b.lopen.length]
      : b.staan;
  }
  const schaduw = () => ({   // schaduwtje onder de voeten (voor het plaatje getekend)
    id: 'schaduw', draw() { blok(-F.verschuiving[0] - 1, -F.verschuiving[1] + PH - 1, 14, 2, '#000000', .25); }
  });
  function maakFiguren() {
    const volger = wereld.add([schaduw(), sprite('figuren'), pos(), z(7), 'volger']);
    volger.onUpdate(() => {
      const p = S.p, ander = S.wie === 'Opa' ? 'Oma' : 'Opa';
      const v = S.volg || { x: p.x - 18 * p.kant, y: p.y, kant: p.kant, op: true, beweegt: false, afstand: 0 };   // titelscherm: naast de speler
      zetFiguur(volger, ander, v.x, v.y, v.kant, v.op, v.beweegt, 0, v.afstand, 1, false);
    });
    const speler = wereld.add([
      schaduw(), sprite('figuren'), pos(), z(8), 'speler',
      area({ shape: new Rect(vec2(-F.verschuiving[0], -F.verschuiving[1]), PW, PH) })   // botsdoos 12x32
    ]);
    speler.onUpdate(() => { const p = S.p; zetFiguur(speler, S.wie, p.x, p.y, p.kant, p.op || p.coy > 4, Math.abs(p.vx) > .3, p.onkw, p.afstand, p.vy, S.duwt); });
    wereld.add([z(9), {   // geel pijltje boven wie je bestuurt
      draw() {
        const p = S.p, ax = Math.round(p.x) + 3, ay = Math.round(p.y) - 12 + Math.round(Math.sin(S.t * .12));
        blok(ax, ay, 7, 1, OUT); blok(ax + 1, ay, 5, 1, '#ffd23f'); blok(ax + 1, ay + 1, 5, 1, '#ffd23f'); blok(ax + 2, ay + 2, 3, 1, '#ffd23f'); blok(ax + 3, ay + 3, 1, 1, '#ffd23f');
      }
    }]);
    zetFiguur(speler, S.wie, S.p.x, S.p.y, S.p.kant, S.p.op, false, 0);
    return speler;
  }

  /* ---- koffiemachine: state 'rijden' (heen en weer, praten) en 'slapen' (na een stamp, 5 seconden) ---- */
  function maakKoffie(speler) {
    const k = S.koffie; if (!k) return;
    const obj = wereld.add([
      sprite('koffiemachine', { anim: 'rijden' }), pos(Math.round(k.x) - 1, k.y - 4), z(5),
      area({ shape: new Rect(vec2(3, 6), k.w - 4, k.h - 2) }), timer(), state('rijden', ['rijden', 'slapen']), 'koffie'
    ]);
    let wekker = null;
    const zetWekker = () => { if (wekker) wekker.cancel(); wekker = obj.wait(5, () => obj.enterState('rijden')); };
    obj.onStateEnter('slapen', () => { k.slaapt = true; obj.play('slapen'); stilStem(); zetWekker(); });
    obj.onStateEnter('rijden', () => { k.slaapt = false; obj.play('rijden'); });
    obj.onStateUpdate('rijden', () => {
      if (!leeft()) return;
      k.x += k.r * 36 * dt();   // 0,6 pixel per stap = 36 pixels per seconde
      if (k.x < k.van) { k.x = k.van; k.r = 1; } if (k.x + k.w > k.tot) { k.x = k.tot - k.w; k.r = -1; }
      const zin = Math.floor(S.t / 170) % CFG.koffieTeksten.length;
      if (zin !== k.zin) { k.zin = zin; if (Math.abs(k.x - S.p.x) < 260) { stilStem(); stem = speel(CFG.koffieTeksten[zin].geluid, 'stem'); } }
    });
    obj.onUpdate(() => { obj.pos = vec2(Math.round(k.x) - 1, k.y - 4); obj.flipX = k.r > 0; });
    if (k.slaapt) obj.enterState('slapen');
    // van boven = stampen (machine slaapt), van opzij = au
    speler.onCollideUpdate('koffie', () => {
      if (!leeft()) return; const p = S.p;
      if (p.vy > 0 && p.y + PH - p.vy <= k.y + 8) {
        if (!k.slaapt) { speel('stamp'); vonk(k.x + 14, k.y, '#8fd0ff', 10); obj.enterState('slapen'); } else zetWekker();
        p.vy = -4.6;
      } else if (!k.slaapt) au(false);
    });
    // tekstballon en "Z Z" (in wereldcoördinaten, maar de ballon blijft binnen het scherm)
    wereld.add([z(6), {
      draw() {
        const cam = camX(), kx = Math.round(k.x) - cam; if (kx < -40 || kx > W + 10) return;
        const kw = kx + cam;
        if (!k.slaapt && k.zin >= 0) {
          const zin = CFG.koffieTeksten[k.zin].tekst, bw = tekstBreedte(zin) + 8, bx = Math.max(2, Math.min(W - bw - 2, kx + 14 - bw / 2)) + cam, by = k.y - 22;
          blok(bx - 1, by - 1, bw + 2, 14, OUT); blok(bx, by, bw, 12, '#ffffff'); blok(kw + 13, by + 13, 4, 2, OUT); blok(kw + 14, by + 12, 2, 2, '#ffffff');
          tekst(zin, bx + 4, by + 3, OUT, 1, false);
        } else if (k.slaapt) tekst('Z Z', kw + 18, k.y - 12 - (Math.floor(S.t / 16) % 3), '#ffffff', 1);
      }
    }]);
  }

  /* ---- meeuw: vliegt een golvende baan; erop stampen = 4 seconden verdoofd ---- */
  function maakMeeuw(speler) {
    const m = S.meeuw; if (!m) return;
    const obj = wereld.add([sprite('voorwerpen', { anim: 'meeuw' }), pos(), opacity(1), z(10), area({ shape: new Rect(vec2(6, 11), 20, 11) }), 'meeuw']);
    obj.onUpdate(() => {
      // het plaatje kijkt naar links; vliegt hij naar rechts, dan spiegelen
      m.x = m.mx + Math.sin(S.t / 95) * m.br; m.yy = m.y + Math.sin(S.t / 26) * 9; m.kant = Math.cos(S.t / 95) > 0 ? 1 : -1;
      if (m.stil > 0 && leeft()) m.stil = Math.max(0, m.stil - dt());
      const op = m.stil > 0 ? Math.round(Math.min(40, (4 - m.stil) * 60)) : 0;
      obj.pos = vec2(Math.round(m.x) - 16, Math.round(m.yy) - 16 - op);
      obj.flipX = m.kant > 0; obj.opacity = m.stil > 0 ? .5 : 1;
    });
    speler.onCollideUpdate('meeuw', () => {
      if (!leeft() || m.stil > 0) return; const p = S.p;
      if (p.vy > 0 && p.y + PH - p.vy <= m.yy) { m.stil = 4; p.vy = -5; speel('stamp'); vonk(m.x, m.yy, '#ffffff', 10); }
      else au(false);
    });
  }

  /* ---- HUD: KAPLAY-objecten met fixed() (staan stil op het scherm) ---- */
  const VAK = 26, VGAP = 3;
  function bouwHud() {
    const hud = add([pos(0, 0), fixed(), z(100), 'hud']);   // kinderen van een fixed-object zijn ook fixed
    // linksboven: naam + sterren (2 rijen van 5), rechts de punten.
    // Een ster is 17x17 px in het midden van een vakje van 32 (dus 7 px rand eromheen); 18 px per ster.
    hud.add([pos(8, 6), randTekst(() => S.wie.toUpperCase(), { sc: 2 })]);
    const PERRIJ = 5, STAP = 18;
    for (let i = 0; i < CFG.sterren; i++) hud.add([sprite('voorwerpen'), pos(0, 4 + Math.floor(i / PERRIJ) * STAP - 7), {
      update() { this.pos.x = 8 + tekstBreedte(S.wie, 2) + 6 + (i % PERRIJ) * STAP - 7; this.frame = i < S.sterren ? CFG.sterVol : CFG.sterLeeg; }
    }]);
    hud.add([pos(W - 8, 6), randTekst(() => String(S.punten).padStart(4, '0'), { sc: 2, kleur: '#ffd23f', uitlijn: 'rechts' })]);
    // teller: hoeveel herinneringen gevonden (de tijdcapsule gaat pas open als ze er allemaal zijn)
    if (HERINNERINGEN) hud.add([pos(W - 8, 26), randTekst(() => 'HERINNERINGEN ' + S.gevonden + '/' + HERINNERINGEN, { kleur: () => S.gevonden >= HERINNERINGEN ? '#ffd23f' : '#ffffff', uitlijn: 'rechts' })]);
    // Rivella-balk: rechts onder de herinneringen-teller (links staan de sterren)
    const boost = hud.add([pos(W - 8 - 52, 40), rect(52, 7), color(kl(OUT)), { update() { this.hidden = !(S.boost > 0); } }]);
    boost.add([pos(1, 1), rect(50, 5), color(kl('#ffc53a')), { update() { this.width = Math.round(50 * S.boost / 900); } }]);
    boost.add([pos(-4, 0), randTekst('RIVELLA', { uitlijn: 'rechts' })]);
    // meldingen in het midden
    hud.add([pos(W / 2, 44), randTekst(() => S.flits > 0 ? F[S.wie].kan : '', { sc: 2, uitlijn: 'midden' })]);
    hud.add([pos(W / 2, 70), randTekst(() => S.t < 180 && LEVELNAAM ? LEVELNAAM.toUpperCase() : '', { sc: 2, kleur: '#ffd23f', uitlijn: 'midden' })]);
    CFG.hulpregels.forEach((r, i) => hud.add([pos(W / 2, H - 30 + i * 12), randTekst(() => S.t < 600 && !S.klaar ? ((aanraak && CFG.hulpregelsAanraak && CFG.hulpregelsAanraak[i]) || r) : '', { uitlijn: 'midden' })]));
    // melding (hint die vanzelf verschijnt, bijv. 'te zwaar voor Oma')
    hud.add([pos(0, 0), {
      draw() {
        if (!S.melding || S.klaar) return;
        const regels = afbreken(S.melding.tekst, 300, 1), bw = Math.max(...regels.map(r => tekstBreedte(r))) + 14, bh = regels.length * 11 + 8;
        const bx = Math.round(W / 2 - bw / 2), by = 92;
        blok(bx - 1, by - 1, bw + 2, bh + 2, OUT); blok(bx, by, bw, bh, '#22285e'); blok(bx, by, bw, 1, '#ffd23f'); blok(bx, by + bh - 1, bw, 1, '#ffd23f');
        regels.forEach((r, i) => tekstM(r, W / 2, by + 5 + i * 11, '#ffffff', 1));
      }
    }]);
    bouwSnelbalk(hud);
  }
  /* Snelbalk (zoals in Minecraft): vakjes bovenaan in het midden (tussen sterren en score, zo blijven de figuren
     onderin vrij, ook op het water), Z/X (of 1-5) om te kiezen, E om te gebruiken */
  function bouwSnelbalk(hud) {
    const n = S.balk.length, bw = n * VAK + (n - 1) * VGAP, x0 = Math.round(W / 2 - bw / 2), y0 = 5;
    const balk = hud.add([pos(x0, y0), { update() { this.hidden = S.klaar; } }]);
    S.balk.forEach((_, i) => {
      const vak = balk.add([pos(i * (VAK + VGAP) - 1, -1), rect(VAK + 2, VAK + 2), color(kl(OUT))]);
      vak.add([pos(1, 1), rect(VAK, VAK), color(kl('#22285e')), opacity(.85)]);
      vak.add([pos(2, 2), rect(VAK - 2, 1), color(kl('#3a4290'))]);
      vak.add([sprite('voorwerpen'), pos(1 + VAK / 2 - 16, 1 + VAK / 2 - 16), {
        update() { const id = S.balk[i]; this.hidden = !id; if (id) this.frame = CFG.voorwerpen[id].vakje; }
      }]);
      vak.add([pos(1 + VAK - 2, VAK - 8), randTekst(() => { const id = S.balk[i], a = id ? (S.tas[id] || 0) : 0; return a > 1 ? String(a) : ''; }, { uitlijn: 'rechts' })]);
      vak.add([pos(3, 3), randTekst(String(i + 1), { rand: false, kleur: () => i === S.keus ? '#ffd23f' : '#8a92d8' })]);
    });
    // gele rand om het gekozen vakje
    const kader = balk.add([pos(0, 0), z(1), { update() { this.pos.x = S.keus * (VAK + VGAP); } }]);
    const geel = kl('#ffd23f');
    kader.add([pos(-2, -2), rect(VAK + 4, 2), color(geel)]); kader.add([pos(-2, VAK), rect(VAK + 4, 2), color(geel)]);
    kader.add([pos(-2, 0), rect(2, VAK), color(geel)]); kader.add([pos(VAK, 0), rect(2, VAK), color(geel)]);
    balk.add([pos(-14, 9), randTekst(() => aanraak ? '' : 'Z')]); balk.add([pos(bw + 9, 9), randTekst(() => aanraak ? '' : 'X')]);   // toetsen, niet op een telefoon
    balk.add([pos(W / 2 - x0, VAK + 6), randTekst(() => {
      const id = S.balk[S.keus]; return id && S.t - S.keusT < 120 ? CFG.voorwerpen[id].naam + '  -  ' + tt('gebruik', 'E = GEBRUIK') : '';
    }, { kleur: '#ffd23f', uitlijn: 'midden' })]);
  }

  /* Effecten van bruikbare voorwerpen. Nieuw effect? Voeg hier een regel toe en gebruik de naam in config.js. */
  const EFFECTEN = {
    snelheid: () => { S.boost = 900; speel('powerup'); vonk(S.p.x + 6, S.p.y + 10, '#ffc53a', 14); return true; },
    leven:    () => { if (S.sterren >= CFG.sterren) return false; S.sterren++; speel('powerup'); vonk(S.p.x + 6, S.p.y + 6, '#ffd23f', 12); return true; },
    snoeien:  () => {
      if (!F[S.wie].snoeien) { toonHint('alleen_opa'); return false; }   // alleen wie 'snoeien: true' heeft (Opa)
      const h = bijHeg(S.p); if (!h) { toonHint('snoeien_hier'); return false; } snoei(h); return true;
    }
  };
  /* staat de speler bij een te hoge heg die nog niet gesnoeid is? (tot 2 tegels ervoor of erna, voeten op heghoogte) */
  function bijHeg(p) {
    const mx = p.x + PW / 2, voetY = p.y + PH;
    return SNOEIHEGGEN.find(h => !h.gesnoeid && mx > h.x0 * T - 2 * T && mx < (h.x1 + 1) * T + 2 * T && voetY > h.y0 * T && voetY <= (h.y1 + 1) * T + 2) || null;
  }
  /* heg lager maken: de bovenste rijen weg (tekenen én botsen), de bovenrand van de heg komt op de nieuwe hoogte */
  function snoei(h) {
    const nieuwTop = h.y1 - h.laag + 1;
    TEKENLAGEN.forEach(l => {
      for (let x = h.x0; x <= h.x1; x++) {
        const bovenrand = l.data[h.y0 * MW + x]; if (!bovenrand) continue;
        for (let y = h.y0; y < nieuwTop; y++) { l.data[y * MW + x] = 0; SOORT[y * MW + x] = 0; }
        l.data[nieuwTop * MW + x] = bovenrand;
      }
    });
    for (let x = h.x0; x <= h.x1; x++) for (let y = h.y0; y < nieuwTop; y += 2) vonk(x * T + 8, y * T + 8, y % 4 ? '#3fa21a' : '#8acc08', 4);
    h.gesnoeid = true; speel('snoeien');
  }
  function gebruik(id) {
    const info = CFG.voorwerpen[id]; if (!id || !info || !info.bruikbaar || !(S.tas[id] > 0) || S.klaar) return false;   // na de capsule niets meer gebruiken
    const eff = EFFECTEN[info.bruikbaar]; if (!eff || !eff()) return false;
    if (info.blijft) return true;   // gereedschap (heggenzaag) raakt niet op
    S.tas[id]--;
    if (S.tas[id] <= 0) { const i = S.balk.indexOf(id); if (i >= 0) S.balk[i] = null; }
    return true;
  }
  function kiesVak(i) { S.keus = (i + S.balk.length) % S.balk.length; S.keusT = S.t; speel('menu'); }

  /* ---- pop-ups (tas, voorwerp bekijken, menu): één fixed-object dat tekent ---- */
  /* de tas: alleen voorwerpen die ook in config.voorwerpen staan (weggehaalde voorwerpen vallen vanzelf weg) */
  const TEST_TAS = new URLSearchParams(location.search).has('tas');   // testmodus, zie vulTasVoorTest()
  /* in de testmodus (?tas) ook voorwerpen die nog niet in 'tas' staan (nieuw getekend, nog niet in het level) */
  const TAS_KOL = 6, TASLIJST = () => TEST_TAS
    ? [...CFG.tas, ...Object.keys(CFG.voorwerpen).filter(id => !CFG.tas.includes(id) && !CFG.voorwerpen[id].powerup && !CFG.voorwerpen[id].krat)].filter(id => CFG.voorwerpen[id])
    : CFG.tas.filter(id => CFG.voorwerpen[id]);
  /* al eens gevonden? (dan kun je hem bekijken, ook als hij op is, zoals een opgedronken Rivella) */
  const bekend = id => S.tas[id] > 0 || !!S.gezien[id];
  /* Testmodus voor de teksten: open het spel met ?tas achter het adres (http://localhost:5173/?tas).
     Dan sla je het titelscherm over, zit van elk voorwerp er één in de tas en staat de tas meteen open. */
  function vulTasVoorTest() {
    TASLIJST().forEach(id => {
      S.tas[id] = 1; S.gezien[id] = true; S.krat = true;
      const leeg = S.balk.indexOf(null);
      if (CFG.voorwerpen[id].bruikbaar && leeg >= 0 && !S.balk.includes(id)) S.balk[leeg] = id;
    });
    S.popup = { soort: 'tas', keus: 0, t: 0 };
  }
  function grootIcoon(id, cx, cy, sc) { plaatje('voorwerpen', CFG.voorwerpen[id].vakje, cx - 16 * sc, cy - 16 * sc, { width: 32 * sc, height: 32 * sc }); }
  /* indeling van de tas (tekenen en aantikken gebruiken dezelfde maten) */
  function tasIndeling(m) {
    const lijst = TASLIJST(), rijen = Math.ceil(lijst.length / TAS_KOL), zicht = Math.min(3, rijen);
    const eersteRij = Math.max(0, Math.min(rijen - zicht, Math.floor(m.keus / TAS_KOL) - 1));
    const w = 380, h = 36 + zicht * 50 + 58, x = (W - w) / 2, y = Math.round((H - h) / 2);
    const kol = Math.min(TAS_KOL, lijst.length), x0 = Math.round(W / 2 - (kol * 54 - 6) / 2);
    const vak = i => { const rij = Math.floor(i / TAS_KOL) - eersteRij; return { sx: x0 + (i % TAS_KOL) * 54, sy: y + 32 + rij * 50, zichtbaar: rij >= 0 && rij < zicht }; };
    return { lijst, rijen, zicht, eersteRij, w, h, x, y, vak };
  }
  /* indeling van het menu */
  const MENU_PANEEL = { x: 100, y: 26, w: 280, h: 218 }, MENU_RIJ = 20, menuRijY = i => MENU_PANEEL.y + 38 + i * MENU_RIJ;
  function tekenPopup() {
    const m = S.popup; if (!m) return; m.t++;
    blok(0, 0, W, H, '#0a0818', .62);
    if (m.soort === 'vondst') {
      /* eigen afbeelding (bijv. de echte trouwfoto) op 1x met een lijstje.
         Hoog plaatje (meer dan 84 px): plaatje links, tekst rechts ernaast; anders plaatje boven de tekst. */
      const info = CFG.voorwerpen[m.id], s = AFBEELDING[m.id] ? getSprite(AFBEELDING[m.id]).data : null, naast = s && s.height > 84;
      const x = naast ? 40 : 80, y = 16, w = naast ? 400 : 320, h = 238;
      const kol = naast ? 120 : 0, tx = x + 16 + kol, tw = w - 32 - kol, tcx = Math.round(tx + tw / 2);   // tekstkolom
      paneel(x, y, w, h);
      if (s) {
        const aw = s.width, ah = s.height;
        const ax = naast ? x + 16 + Math.round((kol - 8 - aw) / 2) : Math.round(W / 2 - aw / 2), ay = naast ? Math.round(y + (h - ah) / 2) : Math.round(y + 54 - ah / 2);
        blok(ax - 4, ay - 4, aw + 8, ah + 8, '#ffd23f'); blok(ax - 2, ay - 2, aw + 4, ah + 4, OUT); plaatje(AFBEELDING[m.id], 0, ax, ay);
      } else {
        const cy = y + 54;
        blok(W / 2 - 34, cy - 34, 68, 68, '#2c3478'); blok(W / 2 - 30, cy - 30, 60, 60, '#3a4290');
        grootIcoon(m.id, W / 2, cy + Math.round(Math.sin(m.t / 14) * 2), 3);
      }
      const ny = naast ? y + 24 : y + 104, nsc = tekstBreedte(info.naam, 2) <= tw ? 2 : 1;
      tekstM(info.naam, tcx, ny, '#ffffff', nsc);
      afbreken(info.tekst, tw, 1).forEach((l, i) => tekstM(l, tcx, ny + 26 + i * 12, '#cfe6ff', 1));
      if (info.bruikbaar && S.tas[m.id] > 0 && !S.klaar) tekstM(tt('snelbalk', naast ? 'IN JE SNELBALK  -  E = GEBRUIK' : 'STAAT IN JE SNELBALK  -  E = GEBRUIK'), tcx, y + h - 30, '#ffd23f', 1);
      else if (info.krat) tekstM(tt('kratOpen', 'I = OPEN DE KRAT'), tcx, y + h - 30, '#ffd23f', 1);
      else if (!info.powerup) tekstM('IN DE KRAT: ' + (S.tas[m.id] || 0), tcx, y + h - 30, '#ffd23f', 1);
      if (m.t > 25) tekstM(tt('door', 'SPATIE = DOOR'), tcx, y + h - 16, '#ffffff', 1);
    } else if (m.soort === 'tas') {
      /* raster: TAS_KOL vakjes per rij, maximaal 3 rijen in beeld (schuift mee bij meer voorwerpen) */
      const { lijst, rijen, zicht, eersteRij, w, h, x, y, vak } = tasIndeling(m);
      paneel(x, y, w, h); tekstM('DE BLAUWE KRAT', W / 2, y + 8, '#ffd23f', 2);
      lijst.forEach((id, i) => {
        const { sx, sy, zichtbaar } = vak(i); if (!zichtbaar) return;
        const n = S.tas[id] || 0, kies = i === m.keus;
        blok(sx - 2, sy - 2, 52, 48, kies ? '#ffd23f' : OUT); blok(sx, sy, 48, 44, kies ? '#3a4290' : '#2c3478');
        if (bekend(id)) { grootIcoon(id, sx + 24, sy + 18, 1); tekstM('X' + n, sx + 24, sy + 34, '#ffffff', 1); } else tekstM('?', sx + 24, sy + 14, '#5a62a8', 2);
      });
      if (eersteRij > 0) tekstM('...', W / 2 + 120, y + 10, '#ffd23f', 1);                       // er zijn rijen boven
      if (eersteRij + zicht < rijen) tekstM('...', W / 2 + 120, y + 32 + zicht * 50 - 8, '#ffd23f', 1);   // en eronder
      /* onder de vakjes alleen de naam; de herinneringstekst staat in het BEKIJK-venster (ENTER) */
      const id = lijst[m.keus], n = S.tas[id] || 0, info = CFG.voorwerpen[id], ty = y + 36 + zicht * 50, ok = bekend(id);
      tekstM(ok ? info.naam : 'NOG NIET GEVONDEN', W / 2, ty, ok ? '#ffffff' : '#8a92d8', 2);
      tekstM(!ok ? '' : info.bruikbaar && n > 0 && !S.klaar ? tt('tasBeide', 'ENTER = BEKIJK   E = GEBRUIK') : tt('tasBekijk', 'ENTER = BEKIJK'), W / 2, y + h - 26, '#ffd23f', 1);
      tekstM(tt('tasOnder', 'PIJLTJES = KIEZEN   I = SLUITEN'), W / 2, y + h - 14, '#ffffff', 1);
    } else if (m.soort === 'menu') {
      const { x, y, w, h } = MENU_PANEEL; paneel(x, y, w, h); tekstM('PAUZE', W / 2, y + 10, '#ffd23f', 2);
      MENU.forEach((r, i) => {
        const ry = menuRijY(i), kies = i === m.keus;
        if (kies) blok(x + 10, ry - 4, w - 20, 17, '#3a4290');
        tekst(r.naam, x + 18, ry, kies ? '#ffd23f' : '#ffffff', 1);
        if (r.vol) {
          const bx = x + 130, bw = 80; blok(bx, ry + 1, bw, 6, OUT); blok(bx + 1, ry + 2, Math.round((bw - 2) * VOL[r.vol] / 100), 4, '#5cbcff');
          tekst(VOL[r.vol] + '%', bx + bw + 6, ry, '#ffffff', 1);
        }
        if (r.stuk) {
          const naam = STUKKEN.length ? STUKKEN[VOL.stuk].naam : 'GEEN';
          tekst((STUKKEN.length > 1 ? '< ' : '') + naam + (STUKKEN.length > 1 ? ' >' : ''), x + 130, ry, kies ? '#ffd23f' : '#cfe6ff', 1);
        }
        if (r.aanUit) tekst('< ' + (VOL[r.aanUit] ? 'AAN' : 'UIT') + ' >', x + 130, ry, kies ? '#ffd23f' : '#cfe6ff', 1);
      });
      tekstM(tt('menuOnder', 'PIJLTJES = KIEZEN EN SCHUIVEN   ESC = VERDER'), W / 2, y + h - 14, '#cfe6ff', 1);
    }
  }
  function tekenEinde() {
    blok(0, 96, W, 80, OUT); blok(0, 98, W, 76, '#22285e'); blok(0, 98, W, 2, '#ffd23f'); blok(0, 172, W, 2, '#ffd23f');
    tekstM(CFG.felicitatie, W / 2, 106, '#ffd23f', 2);
    if (HERINNERINGEN) tekstM('ALLE ' + HERINNERINGEN + ' HERINNERINGEN IN DE TIJDCAPSULE', W / 2, 128, '#cfe6ff', 1);
    tekstM('STERREN OVER: ' + S.sterren + ' X ' + CFG.sterBonus + ' = ' + S.bonus + ' BONUS  -  TOTAAL ' + S.punten + ' PUNTEN', W / 2, 141, '#ffd23f', 1);
    tekstM(tt('opnieuw', 'ENTER = OPNIEUW SPELEN   I = HERINNERINGEN BEKIJKEN'), W / 2, 157, '#ffffff', 1);
  }

  /* ---- menu (ESC) met volumeschuiven ---- */
  const MENU = [
    { naam: 'VERDER SPELEN', doe: () => { S.popup = null; } },
    { naam: 'MUZIEK', vol: 'muziek' },
    { naam: 'MUZIEKSTUK', stuk: true },
    { naam: 'GELUID', vol: 'geluid' },
    { naam: 'STEM KOFFIE', vol: 'stem' },
    { naam: 'HINTS', aanUit: 'hints', doe: () => { VOL.hints = !VOL.hints; S.melding = null; bewaarVolume(); speel('menu'); }, blijfOpen: true },
    { naam: 'VOLLEDIG SCHERM', scherm: true, doe: () => { const d = document; if (!d.fullscreenElement) d.documentElement.requestFullscreen && d.documentElement.requestFullscreen(); else d.exitFullscreen(); } },
    { naam: 'OPNIEUW BEGINNEN', doe: () => { stilStem(); go('spel'); } }
  ];

  /* ============================ 6. INVOER ============================
     De knoppen staan in config.js (knoppen): per actie toetsenbord en controller samen.
     Eén toets kan bij meer acties horen (SPATIE = springen en bevestigen). Daarom lezen we
     elk beeld één keer met isButtonPressed() welke acties net zijn ingedrukt, en bepaalt
     de volgorde hieronder wat voorgaat. Zo gebeuren er nooit twee dingen tegelijk. */
  const druk = n => { try { return isButtonPressed(n) || !!AANRAAK.gedrukt[n]; } catch (e) { return !!AANRAAK.gedrukt[n]; } };
  function sluitPopup() { S.popup = null; springDruk = false; }
  function invoerPopup() {
    const m = S.popup, tik = AANRAAK.tik;   // tik = aangetikte plek in spelpixels (alleen op een aanraakscherm)
    const binnen = (x, y, w, h) => tik && tik.x >= x && tik.x < x + w && tik.y >= y && tik.y < y + h;
    if (m.soort === 'vondst') {
      if (tik && m.t > 25) { S.popup = m.terug || null; springDruk = false; return; }   // tikken = door
      // E bij een bruikbaar voorwerp: tas dicht en gebruiken (lukt het niet, dan zie je de hint in het spel)
      if (druk('gebruik') && CFG.voorwerpen[m.id].bruikbaar && S.tas[m.id] > 0 && !S.klaar) { sluitPopup(); gebruik(m.id); }
      else if (m.t > 25 && (druk('bevestig') || druk('gebruik') || druk('terug'))) { S.popup = m.terug || null; springDruk = false; }
      return;
    }
    if (m.soort === 'tas') {
      if (tik) {   // tikken: buiten de tas = dicht; op een voorwerp = kiezen, nog een keer = bekijken
        const t = tasIndeling(m);
        if (!binnen(t.x, t.y, t.w, t.h)) { sluitPopup(); return; }
        const i = t.lijst.findIndex((_, i) => { const v = t.vak(i); return v.zichtbaar && binnen(v.sx - 2, v.sy - 2, 52, 48); });
        if (i < 0) return;
        if (i !== m.keus) { m.keus = i; speel('menu'); }
        else if (bekend(t.lijst[i])) S.popup = { soort: 'vondst', id: t.lijst[i], t: 30, terug: m };
        return;
      }
      if (druk('tas') || druk('terug')) sluitPopup();
      else if (druk('links') || druk('rechts') || druk('omhoog') || druk('omlaag')) {
        const n = TASLIJST().length, stap = druk('links') ? -1 : druk('rechts') ? 1 : druk('omhoog') ? -TAS_KOL : TAS_KOL;
        const nieuw = m.keus + stap;
        if (Math.abs(stap) === 1) m.keus = (nieuw + n) % n; else if (nieuw >= 0 && nieuw < n) m.keus = nieuw;
        speel('menu');
      }
      else if (druk('bevestig')) {   // ENTER/SPATIE = bekijken, voor elk gevonden voorwerp
        const id = TASLIJST()[m.keus]; if (id && bekend(id)) S.popup = { soort: 'vondst', id, t: 30, terug: m };
      }
      else if (druk('gebruik')) {    // E = gebruiken: tas dicht, dan gebruiken (lukt het niet, dan zie je de hint)
        const id = TASLIJST()[m.keus], info = CFG.voorwerpen[id];
        if (id && info.bruikbaar && S.tas[id] > 0 && !S.klaar) { sluitPopup(); gebruik(id); }
      }
      return;
    }
    if (m.soort === 'menu') {
      if (tik) {   // tikken: buiten het menu = verder; schuif en aan/uit meteen, andere regels: kiezen en nog een keer tikken
        const { x, y, w, h } = MENU_PANEEL;
        if (!binnen(x, y, w, h)) { sluitPopup(); return; }
        const i = MENU.findIndex((_, i) => binnen(x + 10, menuRijY(i) - 4, w - 20, MENU_RIJ));
        if (i < 0) return;
        const r = MENU[i], tweede = i === m.keus; m.keus = i;
        if (r.vol && tik.x >= x + 124) zetVolume(r.vol, Math.round((tik.x - (x + 130)) / 80 * 10) * 10);
        else if (r.stuk && tik.x >= x + 124) { wisselMuziek(tik.x < x + 178 ? -1 : 1); speel('menu'); }
        else if (r.aanUit) r.doe();
        else if (tweede && r.doe) { r.doe(); if (S.popup === m && !r.blijfOpen) S.popup = null; springDruk = false; }
        else speel('menu');
        return;
      }
      const r = MENU[m.keus];
      if (druk('menu') || druk('terug')) sluitPopup();
      else if (druk('omhoog')) { m.keus = (m.keus + MENU.length - 1) % MENU.length; speel('menu'); }
      else if (druk('omlaag')) { m.keus = (m.keus + 1) % MENU.length; speel('menu'); }
      else if ((druk('links') || druk('rechts')) && r.vol) zetVolume(r.vol, VOL[r.vol] + (druk('links') ? -10 : 10));
      else if ((druk('links') || druk('rechts')) && r.stuk) { wisselMuziek(druk('links') ? -1 : 1); speel('menu'); }
      else if ((druk('links') || druk('rechts')) && r.aanUit) r.doe();
      else if (druk('bevestig') && r.doe) { r.doe(); if (S.popup === m && !r.blijfOpen) S.popup = null; springDruk = false; }
    }
  }
  /* volume zetten (menu), met een voorbeeldgeluid */
  function zetVolume(soort, waarde) {
    VOL[soort] = Math.max(0, Math.min(100, waarde)); bewaarVolume(); zetMuziekVolume();
    if (soort === 'geluid') speel('oppakken'); if (soort === 'stem') { stilStem(); stem = speel(CFG.koffieTeksten[2].geluid, 'stem'); }
  }
  function invoer() {
    if (S.popup) { invoerPopup(); return; }
    // tik op een vakje van de snelbalk = dat vakje kiezen
    if (AANRAAK.tik && !S.klaar) {
      const n = S.balk.length, x0 = Math.round(W / 2 - (n * VAK + (n - 1) * VGAP) / 2), t = AANRAAK.tik;
      const i = Math.floor((t.x - x0 + VGAP / 2) / (VAK + VGAP));
      if (t.y < 5 + VAK + 4 && i >= 0 && i < n) kiesVak(i);
    }
    if (druk('menu')) { S.popup = { soort: 'menu', keus: 0, t: 0 }; stilStem(); return; }
    if (druk('tas') && !S.klaar) { if (!S.krat) { toonHint('geen_krat'); return; } S.popup = { soort: 'tas', keus: 0, t: 0 }; stilStem(); return; }
    if (druk('springen')) springDruk = true;
    if (druk('wissel')) wissel();
    if (!S.klaar) {
      if (druk('vorige')) kiesVak(S.keus - 1);
      if (druk('volgende')) kiesVak(S.keus + 1);
      for (let i = 1; i <= Math.min(9, S.balk.length); i++) if (isKeyPressed(String(i))) kiesVak(i - 1);
      if (druk('gebruik')) { if (!gebruik(S.balk[S.keus])) S.keusT = S.t; }
    }
    if (druk('opnieuw')) { stilStem(); go('spel'); }
    if (druk('scherm')) MENU.find(r => r.scherm).doe();
  }
  window.addEventListener('keydown', e => { if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });

  /* ============================ 7. SCENES ============================
     titel -> spel -> einde -> spel ... Elke scene maakt zijn eigen objecten en
     events; go() ruimt die van de vorige scene op. De muziek loopt gewoon door.
     Het besturingsobject wordt als eerste toegevoegd, zodat de fysica elk beeld
     vóór de figuren en de camera wordt bijgewerkt. */
  function elkBeeld() {
    tijd++; aanraakBeeld(); if (tijd % 30 === 0) pasSchermAan();
    const geen = !S.krat; if (geen !== geenKrat) { geenKrat = geen; document.body.classList.toggle('geenkrat', geen); }   // kratknop pas na de krat
  }
  let geenKrat = null;
  /* Vaste stap van 60 per seconde, los van de beeldsnelheid van de monitor. */
  function vasteStappen(lus) {
    let acc = 0;
    return () => { acc += Math.min(0.1, dt()); while (acc >= STEP) { lus(); acc -= STEP; } };
  }

  scene('titel', () => {
    nieuwSpel(); S.demo = true; S.cam = 0;   // de wereld op de achtergrond, vijanden staan stil
    document.body.classList.add('titel');    // op het titelscherm nog geen knoppen op het scherm
    const tikken = vasteStappen(() => { S.t++; });
    add([{
      update() {
        elkBeeld(); tikken(); camera();
        if (druk('bevestig') || AANRAAK.tik) { startMuziek(); go('spel'); }   // toets of tik op het scherm
      }
    }]);
    bouwWereld();
    const titel = add([pos(0, 0), fixed(), z(100)]);
    titel.add([rect(W, H), color(kl('#0c0a28')), opacity(.35)]);
    titel.add([sprite('figuren', { frame: F.Oma.staan }), pos(W / 2 - 66, 92), scale(3)]);
    titel.add([sprite('figuren', { frame: F.Opa.staan, flipX: true }), pos(W / 2 - 6, 92), scale(3)]);
    titel.add([pos(W / 2, 22), randTekst('OPA & OMA', { sc: 4, kleur: '#ffd23f', rand: '#a01c28', uitlijn: 'midden' })]);
    titel.add([pos(W / 2, 70), randTekst('45 JAAR GETROUWD', { sc: 2, uitlijn: 'midden' })]);
    titel.add([pos(W / 2, 236), randTekst(() => (tijd >> 5) % 2 ? tt('titel', 'DRUK OP ENTER OF SPATIE') : '', { sc: 2, kleur: '#ffd23f', uitlijn: 'midden' })]);
  });

  scene('spel', () => {
    nieuwSpel(); springDruk = false;
    document.body.classList.remove('titel');
    if (TEST_TAS) vulTasVoorTest();
    const stappen = vasteStappen(stap);
    add([{
      update() {
        elkBeeld(); invoer(); stappen(); camera();
        wereld.paused = !!S.popup;   // pop-up open: wereld (en haar timers en anims) staat stil
        if (S.klaar) go('einde');    // deur gehaald (wordt in stap() gezet)
      }
    }]);
    bouwWereld();
    bouwHud();
    add([fixed(), z(200), { draw() { tekenPopup(); } }]);
  });

  scene('einde', () => {
    const begin = tijd;
    const stappen = vasteStappen(stap);   // met S.klaar doet stap() alleen nog het vuurwerk
    add([{
      update() {
        elkBeeld(); stappen(); camera();
        /* Eerst rustig de tas bekijken kan (I of de tasknop); in de tas is ENTER = bekijken en ESC/I = tas dicht.
           Een nieuw spel alleen met ENTER/SPATIE (of de springknop) op het eindscherm zelf, pas na 1,5 seconde,
           zodat je niet per ongeluk doorgaat. Tikken op het scherm en andere toetsen doen hier niets. */
        if (S.popup) { invoerPopup(); return; }
        if (druk('tas')) { S.popup = { soort: 'tas', keus: 0, t: 0 }; return; }
        if (tijd - begin > 90 && druk('bevestig')) go('spel');
      }
    }]);
    bouwWereld();   // opnieuw opgebouwd uit S: opgepakte voorwerpen blijven weg
    bouwHud();
    add([fixed(), z(150), { draw() { if (!S.popup) tekenEinde(); } }]);
    add([fixed(), z(200), { draw() { tekenPopup(); } }]);
  });

  go(TEST_TAS ? 'spel' : 'titel');
  window.__spel = () => ({ S, scene: getSceneName() });   // handig bij testen in de console
}

start();
