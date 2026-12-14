# Opa & Oma – De Tijdcapsule

2D pixel-platformgame voor het 45-jarig huwelijksfeest van "Opa" en "Oma" (12 december).
Level 1: thuis in Middelharnis, langs de huizen en het havenhoofd naar het strandje, over een luchtpad en terug door het dorp.
Later: level 2, het chalet bij Sion (trap met 134 treden, koffers, vergeten huissleutel).

## Techniek
- KAPLAY **v3001** (vastgezet in package.json, geen v4000), Vite, JavaScript (geen TypeScript).
- Resolutie 480x270, alleen hele schaalfactoren (behalve in de aanraakmodus, zie hieronder), texFilter "nearest", camera op hele pixels.
- Eigen fysica (geen body()): zie het commentaar boven stap() in src/main.js. Eén botsregel voor alle randen (EPS).
- Camera volgt horizontaal en verticaal, altijd op hele pixels. In de lucht een dode zone (geen schokken bij springen);
  staat de speler ergens op, dan kijkt de camera zo laag mogelijk (hoofd minstens 80 px onder de bovenrand), zodat je ziet wat eronder is.
- Alle teksten, punten, geluidsnamen en instellingen staan in src/config.js. De gebruiker bewerkt dat bestand zelf.
- Cache-busting: `__VERSIE__` (vite.config.js, nieuw per build/start) gaat via `vers()` achter alle plaatjes, geluiden en het level,
  zodat een browser nooit een oud plaatje bij een nieuw level gebruikt. Vangnet in `onLoad`: past een tegelblad niet
  (tegelhoogte klopt niet), dan een melding "Ververs met Ctrl+F5" in plaats van verschoven tegels.

## Level (Tiled-formaat .tmj, maar GEBOUWD door een script)
- Bron van level 1 is `tools/bouw_level1.mjs`; dat schrijft `public/assets/tiles/level1.tmj` en `tools/uitvoer/level1_overzicht.png`.
  Wijzigingen aan het level altijd in het script doen en opnieuw bouwen; niet met de hand in het .tmj (wordt overschreven). Zie docs/level.md.
- Het spel is een algemene afspeler van het .tmj, in de volgorde van de lagen:
  - afbeeldingslagen = achtergronden (parallax x/y, herhalen x, offset, eigenschap `drift`); kaartkleur = lucht erboven;
  - objectlaag met parallax (`Verte`) = verre objecten (windmolens, geanimeerde tegel);
  - tegellagen `Achter`, `Grond`, `Voorgrond` (Voorgrond vóór de figuren), `Botsing` = alleen onzichtbare muren;
  - objectlaag `Objecten`: start, einde, checkpoint, voorwerp, vijand (koffiemachine/meeuw, elk max. 1), hint, duwblok, platform,
    snoeiheg (rechthoek om een te hoge heg, eigenschap `laag`); objecten met plaatje zonder type = versiering (eigenschap `voor`).
- Tegel-eigenschappen staan in de tileset: `massief` of `platform` (van onderen doorheen, OMLAAG+SPRING = eraf).
  Of `ladder`: klimmen met omhoog/omlaag (telefoon: springknop = omhoog), zie `klimmen()` in main.js (`klimSnelheid` in config.js).
  Gebruikt: ijzeren klimbeugels van opzij gezien (`kaaibeugel_boven`/`kaaibeugel`, tegels 58-59) in kolom 121 tegen de kademuur
  van het havenhoofd, zodat je vanaf het bootje terug kunt. De frontale touwladder (56-57) is afgekeurd en ongebruikt.
- De capsule (einde) gaat pas open als alle herinneringen gevonden zijn (voorwerpen in `tas`, geen powerup, niet bruikbaar tenzij `herinnering: true`).

## Assets en tools
- `tiles/tegels.png`: ALLE tegels 16x16 (4 per rij). `sprites/objecten.png`: ALLE losse objecten, vakjes 96x96 (8 per rij), object midden-onder.
- Welk nummer wat is staat in `tools/lijsten.mjs`. GOUDEN REGEL: alleen achteraan toevoegen, nooit verplaatsen (anders klopt het level niet).
- Nieuwe beelden: tekening in `tools/teken_assets.mjs` (of `teken_figuren.mjs`), uitvoer naar `tools/uitvoer/`, gebruiker bekijkt, dan pas naar assets.
  Het script neemt wat al in assets staat ongewijzigd over (ook handmatige Aseprite-aanpassingen).
- Geluid dat we zelf maken: `tools/maak_chiptune.mjs`, `tools/maak_geluiden.mjs` (vooraf naar WAV, nooit synthese in het spel; bestaande WAV's worden overgeslagen).
- Foto's/tekeningen van de gebruiker omzetten: `tools/omzetten.mjs` (icoon, of `--foto` voor een grote afbeelding in de tas).
- Voorwerpen: icoon in `sprites/objects.png` (vakjes 32x32, 5 per rij, nu 4 rijen = `cellen: [5, 4]` in config.js; vakje = nummer in config),
  getekend als pixelkaart in `tools/teken_assets.mjs` deel 5. Grote tas-afbeelding in `assets/herinneringen/<sleutel>.png`,
  gemaakt met `tools/teken_herinneringen_v2.mjs` (hulpjes in `tools/teken_hulp.mjs`; `teken_herinneringen.mjs` = oudere voorstellen).
  Bronfoto's van de gebruiker: `tools/Object_input_afbeeldingen/<Naam>.png` (oudere in `bronnen/`).
- Bestaande bestanden in assets/ niet overschrijven of verwijderen zonder akkoord; nieuwe bestanden ernaast mag wel.

## Stijlregels (niet van afwijken)
- Alle tekst via het bitmaplettertype assets/font/letters_5x7.png (cellen 6x11, wit, met rand). Nooit browserfonts in het spel.
- Alle audio als bestanden in assets/audio. Geen geluidssynthese, geen spraak-API.
- Alle beelden als bewerkbare PNG's op 1x. Geen beelden in code tekenen.
- Teksten in het spel in het Nederlands, in hoofdletters waar het nu ook zo is.

## Spelgevoel (behouden)
- Coyote time 6 frames, sprongbuffer 6 frames, variabele spronghoogte, vaste stap van 60 per seconde.
- Opa en Oma wisselen met Q. Oma springt hoger, Opa kan duwen (kliko). De ander volgt (staat altijd ergens op, nooit in een muur).
- Loopbeelden op afgelegde afstand (`figuren.stap` in config.js), niet op een vaste snelheid.
- Snelbalk bovenaan in het midden, tussen sterren en score (Z/X of 1-5 kiezen, E gebruiken), tas met I, menu met Esc (volumes muziek/geluid/stem, HINTS aan/uit).
- Koffiemachine rijdt heen en weer en spreekt de zinnen uit config.js (eigen audiobestanden).

## Telefoon en tablet (aanraakmodus)
- Alleen aan bij `pointer: coarse` of een echte aanraking; uit bij een toets of controllerknop. Zonder aanraakscherm: geen knoppen, hele schaal, gewone teksten.
- Aan: `<body class="aanraak">`, spel zo groot mogelijk (gebroken schaal mag) tussen twee zijbalken met knoppen: links pijlen naast elkaar, rechts één kolom (springen, gebruiken, wissel); grootte `knopGrootte` in config.js (HTML-laag `#knoppen` in index.html,
  plaatje `sprites/knoppen.png`, vakjes 24x24: 0 links, 1 rechts, 2 springen, 3 gebruiken, 4 wissel, 5 tas (oud, ongebruikt), 6 menu, 7 blauwe krat; rij 1 = ingedrukt).
  Links/rechts/springen groen met dezelfde pijl, gebruiken geel. Geen omhoog/omlaag: in menu en tas tik je (1e tik kiezen, 2e tik openen; schuif en aan/uit meteen), van een steiger loop je af.
- Knoppen geven dezelfde acties als het toetsenbord (`KNOP_ACTIES` in main.js; `knopVast()`/`druk()` lezen ook `AANRAAK`). Tik op het canvas = `AANRAAK.tik` in spelpixels.
- Teksten op een aanraakscherm: `hulpregelsAanraak` en `aanraakTeksten` in config.js (hulpje `tt()`). Staande telefoon: `sprites/draai.png`.
- Online: GitHub Pages via `.github/workflows/pages.yml` (bij elke push naar main); `public/manifest.webmanifest` + `public/icoon.png` voor "Zet op beginscherm".

## Spellogica
- **Sterren (geen hartjes, bewust: past beter bij oudere spelers):** `sterren: 10` in config.js, pixelster 17x17 (vorm en dunne rand van Ster.png van de gebruiker, bredere vlakken licht/schaduw; "versie A") in 2 rijen van 5 naast de naam
  (objects.png vakje 16 = vol, 17 = leeg; 5/6 zijn de oude hartjes). Sterren verzamelen kan NIET.
  - Vijand (koffiemachine, meeuw): 1 ster eraf en terugstoten; heb je geen sterren meer, dan terug naar de laatste vlag.
  - Water: altijd terug naar de laatste vlag en 1 ster eraf (als je er nog een hebt).
  - Met 0 sterren speel je gewoon door (ze komen niet terug). Bij de capsule: `sterBonus` punten per overgebleven ster.
- **Voorwerpen** (config.js `voorwerpen`): herinnering (in `tas`, telt voor de capsule), `bruikbaar` (komt in de snelbalk, E = gebruiken),
  `powerup` (werkt direct). Extra vlaggen: `herinnering: true` (bruikbaar én herinnering), `blijft: true` (raakt niet op).
  Effecten in main.js (`EFFECTEN`): `snelheid` (Rivella: 15 s sneller en hoger), `leven`, `snoeien`.
- **Hints:** standaard UIT (`hintsStart: false`), aan/uit in het menu, bewaard in de browser met de volumes.
  Uit = hint-paaltjes en hun ballon weg en geen vanzelf-tips (te_zwaar, te_hoog). Meldingen in `altijdMelden`
  (capsule_dicht, snoeien_hier, alleen_opa) komen altijd, omdat ze antwoord geven op een handeling.
- **Heggenzaag:** herinnering én gereedschap, alleen voor Opa (`snoeien: true` in `figuren`; Oma krijgt de hint `alleen_opa`).
  Bij een te hoge heg (object `snoeiheg`) E drukken: de heg wordt `laag` (2) tegels hoog,
  zodat Opa en Oma erover kunnen. Bij elk nieuw spel staat de heg weer hoog (`herstelHeggen`). Bij de heg bewust GEEN hint (ook niet de te_hoog-melding); alleen `snoeien_hier` als je E drukt waar geen heg is. Geluid `snoeien.wav`.
- **Spronghoogte:** Opa ca. 3,5 tegels, Oma ca. 5, Oma met Rivella ca. 6. Een snoeiheg is daarom 8 tegels hoog.
- **De Blauwe Krat (= de tas):** in het spel heet de tas "DE BLAUWE KRAT" (blauwe AH-klapkrat van papa en mama). Voorwerp
  `blauwe_krat` (`krat: true`, objects.png vakje 18) ligt vlak na de start. Zonder krat kun je niets oppakken en niet openen
  (melding `geen_krat`); bij oppakken één keer het BEKIJK-kader met uitleg, daarna verschijnt de kratknop (telefoon).
  De krat zelf staat niet in `tas` en telt niet als herinnering. Interne namen (`S.tas`, actie `tas`) zijn gebleven.
- **Tas/krat-venster:** in het overzicht alleen de naam, geen herinneringstekst. ENTER = BEKIJK voor elk gevonden voorwerp (ook bruikbare),
  E = gebruiken (tas gaat dicht). Testmodus: `?tas` achter het adres = tas meteen open met alles erin.
- **Eindscherm:** eerst rustig de tas bekijken (I of tasknop; in de tas ENTER = bekijken, ESC/I = dicht). Nieuw spel alleen met
  ENTER/SPATIE (springknop op de telefoon) op het eindscherm zelf, na 1,5 s; tikken, R en andere toetsen doen daar niets. Na de capsule niets meer gebruiken.
- **Licentie:** `LICENSE` = alle rechten voorbehouden; alleen met toestemming, niet commercieel, altijd bronvermelding. `netlify.toml` staat klaar voor later.
- **Tas-venster (ENTER = BEKIJK):** grote afbeelding op 1x; hoger dan 84 px = links naast de tekst, anders erboven.

## Genomen besluiten (niet opnieuw voorstellen tenzij gevraagd)
- **Levels bouwt Claude**, met een script. De gebruiker bouwt niet zelf in Tiled, maar vraagt wijzigingen in gewone taal ("zet een herinnering boven de kisten"). Tiled hooguit om te kijken.
- **Beelden tekent Claude** met de tekenscripts in tools/. De gebruiker beoordeelt de uitvoer en mag zelf in Aseprite bijwerken.
- **Figuren:** de oorspronkelijke set (`sprites/characters.png`) blijft. Alternatieve sets B (realistisch) en C (karikatuur) naar foto's zijn afgewezen.
  `tools/teken_figuren.mjs` blijft bewaard voor later gebruik. Geen keuzemenu voor figuren in het spel.
- **Fysica:** `body()` van KAPLAY is onderzocht en afgewezen (vaste stap 1/50 s, niet instelbaar), dus eigen fysica op 60 per seconde.
- **Muziek op het titelscherm** kan pas na de eerste toets/klik (regel van de browser). Geaccepteerd, zo laten.
- **Voorwerp oppakken:** geen pop-up. Het voorwerp zweeft kort op met "+punten"; bekijken doe je in de tas (I).
- **Muziekkeuze** in het menu: Bach BWV 577 en BWV 846 als chiptune (WAV, gemaakt met `tools/maak_chiptune.mjs`).
- **Level 1:** 440x34 tegels (kade, haven, strand, luchtpad + dorp), straat 2 rijen boven de onderkant (1 rij aarde in beeld),
  11 herinneringen (elk voorwerp 1x, Rivella meerdere keren als powerup; stekkerdoosje boven de laatste sloot), teller in de HUD. De te hoge heg staat ná de heggenzaag.
- **Tas-afbeeldingen:** een afgeleide van de foto van de gebruiker (omzetten + vereenvoudigen naar een klein palet), niet met vormen
  'uitgerekend' en niet fotografisch. Ca. 3-4x zo hoog als Opa/Oma (33 px). Tekst alleen scherp overschrijven als hij plat op het voorwerp staat.

## Taal
Antwoord altijd in het Nederlands, ook in uitleg, vragen, plannen en samenvattingen.
Code, variabelenamen en commando's mogen in het Engels; commentaar in de code en commitberichten in het Nederlands.

## Werkwijze
- Werk in kleine stappen. Na elke stap moet `npm run dev` een speelbaar spel geven.
- Gebruik KAPLAY-functies waar dat kan (scene/go, add met componenten, area/body, anims, fixed, state, health, buttons, wait/tween).
- Verander geen bestanden in assets/ zonder het te vragen.
- Noem na elke stap wat ik in de browser moet testen, en stel een commitbericht voor.
- Leg keuzes kort in het Nederlands uit. Ik ben technisch, maar geen game-ontwikkelaar.
- Commit niet zelf; de gebruiker commit (en pusht naar GitHub) met het voorgestelde bericht.
- Testen zonder browservenster: Chrome headless via CDP met een script in de scratchpad; gebruik een ABSOLUUT pad voor `--user-data-dir`.
  Daarna altijd de Vite-server en Chrome weer stoppen.