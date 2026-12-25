// Liberation Sans, as wide as Arial, with Greek and Cyrillic (SIL Open Font License 1.1).
// The Vite loader embeds the same file for offline Android and browser use.
import { readFileSync } from 'node:fs';
export const font=readFileSync(new URL('../../node_modules/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf',import.meta.url),'base64');
