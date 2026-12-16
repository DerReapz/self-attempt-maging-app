import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { zipSync } from 'fflate';
import { inspectPdf } from '../../utils/pdfInspection.js';
import { buildPDFBytes } from '../../utils/pdfExport.js';
import { importFromPDF, importFromPDFZip } from '../../utils/backup.js';
import { createCharacterRecord, createCharacterBackup, parseCharacterBackup } from '../../utils/storage.js';
import { createEditionDefaultSheet, mapImportedCharacterPayload, mapPdfDraft, prepareEditionSheet } from '../registry.js';
import { M20_ID } from './schema.js';

test('M20 JSON, PDF and ZIP restore the exact wrapper and extended sheet', async () => {
  const sheet = createEditionDefaultSheet(M20_ID);
  sheet.identity.name = 'Élodie';
  sheet.abilities.knowledges.Science = 4;
  sheet.custom = { note: '保持' };
  const prepared = prepareEditionSheet(M20_ID, sheet);
  const record = createCharacterRecord(prepared.sheet, { editionId: M20_ID, schemaVersion: prepared.schemaVersion, extra: 2 });
  const json = parseCharacterBackup(createCharacterBackup({ [record.id]: record }));
  const bytes = buildPDFBytes(record);
  const pdf = await importFromPDF(new Blob([bytes]));
  const zip = await importFromPDFZip(new Blob([zipSync({ 'test.pdf': bytes })]));
  for (const [type, source] of [['app-json-backup-record', json[record.id]], ['mage-data-pdf-payload', pdf],
    ['mage-data-pdf-payload', zip.chars[0]]]) {
    assert.deepEqual(mapImportedCharacterPayload(M20_ID, type, source).character, record);
    assert.equal(mapImportedCharacterPayload(M20_ID, type, { ...source, schemaVersion: 3 }).ok, false);
    assert.equal(mapImportedCharacterPayload(M20_ID, type, { ...source, editionId: 'other' }).ok, false);
  }
});

for (const form of [false, true]) {
  test('M20 explicit mapping keeps ambiguous labels for review in ' + (form ? 'forms' : 'ordinary PDFs'), async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage();
    let y = 700;
    for (const [key,value] of [['Character Name','Ada'], ['Perception','4'], ['Appearance','2'],
      ['Avatar','3'], ['Permanent Willpower','6'], ['Awareness','3'], ['Cosmology','2'], ['Composure','1']]) {
      if (form) {
        const f = doc.getForm().createTextField(key);
        f.setText(value);
        f.addToPage(page, { y });
      } else page.drawText(key + ': ' + value, { x: 30, y });
      y -= 70;
    }
    const source = await inspectPdf(await doc.save(), { extractFields: true, extractText: true });
    const draft = mapPdfDraft(M20_ID, source);
    assert.equal(draft.validation.valid, true);
    assert.deepEqual(Object.fromEntries(draft.assignments.map(a => [a.path.join('.'), a.value])), {
      'identity.name': 'Ada', 'attributes.mental.Perception': 4,
      'willpower.permanent': 6, 'abilities.talents.Awareness': 3, 'abilities.knowledges.Cosmology / Subdimensions': 2,
    });
    assert.deepEqual(draft.review.unknown.map(item => item.label), ['Appearance','Avatar','Composure']);
  });
}

test('converted M20 character restores from app PDF and ZIP without losing edition identity', async () => {
  const { previewConversion } = await import('../editionSettings.js');
  const { UNCONFIRMED_EDITION_ID } = await import('../../utils/editionMetadata.js');
  const sheet = createEditionDefaultSheet(UNCONFIRMED_EDITION_ID);
  sheet.identity.name = 'Converted mage';
  sheet.notes = 'Preserved narrative';
  sheet.arete[0] = true;
  const original = createCharacterRecord(sheet, { editionId: UNCONFIRMED_EDITION_ID, schemaVersion: 1 });
  const preview = previewConversion(original, M20_ID);
  const copy = createCharacterRecord(preview.sheet, { editionId: M20_ID, schemaVersion: preview.schemaVersion });
  const bytes = buildPDFBytes(copy);
  const pdf = await importFromPDF(new Blob([bytes]));
  const zip = await importFromPDFZip(new Blob([zipSync({ 'converted.pdf': bytes })]));
  for (const payload of [pdf, zip.chars[0]]) {
    assert.deepEqual(mapImportedCharacterPayload(M20_ID, 'mage-data-pdf-payload', payload).character, copy);
  }
  assert.equal(copy.sheet.notes, original.sheet.notes);
  assert.notEqual(copy.id, original.id);
});
