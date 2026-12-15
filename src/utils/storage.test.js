import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCharacterRecord,
  normalizeCharacterRecord,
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

  assert.deepEqual(normalized, { ...source, id: 'storage-key' });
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
  assert.equal(normalized.identity, undefined);
  assert.equal(legacySheet.identity.name, 'Legacy mage');
});

test('normalizeCharacterRecord returns null for invalid records', () => {
  assert.equal(normalizeCharacterRecord(null, 'missing'), null);
  assert.equal(normalizeCharacterRecord(undefined, 'missing'), null);
  assert.equal(normalizeCharacterRecord([], 'array'), null);
});
