import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { webApp } from './scripts/web-app.mjs';

// Both the synchronous backup exporter and the offline WebView need the
// original blank pages as data URLs, including in the Vite test server.
const sheetPages = {
  name: 'sheet-paper',
  enforce: 'pre',
  generateBundle() {
    if (process.env.GITHUB_RUN_ID) this.emitFile({
      type:'asset', fileName:'mage-version.txt', source:process.env.GITHUB_RUN_ID,
    });
  },
  async load(id) {
    if (id.endsWith('/src/editions/font.js')) return 'export const font = ' + JSON.stringify(await readFile(
      new URL('./node_modules/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf', import.meta.url), 'base64'));
    const second = id.endsWith('/mage-ascension-2e/artwork.js');
    const werewolf = id.endsWith('/werewolf-the-apocalypse-2e/artwork.js');
    if (!second && !werewolf && !id.endsWith('/mummy-the-resurrection/artwork.js')) return;
    const names = werewolf ? ['page0','page1'] : ['page0','page1','page2','page3',...(second ? ['page2-screen'] : [])];
    const pages = await Promise.all(names.map(async name => {
      const file = id.replace(/artwork.js$/, name+'.png');
      // This sheet draws its own page where there is no picture.
      if (werewolf && !existsSync(file)) return '';
      this.addWatchFile(file);
      return 'data:image/png;base64,' + await readFile(file, 'base64');
    }));
    return 'export const paper = ' + JSON.stringify(pages.slice(0,4)) +
      (second ? ';export const inventoryPaper = ' + JSON.stringify(pages[4]) : '');
  },
};
export default defineConfig({
  plugins: [react(), sheetPages, webApp()],
  base: './',
});
