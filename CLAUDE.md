# Opa & Oma – De Tijdcapsule

2D pixel-platformgame voor het 45-jarig huwelijksfeest van "Opa" en "Oma" (12 december).
Level 1: thuis in Middelharnis, langs de huizen naar het strandje bij het havenhoofd.
Later: level 2, het chalet bij Sion (trap met 134 treden, koffers, vergeten huissleutel).

## Techniek
- KAPLAY **v3001** (vastgezet in package.json, geen v4000), Vite, JavaScript (geen TypeScript).
- Resolutie 480x270, alleen hele schaalfactoren, texFilter "nearest", camera op hele pixels.
- Eigen fysica (geen body()): zie het commentaar boven stap() in src/main.js. Eén botsregel voor alle randen (EPS).
- Camera volgt horizontaal en verticaal, altijd op hele pixels. In de lucht een dode zone (geen schokken bij springen);
  staat de speler ergens op, dan kijkt de camera zo laag mogelijk (hoofd minstens 80 px onder de bovenrand), zodat je ziet wat eronder is.
- Alle teksten, punten, geluidsnamen en instellingen staan in src/config.js. De gebruiker bewerkt dat bestand zelf.

## Level (Tiled-formaat .tmj, maar GEBOUWD door een script)
- Bron van level 1 is `tools/bouw_level1.mjs`; dat schrijft `public/assets/tiles/level1.tmj` en `tools/uitvoer/level1_overzicht.png`.
  Wijzigingen aan het level altijd in het script doen en opnieuw bouwen; niet met de hand in het .tmj (wordt overschreven). Zie docs/level.md.
- Het spel is een algemene afspeler van het .tmj, in de volgorde van de lagen:
  - afbeeldingslagen = achtergronden (parallax x/y, herhalen x, offset, eigenschap `drift`); kaartkleur = lucht erboven;
  - objectlaag met parallax (`Verte`) = verre objecten (windmolens, geanimeerde tegel);
  - tegellagen `Achter`, `Grond`, `Voorgrond` (Voorgrond vóór de figuren), `Botsing` = alleen onzichtbare muren;
  - objectlaag `Objecten`: start, einde, checkpoint, voorwerp, vijand (koffiemachine/meeuw), hint, duwblok, platform; objecten met plaatje zonder type = versiering (eigenschap `voor`).
- Tegel-eigenschappen staan in de tileset: `massief` of `platform` (van onderen doorheen, OMLAAG+SPRING = eraf).
- De capsule (einde) gaat pas open als alle herinneringen gevonden zijn (voorwerpen in `tas`, niet bruikbaar/powerup).

## Assets en tools
- `tiles/tegels.png`: ALLE tegels 16x16 (4 per rij). `sprites/objecten.png`: ALLE losse objecten, vakjes 96x96 (8 per rij), object midden-onder.
- Welk nummer wat is staat in `tools/lijsten.mjs`. GOUDEN REGEL: alleen achteraan toevoegen, nooit verplaatsen (anders klopt het level niet).
- Nieuwe beelden: tekening in `tools/teken_assets.mjs` (of `teken_figuren.mjs`), uitvoer naar `tools/uitvoer/`, gebruiker bekijkt, dan pas naar assets.
  Het script neemt wat al in assets staat ongewijzigd over (ook handmatige Aseprite-aanpassingen).
- Geluid dat we zelf maken: `tools/maak_chiptune.mjs`, `tools/maak_geluiden.mjs` (vooraf naar WAV, nooit synthese in het spel).
- Foto's/tekeningen van de gebruiker omzetten: `tools/omzetten.mjs` (icoon, of `--foto` voor een grote afbeelding in de tas).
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
- Snelbalk onderaan (Z/X of 1-5 kiezen, E gebruiken), tas met I, menu met Esc (volumes muziek/geluid/stem).
- Koffiemachine rijdt heen en weer en spreekt de zinnen uit config.js (eigen audiobestanden).

## Genomen besluiten (niet opnieuw voorstellen tenzij gevraagd)
- **Levels bouwt Claude**, met een script. De gebruiker bouwt niet zelf in Tiled, maar vraagt wijzigingen in gewone taal ("zet een herinnering boven de kisten"). Tiled hooguit om te kijken.
- **Beelden tekent Claude** met de tekenscripts in tools/. De gebruiker beoordeelt de uitvoer en mag zelf in Aseprite bijwerken.
- **Figuren:** de oorspronkelijke set (`sprites/characters.png`) blijft. Alternatieve sets B (realistisch) en C (karikatuur) naar foto's zijn afgewezen.
  `tools/teken_figuren.mjs` blijft bewaard voor later gebruik. Geen keuzemenu voor figuren in het spel.
- **Fysica:** `body()` van KAPLAY is onderzocht en afgewezen (vaste stap 1/50 s, niet instelbaar), dus eigen fysica op 60 per seconde.
- **Muziek op het titelscherm** kan pas na de eerste toets/klik (regel van de browser). Geaccepteerd, zo laten.
- **Voorwerp oppakken:** geen pop-up. Het voorwerp zweeft kort op met "+punten"; bekijken doe je in de tas (I).
- **Muziekkeuze** in het menu: Bach BWV 577 en BWV 846 als chiptune (WAV, gemaakt met `tools/maak_chiptune.mjs`).
- **Level 1:** 280x34 tegels (kade, haven, strand), straat 2 rijen boven de onderkant (1 rij aarde in beeld), 8 herinneringen, teller in de HUD.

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