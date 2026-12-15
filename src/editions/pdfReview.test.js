import test from 'node:test';
import assert from 'node:assert/strict';
import { mapPdfDraft, createEditionDefaultSheet } from './registry.js';
import { UNCONFIRMED_EDITION_ID as id } from '../utils/editionMetadata.js';
import { reviewPdf } from './pdfReview.js';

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
