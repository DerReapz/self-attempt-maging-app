import { secondEdition } from './mage-ascension-2e/profile.js';
import { mummy } from './mummy-the-resurrection/profile.js';
import { werewolf } from './werewolf-the-apocalypse-2e/profile.js';
import { changeling } from './changeling-the-dreaming-2e/profile.js';
import { worldOfDarkness } from './world-of-darkness/profile.js';
import { m20Profile } from './mage-ascension-m20/profile.js';
import { isValidEditionId } from '../utils/editionMetadata.js';
import { isValidSchemaVersion } from '../utils/schemaVersion.js';
import { MAGE_ASCENSION_UNCONFIRMED_EDITION } from './mageAscensionUnconfirmed.js';

const editions = new Map();

const isRecordObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
}

function hasMigrationPath(edition, fromVersion, targetVersion) {
  for (let version = fromVersion; version < targetVersion; version += 1) {
    if (typeof edition.schema.migrations[version] !== 'function') return false;
  }
  return true;
}

function validateDefinition(definition) {
  if (!isRecordObject(definition)) throw new TypeError('Edition definition must be an object.');
  if (!isValidEditionId(definition.id)) throw new TypeError('Edition definition requires a valid stable id.');
  if (typeof definition.name !== 'string' || !definition.name.trim()) {
    throw new TypeError('Edition definition requires a display name.');
  }
  if (!isRecordObject(definition.schema)) throw new TypeError('Edition definition requires a schema contract.');
  if (!isValidSchemaVersion(definition.schema.currentVersion)) {
    throw new TypeError('Edition schema currentVersion must be a positive safe integer.');
  }
  if (typeof definition.schema.defaultSheet !== 'function'
    || typeof definition.schema.normalizeSheet !== 'function'
    || typeof definition.schema.validateSheet !== 'function') {
    throw new TypeError('Edition schema must provide defaultSheet, normalizeSheet and validateSheet functions.');
  }
  if (!isRecordObject(definition.schema.migrations)) {
    throw new TypeError('Edition schema migrations must be a source-version map.');
  }
  for (const [version, migration] of Object.entries(definition.schema.migrations)) {
    if (!isValidSchemaVersion(Number(version)) || typeof migration !== 'function') {
      throw new TypeError('Edition migrations must map positive source versions to functions.');
    }
  }
  if (!isRecordObject(definition.rules)) throw new TypeError('Edition definition requires a rules descriptor.');
  if (!isRecordObject(definition.renderer) || typeof definition.renderer.load !== 'function') {
    throw new TypeError('Edition definition requires a lazy renderer loader.');
  }
  if (!isRecordObject(definition.creation) || typeof definition.creation.load !== 'function') {
    throw new TypeError('Edition definition requires a lazy creation-flow loader.');
  }
  if (!isRecordObject(definition.importMapping)
    || !Object.values(definition.importMapping).every((mapper) => typeof mapper === 'function')) {
    throw new TypeError('Edition definition requires import mapping functions.');
  }
}

export function registerEdition(definition) {
  validateDefinition(definition);
  if (editions.has(definition.id)) {
    throw new Error(`Edition "${definition.id}" is already registered.`);
  }
  const registered = deepFreeze(definition);
  editions.set(registered.id, registered);
  return registered;
}

export function getEdition(editionId) {
  return editions.get(editionId) || null;
}

export function requireEdition(editionId) {
  const edition = getEdition(editionId);
  if (!edition) throw new Error(`Unsupported character edition: ${String(editionId)}.`);
  return edition;
}

export function listEditions() {
  return [...editions.values()].map((edition) => ({
    id: edition.id,
    name: edition.name,
    description: edition.description,
    publishedEdition: edition.publishedEdition,
    status: edition.status,
    currentSchemaVersion: edition.schema.currentVersion,
    rendererId: edition.renderer.id,
    creationId: edition.creation.id,
  }));
}

export function getEditionSchemaStatus(editionId, schemaVersion) {
  const edition = getEdition(editionId);
  if (!edition) {
    return { supported: false, status: 'unknown-edition', currentVersion: null };
  }
  if (!isValidSchemaVersion(schemaVersion)) {
    return { supported: false, status: 'invalid-schema-version', currentVersion: edition.schema.currentVersion };
  }

  const currentVersion = edition.schema.currentVersion;
  if (schemaVersion > currentVersion) {
    return { supported: false, status: 'future-schema', currentVersion };
  }
  if (schemaVersion < currentVersion) {
    return hasMigrationPath(edition, schemaVersion, currentVersion)
      ? { supported: true, status: 'migration-available', currentVersion }
      : { supported: false, status: 'migration-unavailable', currentVersion };
  }
  return { supported: true, status: 'current', currentVersion };
}

export function createEditionDefaultSheet(editionId) {
  const edition = requireEdition(editionId);
  const sheet = edition.schema.defaultSheet();
  if (!isRecordObject(sheet)) throw new TypeError(`Edition "${editionId}" returned an invalid default sheet.`);
  return sheet;
}

export function normalizeEditionSheet(editionId, sheet) {
  const edition = requireEdition(editionId);
  const normalized = edition.schema.normalizeSheet(sheet);
  if (!isRecordObject(normalized)) throw new TypeError(`Edition "${editionId}" returned an invalid normalized sheet.`);
  return normalized;
}

export function validateEditionSheet(editionId, sheet) {
  const edition = getEdition(editionId);
  if (!edition) {
    return { valid: false, errors: [`Unsupported character edition: ${String(editionId)}.`], warnings: [] };
  }
  return edition.schema.validateSheet(sheet);
}

// Shared gate for every newly-created sheet: normalize through its edition,
// validate the normalized result, and stamp the current schema version.
// This does not migrate or downgrade existing/future-version records.
export function prepareEditionSheet(editionId, sheet) {
  const edition = requireEdition(editionId);
  const normalized = normalizeEditionSheet(editionId, sheet);
  const validation = validateEditionSheet(editionId, normalized);
  if (!validation.valid) {
    const error = new Error(`Character sheet failed edition validation: ${validation.errors.join('; ')}`);
    error.validation = validation;
    throw error;
  }
  return {
    sheet: normalized,
    schemaVersion: edition.schema.currentVersion,
    validation,
  };
}

export function migrateEditionSheet(editionId, sheet, fromVersion, targetVersion = null) {
  const edition = requireEdition(editionId);
  const target = targetVersion === null ? edition.schema.currentVersion : targetVersion;

  if (!isValidSchemaVersion(fromVersion) || !isValidSchemaVersion(target)) {
    throw new TypeError('Migration source and target versions must be positive safe integers.');
  }
  if (target > edition.schema.currentVersion) {
    throw new Error('Cannot migrate to a schema version newer than this client supports.');
  }
  if (fromVersion > target) {
    throw new Error('Schema downgrade is not supported.');
  }
  if (!isRecordObject(sheet)) {
    throw new TypeError('Migration requires a sheet object.');
  }
  if (!hasMigrationPath(edition, fromVersion, target)) {
    throw new Error(`No complete migration path for "${editionId}" from schema ${fromVersion} to ${target}.`);
  }

  let migrated = structuredClone(sheet);
  for (let version = fromVersion; version < target; version += 1) {
    migrated = edition.schema.migrations[version](migrated);
    if (!isRecordObject(migrated)) {
      throw new TypeError(`Migration ${version} to ${version + 1} returned an invalid sheet.`);
    }
  }

  const validation = edition.schema.validateSheet(migrated);
  if (!validation.valid) {
    throw new Error(`Migrated sheet failed validation: ${validation.errors.join('; ')}`);
  }
  return { sheet: migrated, schemaVersion: target };
}

export function mapImportedCharacterPayload(editionId, sourceType, payload) {
  const edition = getEdition(editionId);
  if (!edition) {
    return { ok: false, code: 'unknown-edition', message: `Unsupported character edition: ${String(editionId)}.` };
  }

  const mapper = edition.importMapping[sourceType];
  if (typeof mapper !== 'function') {
    return { ok: false, code: 'unsupported-import-source', message: `Edition "${editionId}" does not support import source "${String(sourceType)}".` };
  }

  const mapped = mapper(payload);
  if (!mapped?.ok) return mapped || { ok: false, code: 'mapping-failed', message: 'The edition import mapper failed.' };

  const character = mapped.character;
  const schemaStatus = getEditionSchemaStatus(editionId, character.schemaVersion);
  if (!schemaStatus.supported || schemaStatus.status !== 'current') {
    return {
      ok: false,
      code: schemaStatus.status,
      message: `Imported schema version ${character.schemaVersion} is not ready for this client (${schemaStatus.status}).`,
      schemaStatus,
    };
  }

  let sheet;
  try {
    sheet = normalizeEditionSheet(editionId, character.sheet);
  } catch (error) {
    return {
      ok: false,
      code: 'invalid-sheet',
      message: error?.message || 'Imported character sheet could not be normalised.',
    };
  }
  const validation = validateEditionSheet(editionId, sheet);
  if (!validation.valid) {
    return {
      ok: false,
      code: 'invalid-sheet',
      message: 'Imported character failed edition sheet validation.',
      validation,
    };
  }

  return {
    ok: true,
    character: { ...character, editionId, schemaVersion: schemaStatus.currentVersion, sheet },
    validation,
    schemaStatus,
  };
}

registerEdition(secondEdition);
registerEdition(MAGE_ASCENSION_UNCONFIRMED_EDITION);
registerEdition(m20Profile);
registerEdition(mummy);
registerEdition(werewolf);
registerEdition(changeling);
registerEdition(worldOfDarkness);

// External PDFs produce review evidence, never a restorable character.
export function mapPdfDraft(editionId, source) {
  const edition = requireEdition(editionId);
  if (typeof edition.mapPdfDraft !== 'function') throw new Error('No PDF mapping for this profile.');
  const evidence = structuredClone(source);
  const mapped = edition.mapPdfDraft(evidence);
  return {
    editionId, schemaVersion: edition.schema.currentVersion, source: evidence,
    ...mapped,
    validation: validatePdfAssignments(editionId, mapped.assignments),
  };
}


export function validatePdfAssignments(editionId, assignments) {
  const edition = requireEdition(editionId);
  if (typeof edition.validatePdfAssignments !== 'function') {
    throw new Error('No PDF validation for this profile.');
  }
  return edition.validatePdfAssignments(assignments);
}
