import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { UNCONFIRMED_EDITION_ID as id } from '../utils/editionMetadata.js';
import { inspectPdf } from '../utils/pdfInspection.js';
import { mapPdfDraft } from './registry.js';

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
