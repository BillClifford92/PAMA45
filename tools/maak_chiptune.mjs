/* =====================================================================
   Maakt de chiptune van J.S. Bach, Prelude in C (BWV 846), als WAV-bestand.
   Dit is dezelfde muziek als in de oude HTML-testversie (musicTick), maar
   nu één keer vooraf uitgerekend: in het spel zelf wordt geen geluid
   gesynthetiseerd (zie CLAUDE.md), het spel speelt gewoon dit bestand af.

   Gebruik:   node tools/maak_chiptune.mjs  [uitvoerbestand]
   Standaard: public/assets/audio/bach_bwv846_chip.wav
   ===================================================================== */
import { writeFileSync } from 'node:fs';

const UIT = process.argv[2] || 'public/assets/audio/bach_bwv846_chip.wav';
const RATE = 22050;          // samples per seconde (mono)
const STAP = 0.135;          // lengte van één zestiende, zoals in de testversie

/* Noot (bijv. 'F#4') naar frequentie in Hz */
function noot(n) {
  const basis = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  let i = 1, acc = 0;
  if (n[1] === '#') { acc = 1; i = 2; } else if (n[1] === 'b') { acc = -1; i = 2; }
  const oct = +n.slice(i);
  return 440 * Math.pow(2, (basis[n[0]] + acc + (oct - 4) * 12) / 12);
}

/* De 31 maten: per maat vijf tonen (laag naar hoog) */
const MATEN = ['C4 E4 G4 C5 E5', 'C4 D4 A4 D5 F5', 'B3 D4 G4 D5 F5', 'C4 E4 G4 C5 E5', 'C4 E4 A4 E5 A5', 'C4 D4 F#4 A4 D5', 'B3 D4 G4 D5 G5', 'B3 C4 E4 G4 C5',
  'A3 C4 E4 G4 C5', 'D3 A3 D4 F#4 C5', 'G3 B3 D4 G4 B4', 'G3 Bb3 E4 G4 C#5', 'F3 A3 D4 A4 D5', 'F3 Ab3 D4 F4 B4', 'E3 G3 C4 G4 C5', 'E3 F3 A3 C4 F4',
  'D3 F3 A3 C4 F4', 'G2 D3 G3 B3 F4', 'C3 E3 G3 C4 E4', 'C3 G3 Bb3 C4 E4', 'F2 F3 A3 C4 E4', 'F#2 C3 A3 C4 Eb4', 'Ab2 F3 B3 C4 D4', 'G2 F3 G3 B3 D4',
  'G2 E3 G3 C4 E4', 'G2 D3 G3 C4 F4', 'G2 D3 G3 B3 F4', 'G2 Eb3 A3 C4 F#4', 'G2 E3 G3 C4 G4', 'G2 D3 G3 C4 F4', 'G2 D3 G3 B3 F4'].map(m => m.split(' ').map(noot));

const TOTAAL = Math.round(MATEN.length * 16 * STAP * RATE);
const mix = new Float64Array(TOTAAL);

/* Bandbegrensde golfvormen (som van boventonen tot de Nyquist-grens), zodat
   hoge tonen niet gaan 'kraken' bij 22 kHz. Piekhoogte ongeveer 1, zoals in WebAudio. */
function golf(soort, f, t) {
  const w = 2 * Math.PI * f * t, max = RATE / 2;
  let s = 0;
  for (let k = 1; k * f < max; k += 2) {
    if (soort === 'square') s += Math.sin(k * w) / k;
    else s += ((((k - 1) / 2) % 2) ? -1 : 1) * Math.sin(k * w) / (k * k);
  }
  return soort === 'square' ? s * 4 / Math.PI : s * 8 / (Math.PI * Math.PI);
}

/* Eén toon: begint op volume v en sterft exponentieel uit tot 0,0001 na d seconden.
   Wat voorbij het einde loopt, komt aan het begin terecht (naadloos rondlopen). */
function toon(f, start, d, soort, v) {
  const n = Math.round((d + 0.02) * RATE), s0 = Math.round(start * RATE);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const gain = t < d ? v * Math.pow(0.0001 / v, t / d) : 0;
    mix[(s0 + i) % TOTAAL] += gain * golf(soort, f, t);
  }
}

/* Zelfde patroon als musicTick() in de testversie */
for (let stap = 0; stap < MATEN.length * 16; stap++) {
  const maat = MATEN[Math.floor(stap / 16)], j = stap % 8, t = stap * STAP;
  const pat = [0, 1, 2, 3, 4, 2, 3, 4][j];
  if (j === 0) toon(maat[0], t, STAP * 8, 'triangle', 0.09);
  if (j === 1) toon(maat[1], t, STAP * 7, 'triangle', 0.05);
  if (pat >= 2) toon(maat[pat], t, STAP * 0.95, 'square', 0.025);
}

/* Normaliseren naar -1 dB en wegschrijven als 16-bit PCM WAV */
let piek = 0; for (const s of mix) piek = Math.max(piek, Math.abs(s));
const schaal = 0.89 / piek;
const data = Buffer.alloc(TOTAAL * 2);
for (let i = 0; i < TOTAAL; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mix[i] * schaal)) * 32767), i * 2);
const kop = Buffer.alloc(44);
kop.write('RIFF', 0); kop.writeUInt32LE(36 + data.length, 4); kop.write('WAVE', 8);
kop.write('fmt ', 12); kop.writeUInt32LE(16, 16); kop.writeUInt16LE(1, 20); kop.writeUInt16LE(1, 22);
kop.writeUInt32LE(RATE, 24); kop.writeUInt32LE(RATE * 2, 28); kop.writeUInt16LE(2, 32); kop.writeUInt16LE(16, 34);
kop.write('data', 36); kop.writeUInt32LE(data.length, 40);
writeFileSync(UIT, Buffer.concat([kop, data]));
console.log(`Klaar: ${UIT}  (${(TOTAAL / RATE).toFixed(1)} s, ${((44 + data.length) / 1e6).toFixed(1)} MB)`);
