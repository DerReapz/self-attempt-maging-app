import test from 'node:test';
import assert from 'node:assert/strict';
import { mapPdfDraft, createEditionDefaultSheet } from './registry.js';
import { UNCONFIRMED_EDITION_ID as id } from '../utils/editionMetadata.js';
import { createFromPdf, reviewPdf } from './pdfReview.js';

const fields = [['Name', 'Anna'], ['Name', 'Ben'], ['Strength', '8'], ['noHaven', 'Yes'], ['Notes', 'Old']]
  .map(([name, value]) => ({ name, value }));
const draft = mapPdfDraft(id, { kind: 'acroform', fields });
const sheet = createEditionDefaultSheet(id);

test('corrections cover missing, invalid and ambiguous fields while preserving evidence', () => {
  const before = structuredClone(draft);
  const edits = new Map([
    ['identity.name', 'Anna'], ['physical.Strength', '4'], ['noHaven', 'false'],
    ['notes', ''], ['gearCarried.0', 'Coin'], ['untrusted', 'ignore'],
  ]);
  const result = reviewPdf(draft, sheet, edits);
  assert.equal(result.validation.valid, true);
  assert.deepEqual(Object.fromEntries(result.assignments.map(a => [a.path.join('.'), a.value])),
    { 'identity.name': 'Anna', 'physical.Strength': 4, noHaven: false, 'gearCarried.0': 'Coin' });
  assert.deepEqual(draft, before);
  assert.deepEqual(reviewPdf(draft, sheet, new Map()).assignments, draft.assignments);
});

test('manual ratings must be integers within editor limits', () => {
  for (const input of ['4.1', '0x3', '-1', 'six', '6']) {
    assert.equal(reviewPdf(draft, sheet, new Map([['physical.Strength', input]])).validation.valid, false);
  }
});


test('only a confirmed, current and valid draft adds one record without modifying existing data', t => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => prior ? Object.defineProperty(globalThis, 'localStorage', prior) : delete globalThis.localStorage);
  const old = { old: { identity: { name: 'Existing' } } };
  let raw = JSON.stringify(old);
  let writes = 0;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: () => raw,
    setItem(key, value) { assert.equal(key, 'mage_chars'); raw = value; writes++; },
  } });
  const edits = new Map([['physical.Strength', '3'], ['identity.name', 'Anna'], ['gearCarried.0', 'Coin']]);
  assert.throws(() => createFromPdf(draft, edits, false), /Confirm/);
  assert.throws(() => createFromPdf(draft, new Map(), true), /errors/);
  assert.throws(() => createFromPdf({ ...draft, schemaVersion: 999 }, edits, true), /profile/);
  assert.equal(writes, 0);
  const key = createFromPdf(draft, edits, true);
  const saved = JSON.parse(raw);
  assert.deepEqual(saved.old, old.old);
  assert.equal(saved[key].id, key);
  assert.equal(saved[key].editionId, id);
  assert.equal(saved[key].schemaVersion, draft.schemaVersion);
  assert.equal(saved[key].sheet.identity.name, 'Anna');
  assert.equal(saved[key].sheet.physical.Strength, 3);
  assert.equal(saved[key].sheet.gearCarried[0], 'Coin');
  assert.equal(saved[key].source, undefined);
  for (raw of ['[1]', 'null', '{']) assert.throws(() => createFromPdf(draft, edits, true));
  assert.equal(writes, 1);
});
