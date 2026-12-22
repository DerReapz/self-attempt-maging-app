import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { UNCONFIRMED_EDITION_ID as id } from '../utils/editionMetadata.js';
import { inspectPdf } from '../utils/pdfInspection.js';
import { mapPdfDraft, validatePdfAssignments } from './registry.js';

test('ordinary PDF evidence produces sparse typed assignments for the selected profile', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  page.drawText('Character Name: Ana', { y: 600 });
  page.drawText('Strength: 3', { y: 540 });
  page.drawText('Unfamiliar: keep', { y: 480 });
  const source = await inspectPdf(await doc.save(), { extractText: true });
  const draft = mapPdfDraft(id, source);
  assert.deepEqual(draft.assignments, [
    { path: ['identity', 'name'], value: 'Ana' },
    { path: ['physical', 'Strength'], value: 3 },
  ]);
  assert.equal(draft.editionId, id);
  assert.equal(draft.character, undefined);
  assert.deepEqual(draft.source, source);
  assert.notEqual(draft.source, source);
  assert.throws(() => mapPdfDraft('unknown', source));
  assert.throws(() => mapPdfDraft(id, { kind: 'mage-backup' }));
});

test('form drafts retain collisions, unfamiliar keys and array values without writing over defaults', () => {
  const fields = [
    ['identity.name', 'One'], ['Name', 'Two'], ['Occult', '2'], ['noHaven', 'Off'],
    ['tradition', ['X', 'Y']], ['__proto__.name', 'ignored'], ['editionId', 'other'],
    ['Strength', '3 dots'], ['gearCarried.0', 'Book'],
  ].map(([name, value]) => ({ name, value }));
  const draft = mapPdfDraft(id, { kind: 'acroform', fields });
  assert.equal(draft.candidates.length, fields.length);
  assert.equal(draft.editionId, id);
  assert.deepEqual(draft.assignments, [
    { path: ['mentSkills', '5', 'value'], value: 2 },
    { path: ['noHaven'], value: false },
    { path: ['gearCarried', '0'], value: 'Book' },
  ]);
});

test('review flags distinguish absent, blank, unknown, repeated and conflicting evidence', () => {
  const fields = [
    ['Name', 'Ana'], ['name', 'Ana'], ['Tradition', ' '],
    ['Strength', '1'], ['physical.Strength', '3'], ['Wits', 'dots'],
    ['Concept', ['A', 'B']], ['Custom', 'Keep'],
  ].map(([name, value]) => ({ name, value }));
  const warnings = [{ code: 'missing-widget', id: '18R' }];
  const { review, assignments } = mapPdfDraft(id, { kind: 'acroform', fields, warnings });
  assert.equal(assignments.length, 1);
  assert.deepEqual(review.warnings, warnings);
  assert.deepEqual(review.unknown.map(c => c.fieldIndex), [7]);
  const missing = review.missing.map(path => path.join('.'));
  assert.ok(missing.includes('identity.tradition') && missing.includes('notes'));
  assert.ok(!missing.includes('identity.name') && !missing.includes('mental.Wits'));
  assert.deepEqual(review.ambiguous.map(a => a.path.join('.')).sort(),
    ['identity.concept', 'mental.Wits', 'physical.Strength']);
  assert.deepEqual(review.ambiguous.find(a => a.path[0] === 'physical').candidates.map(c => c.value), ['1', '3']);
});


test('validates existing character ratings and track states without clamping values', () => {
  const fields = [
    ['Occult', '5'], ['Strength', '6'], ['health.0', '-1'], ['paradox.0', '3'],
    ['arete.0', 'Yes'], ['spheres.0.value', '5'], ['willpower.0', '2'],
  ].map(([name, value]) => ({ name, value }));
  const draft = mapPdfDraft(id, { kind: 'acroform', fields });
  assert.equal(draft.validation.valid, false);
  assert.deepEqual(draft.validation.errors.map(e => e.code), ['invalid-rating', 'invalid-track-state']);
  assert.equal(draft.assignments[1].value, 6);
  assert.deepEqual(draft.source.fields, fields);
  const corrected = draft.assignments.map(a => ({ ...a }));
  corrected[1].value = 5;
  corrected[3].value = 0;
  assert.equal(validatePdfAssignments(id, corrected).valid, true);
});

test('rejects empty assignments, unknown paths, duplicate edits and incompatible types', () => {
  assert.equal(validatePdfAssignments(id, []).valid, false);
  const errors = validatePdfAssignments(id, [
    { path: ['identity.name'], value: 'Invalid path' },
    { path: ['noHaven'], value: 'yes' },
    { path: ['noHaven'], value: false },
    { path: ['havenRating'], value: 1.5 },
  ]).errors;
  assert.deepEqual(errors.map(e => e.code), ['unknown-target', 'wrong-type', 'duplicate-target', 'invalid-rating']);
});
