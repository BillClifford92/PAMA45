/* =====================================================================
   Maakt korte geluidseffecten als WAV-bestand (één keer, vooraf).
   In het spel zelf wordt geen geluid gesynthetiseerd (zie CLAUDE.md).

   Gebruik:   node tools/maak_geluiden.mjs
   Maakt:     public/assets/audio/duwen.wav     (Opa duwt de kliko: laag geschraap)
              public/assets/audio/snoeien.wav   (de heggenzaag: zoemende motor met klapperend mes)
   Bestaat een bestand al, dan blijft het staan (opnieuw maken: eerst weggooien).
   ===================================================================== */
import { writeFileSync, existsSync } from 'node:fs';

const RATE = 22050;
function wav(pad, samples) {
  if (existsSync(pad)) { console.log('Bestaat al, overgeslagen: ' + pad); return; }
  let piek = 0; for (const s of samples) piek = Math.max(piek, Math.abs(s));
  const data = Buffer.alloc(samples.length * 2), f = 0.8 / (piek || 1);
  samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s * f)) * 32767), i * 2));
  const kop = Buffer.alloc(44);
  kop.write('RIFF', 0); kop.writeUInt32LE(36 + data.length, 4); kop.write('WAVE', 8); kop.write('fmt ', 12);
  kop.writeUInt32LE(16, 16); kop.writeUInt16LE(1, 20); kop.writeUInt16LE(1, 22); kop.writeUInt32LE(RATE, 24);
  kop.writeUInt32LE(RATE * 2, 28); kop.writeUInt16LE(2, 32); kop.writeUInt16LE(16, 34); kop.write('data', 36); kop.writeUInt32LE(data.length, 40);
  writeFileSync(pad, Buffer.concat([kop, data]));
  console.log('Klaar: ' + pad);
}

/* Duwen: lage driehoekstoon (90 Hz) plus gefilterde ruis, snel uitstervend */
{
  const n = Math.round(0.16 * RATE), s = new Float64Array(n);
  let ruis = 0, zaad = 12345;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, env = Math.exp(-t * 22);
    const tri = 2 * Math.abs(2 * ((t * 90) % 1) - 1) - 1;
    zaad = (zaad * 1103515245 + 12345) & 0x7fffffff;
    ruis = ruis * 0.85 + ((zaad / 0x7fffffff) * 2 - 1) * 0.15;   // laag gefilterde ruis (schuren)
    s[i] = env * (0.6 * tri + 1.6 * ruis);
  }
  wav('public/assets/audio/duwen.wav', s);
}

/* Snoeien: zaagtand van de motor (115 Hz + boventoon) die snel aan/uit klappert (het mes), met wat ruis */
{
  const n = Math.round(0.9 * RATE), s = new Float64Array(n);
  let zaad = 777, ruis = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, env = Math.min(1, t / 0.05) * Math.min(1, (0.9 - t) / 0.18);
    const toon = 115 + 10 * Math.sin(t * 9);   // motor zakt en trekt aan
    const zaag = 2 * ((t * toon) % 1) - 1, boven = 2 * ((t * toon * 2.01) % 1) - 1;
    const mes = 0.55 + 0.45 * Math.sign(Math.sin(t * 2 * Math.PI * 28));   // klapperend mes
    zaad = (zaad * 1103515245 + 12345) & 0x7fffffff;
    ruis = ruis * 0.6 + ((zaad / 0x7fffffff) * 2 - 1) * 0.4;
    s[i] = env * mes * (0.7 * zaag + 0.35 * boven + 0.5 * ruis);
  }
  wav('public/assets/audio/snoeien.wav', s);
}
