import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCharacterRecord,
  normalizeCharacterRecord,
  createCharacterBackup,
  exportCharsToJson,
  parseCharacterBackup,
  UNCONFIRMED_EDITION_ID,
  isValidEditionId,
  resolveEditionId,
  DEFAULT_SCHEMA_VERSION,
  isValidSchemaVersion,
  resolveSchemaVersion,
} from './storage.js';

test('createCharacterRecord creates the canonical wrapper', () => {
  const sheet = { identity: { name: 'A test mage' } };
  const character = createCharacterRecord(sheet, {
    id: 'character-1',
    createdAt: 100,
    updatedAt: 200,
    editionId: 'mage-2e',
  });

  assert.deepEqual(character, {
    id: 'character-1',
    createdAt: 100,
    updatedAt: 200,
    editionId: 'mage-2e',
    schemaVersion: DEFAULT_SCHEMA_VERSION,
    sheet,
  });
});

test('createCharacterRecord supplies an id and timestamps when omitted', () => {
  const before = Date.now();
  const character = createCharacterRecord({ identity: { name: 'New mage' } });
  const after = Date.now();

  assert.equal(typeof character.id, 'string');
  assert.ok(character.id.length > 0);
  assert.ok(character.createdAt >= before && character.createdAt <= after);
  assert.equal(character.updatedAt, character.createdAt);
  assert.deepEqual(character.sheet, { identity: { name: 'New mage' } });
  assert.equal(character.editionId, UNCONFIRMED_EDITION_ID);
  assert.equal(character.schemaVersion, DEFAULT_SCHEMA_VERSION);
});

test('normalizeCharacterRecord preserves a canonical wrapper and metadata', () => {
  const source = {
    id: 'character-2',
    createdAt: 100,
    updatedAt: 200,
    editionId: 'mage-2e',
    sheet: { identity: { name: 'Wrapped mage' } },
  };

  const normalized = normalizeCharacterRecord(source, 'storage-key');

  assert.deepEqual(normalized, { ...source, schemaVersion: DEFAULT_SCHEMA_VERSION, id: 'storage-key' });
  assert.notEqual(normalized, source);
  assert.equal(normalized.id, 'storage-key');
});

test('normalizeCharacterRecord wraps legacy raw sheet data without mutation', () => {
  const legacySheet = {
    identity: { name: 'Legacy mage' },
    physical: { Strength: 3 },
  };

  const normalized = normalizeCharacterRecord(legacySheet, 'legacy-key');

  assert.equal(normalized.id, 'legacy-key');
  assert.equal(normalized.createdAt, 0);
  assert.equal(normalized.updatedAt, 0);
  assert.equal(normalized.sheet, legacySheet);
  assert.equal(normalized.editionId, UNCONFIRMED_EDITION_ID);
  assert.equal(normalized.schemaVersion, DEFAULT_SCHEMA_VERSION);
  assert.equal(normalized.identity, undefined);
  assert.equal(legacySheet.identity.name, 'Legacy mage');
});

test('normalizeCharacterRecord returns null for invalid records', () => {
  assert.equal(normalizeCharacterRecord(null, 'missing'), null);
  assert.equal(normalizeCharacterRecord(undefined, 'missing'), null);
  assert.equal(normalizeCharacterRecord([], 'array'), null);
});


test('versioned JSON backup round-trips multiple canonical and legacy characters', () => {
  const characters = {
    'wrapped-id': {
      id: 'wrapped-id', createdAt: 10, updatedAt: 20,
      editionId: 'mage-2e', schemaVersion: DEFAULT_SCHEMA_VERSION,
      sheet: { identity: { name: 'Wrapped' } },
    },
    'legacy-id': { identity: { name: 'Legacy' }, physical: { Strength: 2 } },
  };

  const backup = createCharacterBackup(characters);
  assert.equal(backup.format, 'mage-character-backup');
  assert.equal(backup.version, 1);
  assert.deepEqual(Object.keys(backup.characters), ['wrapped-id', 'legacy-id']);
  assert.deepEqual(parseCharacterBackup(backup), {
    'wrapped-id': { ...characters['wrapped-id'] },
    'legacy-id': {
      id: 'legacy-id', createdAt: 0, updatedAt: 0,
      editionId: UNCONFIRMED_EDITION_ID,
      schemaVersion: DEFAULT_SCHEMA_VERSION,
      sheet: characters['legacy-id'],
    },
  });
});

test('JSON importer accepts the original unversioned whole-library map', () => {
  const legacyExport = {
    'old-wrapper': {
      id: 'old-wrapper', createdAt: 11, updatedAt: 12,
      sheet: { identity: { name: 'Old wrapper' } },
    },
    'old-raw-sheet': { identity: { name: 'Old raw sheet' }, spheres: [] },
  };

  const restored = parseCharacterBackup(legacyExport);
  assert.equal(restored['old-wrapper'].sheet.identity.name, 'Old wrapper');
  assert.equal(restored['old-raw-sheet'].sheet.identity.name, 'Old raw sheet');
  assert.equal(restored['old-raw-sheet'].createdAt, 0);
});

test('JSON importer accepts a single canonical record or legacy raw sheet', () => {
  const wrapped = {
    id: 'single-id', createdAt: 5, updatedAt: 6,
    sheet: { identity: { name: 'Single wrapped' } },
  };
  const raw = { identity: { name: 'Single legacy' }, physical: {} };

  assert.equal(parseCharacterBackup(wrapped)['single-id'].sheet.identity.name, 'Single wrapped');
  const restoredRaw = Object.values(parseCharacterBackup(raw))[0];
  assert.equal(restoredRaw.sheet.identity.name, 'Single legacy');
});

test('JSON importer rejects unknown versions, malformed collections and non-character data', () => {
  assert.throws(() => parseCharacterBackup({ format: 'mage-character-backup', version: 99, characters: {} }), /Unsupported character backup version/);
  assert.throws(() => parseCharacterBackup({ format: 'other-format', version: 1, characters: {} }), /unsupported backup format/);
  assert.throws(() => parseCharacterBackup({ characters: [] }), /recognised character records/);
  assert.throws(() => parseCharacterBackup({ 'bad-record': { id: 'bad-record' } }), /recognised character records/);
});


test('single-character JSON backup can be imported as one character', () => {
  const backup = createCharacterBackup({
    'single-backup-id': {
      id: 'single-backup-id',
      createdAt: 21,
      updatedAt: 22,
      sheet: { identity: { name: 'Single backup' } },
    },
  });
  const restored = parseCharacterBackup(backup);
  assert.deepEqual(Object.keys(restored), ['single-backup-id']);
  assert.equal(restored['single-backup-id'].sheet.identity.name, 'Single backup');
});


test('legacy blank wrapper records with a null sheet are retained as empty sheets', () => {
  const legacyBlank = {
    id: 'legacy-blank',
    createdAt: 31,
    updatedAt: 32,
    sheet: null,
  };

  const normalized = normalizeCharacterRecord(legacyBlank, 'legacy-blank');
  assert.deepEqual(normalized.sheet, {});
  assert.equal(normalized.createdAt, 31);

  const backup = createCharacterBackup({ 'legacy-blank': legacyBlank });
  const restored = parseCharacterBackup(backup);
  assert.deepEqual(restored['legacy-blank'].sheet, {});
  assert.equal(restored['legacy-blank'].createdAt, 31);
});


test('JSON export excludes malformed local values but keeps recognised character data', () => {
  const backup = createCharacterBackup({
    'good-sheet': { identity: { name: 'Valid mage' } },
    'bad-value': { unrelated: 'not a sheet' },
  });

  assert.deepEqual(Object.keys(backup.characters), ['good-sheet']);
  assert.throws(
    () => createCharacterBackup({ 'bad-value': { unrelated: 'not a sheet' } }),
    /No valid characters to export/,
  );
});


test('edition IDs are stable slugs and invalid or missing values use the unconfirmed sentinel', () => {
  assert.equal(UNCONFIRMED_EDITION_ID, 'mage-ascension-unconfirmed');
  assert.equal(isValidEditionId('mage-ascension-20th-anniversary'), true);
  assert.equal(isValidEditionId('mage-ascension-unconfirmed'), true);
  assert.equal(isValidEditionId('Mage 2nd Edition'), false);
  assert.equal(isValidEditionId(''), false);
  assert.equal(isValidEditionId(null), false);
  assert.equal(resolveEditionId('mage-ascension-20th-anniversary'), 'mage-ascension-20th-anniversary');
  assert.equal(resolveEditionId(''), UNCONFIRMED_EDITION_ID);
  assert.equal(resolveEditionId(null), UNCONFIRMED_EDITION_ID);
});

test('new characters receive the unconfirmed edition unless an explicit edition is supplied', () => {
  const defaultCharacter = createCharacterRecord({ identity: { name: 'Unclassified' } });
  const explicitCharacter = createCharacterRecord(
    { identity: { name: 'Explicit edition' } },
    { editionId: 'mage-ascension-20th-anniversary' },
  );

  assert.equal(defaultCharacter.editionId, UNCONFIRMED_EDITION_ID);
  assert.equal(explicitCharacter.editionId, 'mage-ascension-20th-anniversary');
});

test('existing canonical wrappers without edition metadata receive a safe fallback', () => {
  const source = {
    id: 'older-wrapper',
    createdAt: 10,
    updatedAt: 20,
    sheet: { identity: { name: 'Unclassified wrapper' } },
  };

  const normalized = normalizeCharacterRecord(source, 'older-wrapper');
  assert.equal(normalized.editionId, UNCONFIRMED_EDITION_ID);
  assert.equal(normalized.schemaVersion, DEFAULT_SCHEMA_VERSION);
  assert.equal(source.editionId, undefined);
});

test('an explicit unknown but valid edition ID is preserved without inferring a label', () => {
  const source = {
    id: 'future-edition-record',
    editionId: 'mage-ascension-future-edition',
    sheet: { customSchema: { value: 7 } },
  };

  const normalized = normalizeCharacterRecord(source, source.id);
  assert.equal(normalized.editionId, 'mage-ascension-future-edition');
  assert.deepEqual(normalized.sheet, source.sheet);
});


test('schema versions default safely, reject malformed values and preserve future versions', () => {
  assert.equal(DEFAULT_SCHEMA_VERSION, 1);
  assert.equal(isValidSchemaVersion(1), true);
  assert.equal(isValidSchemaVersion(8), true);
  assert.equal(isValidSchemaVersion(0), false);
  assert.equal(isValidSchemaVersion(1.5), false);
  assert.equal(isValidSchemaVersion('2'), false);
  assert.equal(resolveSchemaVersion(undefined), 1);
  assert.equal(resolveSchemaVersion(0), 1);
  assert.equal(resolveSchemaVersion(6), 6);
  assert.equal(resolveSchemaVersion(99), 99);
});

test('character creation and normalisation preserve explicit schema versions', () => {
  const created = createCharacterRecord(
    { attributes: { body: 2 } },
    { editionId: 'future-edition', schemaVersion: 5 },
  );
  assert.equal(created.schemaVersion, 5);

  const futureRecord = normalizeCharacterRecord({
    id: 'future-schema',
    editionId: 'future-edition',
    schemaVersion: 12,
    sheet: { attributes: { body: 3 } },
  }, 'future-schema');
  assert.equal(futureRecord.schemaVersion, 12);
  assert.deepEqual(futureRecord.sheet, { attributes: { body: 3 } });
});

test('schemaVersion inside a raw legacy sheet is not treated as wrapper metadata', () => {
  const rawSheet = {
    identity: { name: 'Legacy payload' },
    schemaVersion: 44,
  };
  const normalized = normalizeCharacterRecord(rawSheet, 'legacy-schema');
  assert.equal(normalized.schemaVersion, DEFAULT_SCHEMA_VERSION);
  assert.equal(normalized.sheet.schemaVersion, 44);
});

test('web JSON export downloads a restorable file rather than reporting a virtual path', async (t) => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => {
    if (saved) Object.defineProperty(globalThis, 'document', saved);
    else delete globalThis.document;
  });
  let file, filename;
  t.mock.method(URL, 'createObjectURL', blob => { file = blob; return 'blob:test'; });
  t.mock.method(URL, 'revokeObjectURL', () => {});
  globalThis.document = {
    createElement: () => ({ click() { filename = this.download; } }),
    body: { appendChild() {}, removeChild() {} },
  };
  const roster = { a: { identity: { name: 'Ada' } }, b: { identity: { name: 'Jules' } } };
  assert.equal(await exportCharsToJson(roster, 'Archive: 1.json'), null);
  assert.equal(filename, 'Archive_ 1.json');
  assert.equal(file.type, 'application/json');
  const restored = parseCharacterBackup(JSON.parse(await file.text()));
  assert.deepEqual(restored.a.sheet, roster.a);
  assert.deepEqual(restored.b.sheet, roster.b);
});
