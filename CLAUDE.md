# Opa & Oma – De Tijdcapsule

2D pixel-platformgame voor het 45-jarig huwelijksfeest van "Opa" en "Oma" (12 december).
Level 1: thuis in Middelharnis, langs de huizen naar het strandje bij het havenhoofd.
Later: level 2, het chalet bij Sion (trap met 134 treden, koffers, vergeten huissleutel).

## Techniek
- KAPLAY **v3001** (vastgezet in package.json, geen v4000), Vite, JavaScript (geen TypeScript).
- Resolutie 480x270, alleen hele schaalfactoren, texFilter "nearest", camera op hele pixels.
- Level uit Tiled (.tmj): lagen Grond (beeld), Botsing (massief), Objecten (start, einde, checkpoint, voorwerp, vijand).
- Alle teksten, punten, geluidsnamen en instellingen staan in src/config.js. De gebruiker bewerkt dat bestand zelf.

## Stijlregels (niet van afwijken)
- Alle tekst via het bitmaplettertype assets/font/letters_5x7.png (cellen 6x11, wit, met rand). Nooit browserfonts in het spel.
- Alle audio als bestanden in assets/audio. Geen geluidssynthese, geen spraak-API.
- Alle beelden als bewerkbare PNG's op 1x. Geen beelden in code tekenen.
- Teksten in het spel in het Nederlands, in hoofdletters waar het nu ook zo is.

## Spelgevoel (behouden)
- Coyote time 6 frames, sprongbuffer 6 frames, variabele spronghoogte, vaste stap van 60 per seconde.
- Opa en Oma wisselen met Q. Oma springt hoger. De ander volgt.
- Snelbalk onderaan (Z/X of 1-5 kiezen, E gebruiken), tas met I, menu met Esc (volumes muziek/geluid/stem).
- Koffiemachine rijdt heen en weer en spreekt de zinnen uit config.js (eigen audiobestanden).

## Taal
Antwoord altijd in het Nederlands, ook in uitleg, vragen, plannen en samenvattingen.
Code, variabelenamen en commando's mogen in het Engels; commentaar in de code en commitberichten in het Nederlands.

## Werkwijze
- Werk in kleine stappen. Na elke stap moet `npm run dev` een speelbaar spel geven.
- Gebruik KAPLAY-functies waar dat kan (scene/go, add met componenten, area/body, anims, fixed, state, health, buttons, wait/tween).
- Verander geen bestanden in assets/ zonder het te vragen.
- Noem na elke stap wat ik in de browser moet testen, en stel een commitbericht voor.
- Leg keuzes kort in het Nederlands uit. Ik ben technisch, maar geen game-ontwikkelaar.