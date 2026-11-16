/* =====================================================================
   OPA & OMA - DE TIJDCAPSULE  ·  spelcode (KAPLAY 3001)
   ---------------------------------------------------------------------
   Opbouw van dit bestand:
   1. Starten: controleren, level en geluiden zoeken, KAPLAY opstarten
   2. Laden van plaatjes, lettertype en geluid
   3. Tekst-hulpjes (bitmaplettertype met omlijning)
   4. Spelstatus en fysica (vaste stap van 60 per seconde)
   5. Tekenen: lagen van achter naar voor, daarna HUD en schermen
   6. Invoer: toetsenbord en controller
   Waarom een eigen camera en eigen botsing?
   - Camera: alles wordt op schermcoördinaten getekend (x - camera). Zo
     staat elke pixel op een heel getal en blijft de pixelgrootte gelijk.
   - Eigen hulpfuncties heten blok() en plaatje(): KAPLAY maakt met
     global:true zelf rect() en sprite() aan, die mogen we niet overschrijven.
   - Botsing: rechtstreeks uit de laag 'Botsing' van het Tiled-bestand,
     zodat beeld en botsing uit dezelfde kaart komen en het springgevoel
     (coyote time, sprongbuffer) exact blijft zoals in de stijltest.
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
function meld(html) { const m = document.getElementById('melding'); m.innerHTML = html; m.hidden = false; }

async function start() {
  let level;
  try { level = await (await fetch(CFG.level, { cache: 'no-store' })).json(); }
  catch (e) { meld('Het level <b>' + CFG.level + '</b> kon niet worden gelezen.'); return; }

  const geluidAanwezig = {};
  await Promise.all(Object.entries(CFG.geluid).map(async ([naam, pad]) => { geluidAanwezig[naam] = await bestaat(pad); }));

  const canvas = document.getElementById('spel');
  kaplay({
    width: W, height: H, canvas, crisp: true, texFilter: 'nearest', pixelDensity: 1,
    background: [18, 14, 36], global: true, debug: false, focus: true, loadingScreen: true,
    buttons: CFG.knoppen   // toetsenbord + controller per actie, zie config.js
  });
  pasSchermAan();
  window.addEventListener('resize', pasSchermAan);
  document.addEventListener('fullscreenchange', pasSchermAan);

  laadAlles(level, geluidAanwezig);
  onLoad(() => bouwSpel(level, geluidAanwezig));
}

/* Gehele schaal: elke spelpixel wordt precies N x N schermpixels. */
function pasSchermAan() {
  const c = document.getElementById('spel');
  let s = Math.min(window.innerWidth / W, window.innerHeight / H);
  s = s >= 1 ? Math.floor(s) : s;
  c.style.setProperty('width', Math.floor(W * s) + 'px', 'important');
  c.style.setProperty('height', Math.floor(H * s) + 'px', 'important');
}

/* ============================ 2. LADEN ============================ */
function laadAlles(level, geluidAanwezig) {
  const ts = level.tilesets[0];
  loadSprite('tegels', CFG.tegelmap + ts.image, { sliceX: ts.columns, sliceY: Math.round(ts.imageheight / ts.tileheight) });
  for (const [naam, p] of Object.entries(CFG.plaatjes)) {
    const opt = p.cellen ? { sliceX: p.cellen[0], sliceY: p.cellen[1] } : {};
    loadSprite(naam, p.pad, opt);
  }
  const L = CFG.lettertype;
  loadBitmapFont('letters', L.pad, L.cel[0], L.cel[1], { chars: L.tekens });
  for (const [naam, pad] of Object.entries(CFG.geluid)) if (geluidAanwezig[naam]) loadSound(naam, pad);
}

/* ============================ 3. TEKST ============================ */
const KLEUR = {};
function kl(hex) { return KLEUR[hex] || (KLEUR[hex] = Color.fromHex(hex)); }
const OUT = '#2b1e3c';
const LW = 6;   // letterbreedte inclusief tussenruimte
function zonderAccenten(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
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

/* ============================ 4. SPEL ============================ */
function bouwSpel(level, geluidAanwezig) {
  const T = level.tilewidth, MW = level.width, MH = level.height, WORLD = MW * T;
  const laag = n => level.layers.find(l => l.name === n);
  const GROND = laag('Grond').data, BOTS = laag('Botsing').data, OBJ = laag('Objecten').objects;
  const prop = (o, n, d) => { const p = (o.properties || []).find(q => q.name === n); return p ? p.value : d; };
  const WATER = prop(level, 'waterniveau', (MH - 4) * T + 34);
  const LEVELNAAM = prop(level, 'naam', '');
  const vast = (tx, ty) => tx < 0 || tx >= MW ? true : ty < 0 || ty >= MH ? false : BOTS[ty * MW + tx] > 0;
  const PW = 12, PH = 32, G = 0.34, F = CFG.figuren;
  const START = OBJ.find(o => o.type === 'start') || { x: 48, y: 176 };
  const EINDE = OBJ.find(o => o.type === 'einde');
  const VLAGGEN = OBJ.filter(o => o.type === 'checkpoint').map(o => o.x).sort((a, b) => a - b);
  const grondY = x => { const tx = Math.floor(x / T); for (let ty = 0; ty < MH; ty++) if (vast(tx, ty)) return ty * T; return H; };

  /* ---- geluid ---- */
  const VOL = { ...CFG.volumeStart };
  try { Object.assign(VOL, JSON.parse(localStorage.getItem('opaoma_volume') || '{}')); } catch (e) {}
  const bewaarVolume = () => { try { localStorage.setItem('opaoma_volume', JSON.stringify(VOL)); } catch (e) {} };
  const v = p => Math.pow(p / 100, 1.6);
  let muziek = null, stem = null;
  function speel(naam, soort) {
    if (!geluidAanwezig[naam]) return null;
    const vol = soort === 'stem' ? v(VOL.stem) : v(VOL.geluid);
    if (vol <= 0) return null;
    try { return play(naam, { volume: vol }); } catch (e) { return null; }
  }
  function startMuziek() {
    if (muziek || !geluidAanwezig.muziek) return;
    try { muziek = play('muziek', { loop: true, volume: v(VOL.muziek) }); } catch (e) {}
  }
  function zetMuziekVolume() { if (muziek) muziek.volume = v(VOL.muziek); }
  function stilStem() { if (stem) { try { stem.stop(); } catch (e) {} stem = null; } }

  /* ---- status ---- */
  let S, tijd = 0;   // S = spelstatus van het huidige spel; tijd telt beelden (voor knipperen)
  function nieuwSpel() {
    const ko = OBJ.find(o => o.name === 'koffiemachine'), me = OBJ.find(o => o.name === 'meeuw');
    S = {
      t: 0, wie: 'Opa', harten: 3, punten: 0, tas: {}, gezien: {}, boost: 0, flits: 0, cam: 0, uit: 0, klaar: false,
      vlag: { x: START.x, y: START.y + 32 - PH },
      p: { x: START.x, y: START.y + 32 - PH, vx: 0, vy: 0, kant: 1, op: false, coy: 0, buf: 0, onkw: 0 },
      spoor: [], deeltjes: [], popup: null,
      balk: new Array(CFG.snelbalkVakjes || 5).fill(null), keus: 0, keusT: -999,
      voorwerpen: OBJ.filter(o => o.type === 'voorwerp' && CFG.voorwerpen[o.name]).map(o => ({ id: o.name, x: o.x, y: o.y, weg: false })),
      vlaggenGehaald: {},
      koffie: ko ? { x: ko.x, y: ko.y - 35, w: 28, h: 35, van: prop(ko, 'van', ko.x - 80), tot: prop(ko, 'tot', ko.x + 80), r: -1, stil: 0, zin: -1 } : null,
      meeuw: me ? { mx: (prop(me, 'van', me.x - 160) + prop(me, 'tot', me.x + 160)) / 2, br: (prop(me, 'tot', me.x + 160) - prop(me, 'van', me.x - 160)) / 2, y: me.y, x: me.x, kant: 1, stil: 0 } : null
    };
    S.cam = Math.max(0, Math.min(WORLD - W, S.p.x - W / 2));
  }
  nieuwSpel();

  function vonk(x, y, kleur, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = .6 + Math.random() * 1.6; S.deeltjes.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - .8, t: 24 + Math.random() * 14, k: kleur }); } }
  function wissel() {
    if (S.klaar) return; S.wie = S.wie === 'Opa' ? 'Oma' : 'Opa'; S.flits = 60; speel('wissel'); vonk(S.p.x + 6, S.p.y + 10, '#ffffff', 10);
  }
  function au(water) {
    const p = S.p;
    if (water) {
      speel('plons'); vonk(p.x + 6, WATER - 8, '#d9fbfe', 14);
      S.harten--; if (S.harten <= 0) S.harten = 3;
      p.x = S.vlag.x; p.y = S.vlag.y; p.vx = p.vy = 0; p.onkw = 90; S.spoor = []; return;
    }
    if (p.onkw > 0) return;
    speel('au'); S.harten--; if (S.harten <= 0) S.harten = 3;
    p.onkw = 90; p.vy = -3.6; p.vx = -p.kant * 2.6; vonk(p.x + 6, p.y + 10, '#ff3b5c', 8);
  }

  /* ---- invoer (wordt per vaste stap gelezen) ---- */
  let springDruk = false;
  const knopVast = n => { try { return isButtonDown(n); } catch (e) { return false; } };
  const stokX = () => { try { const s = getGamepadStick('left'); return s ? s.x : 0; } catch (e) { return 0; } };   // stick kan geen KAPLAY-button zijn
  const links = () => knopVast('links') || stokX() < -0.4;
  const rechts = () => knopVast('rechts') || stokX() > 0.4;
  const springVast = () => knopVast('springen');

  /* ---- één vaste stap ---- */
  function stap() {
    if (S.popup) return;
    S.t++; const p = S.p; if (S.boost > 0) S.boost--; if (S.flits > 0) S.flits--;
    S.deeltjes.forEach(q => { q.x += q.vx; q.y += q.vy; q.vy += .05; q.t--; }); S.deeltjes = S.deeltjes.filter(q => q.t > 0);
    if (S.klaar) { if (S.t % 6 === 0) vonk(S.cam + Math.random() * W, 10 + Math.random() * 80, ['#ffd23f', '#ff3b5c', '#5cbcff', '#ffffff'][S.t % 4], 6); return; }

    const tx = (rechts() ? 1 : 0) - (links() ? 1 : 0), vast2 = springVast();
    const acc = p.op ? .3 : .2; p.vx += Math.max(-acc, Math.min(acc, tx * (S.boost > 0 ? 2.3 : 1.9) - p.vx)); if (tx) p.kant = tx;
    if (springDruk) { p.buf = 6; springDruk = false; } else if (p.buf > 0) p.buf--;
    if (p.op) p.coy = 6; else if (p.coy > 0) p.coy--;
    if (p.buf > 0 && p.coy > 0) { p.vy = -F[S.wie].sprong * (S.boost > 0 ? 1.12 : 1); p.op = false; p.coy = 0; p.buf = 0; speel('sprong'); }
    if (!vast2 && p.vy < -2.4) p.vy = -2.4;
    p.vy = Math.min(p.vy + G, 7);
    // horizontaal
    p.x += p.vx;
    { const y0 = Math.floor(p.y / T), y1 = Math.floor((p.y + PH - 1) / T);
      if (p.vx > 0) { const t2 = Math.floor((p.x + PW - 1) / T); for (let ty = y0; ty <= y1; ty++) if (vast(t2, ty)) { p.x = t2 * T - PW; p.vx = 0; break; } }
      else if (p.vx < 0) { const t2 = Math.floor(p.x / T); for (let ty = y0; ty <= y1; ty++) if (vast(t2, ty)) { p.x = (t2 + 1) * T; p.vx = 0; break; } } }
    // verticaal
    p.y += p.vy; p.op = false;
    { const x0 = Math.floor(p.x / T), x1 = Math.floor((p.x + PW - 1) / T);
      if (p.vy > 0) { const ty = Math.floor((p.y + PH - 1) / T); for (let x = x0; x <= x1; x++) if (vast(x, ty)) { p.y = ty * T - PH; p.vy = 0; p.op = true; break; } }
      else if (p.vy < 0) { const ty = Math.floor(p.y / T); for (let x = x0; x <= x1; x++) if (vast(x, ty)) { p.y = (ty + 1) * T; p.vy = 0; break; } } }
    if (p.y + PH > WATER) au(true);
    if (p.onkw > 0) p.onkw--;

    // vlaggen
    VLAGGEN.forEach(fx => { if (!S.vlaggenGehaald[fx] && p.x > fx && p.op) { S.vlaggenGehaald[fx] = true; S.vlag = { x: fx + 14, y: grondY(fx + 14) - PH }; speel('vlag'); vonk(fx, grondY(fx) - 20, '#ffd23f', 10); } });

    // koffiemachine
    const k = S.koffie;
    if (k) {
      if (k.stil > 0) k.stil--;
      else {
        k.x += k.r * 0.6; if (k.x < k.van) { k.x = k.van; k.r = 1; } if (k.x + k.w > k.tot) { k.x = k.tot - k.w; k.r = -1; }
        const zin = Math.floor(S.t / 170) % CFG.koffieTeksten.length;
        if (zin !== k.zin) { k.zin = zin; if (Math.abs(k.x - p.x) < 260) { stilStem(); stem = speel(CFG.koffieTeksten[zin].geluid, 'stem'); } }
      }
      if (p.x + PW > k.x + 2 && p.x < k.x + k.w - 2 && p.y + PH > k.y + 2 && p.y < k.y + k.h) {
        if (p.vy > 0 && p.y + PH - p.vy <= k.y + 8) { if (!k.stil) { speel('stamp'); stilStem(); vonk(k.x + 14, k.y, '#8fd0ff', 10); } k.stil = 300; p.vy = -4.6; }
        else if (!k.stil) au(false);
      }
    }
    // meeuw (kijkt in het plaatje naar links; vliegt hij naar rechts, dan spiegelen)
    const m = S.meeuw;
    if (m) {
      if (m.stil > 0) m.stil--;
      const a = Math.sin(S.t / 95); m.x = m.mx + a * m.br; m.yy = m.y + Math.sin(S.t / 26) * 9; m.kant = Math.cos(S.t / 95) > 0 ? 1 : -1;
      if (!m.stil && p.x + PW > m.x - 10 && p.x < m.x + 10 && p.y + PH > m.yy - 5 && p.y < m.yy + 6) {
        if (p.vy > 0 && p.y + PH - p.vy <= m.yy) { m.stil = 240; p.vy = -5; speel('stamp'); vonk(m.x, m.yy, '#ffffff', 10); }
        else au(false);
      }
    }
    // voorwerpen
    S.voorwerpen.forEach(it => {
      if (it.weg) return;
      if (p.x + PW > it.x - 8 && p.x < it.x + 8 && p.y + PH > it.y - 9 && p.y < it.y + 9) {
        const info = CFG.voorwerpen[it.id]; it.weg = true; S.punten += info.punten;
        if (info.powerup) S.harten = Math.min(5, S.harten + 1); else S.tas[it.id] = (S.tas[it.id] || 0) + 1;
        if (info.bruikbaar && !S.balk.includes(it.id)) { const leeg = S.balk.indexOf(null); if (leeg >= 0) { S.balk[leeg] = it.id; if (!S.balk[S.keus]) { S.keus = leeg; } S.keusT = S.t; } }
        const kracht = info.powerup || info.bruikbaar;
        speel(kracht ? 'powerup' : 'oppakken');
        if (!kracht || !S.gezien[it.id]) { S.popup = { soort: 'vondst', id: it.id, t: 0 }; stilStem(); }
        S.gezien[it.id] = true; vonk(it.x, it.y, it.id === 'hart' ? '#ff3b5c' : '#ffd23f', 12);
      }
    });
    // einde: voor de huisdeur staan
    if (EINDE && p.op && Math.abs(p.x + PW / 2 - EINDE.x) < 12) { S.klaar = true; stilStem(); speel('gewonnen'); }
    // volger en camera
    const beweegt = Math.abs(p.vx) > .3; S.spoor.push({ x: p.x, y: p.y, kant: p.kant, op: p.op, beweegt }); if (S.spoor.length > 40) S.spoor.shift();
    S.uit += ((beweegt ? 0 : -p.kant * 18) - S.uit) * .08;
    const doel = Math.max(0, Math.min(WORLD - W, p.x + PW / 2 - W / 2 + p.kant * 24));
    S.cam += (doel - S.cam) * .1;
  }

  /* ============================ 5. TEKENEN ============================ */
  const TURB = [[60, 34], [190, 29], [305, 38], [430, 31], [545, 35]];
  function tekenWereld() {
    const cam = Math.floor(S.cam), t = S.t;
    plaatje('lucht', 0, -Math.floor(cam * .03), 0);
    plaatje('zee', 0, -Math.floor(cam * .05), 112);
    const gw = 560, go = Math.floor(t / 14) % gw, gx = -Math.floor(cam * .05) - go;
    plaatje('zee_glinster', 0, gx, 112); plaatje('zee_glinster', 0, gx + gw, 112);
    TURB.forEach(([x], i) => { const sx = x - cam * .1; if (sx > -30 && sx < W + 30) plaatje('windmolen', (Math.floor(t / 7) + i * 3) % 8, sx - 19, 112 - 3 - 47); });
    plaatje('bomen_ver', 0, -Math.floor(cam * .22), 0);
    plaatje('bomen_midden', 0, -Math.floor(cam * .5), 0);
    const wf = Math.floor(t / 12) % 4; for (let x = -(cam % 64); x < W; x += 64) plaatje('water', wf, x, WATER - 12);
    plaatje('decor', 0, -cam, 0);
    const tx0 = Math.max(0, Math.floor(cam / T)), tx1 = Math.min(MW - 1, Math.floor((cam + W) / T));
    for (let ty = 0; ty < MH; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const gid = GROND[ty * MW + tx] & 0x1fffffff; if (gid > 0) plaatje('tegels', gid - 1, tx * T - cam, ty * T);
    }
    // voorwerpen
    S.voorwerpen.forEach((it, i) => {
      if (it.weg) return; const ix = Math.round(it.x - cam), iy = Math.round(it.y + Math.sin((t + i * 17) / 16) * 2);
      if (ix < -20 || ix > W + 20) return; plaatje('voorwerpen', CFG.voorwerpen[it.id].vakje, ix - 16, iy - 16);
    });
    // koffiemachine met tekstballon
    const k = S.koffie;
    if (k) {
      const kx = Math.round(k.x - cam); if (kx > -40 && kx < W + 10) {
        plaatje('koffiemachine', k.stil ? 2 : (Math.floor(t / 6) % 2), kx - 1, k.y - 4, { flipX: k.r > 0 });
        if (!k.stil && k.zin >= 0) {
          const zin = CFG.koffieTeksten[k.zin].tekst, bw = tekstBreedte(zin) + 8, bx = Math.max(2, Math.min(W - bw - 2, kx + 14 - bw / 2)), by = k.y - 22;
          blok(bx - 1, by - 1, bw + 2, 14, OUT); blok(bx, by, bw, 12, '#ffffff'); blok(kx + 13, by + 13, 4, 2, OUT); blok(kx + 14, by + 12, 2, 2, '#ffffff');
          tekst(zin, bx + 4, by + 3, OUT, 1, false);
        } else if (k.stil) tekst('Z Z', kx + 18, k.y - 12 - (Math.floor(t / 16) % 3), '#ffffff', 1);
      }
    }
    // figuren: eerst de volger, dan de speler
    const p = S.p, ander = S.wie === 'Opa' ? 'Oma' : 'Opa', sp = S.spoor[Math.max(0, S.spoor.length - 15)] || { x: p.x, y: p.y, kant: p.kant, op: true, beweegt: false };
    tekenFiguur(ander, sp.x + S.uit - cam, sp.y, sp.kant, sp.op, sp.beweegt || Math.abs(S.uit) > 2, 0);
    tekenFiguur(S.wie, p.x - cam, p.y, p.kant, p.op, Math.abs(p.vx) > .3, p.onkw);
    { const ax = Math.round(p.x - cam) + 3, ay = Math.round(p.y) - 12 + Math.round(Math.sin(t * .12)); blok(ax, ay, 7, 1, OUT); blok(ax + 1, ay, 5, 1, '#ffd23f'); blok(ax + 1, ay + 1, 5, 1, '#ffd23f'); blok(ax + 2, ay + 2, 3, 1, '#ffd23f'); blok(ax + 3, ay + 3, 1, 1, '#ffd23f'); }
    // meeuw
    const m = S.meeuw;
    if (m && m.yy !== undefined) { const mx = Math.round(m.x - cam); if (mx > -30 && mx < W + 30) plaatje('voorwerpen', CFG.meeuw[Math.floor(t / 9) % 2], mx - 16, Math.round(m.yy) - 16 - (m.stil ? Math.min(40, (240 - m.stil)) : 0), { flipX: m.kant > 0, opacity: m.stil ? 0.5 : 1 }); }
    // deeltjes
    S.deeltjes.forEach(q => blok(q.x - cam, q.y, 1, 1, q.k));
  }
  function tekenFiguur(wie, x, y, kant, op, beweegt, onkw) {
    if (onkw > 0 && (onkw >> 2) & 1) return;
    const f = F[wie], fr = !op ? f.springen : beweegt ? ((S.t >> 3) % 2 ? f.lopen2 : f.lopen1) : f.staan;
    blok(Math.round(x) - 1, Math.round(y) + PH - 1, 14, 2, '#000000', .25);
    plaatje('figuren', fr, Math.round(x) + F.verschuiving[0], Math.round(y) + F.verschuiving[1], { flipX: kant < 0 });
  }
  function tekenHud() {
    // bovenste rij: naam + harten links, punten rechts (alle drie op dezelfde hoogte)
    const naam = S.wie.toUpperCase(); tekst(naam, 8, 6, '#ffffff', 2);
    const hx = 8 + tekstBreedte(naam, 2) + 8;
    for (let i = 0; i < 5; i++) plaatje('voorwerpen', i < S.harten ? CFG.hartVol : CFG.hartLeeg, hx + i * 11 - 12, 9 - 12);
    const pt = String(S.punten).padStart(4, '0'); tekst(pt, W - 8 - tekstBreedte(pt, 2), 6, '#ffd23f', 2);
    if (S.boost > 0) { blok(8, 26, 52, 7, OUT); blok(9, 27, Math.round(50 * S.boost / 900), 5, '#ffc53a'); tekst('RIVELLA', 64, 26, '#ffffff', 1); }
    if (S.flits > 0) tekstM(F[S.wie].kan, W / 2, 44, '#ffffff', 2);
    if (S.t < 180 && LEVELNAAM) tekstM(LEVELNAAM.toUpperCase(), W / 2, 70, '#ffd23f', 2);
    if (S.klaar) return;   // op het eindscherm geen snelbalk en hulpregels
    tekenSnelbalk();
    // sneltoetsen: twee nette, gecentreerde rijen boven de snelbalk (eerste 10 seconden)
    if (S.t < 600) { CFG.hulpregels.forEach((r, i) => tekstM(r, W / 2, H - 74 + i * 12, '#ffffff', 1)); }
  }
  /* Snelbalk (zoals in Minecraft): vakjes onderaan, Z/X (of 1-5) om te kiezen, E om te gebruiken */
  const VAK = 26, VGAP = 3;
  function tekenSnelbalk() {
    const n = S.balk.length, bw = n * VAK + (n - 1) * VGAP, x0 = Math.round(W / 2 - bw / 2), y0 = H - VAK - 6;
    S.balk.forEach((id, i) => {
      const x = x0 + i * (VAK + VGAP), kies = i === S.keus;
      blok(x - 1, y0 - 1, VAK + 2, VAK + 2, OUT); blok(x, y0, VAK, VAK, '#22285e', .85); blok(x + 1, y0 + 1, VAK - 2, 1, '#3a4290');
      if (id) {
        plaatje('voorwerpen', CFG.voorwerpen[id].vakje, x + VAK / 2 - 16, y0 + VAK / 2 - 16);
        const n2 = S.tas[id] || 0; if (n2 > 1) tekst(String(n2), x + VAK - tekstBreedte(String(n2)) - 2, y0 + VAK - 9, '#ffffff', 1);
      }
      tekst(String(i + 1), x + 2, y0 + 2, kies ? '#ffd23f' : '#8a92d8', 1, false);
      if (kies) { blok(x - 2, y0 - 2, VAK + 4, 2, '#ffd23f'); blok(x - 2, y0 + VAK, VAK + 4, 2, '#ffd23f'); blok(x - 2, y0, 2, VAK, '#ffd23f'); blok(x + VAK, y0, 2, VAK, '#ffd23f'); }
    });
    tekst('Z', x0 - 14, y0 + 9, '#ffffff', 1); tekst('X', x0 + bw + 9, y0 + 9, '#ffffff', 1);
    const id = S.balk[S.keus];
    if (id && S.t - S.keusT < 120) tekstM(CFG.voorwerpen[id].naam + '  -  E = GEBRUIK', W / 2, y0 - 12, '#ffd23f', 1);
  }
  /* Effecten van bruikbare voorwerpen. Nieuw effect? Voeg hier een regel toe en gebruik de naam in config.js. */
  const EFFECTEN = {
    snelheid: () => { S.boost = 900; speel('powerup'); vonk(S.p.x + 6, S.p.y + 10, '#ffc53a', 14); return true; },
    leven:    () => { if (S.harten >= 5) return false; S.harten++; speel('powerup'); vonk(S.p.x + 6, S.p.y + 6, '#ff3b5c', 12); return true; }
  };
  function gebruik(id) {
    const info = CFG.voorwerpen[id]; if (!id || !info || !info.bruikbaar || !(S.tas[id] > 0)) return false;
    const eff = EFFECTEN[info.bruikbaar]; if (!eff || !eff()) return false;
    S.tas[id]--;
    if (S.tas[id] <= 0) { const i = S.balk.indexOf(id); if (i >= 0) S.balk[i] = null; }
    return true;
  }
  function kiesVak(i) { S.keus = (i + S.balk.length) % S.balk.length; S.keusT = S.t; speel('menu'); }
  function grootIcoon(id, cx, cy, sc) { plaatje('voorwerpen', CFG.voorwerpen[id].vakje, cx - 16 * sc, cy - 16 * sc, { width: 32 * sc, height: 32 * sc }); }
  function tekenPopup() {
    const m = S.popup; if (!m) return; m.t++;
    blok(0, 0, W, H, '#0a0818', .62);
    if (m.soort === 'vondst') {
      const info = CFG.voorwerpen[m.id], x = 80, y = 16, w = 320, h = 238, cy = y + 54;
      paneel(x, y, w, h);
      blok(W / 2 - 34, cy - 34, 68, 68, '#2c3478'); blok(W / 2 - 30, cy - 30, 60, 60, '#3a4290');
      grootIcoon(m.id, W / 2, cy + Math.round(Math.sin(m.t / 14) * 2), 3);
      tekstM(info.naam, W / 2, y + 104, '#ffffff', 2);
      afbreken(info.tekst, w - 32, 1).forEach((l, i) => tekstM(l, W / 2, y + 130 + i * 12, '#cfe6ff', 1));
      if (info.bruikbaar) tekstM('STAAT IN JE SNELBALK  -  E = GEBRUIK', W / 2, y + h - 30, '#ffd23f', 1);
      else if (!info.powerup) tekstM('IN JE TAS: ' + (S.tas[m.id] || 0), W / 2, y + h - 30, '#ffd23f', 1);
      if (m.t > 25) tekstM('SPATIE = DOOR', W / 2, y + h - 16, '#ffffff', 1);
    } else if (m.soort === 'tas') {
      const x = 50, y = 34, w = 380, h = 204; paneel(x, y, w, h); tekstM('TAS', W / 2, y + 10, '#ffd23f', 2);
      CFG.tas.forEach((id, i) => {
        const sx = 70 + i * 70, sy = y + 36, n = S.tas[id] || 0, kies = i === m.keus;
        blok(sx - 2, sy - 2, 64, 60, kies ? '#ffd23f' : OUT); blok(sx, sy, 60, 56, kies ? '#3a4290' : '#2c3478');
        if (n > 0) { grootIcoon(id, sx + 30, sy + 22, 1.5); tekstM('X' + n, sx + 30, sy + 44, '#ffffff', 1); } else tekstM('?', sx + 30, sy + 20, '#5a62a8', 2);
      });
      const id = CFG.tas[m.keus], n = S.tas[id] || 0, info = CFG.voorwerpen[id];
      tekstM(n > 0 ? info.naam : 'NOG NIET GEVONDEN', W / 2, y + 108, n > 0 ? '#ffffff' : '#8a92d8', 2);
      if (n > 0) afbreken(info.tekst, w - 32, 1).forEach((l, i) => tekstM(l, W / 2, y + 130 + i * 11, '#cfe6ff', 1));
      tekstM(info.bruikbaar && n > 0 ? 'ENTER = GEBRUIK' : n > 0 ? 'ENTER = BEKIJK' : '', W / 2, y + h - 26, '#ffd23f', 1);
      tekstM('PIJLTJES = KIEZEN   I = SLUITEN', W / 2, y + h - 14, '#ffffff', 1);
    } else if (m.soort === 'menu') {
      const x = 110, y = 40, w = 260, h = 190; paneel(x, y, w, h); tekstM('PAUZE', W / 2, y + 10, '#ffd23f', 2);
      MENU.forEach((r, i) => {
        const ry = y + 40 + i * 22, kies = i === m.keus;
        if (kies) blok(x + 10, ry - 4, w - 20, 17, '#3a4290');
        tekst(r.naam, x + 18, ry, kies ? '#ffd23f' : '#ffffff', 1);
        if (r.vol) {
          const bx = x + 130, bw = 80; blok(bx, ry + 1, bw, 6, OUT); blok(bx + 1, ry + 2, Math.round((bw - 2) * VOL[r.vol] / 100), 4, '#5cbcff');
          tekst(VOL[r.vol] + '%', bx + bw + 6, ry, '#ffffff', 1);
        }
      });
      tekstM('PIJLTJES = KIEZEN EN SCHUIVEN   ESC = VERDER', W / 2, y + h - 16, '#cfe6ff', 1);
    }
  }
  function tekenTitel() {
    S.t++; S.cam = 0; tekenWereld();
    blok(0, 0, W, H, '#0c0a28', .35);
    plaatje('figuren', F.Oma.staan, W / 2 - 66, 92, { width: 72, height: 120 });
    plaatje('figuren', F.Opa.staan, W / 2 - 6, 92, { width: 72, height: 120, flipX: true });
    tekstM('OPA & OMA', W / 2, 22, '#ffd23f', 4, '#a01c28');
    tekstM('45 JAAR GETROUWD', W / 2, 70, '#ffffff', 2);
    if ((tijd >> 5) % 2) tekstM('DRUK OP ENTER OF SPATIE', W / 2, 236, '#ffd23f', 2);
  }
  function tekenEinde() {
    blok(0, 100, W, 64, OUT); blok(0, 102, W, 60, '#22285e'); blok(0, 102, W, 2, '#ffd23f'); blok(0, 160, W, 2, '#ffd23f');
    tekstM(CFG.felicitatie, W / 2, 115, '#ffd23f', 2);
    tekstM('R = OPNIEUW SPELEN', W / 2, 142, '#ffffff', 1);
  }

  /* ---- menu (ESC) met volumeschuiven ---- */
  const MENU = [
    { naam: 'VERDER SPELEN', doe: () => { S.popup = null; } },
    { naam: 'MUZIEK', vol: 'muziek' },
    { naam: 'GELUID', vol: 'geluid' },
    { naam: 'STEM KOFFIE', vol: 'stem' },
    { naam: 'VOLLEDIG SCHERM', doe: () => { const d = document; if (!d.fullscreenElement) d.documentElement.requestFullscreen && d.documentElement.requestFullscreen(); else d.exitFullscreen(); } },
    { naam: 'OPNIEUW BEGINNEN', doe: () => { stilStem(); go('spel'); } }
  ];

  /* ============================ 6. INVOER ============================
     De knoppen staan in config.js (knoppen): per actie toetsenbord en controller samen.
     Eén toets kan bij meer acties horen (SPATIE = springen en bevestigen). Daarom lezen we
     elk beeld één keer met isButtonPressed() welke acties net zijn ingedrukt, en bepaalt
     de volgorde hieronder wat voorgaat. Zo gebeuren er nooit twee dingen tegelijk. */
  const druk = n => { try { return isButtonPressed(n); } catch (e) { return false; } };
  function sluitPopup() { S.popup = null; springDruk = false; }
  function invoerPopup() {
    const m = S.popup;
    if (m.soort === 'vondst') {
      if (m.t > 25 && (druk('bevestig') || druk('gebruik') || druk('terug'))) { S.popup = m.terug || null; springDruk = false; }
      return;
    }
    if (m.soort === 'tas') {
      if (druk('tas') || druk('terug')) sluitPopup();
      else if (druk('links')) { m.keus = (m.keus + CFG.tas.length - 1) % CFG.tas.length; speel('menu'); }
      else if (druk('rechts')) { m.keus = (m.keus + 1) % CFG.tas.length; speel('menu'); }
      else if (druk('bevestig') || druk('gebruik')) {
        const id = CFG.tas[m.keus], info = CFG.voorwerpen[id]; if (!(S.tas[id] > 0)) return;
        if (info.bruikbaar) { if (gebruik(id)) sluitPopup(); }
        else S.popup = { soort: 'vondst', id, t: 30, terug: m };
      }
      return;
    }
    if (m.soort === 'menu') {
      const r = MENU[m.keus];
      if (druk('menu') || druk('terug')) sluitPopup();
      else if (druk('omhoog')) { m.keus = (m.keus + MENU.length - 1) % MENU.length; speel('menu'); }
      else if (druk('omlaag')) { m.keus = (m.keus + 1) % MENU.length; speel('menu'); }
      else if ((druk('links') || druk('rechts')) && r.vol) {
        VOL[r.vol] = Math.max(0, Math.min(100, VOL[r.vol] + (druk('links') ? -10 : 10)));
        bewaarVolume(); zetMuziekVolume();
        if (r.vol === 'geluid') speel('oppakken'); if (r.vol === 'stem') { stilStem(); stem = speel(CFG.koffieTeksten[2].geluid, 'stem'); }
      }
      else if (druk('bevestig') && r.doe) { r.doe(); if (S.popup === m) S.popup = null; springDruk = false; }
    }
  }
  function invoer() {
    if (S.popup) { invoerPopup(); return; }
    if (druk('menu')) { S.popup = { soort: 'menu', keus: 0, t: 0 }; stilStem(); return; }
    if (druk('tas') && !S.klaar) { S.popup = { soort: 'tas', keus: 0, t: 0 }; stilStem(); return; }
    if (druk('springen')) springDruk = true;
    if (druk('wissel')) wissel();
    if (!S.klaar) {
      if (druk('vorige')) kiesVak(S.keus - 1);
      if (druk('volgende')) kiesVak(S.keus + 1);
      for (let i = 1; i <= Math.min(9, S.balk.length); i++) if (isKeyPressed(String(i))) kiesVak(i - 1);
      if (druk('gebruik')) { if (!gebruik(S.balk[S.keus])) S.keusT = S.t; }
    }
    if (druk('opnieuw')) { stilStem(); go('spel'); }
    if (druk('scherm')) MENU[4].doe();
  }
  window.addEventListener('keydown', e => { if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });

  /* ============================ 7. SCENES ============================
     titel -> spel -> einde -> spel ... Elke scene maakt zijn eigen objecten en
     events; go() ruimt die van de vorige scene op. De muziek loopt gewoon door. */
  function elkBeeld() { tijd++; if (tijd % 30 === 0) pasSchermAan(); }
  /* Vaste stap van 60 per seconde, los van de beeldsnelheid van de monitor. */
  function vasteStappen(lus) {
    let acc = 0;
    return () => { acc += Math.min(0.1, dt()); while (acc >= STEP) { lus(); acc -= STEP; } };
  }

  scene('titel', () => {
    nieuwSpel();   // de wereld op de achtergrond
    add([{
      update() {
        elkBeeld();
        if (druk('bevestig')) { startMuziek(); go('spel'); }
      },
      draw() { tekenTitel(); }
    }]);
  });

  scene('spel', () => {
    nieuwSpel(); springDruk = false;
    const stappen = vasteStappen(stap);
    add([{
      update() {
        elkBeeld(); invoer(); stappen();
        if (S.klaar) go('einde');   // deur gehaald (wordt in stap() gezet)
      },
      draw() { tekenWereld(); tekenHud(); tekenPopup(); }
    }]);
  });

  scene('einde', () => {
    const begin = tijd;
    const stappen = vasteStappen(stap);   // met S.klaar doet stap() alleen nog het vuurwerk
    add([{
      update() {
        elkBeeld(); stappen();
        // R altijd; ENTER/SPATIE/A pas na 1,5 seconde, zodat je niet per ongeluk doorspringt
        if (druk('opnieuw') || (tijd - begin > 90 && druk('bevestig'))) go('spel');
      },
      draw() { tekenWereld(); tekenHud(); tekenEinde(); }
    }]);
  });

  go('titel');
  window.__spel = () => ({ S, scene: getSceneName && getSceneName() });   // handig bij testen in de console
}

start();
