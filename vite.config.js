import { defineConfig } from 'vite';

export default defineConfig({
  // Relatieve paden in de build: de map dist werkt ook vanuit een submap
  base: './',
  // Geen SPA-terugval: een ontbrekend bestand geeft 404 in plaats van index.html,
  // zodat het spel ontbrekende geluiden net als vroeger overslaat
  appType: 'mpa',
});
