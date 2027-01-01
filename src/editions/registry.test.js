import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SHEET } from '../data/defaultSheet.js';
import { DEFAULT_SHEET as EDITION_DEFAULT_SHEET, mergeSheet as editionMergeSheet } from './mage-ascension-unconfirmed/defaultSheet.js';
import { mergeSheet as legacyMergeSheet } from '../data/defaultSheet.js';
import { MAGE_CREATION_RULES } from './mage-ascension-unconfirmed/rules.js';
import { UNCONFIRMED_EDITION_ID } from '../utils/editionMetadata.js';
import {
  createEditionDefaultSheet,
  getEdition,
  getEditionSchemaStatus,
  listEditions,
  mapImportedCharacterPayload,
  migrateEditionSheet,
  normalizeEditionSheet,
  prepareEditionSheet,
  registerEdition,
  requireEdition,
  validateEditionSheet,
} from './registry.js';
import { MAGE_ASCENSION_UNCONFIRMED_EDITION } from './mageAscensionUnconfirmed.js';

test('registry leads with 2e while keeping the legacy profile unconfirmed', () => {
  const edition = getEdition(UNCONFIRMED_EDITION_ID);
  assert.ok(edition);
  assert.equal(edition.id, 'mage-ascension-unconfirmed');
  assert.match(edition.name, /edition unconfirmed/i);
  assert.equal(edition.publishedEdition, null);
  assert.equal(edition.status, 'legacy-current-profile');
  const choices = listEditions();
  assert.deepEqual(choices.map(({ id }) => id), ['mage-ascension-2e', UNCONFIRMED_EDITION_ID, 'mage-ascension-m20', 'mummy-the-resurrection', 'werewolf-the-apocalypse-2e', 'changeling-the-dreaming-2e', 'world-of-darkness']);
  assert.equal(choices[1].name, edition.name);
  assert.equal(choices[1].description, edition.description);
  assert.equal(choices[1].publishedEdition, null);
  assert.equal(choices[1].creationId, edition.creation.id);
});

test('registry exposes schema, rules, creation flow, renderer and import mapping contracts', () => {
  const edition = requireEdition(UNCONFIRMED_EDITION_ID);
  assert.equal(edition.schema.currentVersion, 1);
  assert.deepEqual(edition.rules.creation.attributePriorityPools, [7, 5, 3]);
  assert.deepEqual(edition.rules.creation.skillPriorityPools, [13, 9, 5]);
  assert.equal(edition.rules, MAGE_CREATION_RULES);
  assert.equal(edition.rules.creation.freebiePoints, 15);
  assert.equal(edition.rules.creation.maxStartingAbilityRating, 3);
  assert.equal(edition.rules.creation.startingDotsPerAbility, 0);
  assert.equal(edition.rules.creation.startingSphereRating, 0);
  assert.equal(edition.rules.creation.startingBackgroundRating, 0);
  assert.equal(edition.rules.creation.maxStartingSphereRating, 3);
  assert.equal(edition.rules.creation.backgroundSlots, 9);
  assert.equal(edition.renderer.id, 'current-mage-character-sheet');
  assert.equal(edition.creation.id, 'current-mage-guided-creator');
  assert.equal(typeof edition.renderer.load, 'function');
  assert.equal(typeof edition.creation.load, 'function');
  assert.equal(typeof edition.importMapping['app-json-backup-record'], 'function');
  assert.equal(typeof edition.importMapping['mage-data-pdf-payload'], 'function');
  assert.equal(edition.importMapping['third-party-pdf'], undefined);
});

test('legacy default-sheet import path remains an exact facade over the edition module', () => {
  assert.deepEqual(DEFAULT_SHEET, EDITION_DEFAULT_SHEET);
  const partial = { identity: { name: 'Compatibility' }, customRuleField: { keep: true } };
  assert.deepEqual(legacyMergeSheet(partial), editionMergeSheet(partial));
});

test('default sheet factory returns independent copies of the existing application default', () => {
  const first = createEditionDefaultSheet(UNCONFIRMED_EDITION_ID);
  const second = createEditionDefaultSheet(UNCONFIRMED_EDITION_ID);
  assert.deepEqual(first, DEFAULT_SHEET);
  assert.deepEqual(second, DEFAULT_SHEET);
  first.identity.name = 'Changed';
  assert.equal(second.identity.name, '');
});

test('normalisation fills missing current fields while retaining unknown imported data', () => {
  const normalized = normalizeEditionSheet(UNCONFIRMED_EDITION_ID, {
    identity: { name: 'Imported' },
    customRules: { table: ['retain', 'this'] },
  });
  assert.equal(normalized.identity.name, 'Imported');
  assert.deepEqual(normalized.physical, DEFAULT_SHEET.physical);
  assert.deepEqual(normalized.customRules, { table: ['retain', 'this'] });
});

test('shared preparation normalizes and validates a new sheet at the current edition schema', () => {
  const prepared = prepareEditionSheet(UNCONFIRMED_EDITION_ID, {
    identity: { name: 'Prepared Character' },
    customCreationField: { keep: true },
  });
  assert.equal(prepared.schemaVersion, 1);
  assert.equal(prepared.validation.valid, true);
  assert.equal(prepared.sheet.identity.name, 'Prepared Character');
  assert.deepEqual(prepared.sheet.customCreationField, { keep: true });
  assert.deepEqual(prepared.sheet.physical, DEFAULT_SHEET.physical);
});

test('shared preparation rejects malformed sheets instead of saving them', () => {
  assert.throws(
    () => prepareEditionSheet(UNCONFIRMED_EDITION_ID, { identity: 'invalid' }),
    /Invalid sheet field types: identity/,
  );
});

test('sheet validator reports structural errors without mutating the payload', () => {
  const malformed = { identity: 'not-an-object', physical: {}, social: {}, mental: {} };
  const before = structuredClone(malformed);
  const result = validateEditionSheet(UNCONFIRMED_EDITION_ID, malformed);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes('identity')));
  assert.ok(result.errors.some((error) => error.includes('spheres')));
  assert.deepEqual(malformed, before);
  assert.equal(validateEditionSheet(UNCONFIRMED_EDITION_ID, DEFAULT_SHEET).valid, true);
});

test('unknown editions are not silently redirected to the current app profile', () => {
  assert.equal(getEdition('mage-ascension-a-future-edition'), null);
  assert.throws(() => requireEdition('mage-ascension-a-future-edition'), /Unsupported character edition/);
  assert.equal(
    getEditionSchemaStatus('mage-ascension-a-future-edition', 1).status,
    'unknown-edition',
  );
});

test('schema compatibility distinguishes current, future and invalid versions', () => {
  assert.deepEqual(
    getEditionSchemaStatus(UNCONFIRMED_EDITION_ID, 1),
    { supported: true, status: 'current', currentVersion: 1 },
  );
  assert.deepEqual(
    getEditionSchemaStatus(UNCONFIRMED_EDITION_ID, 2),
    { supported: false, status: 'future-schema', currentVersion: 1 },
  );
  assert.equal(getEditionSchemaStatus(UNCONFIRMED_EDITION_ID, 0).status, 'invalid-schema-version');
});

test('migration runner returns an unchanged copy for an already-current sheet', () => {
  const source = { ...DEFAULT_SHEET, identity: { ...DEFAULT_SHEET.identity, name: 'Current' }, customField: { nested: true } };
  const before = structuredClone(source);
  const result = migrateEditionSheet(UNCONFIRMED_EDITION_ID, source, 1);
  assert.deepEqual(result, { sheet: source, schemaVersion: 1 });
  assert.notEqual(result.sheet, source);
  assert.deepEqual(source, before);
});

test('registered migrations run sequentially and preserve the original source payload', () => {
  const migrationEditionId = 'registry-migration-test';
  registerEdition({
    id: migrationEditionId,
    name: 'Registry migration test',
    schema: {
      currentVersion: 3,
      defaultSheet: () => ({ value: 0 }),
      normalizeSheet: (sheet) => ({ ...sheet }),
      validateSheet: (sheet) => ({
        valid: typeof sheet.value === 'number' && sheet.stageOne === true && sheet.stageTwo === true,
        errors: ['Migration markers are required.'],
        warnings: [],
      }),
      migrations: {
        1: (sheet) => ({ ...sheet, stageOne: true }),
        2: (sheet) => ({ ...sheet, stageTwo: true }),
      },
    },
    rules: {},
    renderer: { id: 'test-renderer', load: async () => ({ default: () => null }) },
    creation: { id: 'test-creator', load: async () => ({ default: () => null }) },
    importMapping: {},
  });

  const source = { value: 9 };
  const before = structuredClone(source);
  assert.equal(getEditionSchemaStatus(migrationEditionId, 1).status, 'migration-available');
  const result = migrateEditionSheet(migrationEditionId, source, 1);
  assert.deepEqual(result, {
    sheet: { value: 9, stageOne: true, stageTwo: true },
    schemaVersion: 3,
  });
  assert.deepEqual(source, before);
});

test('migration runner refuses unsupported future versions, downgrades and newer targets', () => {
  const sheet = { identity: { name: 'Keep unchanged' } };
  assert.throws(() => migrateEditionSheet(UNCONFIRMED_EDITION_ID, sheet, 2), /downgrade/);
  assert.throws(() => migrateEditionSheet(UNCONFIRMED_EDITION_ID, sheet, 1, 2), /newer than this client supports/);
  assert.throws(() => migrateEditionSheet(UNCONFIRMED_EDITION_ID, sheet, 2, 1), /downgrade/);
});

test('JSON backup records and app-generated PDF payloads use the registered import mapper', () => {
  const payload = {
    id: 'imported-1',
    createdAt: 100,
    updatedAt: 200,
    editionId: UNCONFIRMED_EDITION_ID,
    schemaVersion: 1,
    sheet: {
      identity: { name: 'Mapped Adept' },
      customImportField: { preserve: true },
    },
  };

  for (const sourceType of ['app-json-backup-record', 'mage-data-pdf-payload']) {
    const result = mapImportedCharacterPayload(UNCONFIRMED_EDITION_ID, sourceType, payload);
    assert.equal(result.ok, true);
    assert.equal(result.character.id, 'imported-1');
    assert.equal(result.character.sheet.identity.name, 'Mapped Adept');
    assert.deepEqual(result.character.sheet.customImportField, { preserve: true });
    assert.equal(result.character.schemaVersion, 1);
  }
});

test('legacy raw sheet import gets the reserved fallback without reading sheet fields as edition metadata', () => {
  const raw = {
    identity: { name: 'Legacy Raw Sheet' },
    schemaVersion: 77,
    customField: true,
  };
  const result = mapImportedCharacterPayload(
    UNCONFIRMED_EDITION_ID,
    'app-json-backup-record',
    raw,
  );
  assert.equal(result.ok, true);
  assert.equal(result.character.schemaVersion, 1);
  assert.equal(result.character.sheet.schemaVersion, 77);
  assert.equal(result.character.sheet.customField, true);
});

test('malformed imported sections are rejected rather than coerced into the current shape', () => {
  const result = mapImportedCharacterPayload(
    UNCONFIRMED_EDITION_ID,
    'app-json-backup-record',
    { editionId: UNCONFIRMED_EDITION_ID, sheet: { identity: 'not-an-object' } },
  );
  assert.equal(result.ok, false);
  assert.equal(result.code, 'invalid-sheet');
});

test('imports with unsupported edition IDs, future schema versions and unsupported sources fail safely', () => {
  const unknownEditionPayload = {
    editionId: 'mage-ascension-a-future-edition',
    sheet: { identity: { name: 'Unknown' } },
  };
  const editionMismatch = mapImportedCharacterPayload(
    UNCONFIRMED_EDITION_ID,
    'app-json-backup-record',
    unknownEditionPayload,
  );
  assert.equal(editionMismatch.ok, false);
  assert.equal(editionMismatch.code, 'edition-mismatch');

  const futureSchema = mapImportedCharacterPayload(
    UNCONFIRMED_EDITION_ID,
    'app-json-backup-record',
    { editionId: UNCONFIRMED_EDITION_ID, schemaVersion: 8, sheet: DEFAULT_SHEET },
  );
  assert.equal(futureSchema.ok, false);
  assert.equal(futureSchema.code, 'future-schema');

  const unsupportedSource = mapImportedCharacterPayload(
    UNCONFIRMED_EDITION_ID,
    'third-party-pdf',
    {},
  );
  assert.equal(unsupportedSource.ok, false);
  assert.equal(unsupportedSource.code, 'unsupported-import-source');
});

test('registry rejects duplicate and malformed edition definitions', () => {
  assert.throws(
    () => registerEdition({ ...MAGE_ASCENSION_UNCONFIRMED_EDITION }),
    /already registered/,
  );
  assert.throws(
    () => registerEdition({ id: 'Bad ID', name: 'Bad' }),
    /valid stable id/,
  );
});
