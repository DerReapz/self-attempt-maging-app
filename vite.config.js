import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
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
    // An edition's artwork.js reads its own pictures, so it says which ones there are.
    if (!/\/src\/editions\/[^/]+\/artwork\.js$/.test(id)) return;
    const folder = dirname(id);
    for (const file of await readdir(folder)) if (file.endsWith('.png')) this.addWatchFile(join(folder, file));
    return Object.entries(await import(pathToFileURL(id)))
      .map(([name, value]) => `export const ${name} = ${JSON.stringify(value)};`).join('\n');
  },
};
export default defineConfig({
  plugins: [react(), sheetPages, webApp()],
  base: './',
});
