import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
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
    const second = id.endsWith('/mage-ascension-2e/artwork.js');
    if (!second && !id.endsWith('/mummy-the-resurrection/artwork.js')) return;
    const pages = await Promise.all(['page0','page1','page2','page3',...(second ? ['page2-screen'] : [])].map(async name => {
      const file = id.replace(/artwork.js$/, name+'.png');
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
