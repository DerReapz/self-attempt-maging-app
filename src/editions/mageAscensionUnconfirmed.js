import { ID as SECOND } from "./mage-ascension-2e/schema.js";
import { fromLegacy } from "./mage-ascension-2e/convert.js";
import { convertLegacyToM20 } from './mage-ascension-m20/convert.js';
import { mageCard } from './mageCard.js';
import { M20_ID } from './mage-ascension-m20/schema.js';
import { mapMagePdfDraft, validateMagePdfAssignments } from './mage-ascension-unconfirmed/pdfMapping.js';
import { DEFAULT_SHEET, mergeSheet } from './mage-ascension-unconfirmed/defaultSheet.js';
import { MAGE_CREATION_RULES } from './mage-ascension-unconfirmed/rules.js';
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
  rules: MAGE_CREATION_RULES,
  card: mageCard(),
  conversions: { [SECOND]: fromLegacy, [M20_ID]: { sourceVersion: 1, targetVersion: 1, convert: convertLegacyToM20 } },
  renderer: {
    id: 'current-mage-character-sheet',
    kind: 'lazy-react-component',
    status: 'edition-module',
    load: () => import('./mage-ascension-unconfirmed/CharacterSheet.jsx'),
  },
  creation: {
    id: 'current-mage-guided-creator',
    kind: 'lazy-react-component',
    status: 'edition-module',
    load: () => import('./mage-ascension-unconfirmed/CharacterCreator.jsx'),
  },
  mapPdfDraft: mapMagePdfDraft,
  validatePdfAssignments: validateMagePdfAssignments,
  importMapping: {
    'app-json-backup-record': mapAppCharacterPayload,
    'mage-data-pdf-payload': mapAppCharacterPayload,
  },
};

export { DEFAULT_SHEET, validateMageSheet };
