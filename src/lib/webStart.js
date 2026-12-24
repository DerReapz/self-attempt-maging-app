// Imported before everything else in main.jsx, because other files read the
// storage as soon as they load.
import { separateStorage, web } from './webApp.js';

if (web?.channel === 'staging') {
  Object.defineProperty(window, 'localStorage', { configurable: true, value: separateStorage(window.localStorage, 'test:') });
}
