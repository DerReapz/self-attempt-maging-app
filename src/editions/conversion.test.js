import test from 'node:test';
import assert from 'node:assert/strict';
import { registerEdition } from './registry.js';
import { getEditionChangeStatus, previewConversion, saveConvertedCopy } from './editionSettings.js';

const profile = {
  schema: {
    currentVersion: 1, defaultSheet: () => ({}), normalizeSheet: sheet => sheet,
    validateSheet: sheet => ({ valid: typeof sheet.name === 'string', errors: ['Name required'] }),
    migrations: {},
  },
  rules: {}, renderer: { load: async () => ({}) }, creation: { load: async () => ({}) }, importMapping: {},
};
const target = 'test-destination';
registerEdition({ ...profile, id: target, name: 'Destination' });

function example(id, convert, targetVersion = 1) {
  registerEdition({ ...profile, id, name: id,
    conversions: { [target]: { sourceVersion: 1, targetVersion, convert } },
  });
  return { id: 'existing', createdAt: 10, updatedAt: 11, editionId: id, schemaVersion: 1, sheet: { name: 'Ana', old: 3, notes: 'Keep' } };
}

const record = example('test-source', sheet => {
  delete sheet.notes;
  return { sheet: { name: sheet.name, newRating: sheet.old }, losses: ['Notes'] };
});

test('conversion has an exact direction and version pair and never mutates its source', () => {
  const before = structuredClone(record);
  const preview = previewConversion(record, target);
  assert.deepEqual(record, before);
  assert.deepEqual(preview.source, before);
  assert.deepEqual(preview.losses, ['Notes']);
  assert.deepEqual(preview.sheet, { name: 'Ana', newRating: 3 });
  assert.equal(getEditionChangeStatus({ ...record, editionId: target }, record.editionId).allowed, false);
  assert.equal(getEditionChangeStatus(example('stale-target', () => {}, 2), target).allowed, false);
  assert.throws(() => previewConversion({ ...record, schemaVersion: 2 }, target));
});

test('relabelled data, invalid output and missing loss reports cannot be previewed', () => {
  const same = example('no-change', s => ({ sheet: { notes: s.notes, old: s.old, name: s.name }, losses: [] }));
  assert.throws(() => previewConversion(same, target), /relabelled/);
  assert.throws(() => previewConversion(example('incomplete', () => ({ sheet: {} })), target), /loss report/);
  assert.throws(() => previewConversion(example('invalid', () => ({ sheet: {}, losses: [] })), target), /validation/);
});


test('confirmation binds the exact preview, preserves the original and saves only a separate validated copy', t => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => prior ? Object.defineProperty(globalThis, 'localStorage', prior) : delete globalThis.localStorage);
  let roster = { existing: structuredClone(record) };
  let writes = 0;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: () => JSON.stringify(roster),
    setItem(key, value) { assert.equal(key, 'mage_chars'); roster = JSON.parse(value); writes++; },
  } });
  const preview = previewConversion(record, target);
  const consent = { confirmed: true, acceptLosses: true };
  assert.throws(() => saveConvertedCopy(preview), /confirm/);
  assert.throws(() => saveConvertedCopy(preview, { confirmed: true }), /losses/);
  assert.throws(() => saveConvertedCopy({ ...preview, losses: [] }, consent), /changed/);
  roster.existing.sheet.notes = 'Remote edit';
  assert.throws(() => saveConvertedCopy(preview, consent), /original changed/);
  assert.equal(writes, 0);
  const original = structuredClone(roster.existing);
  const id = saveConvertedCopy(previewConversion(original, target), consent);
  assert.equal(writes, 1);
  assert.notEqual(id, original.id);
  assert.deepEqual(roster.existing, original);
  assert.equal(roster[id].editionId, target);
  assert.deepEqual(roster[id].sheet, preview.sheet);
});
