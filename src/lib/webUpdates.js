import { version } from '../../package.json';
import { saveSafetyCopy } from '../utils/safetyCopy.js';
import { createWebUpdates, web } from './webApp.js';

// One for the whole app. Null in the Android app.
export const webUpdates = web && createWebUpdates(web, { keep: () => saveSafetyCopy(version) });
