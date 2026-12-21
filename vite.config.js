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
    if (!/\/mage-ascension-2e\/page[0-3]\.png\?sheet$/.test(id)) return;
    const png = await readFile(id.split('?')[0], 'base64');
    return 'export default "data:image/png;base64,' + png + '"';
  },
};
export default defineConfig({
  plugins: [react(), sheetPages],
  base: './',
});
