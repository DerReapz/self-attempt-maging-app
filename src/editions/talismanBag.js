import { loadAll } from '../utils/storage.js';
import { getEdition } from './registry.js';

// Where an accepted talisman lands. Only the Mage sheets have rows of their own for them.
export function talismanBag(charId, roster = loadAll()) {
  return getEdition(roster[charId]?.editionId)?.talismans ?? 'Talismans';
}
