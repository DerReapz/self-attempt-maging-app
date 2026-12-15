import test from 'node:test';
import assert from 'node:assert/strict';
import {
  upsertCharacter,
  buildPlayerVaultRow,
  mapPlayerVaultRowToLocal,
  buildSessionCharacterRow,
} from './characterSyncPayloads.js';
import { createCharacterRecord } from '../utils/storage.js';
import { UNCONFIRMED_EDITION_ID } from '../utils/editionMetadata.js';

const sampleSheet = () => ({
  identity: { name: 'Test Adept', tradition: 'Virtual Adepts' },
  physical: { Strength: 2, Dexterity: 3 },
  social: { Charisma: 1 },
  mental: { Intelligence: 4 },
  spheres: [{ name: 'Correspondence', value: 2, descs: ['Remote viewing'] }],
  health: [0, 1, 0],
  willpower: [1, 0],
  arete: [true, false, false],
  quint: [false, true],
  paradox: [0, 2],
  customField: { nested: ['preserve', 'all', 'values'] },
});

test('player vault payload preserves the complete sheet and stable local ID', () => {
  const sheet = sampleSheet();
  const record = createCharacterRecord(sheet, {
    id: 'local-character-1',
    createdAt: 100,
    updatedAt: 200,
    editionId: 'future-edition-metadata',
  });

  const payload = buildPlayerVaultRow('player-1', 'local-character-1', record);
  assert.deepEqual(payload, {
    player_id: 'player-1',
    edition_id: 'future-edition-metadata', schema_version: 1,
    char_id: 'local-character-1',
    name: 'Test Adept',
    sheet,
    created_at: new Date(100).toISOString(),
    client_updated_at: new Date(200).toISOString(),
    deleted_at: null,
  });
  assert.equal(record.editionId, 'future-edition-metadata');
  assert.deepEqual(record.sheet, sheet);
});

test('player vault mapper restores sheet values and retains existing local metadata', () => {
  const existing = createCharacterRecord({ identity: { name: 'Old local copy' } }, {
    id: 'local-character-2',
    createdAt: 123,
    updatedAt: 124,
    editionId: 'mage-legacy-profile',
    schemaVersion: 7,
    importSource: 'original-pdf',
  });
  const sheet = sampleSheet();
  const remote = {
    char_id: 'local-character-2',
    name: 'Test Adept',
    sheet,
    client_updated_at: new Date(500).toISOString(),
  };

  const restored = mapPlayerVaultRowToLocal(remote, existing);
  assert.equal(restored.id, 'local-character-2');
  assert.equal(restored.createdAt, 123);
  assert.equal(restored.updatedAt, 500);
  assert.equal(restored.editionId, 'mage-legacy-profile');
  assert.equal(restored.schemaVersion, 7);
  assert.equal(restored.importSource, 'original-pdf');
  assert.deepEqual(restored.sheet, sheet);
});

test('player vault mapper reconstructs a cloud-only character with persisted creation and update timestamps', () => {
  const sheet = sampleSheet();
  const remote = {
    char_id: 'cloud-character-1',
    name: 'Test Adept',
    sheet,
    created_at: new Date(800).toISOString(),
    client_updated_at: new Date(900).toISOString(),
  };

  const restored = mapPlayerVaultRowToLocal(remote);
  assert.equal(restored.id, 'cloud-character-1');
  assert.equal(restored.createdAt, 800);
  assert.equal(restored.updatedAt, 900);
  assert.equal(restored.editionId, UNCONFIRMED_EDITION_ID);
  assert.equal(restored.schemaVersion, 1);
  assert.deepEqual(restored.sheet, sheet);
});

test('DM session payload keeps the raw sheet shape expected by the DM renderer', () => {
  const sheet = sampleSheet();
  const record = createCharacterRecord(sheet, {
    id: 'local-character-3',
    createdAt: 10,
    updatedAt: 20,
    editionId: 'future-edition',
  });

  const payload = buildSessionCharacterRow(
    'session-1',
    'player-1',
    record,
    'local-character-3',
  );
  assert.deepEqual(payload, {
    session_id: 'session-1',
    edition_id: 'future-edition', schema_version: 1, source_char_id: 'local-character-3',
    player_id: 'player-1',
    name: 'Test Adept',
    sheet,
  });
  assert.ok(payload.sheet.identity);
  assert.equal(payload.sheet.sheet, undefined);
});

test('DM session mapper supports legacy raw sheets and rejects malformed records', () => {
  const legacySheet = { identity: { name: 'Legacy Adept' }, physical: { Strength: 1 } };
  const payload = buildSessionCharacterRow('session-2', 'player-2', legacySheet, 'legacy-id');
  assert.deepEqual(payload.sheet, legacySheet);
  assert.equal(payload.name, 'Legacy Adept');
  assert.equal(buildSessionCharacterRow('session-2', 'player-2', { invalid: true }, 'bad'), null);
  assert.equal(buildPlayerVaultRow('player-2', 'bad', { invalid: true }), null);
});

test('player vault mapper rejects malformed remote rows', () => {
  assert.equal(mapPlayerVaultRowToLocal({ char_id: 'bad', sheet: null }), null);
  assert.equal(mapPlayerVaultRowToLocal({ char_id: '', sheet: {} }), null);
});


test('wrapped future-edition sheets pass through without current-edition key assumptions', () => {
  const futureRecord = {
    id: 'future-char',
    createdAt: 1,
    updatedAt: 2,
    editionId: 'future-edition',
    schemaVersion: 1,
    sheet: { attributes: { body: 2 }, customRules: { focus: ['one', 'two'] } },
  };
  const payload = buildSessionCharacterRow('session-future', 'player-future', futureRecord, 'future-char');
  const vaultPayload = buildPlayerVaultRow('player-future', 'future-char', futureRecord);
  assert.deepEqual(payload.sheet, futureRecord.sheet);
  assert.deepEqual(vaultPayload.sheet, futureRecord.sheet);
});


test('older player vault rows without created_at use client update time as a fallback', () => {
  const sheet = sampleSheet();
  const restored = mapPlayerVaultRowToLocal({
    char_id: 'older-cloud-character',
    name: 'Test Adept',
    sheet,
    client_updated_at: new Date(950).toISOString(),
  });
  assert.equal(restored.createdAt, 950);
  assert.equal(restored.updatedAt, 950);
  assert.equal(restored.schemaVersion, 1);
});


test('cloud identity travels with the sheet, including unknown profiles and future versions', () => {
  const record = createCharacterRecord(sampleSheet(), { editionId: 'other', schemaVersion: 17 });
  const row = buildPlayerVaultRow('p', 'c', record);
  const restored = mapPlayerVaultRowToLocal(JSON.parse(JSON.stringify(row)));
  assert.equal(restored.editionId, 'other');
  assert.equal(restored.schemaVersion, 17);
  const local = { ...record, editionId: 'different', schemaVersion: 42, custom: 'kept' };
  const replaced = mapPlayerVaultRowToLocal(row, local);
  assert.equal(replaced.editionId, 'other');
  assert.equal(replaced.schemaVersion, 17);
  assert.equal(replaced.custom, 'kept');
  assert.equal(mapPlayerVaultRowToLocal({ ...row, schema_version: null }, local).schemaVersion, 1);
  assert.equal(buildSessionCharacterRow('s','p',record,'c').schema_version, 17);
});

test('retry only known legacy schema failures for unconfirmed v1 characters', async () => {
  const rows = [];
  let code = 'PGRST204';
  const table = { upsert(row) {
    rows.push(row);
    return { error: row.edition_id ? { code, message: 'missing edition_id' } : null };
  } };
  const row = buildSessionCharacterRow('s', 'p', sampleSheet(), 'c');
  assert.equal((await upsertCharacter(table, row, 'session_id,player_id')).error, null);
  assert.equal(rows.length, 2);
  assert.deepEqual(Object.keys(rows[1]).sort(), ['name', 'player_id', 'session_id', 'sheet']);
  for (const extra of [{ edition_id: 'future' }, { schema_version: 2 }]) {
    assert.ok((await upsertCharacter(table, { ...row, ...extra }, 'x')).error);
  }
  code = '42501';
  assert.ok((await upsertCharacter(table, row, 'x')).error);
  assert.equal(rows.length, 5);
});
