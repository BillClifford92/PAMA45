import { defineConfig } from 'vite';

export default defineConfig({
  // Relatieve paden in de build: de map dist werkt ook vanuit een submap
  base: './',
  // Geen SPA-terugval: een ontbrekend bestand geeft 404 in plaats van index.html,
  // zodat het spel ontbrekende geluiden net als vroeger overslaat
  appType: 'mpa',
  // Versienummer van deze build (ook bij elke start van npm run dev). Het spel zet het achter de adressen van
  // plaatjes en geluiden (?v=...), zodat een browser nooit een oud plaatje bij een nieuw level gebruikt.
  define: { __VERSIE__: JSON.stringify(Date.now().toString(36)) },
});
