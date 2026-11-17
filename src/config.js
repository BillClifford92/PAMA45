/* =====================================================================
   OPA & OMA - INSTELLINGEN EN TEKSTEN
   Dit is het bestand om zelf aan te passen. Code hoef je niet te lezen.
   Alle paden zijn relatief aan index.html (de bestanden staan in public/assets).
   ===================================================================== */
export const SPEL = {

  /* ---------- Level ----------
     Het level wordt GEBOUWD door tools/bouw_level1.mjs (zie docs/level.md); niet met de hand bewerken,
     want bij de volgende keer bouwen wordt het overschreven. Vraag een wijziging, dan past Claude het script aan.
     Het .tmj-bestand bevat alles van het level: tegels, objecten én de achtergronden (afbeeldingslagen). */
  level: 'assets/tiles/level1.tmj',
  tegelmap: 'assets/tiles/',              // map waarin het .tmj-bestand staat (afbeeldingen daarin zijn relatief daaraan)

  /* ---------- Afbeeldingen (de rest staat in het levelbestand) ---------- */
  plaatjes: {
    figuren:       { pad: 'assets/sprites/characters.png', cellen: [4, 2] },   // kolommen x rijen
    voorwerpen:    { pad: 'assets/sprites/objects.png',    cellen: [5, 2] },
    koffiemachine: { pad: 'assets/sprites/koffiemachine.png', cellen: [3, 1] },
    water:         { pad: 'assets/achtergrond/water.png',     cellen: [4, 1] }  // golfjes op het waterniveau
  },

  /* Bitmaplettertype: cellen van 6x11 (letter 5x7 linksboven op rij 1, staartjes tot rij 9, 1 pixel tussenruimte).
     Tekenvolgorde in de afbeelding staat hieronder bij 'tekens' (16 per rij). Teken wit; het spel kleurt zelf in. */
  lettertype: {
    pad: 'assets/font/letters_5x7.png',
    cel: [6, 11],
    tekens: ' !"%&\'()*+,-./0123456789:;<=>?ABCDEFGHIJKLMNOPQRSTUVWXYZ[]_abcdefghijklmnopqrstuvwxyz'
  },

  /* Figuren: welk vakje in characters.png (telt vanaf 0, rij voor rij).
     lopen: de loopbeelden na elkaar; vallen/duw zijn optioneel (anders springen/lopen).
     duwen: true = kan een duwblok (de kliko) verschuiven. sprong: kracht (hoger = hoger springen). */
  figuren: {
    Opa: { staan: 0, lopen: [1, 2], springen: 3, sprong: 6.2, duwen: true,  kan: 'OPA KAN DUWEN' },
    Oma: { staan: 4, lopen: [5, 6], springen: 7, sprong: 7.3, duwen: false, kan: 'OMA SPRINGT HOGER' },
    stap: 16,                // elke zoveel pixels lopen het volgende loopbeeld (hoger = rustiger benen)
    // waar staat de linkerbovenhoek van het vakje (24x40) ten opzichte van de botsdoos (12x32)?
    verschuiving: [-6, -5]
  },

  /* ---------- Geluid ----------
     Zet je eigen opnames op deze plekken (mp3, wav of ogg; pas dan de extensie hier aan).
     Ontbreekt een bestand, dan speelt het spel gewoon verder zonder dat geluid. */
  geluid: {
    muziek_bwv_577:   'assets/audio/bach_bwv577.mp3',      // bijv. Bach BWV 577 (8-bit)
    music_bwv_846: 'assets/audio/bach_bwv846_chip.wav', // Bach BWV 846 als chiptune (gemaakt met tools/maak_chiptune.mjs)
    sprong:   'assets/audio/sprong.wav',
    oppakken: 'assets/audio/oppakken.wav',
    powerup:  'assets/audio/powerup.wav',
    au:       'assets/audio/au.wav',
    plons:    'assets/audio/plons.wav',
    wissel:   'assets/audio/wissel.wav',
    vlag:     'assets/audio/vlag.wav',
    stamp:    'assets/audio/stamp.wav',
    menu:     'assets/audio/menu.wav',
    gewonnen: 'assets/audio/gewonnen.wav',
    koffie_1: 'assets/audio/koffie_1.wav',    // robotstem: "Koffiebonen bijvullen!"
    koffie_2: 'assets/audio/koffie_2.wav',    // robotstem: "Reservoir vullen!"
    koffie_3: 'assets/audio/koffie_3.wav',     // robotstem: "Lekbakje legen!"
    koffie_4: 'assets/audio/koffie_4.wav',    // robotstem: "Koffieprut bakje is vol!"
    koffie_5: 'assets/audio/koffie_5.wav',    // robotstem: "Lekbakje legen!"
    duwen:    'assets/audio/duwen.wav'        // Opa duwt de kliko (gemaakt met tools/maak_geluiden.mjs)
  },
  volumeStart: { muziek: 60, geluid: 80, stem: 90 },   // procenten

  /* Muziekstukken waaruit je kiest in het menu (Esc > MUZIEKSTUK).
     geluid = een naam uit het blok 'geluid' hierboven. Het eerste stuk speelt standaard. */
  muziekstukken: [
    { naam: 'BACH BWV 577',      geluid: 'muziek_bwv_577' },
    { naam: 'BACH BWV 846', geluid: 'music_bwv_846' }
  ],

  /* ---------- Koffiemachine ---------- */
  koffieTeksten: [
    { tekst: 'KOFFIEBONEN ZIJN OP!'    , geluid: 'koffie_1' },
    { tekst: 'WATERRESERVOIR IS LEEG!!', geluid: 'koffie_2' },
    { tekst: 'LEKBAKJE IS VOL!',          geluid: 'koffie_3' },
    { tekst: 'KOFFIEPRUT OPVANGBAKJE IS VOL!',          geluid: 'koffie_4' },
    { tekst: 'MOET NU ONTKALKEN!',          geluid: 'koffie_5' }        
  ],

  /* ---------- Voorwerpen ----------
     vakje = positie in objects.png. Teksten zijn nog voorbeeldtekst: vul eigen herinneringen in. */
  voorwerpen: {
    foto:    { vakje: 0, punten: 50,  naam: 'DE TROUWFOTO',            tekst: 'Voorbeeldtekst: hier komt een herinnering aan de trouwdag. Vervang deze tekst door jullie eigen verhaal.' },
    ringen:  { vakje: 1, punten: 100, naam: 'DE TROUWRINGEN',          tekst: 'Voorbeeldtekst: 45 jaar geleden gingen deze ringen om. Hier komt een persoonlijke anekdote.' },
    koffie:  { vakje: 2, punten: 20,  naam: 'EEN BAKKIE KOFFIE',       tekst: 'Voorbeeldtekst: geen dag zonder koffie! (De koffiemachine is het daar niet altijd mee eens...)' },
    schelp:  { vakje: 3, punten: 10,  naam: 'SCHELP VAN HET STRANDJE', tekst: 'Voorbeeldtekst: een herinnering aan wandelingen langs het Haringvliet bij het havenhoofd.' },
    rivella: { vakje: 4, punten: 50,  naam: 'RIVELLA',                 tekst: 'Een flinke slok energie: 15 seconden sneller lopen en hoger springen. Kies hem in de snelbalk en druk op E.', bruikbaar: 'snelheid' },
    hart:    { vakje: 5, punten: 0,   naam: 'EXTRA HART',              tekst: 'Een hartje erbij!', powerup: true }
  },
  /* bruikbaar: voorwerp komt in de snelbalk en werkt met E. Effecten: 'snelheid' (zoals Rivella) of 'leven' (+1 hart).
     powerup: true = werkt direct bij oppakken (komt niet in tas of snelbalk).
     afbeelding (optioneel): een grotere PNG (max. ca. 120x72) die in de tas wordt getoond, bijv.
       afbeelding: 'assets/herinneringen/trouwfoto.png'   (maken van een foto: zie tools/omzetten.mjs)
     NIEUW VOORWERP: icoon in een vrij vakje van objects.png, een regel hierboven, eventueel in 'tas',
     en in Tiled een object met Type 'voorwerp' en als Naam de sleutel (bijv. 'foto').
     WEGHALEN: haal de regel hierboven en uit 'tas' weg; objecten in Tiled zonder regel worden overgeslagen. */
  tas: ['foto', 'ringen', 'koffie', 'schelp', 'rivella'],     // volgorde van de vakjes in de tas (zoveel als je wilt)
  snelbalkVakjes: 5,                                          // aantal vakjes onderaan het scherm

  /* Sneltoetsen-uitleg bij de start (maximaal ca. 75 tekens per regel) */
  hulpregels: [
    'PIJLTJES = LOPEN   SPATIE = SPRINGEN   Q = WISSEL OPA/OMA',
    'Z/X = KIES IN SNELBALK   E = GEBRUIK   I = TAS   ESC = MENU'
  ],
  hartVol: 5, hartLeeg: 6, meeuw: [7, 8],                     // vakjes in objects.png

  /* ---------- Hints ----------
     Teksten van de hint-paaltjes. In Tiled: een object (plaatje 'hintpaal') met Type 'hint'
     en als Naam een sleutel hieronder. Sommige hints komen ook vanzelf als iets niet lukt:
     te_zwaar (Oma duwt de kliko), te_hoog (Opa staat te lang voor een hoge muur). */
  hints: {
    oma_hoger: 'OMA SPRINGT HOGER! TE HOOG VOOR OPA? DRUK OP Q.',
    kliko:     'OPA KAN DE KLIKO DUWEN. ZET HEM TEGEN HET HAVENHOOFD ALS OPSTAPJE!',
    steiger:   'SPRING VAN ONDEREN OP DE STEIGER. OMLAAG + SPRINGEN = ER WEER AF.',
    te_zwaar:  'TE ZWAAR VOOR OMA! WISSEL MET Q: OPA KAN DUWEN.',
    te_hoog:   'TE HOOG! WISSEL MET Q NAAR OMA, OF ZOEK EEN OPSTAPJE.',
    bootje:    'SPRING OP HET BOOTJE: HET VAART JE NAAR DE OVERKANT.',
    hoog:      'HOOG DAAR... MET DE ZWEVENDE PLANKEN KOM JE BOVENIN.',
    zoeken:    'ZOEK GOED: SOMMIGE HERINNERINGEN LIGGEN HOOG OF VERSTOPT.',
    capsule_dicht: 'DE TIJDCAPSULE IS NOG DICHT: NOG {N} HERINNERING(EN) TE VINDEN!'
  },

  /* ---------- Duwblokken (alleen wie 'duwen: true' heeft, kan ze verschuiven) ----------
     In Tiled: een object (plaatje 'kliko') met Type 'duwblok' en als Naam een sleutel hieronder.
     Het plaatje komt uit het object zelf; tijdens het duwen het vakje direct erna. breedte/hoogte = botsdoos. */
  duwblokken: {
    kliko: { breedte: 22, hoogte: 30, snelheid: 1.1 }
  },

  /* ---------- Bewegende platforms ----------
     In het level: object (plaatje 'bootje' of 'vlot') met Type 'platform', Naam = sleutel hieronder,
     en eigenschappen dx, dy (afstand in pixels) en tijd (seconden voor één keer heen en terug).
     breedte = waar je op kunt staan; boven = hoe hoog dat boven de onderkant van het plaatje ligt. */
  platforms: {
    bootje: { breedte: 40, boven: 13 },
    vlot:   { breedte: 34, boven: 9 }
  },

  /* ---------- Knoppen ----------
     Per actie: welke toetsen (keyboard) en welke controllerknoppen (gamepad).
     Een toets mag bij meer acties staan (SPATIE = springen en bevestigen); het spel kiest zelf wat voorgaat.
     Controllernamen: south (A), east (B), west (X), north (Y), lshoulder, rshoulder, start, dpad-up/down/left/right.
     De linker stick loopt altijd mee; de cijfers 1-5 kiezen altijd een vakje in de snelbalk. */
  knoppen: {
    links:    { keyboard: ['left', 'a'],         gamepad: ['dpad-left'] },
    rechts:   { keyboard: ['right', 'd'],        gamepad: ['dpad-right'] },
    omhoog:   { keyboard: ['up', 'w'],           gamepad: ['dpad-up'] },     // in menu's
    omlaag:   { keyboard: ['down', 's'],         gamepad: ['dpad-down'] },   // in menu's, en met springen: van een steiger af
    springen: { keyboard: ['space', 'up', 'w'],  gamepad: ['south'] },
    bevestig: { keyboard: ['enter', 'space'],    gamepad: ['south', 'start'] },
    terug:    { keyboard: ['escape'],            gamepad: ['east'] },        // pop-up sluiten
    wissel:   { keyboard: ['q', 'tab', 'shift'], gamepad: ['west'] },
    vorige:   { keyboard: ['z'],                 gamepad: ['lshoulder'] },
    volgende: { keyboard: ['x'],                 gamepad: ['rshoulder'] },
    gebruik:  { keyboard: ['e', 'c'],            gamepad: ['east'] },
    tas:      { keyboard: ['i'],                 gamepad: ['north'] },
    menu:     { keyboard: ['escape'],            gamepad: ['start'] },
    opnieuw:  { keyboard: ['r'] },
    scherm:   { keyboard: ['f'] }
  },

  /* ---------- Einde ---------- */
  felicitatie: 'GEFELICITEERD MET 45 JAAR GETROUWD!'
};
