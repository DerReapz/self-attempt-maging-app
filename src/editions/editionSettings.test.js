import test from 'node:test';
import assert from 'node:assert/strict';
import { getCharacterEditionSettings, getEditionChangeStatus } from './editionSettings.js';
import { createEditionDefaultSheet, registerEdition } from './registry.js';
import { UNCONFIRMED_EDITION_ID as id } from '../utils/editionMetadata.js';

const record = { id: 'character-1', editionId: id, schemaVersion: 1, sheet: createEditionDefaultSheet(id) };

test('settings expose current edition without altering character', () => {
  const before = structuredClone(record);
  const settings = getCharacterEditionSettings(record);
  assert.equal(settings.editionId, id);
  assert.equal(settings.publishedEdition, null);
  assert.equal(settings.schemaStatus.status, 'current');
  assert.deepEqual(record, before);
});

test('same edition, unknown target, future schema and invalid record are blocked', () => {
  assert.equal(getEditionChangeStatus(record, id).code, 'same-edition');
  assert.equal(getEditionChangeStatus(record, 'unknown-target').code, 'unknown-target');
  assert.equal(getEditionChangeStatus({ ...record, schemaVersion: 2 }, id).code, 'future-schema');
  assert.equal(getEditionChangeStatus(null, id).code, 'invalid-record');
  assert.equal(getEditionChangeStatus({ ...record, editionId: 'unknown-source' }, id).code, 'unknown-edition');
});

test('registered alternate edition remains blocked without reviewed converter', () => {
  const target = 'settings-test-edition';
  registerEdition({
    id: target, name: 'Test edition',
    schema: { currentVersion: 1, defaultSheet: () => ({}), normalizeSheet: x => x, validateSheet: () => ({ valid: true, errors: [], warnings: [] }), migrations: {} },
    rules: {}, renderer: { id: 'test', load: async () => ({}) }, creation: { id: 'test', load: async () => ({}) }, importMapping: {},
  });
  const before = structuredClone(record);
  assert.equal(getEditionChangeStatus(record, target).code, 'conversion-unavailable');
  assert.equal(getCharacterEditionSettings(record).choices.find(x => x.id === target).change.allowed, false);
  assert.deepEqual(record, before);
});
