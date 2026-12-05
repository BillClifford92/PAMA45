# Het level aanpassen

Level 1 wordt **gebouwd door een script**: `tools/bouw_level1.mjs`. Dat script is de bron van het level.

## Een wijziging vragen
Vraag het in gewone taal aan Claude, bijvoorbeeld:
- "Zet een extra herinnering (foto) op het dak van het schuurtje."
- "Maak de steiger bij het strand twee planken langer."
- "Het bootje gaat te snel, maak het rustiger."
- "Haal de meeuw weg" of "zet een tweede struik bij het tweede huis".

Claude past het juiste stukje van het script aan, bouwt het level opnieuw (`node tools/bouw_level1.mjs`) en test het.

## Het hele level bekijken
Na elke keer bouwen staat het hele level als één plaatje in `tools/uitvoer/level1_overzicht.png`
(7040 x 544 pixels, op ware grootte). Daarop zie je alle tegels, objecten en voorwerpen;
de rode lijntjes zijn de routes van de bewegende platforms. Je kunt er dus naar wijzen: "daar, boven de kisten".

## Hoe het level is opgebouwd
| Deel | Kolommen | Wat er is |
|---|---|---|
| Kade | 0 - 95 | huizen, sloot met steiger, heg, schuurtje met planken naar boven, vlot, koffiemachine, kliko |
| Haven | 96 - 170 | havenhoofd (kliko-puzzel), havenlicht met zwevende blokken, bootje, vlot omhoog, kistentrap |
| Strand | 171 - 296 | duinen, steiger over het water, zwevende planken omhoog, meeuw |
| Luchtpad en dorp | 297 - 439 | boog van planken hoog over het water (Rivella bovenin), huizen met balken in de lucht, de te hoge heg (snoeien met de heggenzaag), sloot met vlot, tijdcapsule |

Er liggen 10 herinneringen, elk één keer: floppy (schuurdak), De Houten Speelbal (hoge planken), molentje (achter de struik), heggenzaag (havenhoofd), Ha-Ra (bovenin bij het havenlicht), RC Sproul (hoge steiger), Pillen & Vitamines (plank boven de kisten), sinaasappelsap (duin), Makita en Bessola (zwevende planken bij het strand). Daarnaast 3x Rivella (bruikbaar). De heggenzaag is ook gereedschap: daarmee snoei je de te hoge heg in het dorp. Harten liggen er niet meer. De tijdcapsule gaat pas open als je alle herinneringen hebt.

## Optioneel: kijken in Tiled
Wil je het level in een editor bekijken (lagen aan/uit, objecten aanklikken)? Installeer **Tiled** (mapeditor.org)
en open `public/assets/tiles/level1.tmj`. Wijzig je daar iets, dan wordt dat bij de volgende keer bouwen
**overschreven** - meld het, dan neemt Claude het over in het script.

## Begrippen
- **Tegel**: blokje van 16x16 uit `tiles/tegels.png` (grond, heg, zand, basalt, planken). Bepaalt waar je kunt lopen.
- **Object**: los plaatje uit `sprites/objecten.png` (huis, kliko, bootje, hintpaal) of iets dat iets doet (voorwerp, vlag, vijand).
- **Afbeeldingslaag**: achtergrond (lucht, zee, bomen, dijk) die trager meeschuift dan de camera, voor diepte.
