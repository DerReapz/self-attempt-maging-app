import { DEFAULT_SHEET, mergeSheet } from '../data/defaultSheet.js';
import { UNCONFIRMED_EDITION_ID, resolveEditionId } from '../utils/editionMetadata.js';
import {
  DEFAULT_SCHEMA_VERSION,
  isValidSchemaVersion,
  resolveSchemaVersion,
} from '../utils/schemaVersion.js';

const isRecordObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const OBJECT_FIELDS = ['identity', 'physical', 'social', 'mental'];
const ARRAY_FIELDS = [
  'physSkills', 'socSkills', 'mentSkills',
  'chronicleTenets', 'touchstones', 'tradTenets',
  'spheres', 'health', 'willpower', 'arete', 'quint', 'paradox',
  'backgrounds', 'merits', 'flaws',
  'havenRows', 'havenMerits', 'havenFlaws',
  'gearCarried', 'equipmentOwned', 'vehicles', 'weapons',
];

function validateMageSheet(sheet) {
  const errors = [];

  if (!isRecordObject(sheet)) {
    return { valid: false, errors: ['Sheet payload must be an object.'], warnings: [] };
  }

  for (const field of OBJECT_FIELDS) {
    if (!isRecordObject(sheet[field])) {
      errors.push(`Expected "${field}" to be an object.`);
    }
  }

  for (const field of ARRAY_FIELDS) {
    if (!Array.isArray(sheet[field])) {
      errors.push(`Expected "${field}" to be an array.`);
    }
  }

  if (typeof sheet.noHaven !== 'boolean') {
    errors.push('Expected "noHaven" to be a boolean.');
  }
  if (typeof sheet.havenRating !== 'number' || !Number.isFinite(sheet.havenRating)) {
    errors.push('Expected "havenRating" to be a finite number.');
  }

  return { valid: errors.length === 0, errors, warnings: [] };
}

function normalizeMageSheet(sheet) {
  if (!isRecordObject(sheet)) {
    throw new TypeError('Mage character sheet payload must be an object.');
  }

  const invalidFields = [];
  for (const field of OBJECT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(sheet, field) && !isRecordObject(sheet[field])) {
      invalidFields.push(field);
    }
  }
  for (const field of ARRAY_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(sheet, field) && !Array.isArray(sheet[field])) {
      invalidFields.push(field);
    }
  }
  if (Object.prototype.hasOwnProperty.call(sheet, 'noHaven') && typeof sheet.noHaven !== 'boolean') {
    invalidFields.push('noHaven');
  }
  if (Object.prototype.hasOwnProperty.call(sheet, 'havenRating')
    && (typeof sheet.havenRating !== 'number' || !Number.isFinite(sheet.havenRating))) {
    invalidFields.push('havenRating');
  }
  if (invalidFields.length) {
    throw new TypeError(`Invalid sheet field types: ${invalidFields.join(', ')}.`);
  }

  // mergeSheet is the established compatibility merge. It supplies missing
  // current fields while retaining unknown top-level and nested sheet fields.
  return mergeSheet(sheet);
}

function mapAppCharacterPayload(payload) {
  if (!isRecordObject(payload)) {
    return { ok: false, code: 'invalid-payload', message: 'Character import payload must be an object.' };
  }

  const hasWrapper = Object.prototype.hasOwnProperty.call(payload, 'sheet');
  const editionId = resolveEditionId(hasWrapper ? payload.editionId : null);
  if (editionId !== UNCONFIRMED_EDITION_ID) {
    return {
      ok: false,
      code: 'edition-mismatch',
      message: `Payload edition "${editionId}" does not match "${UNCONFIRMED_EDITION_ID}".`,
    };
  }

  const rawSheet = hasWrapper
    ? (payload.sheet === null ? {} : payload.sheet)
    : payload;
  if (!isRecordObject(rawSheet)) {
    return { ok: false, code: 'invalid-sheet', message: 'Imported character does not contain a valid sheet object.' };
  }

  const versionValue = hasWrapper ? payload.schemaVersion : null;
  const schemaVersion = resolveSchemaVersion(versionValue);
  if (!isValidSchemaVersion(schemaVersion)) {
    return { ok: false, code: 'invalid-schema-version', message: 'Imported character has an invalid schema version.' };
  }

  // Preserve outer wrapper metadata and unknown sheet properties. Do not infer
  // an edition from payload fields; legacy inputs use the reserved fallback.
  const metadata = hasWrapper ? payload : {};
  return {
    ok: true,
    character: {
      ...metadata,
      id: typeof metadata.id === 'string' ? metadata.id : undefined,
      editionId,
      schemaVersion,
      sheet: rawSheet,
    },
  };
}

const TRADITIONS = [
  { name: 'Akashic Brotherhood', essence: 'Pattern' },
  { name: 'Celestial Chorus', essence: 'Questing' },
  { name: 'Cult of Ecstasy', essence: 'Dynamic' },
  { name: 'Dreamspeakers', essence: 'Primordial' },
  { name: 'Euthanatos', essence: 'Primordial' },
  { name: 'Order of Hermes', essence: 'Pattern' },
  { name: 'Sons of Ether', essence: 'Pattern' },
  { name: 'Verbena', essence: 'Dynamic' },
  { name: 'Virtual Adepts', essence: 'Dynamic' },
  { name: 'Hollow Ones', essence: 'Questing' },
  { name: 'Independent / Orphan', essence: null },
];

const TRADITION_AFFINITY = {
  'Akashic Brotherhood': 'Mind',
  'Celestial Chorus': 'Prime',
  'Cult of Ecstasy': 'Time',
  'Dreamspeakers': 'Spirit',
  'Euthanatos': 'Entropy',
  'Order of Hermes': 'Forces',
  'Sons of Ether': 'Matter',
  'Verbena': 'Life',
  'Virtual Adepts': 'Correspondence',
  'Hollow Ones': 'Entropy',
};

const ARCHETYPES = [
  'Architect', 'Autocrat', 'Bon Vivant', 'Bravo', 'Caregiver', 'Celebrant',
  'Child', 'Competitor', 'Conformist', 'Conniver', 'Curmudgeon', 'Defender',
  'Director', 'Deviant', 'Eye of the Storm', 'Fanatic', 'Gallant', 'Judge',
  'Loner', 'Martyr', 'Masochist', 'Monster', 'Pedagogue', 'Penitent',
  'Perfectionist', 'Rebel', 'Rogue', 'Scientist', 'Survivor', 'Thrill-Seeker',
  'Traditionalist', 'Trickster', 'Visionary',
];

const ESSENCES = ['Dynamic', 'Primordial', 'Pattern', 'Questing'];
const ATTRIBUTE_GROUPS = {
  physical: ['Strength', 'Dexterity', 'Stamina'],
  social: ['Charisma', 'Manipulation', 'Composure'],
  mental: ['Intelligence', 'Wits', 'Resolve'],
};
const SKILL_GROUPS = {
  physical: ['Athletics', 'Brawl', 'Craft', 'Drive', 'Firearms', 'Larceny', 'Melee', 'Stealth', 'Survival'],
  social: ['Animal Ken', 'Etiquette', 'Insight', 'Intimidation', 'Leadership', 'Performance', 'Persuasion', 'Streetwise', 'Subterfuge'],
  mental: ['Academics', 'Awareness', 'Finance', 'Investigation', 'Medicine', 'Occult', 'Politics', 'Science', 'Technology'],
};
const SPHERES = [
  'Correspondence', 'Entropy', 'Forces', 'Life', 'Matter', 'Mind', 'Prime', 'Spirit', 'Time',
];
const BACKGROUNDS = [
  'Allies', 'Arcane', 'Avatar', 'Contacts', 'Destiny', 'Dream', 'Fame', 'Familiar',
  'Finance', 'Influence', 'Library', 'Mentor', 'Node', 'Requisitions', 'Resources',
  'Sanctum', 'Spies', 'Talisman', 'Wonder', 'Other',
];

export const MAGE_ASCENSION_UNCONFIRMED_EDITION = {
  id: UNCONFIRMED_EDITION_ID,
  name: 'Mage: The Ascension — current app profile (edition unconfirmed)',
  description: 'The existing Mage character sheet and guided creator. Its exact published rules edition has not yet been verified.',
  publishedEdition: null,
  status: 'legacy-current-profile',
  schema: {
    currentVersion: DEFAULT_SCHEMA_VERSION,
    defaultSheet: () => mergeSheet(null),
    normalizeSheet: normalizeMageSheet,
    validateSheet: validateMageSheet,
    migrations: {},
  },
  rules: {
    source: 'Current CharacterCreator implementation; not a verified publication-edition specification.',
    traditions: TRADITIONS,
    traditionAffinity: TRADITION_AFFINITY,
    archetypes: ARCHETYPES,
    essences: ESSENCES,
    attributes: ATTRIBUTE_GROUPS,
    abilities: SKILL_GROUPS,
    spheres: SPHERES,
    backgrounds: BACKGROUNDS,
    creation: {
      attributePriorityPools: [7, 5, 3],
      skillPriorityPools: [13, 9, 5],
      startingDotsPerAttribute: 1,
      maxAttributeRating: 5,
      maxAbilityRating: 4,
      spherePoints: 6,
      maxStartingSphereRating: 3,
      backgroundPoints: 7,
      maxBackgroundRating: 5,
      freebiePoints: 15,
      freebieCosts: {
        attributeDot: 5,
        abilityDot: 2,
        backgroundDot: 1,
        sphereDotAfterCreation: 7,
        areteDot: 4,
        willpowerDot: 1,
      },
      startingArete: 1,
      maxAreteAtCreation: 3,
      startingWillpower: 5,
      maxWillpowerAtCreation: 8,
    },
  },
  renderer: {
    id: 'current-mage-character-sheet',
    kind: 'lazy-react-component',
    status: 'existing-screen-pending-edition-isolation',
    load: () => import('../screens/CharacterSheet.jsx'),
  },
  creation: {
    id: 'current-mage-guided-creator',
    kind: 'lazy-react-component',
    status: 'existing-screen-pending-edition-isolation',
    load: () => import('../screens/CharacterCreator.jsx'),
  },
  importMapping: {
    'app-json-backup-record': mapAppCharacterPayload,
    'mage-data-pdf-payload': mapAppCharacterPayload,
  },
};

export { DEFAULT_SHEET, validateMageSheet };
