# Opa & Oma – De Tijdcapsule (KAPLAY-versie)

## Starten
1. Dubbelklik op **start_spel.bat**. Er opent een zwart venster (de mini-webserver) en daarna de browser.
2. Klaar met spelen? Sluit het zwarte venster.

Waarom een server? Browsers laten een los HTML-bestand (file://) geen plaatjes, geluiden of levels inlezen. `serve.ps1` is een kleine server die alleen op deze computer bereikbaar is. Alternatief: VS Code met de extensie *Live Server*.

## Mappen
| Map / bestand | Wat | Bewerken met |
|---|---|---|
| `src/config.js` | Alle teksten, punten, bestandsnamen, felicitatie, sprongkracht | Kladblok / VS Code |
| `assets/tiles/level1.tmj` + `tileset.png` | Level: lagen *Grond* (beeld), *Botsing* (massief), *Objecten* (start, einde, vlaggen, voorwerpen, vijanden) | Tiled + Aseprite/Pixelorama |
| `assets/sprites/characters.png` | Opa (rij 1) en Oma (rij 2): staan, lopen 1, lopen 2, springen. Cellen 24x40, kijkrichting rechts | Aseprite/Pixelorama |
| `assets/sprites/objects.png` | Voorwerpen, harten, meeuw (2 frames, kijkt naar links). Cellen 32x32 | idem |
| `assets/sprites/koffiemachine.png` | 3 frames van 32x40: lopen 1, lopen 2, verdoofd (kijkt naar links) | idem |
| `assets/achtergrond/` | Lucht, zee, glinstering, verre en middelste bomen, windmolen (8 frames), water (4 frames, naadloos), decor (huizen, heg, lantaarns: één plaat zo breed als het level) | idem |
| `assets/font/letters_5x7.png` | Bitmaplettertype, cellen 6x11, wit. Volgorde staat in `config.js` bij `tekens` | idem |
| `assets/audio/` | Alle geluiden. Nu tijdelijke piepjes; vervang ze door je eigen opnames | – |

## Afspraken bij het bewerken
- Houd celmaten en aantallen gelijk, of pas `cellen` aan in `config.js`.
- Pixelkunst op 1x opslaan (niet vergroot), PNG met transparantie.
- Nieuw voorwerp: teken het in een leeg vakje van `objects.png`, voeg het toe in `config.js` bij `voorwerpen` (met `vakje`), en zet in Tiled een punt-object met type `voorwerp` en als naam de sleutel (bijv. `rivella`).
- Vijanden in Tiled: punt-object type `vijand`, naam `koffiemachine` of `meeuw`, eigenschappen `van` en `tot` (x-bereik in pixels).
- Water: level-eigenschap `waterniveau` in Tiled (pixels vanaf boven).

## Geluid
| Bestand | Moment |
|---|---|
| `muziek.mp3` | Achtergrondmuziek (loop). Nog niet aanwezig: zet je Bach-mp3 hier met deze naam |
| `sprong`, `oppakken`, `powerup`, `au`, `plons`, `wissel`, `vlag`, `stamp`, `menu`, `gewonnen` | Effecten |
| `koffie_1/2/3` | Robotstem van de koffiemachine (zinnen staan in `config.js`) |

Een ander formaat (mp3/ogg) mag: pas dan de extensie aan in `config.js`. Ontbreekt een bestand, dan speelt het spel zonder dat geluid verder.

## Besturing
Pijltjes of A/D lopen · Spatie/W/↑ springen · Q of Tab wisselen · Z/X of 1-5 kiezen in de snelbalk · E gebruiken · I tas · Esc menu (volume, volledig scherm, opnieuw) · F volledig scherm · R opnieuw.
Controller: A springen · X wisselen · Y tas · B gebruiken · LB/RB kiezen in de snelbalk · Start menu.

## Snelbalk en bruikbare voorwerpen
Voorwerpen met `bruikbaar` in `config.js` komen bij oppakken automatisch in het eerste lege vakje van de snelbalk. Effecten die nu bestaan: `snelheid` (Rivella) en `leven` (+1 hart). Een nieuw effect voeg je toe in `main.js` bij `EFFECTEN`.
