import { startM20Allocation, spheres } from './creation.js';

export const M20_ID = 'mage-ascension-m20';
export const wounds = ['Bruised', 'Hurt', 'Injured', 'Wounded', 'Mauled', 'Crippled', 'Incapacitated'];
export const damage = ['', 'Bashing', 'Lethal', 'Aggravated'];
export const backgroundNames = [
  'Allies', 'Alternate Identity', 'Arcane', 'Avatar', 'Backup', 'Certification', 'Chantry',
  'Contacts', 'Cult', 'Demesne', 'Destiny', 'Dream', 'Enhancement', 'Fame', 'Familiar',
  'Influence', 'Legend', 'Library', 'Mentor', 'Node', 'Past Lives', 'Patron', 'Rank',
  'Requisitions', 'Resources', 'Retainers', 'Sanctum', 'Secret Weapons', 'Spies', 'Totem', 'Wonder',
];

export function defaultM20() {
  const initial = startM20Allocation();
  return {
    identity: { name: '', player: '', chronicle: '', concept: '', nature: '', demeanor: '',
      essence: '', affiliation: '', sect: '' },
    ...initial,
    affinity: '',
    focus: { ...initial.focus, instruments: Array(7).fill('') },
    backgrounds: Object.fromEntries(backgroundNames.map(name => [name, 0])),
    willpower: { permanent: 5, current: 5 },
    quintessence: 0, paradox: 0, permanentParadox: 0,
    health: Array(wounds.length).fill(''),
    specialties: '', secondaryAbilities: '', otherTraits: '', merits: '', flaws: '',
    avatarDescription: '', appearance: '', history: '', equipment: '', notes: '',
    experience: { earned: 0, spent: 0 },
  };
}

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

// Fill missing known properties without dropping custom keys or truncating arrays.
// Wrongly typed supplied data is an error, never a request to reset a section.
function merge(template, input, path) {
  if (input === undefined) return template;
  if (object(template) && object(input)) {
    const result = { ...input };
    for (const [key, value] of Object.entries(template)) {
      result[key] = merge(value, Object.hasOwn(input, key) ? input[key] : undefined, [...path, key]);
    }
    return result;
  }
  if (Array.isArray(template) && Array.isArray(input)) {
    return Array.from({ length: Math.max(input.length, template.length) }, (_, index) =>
      merge('', input[index], [...path, String(index)]));
  }
  if (typeof template === 'string' && typeof input === 'string') return input;
  if (typeof template === 'number' && Number.isSafeInteger(input) && input >= 0) return input;
  throw new TypeError('Invalid M20 value at ' + path.join('.'));
}

export function normalizeM20(input) {
  if (!object(input)) throw new TypeError('Expected an M20 sheet.');
  return merge(defaultM20(), structuredClone(input), []);
}

export function validateM20(input) {
  const errors = [];
  let sheet;
  try { sheet = normalizeM20(input); }
  catch (error) { return { valid: false, errors: [error.message], warnings: [] }; }
  if (sheet.arete < 1 || sheet.arete > 10) errors.push('Arete must be between 1 and 10.');
  if (sheet.affinity && !spheres.includes(sheet.affinity)) errors.push('Unknown affinity Sphere.');
  if (sheet.willpower.permanent > 10 || sheet.willpower.current > sheet.willpower.permanent) {
    errors.push('Current Willpower cannot exceed permanent Willpower. The maximum is 10.');
  }
  if (sheet.permanentParadox > sheet.paradox) errors.push('Total Paradox must include permanent Paradox.');
  if (sheet.health.some(mark => !damage.includes(mark))) errors.push('Unknown health mark.');
  return { valid: errors.length === 0, errors, warnings: [] };
}
