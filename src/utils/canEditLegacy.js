import { UNCONFIRMED_EDITION_ID } from './editionMetadata.js';

export function canEditLegacy(ch) {
  const s = ch?.sheet;
  if (!s || (ch.editionId && ch.editionId !== UNCONFIRMED_EDITION_ID) ||
      (ch.schemaVersion != null && ch.schemaVersion !== 1)) return false;
  return ['arete', 'paradox', 'health', 'willpower', 'quint', 'physSkills', 'socSkills', 'mentSkills',
    'spheres', 'backgrounds', 'weapons', 'merits', 'flaws'].every(key => !(key in s) || Array.isArray(s[key]));
}
