import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFile } from 'node:fs/promises';

// Both the synchronous backup exporter and the offline WebView need the
// original blank pages as data URLs, including in the Vite test server.
const sheetPages = {
  name: 'second-edition-paper',
  enforce: 'pre',
  generateBundle() {
    if (process.env.GITHUB_RUN_ID) this.emitFile({
      type:'asset', fileName:'mage-version.txt', source:process.env.GITHUB_RUN_ID,
    });
  },
  async load(id) {
    if (!id.endsWith('/mage-ascension-2e/artwork.js')) return;
    const pages = await Promise.all([0,1,2,3].map(async i => {
      const file = id.replace(/artwork.js$/, 'page'+i+'.png');
      this.addWatchFile(file);
      return 'data:image/png;base64,' + await readFile(file, 'base64');
    }));
    return 'export const paper = ' + JSON.stringify(pages);
  },
};
export default defineConfig({
  plugins: [react(), sheetPages],
  base: './',
});
