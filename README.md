# Opa & Oma – De Tijdcapsule (KAPLAY-versie)

## Starten
Nodig: [Node.js](https://nodejs.org) (LTS-versie).

1. Eenmalig, in een terminal in deze map: `npm install`
2. Spelen/ontwikkelen: `npm run dev` en open het adres dat verschijnt (meestal http://localhost:5173). Wijzigingen in `src/` en `public/assets/` zie je direct na opslaan.
3. Stoppen: Ctrl+C in de terminal.

Voor het feest (zonder Node): `npm run build` maakt de map **dist** met het complete spel, KAPLAY inbegrepen (werkt offline). Die map werkt op elke webserver, ook vanuit een submap. Controleren kan met `npm run preview`.

Waarom een server? Browsers laten een los HTML-bestand (file://) geen plaatjes, geluiden of levels inlezen. Vite is die server.

> `start_spel.bat`, `serve.ps1` en `lib/` zijn van de oude opzet en verdwijnen binnenkort.

## Mappen
| Map / bestand | Wat | Bewerken met |
|---|---|---|
| `src/config.js` | Alle teksten, punten, bestandsnamen, felicitatie, sprongkracht | Kladblok / VS Code |
| `public/assets/tiles/level1.tmj` + `tileset.png` | Level: lagen *Grond* (beeld), *Botsing* (massief), *Objecten* (start, einde, vlaggen, voorwerpen, vijanden) | Tiled + Aseprite/Pixelorama |
| `public/assets/sprites/characters.png` | Opa (rij 1) en Oma (rij 2): staan, lopen 1, lopen 2, springen. Cellen 24x40, kijkrichting rechts | Aseprite/Pixelorama |
| `public/assets/sprites/objects.png` | Voorwerpen, harten, meeuw (2 frames, kijkt naar links). Cellen 32x32 | idem |
| `public/assets/sprites/koffiemachine.png` | 3 frames van 32x40: lopen 1, lopen 2, verdoofd (kijkt naar links) | idem |
| `public/assets/achtergrond/` | Lucht, zee, glinstering, verre en middelste bomen, windmolen (8 frames), water (4 frames, naadloos), decor (huizen, heg, lantaarns: één plaat zo breed als het level) | idem |
| `public/assets/font/letters_5x7.png` | Bitmaplettertype, cellen 6x11, wit. Volgorde staat in `config.js` bij `tekens` | idem |
| `public/assets/audio/` | Alle geluiden. Nu tijdelijke piepjes; vervang ze door je eigen opnames | – |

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
