/* =====================================================================
   WELKE TEGEL / WELK OBJECT STAAT OP WELK NUMMER
   Gedeeld door tools/teken_assets.mjs (tekenen) en tools/bouw_level1.mjs (level).

   GOUDEN REGEL: alleen ACHTERAAN toevoegen, nooit iets verplaatsen of weghalen.
   Een nummer is een plek in de PNG; schuift er iets op, dan klopt het level niet meer.
   ===================================================================== */

/* ---- tegels.png: 16x16, 4 per rij. Nummer = vakje (gid in het level = nummer + 1). ----
   eig: 'massief' (dicht), 'platform' (van onderen doorheen, erop staan), of niets (alleen beeld). */
export const TEGELS = [
  // 0-23: straat (de oorspronkelijke tileset.png)
  // per rij: links, midden, rechts, enkel (1 breed)
  ['straat_lb', 'massief'], ['straat_b', 'massief'], ['straat_rb', 'massief'], ['straat_1b', 'massief'],   // klinkers bovenop
  ['blok_l', 'massief'], ['blok', 'massief'], ['blok_r', 'massief'], ['blok_1', 'massief'],                 // grond met stenen
  ['blok2_l', 'massief'], ['blok2', 'massief'], ['blok2_r', 'massief'], ['blok2_1', 'massief'],
  ['aarde_l', 'massief'], ['aarde', 'massief'], ['aarde_r', 'massief'], ['aarde_1', 'massief'],             // direct onder de straat
  ['diep_l', 'massief'], ['diep', 'massief'], ['diep_r', 'massief'], ['diep_1', 'massief'],                 // dieper (donkerder)
  ['plank', 'platform'], ['leeg21'], ['leeg22'], ['leeg23'],
  // 24-47: haven (heg, paal, kaderand, riet, zand, basalt)
  ['heg_lb', 'massief'], ['heg_b', 'massief'], ['heg_rb', 'massief'], ['paal'],
  ['heg_l', 'massief'], ['heg_m', 'massief'], ['heg_r', 'massief'], ['kaderand', 'massief'],
  ['heg_lo', 'massief'], ['heg_o', 'massief'], ['heg_ro', 'massief'], ['riet'],
  ['zand_lb', 'massief'], ['zand_b', 'massief'], ['zand_rb', 'massief'], ['gras_zand', 'massief'],
  ['zand_l', 'massief'], ['zand', 'massief'], ['zand_r', 'massief'], ['zand_schelp', 'massief'],
  ['basalt_lb', 'massief'], ['basalt_b', 'massief'], ['basalt_rb', 'massief'], ['basalt', 'massief'],
  // 48-55: schuurtjes, losse blokken, duingras
  ['schuurdak_l', 'platform'], ['schuurdak', 'platform'], ['schuurdak_r', 'platform'], ['schuurwand'],
  ['basalt_los', 'massief'], ['kist', 'massief'], ['schuurwand_raam'], ['duingras'],
  // 56-57: touwladder aan de kadewand (eigenschap 'ladder': erop klimmen met omhoog/omlaag)
  ['touwladder_boven', 'ladder'], ['touwladder', 'ladder'],   // (niet meer gebruikt, zie kaaibeugel)
  // 58-59: ijzeren klimbeugels in de kademuur, van opzij gezien (eigenschap 'ladder')
  ['kaaibeugel_boven', 'ladder'], ['kaaibeugel', 'ladder']
];
export const TEGEL = Object.fromEntries(TEGELS.map(([naam], i) => [naam, i]));

/* ---- objecten.png: vakjes van 96x96, 8 per rij. Object staat midden-onder in zijn vakje. ----
   zak: hoeveel pixels het object in de grond staat (de onderste rijen van huizen zijn stoeprand). */
export const OBJECTEN = [
  { naam: 'hintpaal' }, { naam: 'kliko' }, { naam: 'kliko_duw' }, { naam: 'bankje' },
  { naam: 'infobord' }, { naam: 'havenlicht' }, { naam: 'riet' }, { naam: 'meerpaal' },
  { naam: 'strandstoel' }, { naam: 'tijdcapsule' }, { naam: 'vlag', zak: 3 }, { naam: 'struik', zak: 3 },
  { naam: 'huis_lantaarn', zak: 3 }, { naam: 'huis_rond', zak: 3 }, { naam: 'huis_vlag', zak: 3 }, { naam: 'huis_lamp', zak: 3 },
  { naam: 'huis_groot', zak: 3 }, { naam: 'lantaarn', zak: 2 }, { naam: 'paaltje', zak: 2 }, { naam: 'struik2', zak: 3 },
  { naam: 'bootje' }, { naam: 'vlot' }
];
export const OBJECT = Object.fromEntries(OBJECTEN.map((o, i) => [o.naam, i]));
export const OBJ_CEL = 96, OBJ_KOL = 8;
