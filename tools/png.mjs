/* =====================================================================
   Kleine PNG-lezer en -schrijver zonder extra pakketten (alleen Node).
   Een beeld is { w, h, d } met d = Uint8Array RGBA (4 bytes per pixel).
   Gebruikt door tools/teken_assets.mjs en tools/omzetten.mjs.
   ===================================================================== */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import zlib from 'node:zlib';

export function nieuw(w, h) { return { w, h, d: new Uint8Array(w * h * 4) }; }

export function lees(pad) {
  const b = readFileSync(pad);
  let p = 8, w = 0, h = 0, diepte = 0, soort = 0, palet = null, trns = null; const idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), typ = b.toString('ascii', p + 4, p + 8), data = b.subarray(p + 8, p + 8 + len);
    if (typ === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); diepte = data[8]; soort = data[9]; if (data[12]) throw new Error('interlaced PNG wordt niet ondersteund: ' + pad); }
    else if (typ === 'PLTE') palet = data; else if (typ === 'tRNS') trns = data; else if (typ === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  if (diepte !== 8) throw new Error('alleen 8-bit PNG: ' + pad);
  const kanalen = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[soort], bpp = kanalen, rij = w * bpp;
  const ruw = zlib.inflateSync(Buffer.concat(idat)), uit = new Uint8Array(rij * h);
  for (let y = 0; y < h; y++) {
    const f = ruw[y * (rij + 1)], src = y * (rij + 1) + 1;
    for (let x = 0; x < rij; x++) {
      const a = x >= bpp ? uit[y * rij + x - bpp] : 0, bo = y ? uit[(y - 1) * rij + x] : 0, c = x >= bpp && y ? uit[(y - 1) * rij + x - bpp] : 0;
      let v = ruw[src + x];
      if (f === 1) v += a; else if (f === 2) v += bo; else if (f === 3) v += (a + bo) >> 1;
      else if (f === 4) { const pp = a + bo - c, pa = Math.abs(pp - a), pb = Math.abs(pp - bo), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? bo : c; }
      uit[y * rij + x] = v & 255;
    }
  }
  const im = nieuw(w, h);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    if (soort === 6) { im.d.set(uit.subarray(i * 4, i * 4 + 4), o); }
    else if (soort === 2) { im.d[o] = uit[i * 3]; im.d[o + 1] = uit[i * 3 + 1]; im.d[o + 2] = uit[i * 3 + 2]; im.d[o + 3] = 255; }
    else if (soort === 3) { const k = uit[i]; im.d[o] = palet[k * 3]; im.d[o + 1] = palet[k * 3 + 1]; im.d[o + 2] = palet[k * 3 + 2]; im.d[o + 3] = trns && k < trns.length ? trns[k] : 255; }
    else if (soort === 0) { im.d[o] = im.d[o + 1] = im.d[o + 2] = uit[i]; im.d[o + 3] = 255; }
    else if (soort === 4) { im.d[o] = im.d[o + 1] = im.d[o + 2] = uit[i * 2]; im.d[o + 3] = uit[i * 2 + 1]; }
  }
  return im;
}

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
function crc(buf) { let c = -1; for (const x of buf) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function stuk(typ, data) { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(typ), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); }

export function schrijf(pad, im) {
  mkdirSync(dirname(pad), { recursive: true });
  const kop = Buffer.alloc(13); kop.writeUInt32BE(im.w, 0); kop.writeUInt32BE(im.h, 4); kop[8] = 8; kop[9] = 6;
  const ruw = Buffer.alloc((im.w * 4 + 1) * im.h);
  for (let y = 0; y < im.h; y++) Buffer.from(im.d.buffer, im.d.byteOffset + y * im.w * 4, im.w * 4).copy(ruw, y * (im.w * 4 + 1) + 1);
  writeFileSync(pad, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), stuk('IHDR', kop), stuk('IDAT', zlib.deflateSync(ruw, { level: 9 })), stuk('IEND', Buffer.alloc(0))]));
}

/* ---- tekenhulpjes (alles op hele pixels, geen zachte randen) ---- */
export function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 255]; }
export function zet(im, x, y, kleur) {
  x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= im.w || y >= im.h) return;
  const k = Array.isArray(kleur) ? kleur : hex(kleur); im.d.set(k, (y * im.w + x) * 4);
}
export function haal(im, x, y) { if (x < 0 || y < 0 || x >= im.w || y >= im.h) return [0, 0, 0, 0]; const o = (y * im.w + x) * 4; return [im.d[o], im.d[o + 1], im.d[o + 2], im.d[o + 3]]; }
export function blok(im, x, y, w, h, kleur) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) zet(im, x + i, y + j, kleur); }
export function plak(doel, bron, dx, dy, sx = 0, sy = 0, w = bron.w, h = bron.h) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = haal(bron, sx + i, sy + j); if (c[3]) zet(doel, dx + i, dy + j, c); }
}
/* Vergroot (alleen om zelf te bekijken) */
export function vergroot(im, f) { const u = nieuw(im.w * f, im.h * f); for (let y = 0; y < u.h; y++) for (let x = 0; x < u.w; x++) u.d.set(haal(im, Math.floor(x / f), Math.floor(y / f)), (y * u.w + x) * 4); return u; }
