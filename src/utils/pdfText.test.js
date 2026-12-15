import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, degrees } from 'pdf-lib';
import { inspectPdf } from './pdfInspection.js';

test('ordinary text preserves page boundaries and cropped, rotated baseline origins', async () => {
  const doc = await PDFDocument.create();
  const first = doc.addPage([300, 400]);
  first.drawText('Name: Renée', { x: 30, y: 350, size: 12 });
  first.drawText('Notes', { x: 30, y: 80, size: 12 });
  doc.addPage();
  const rotated = doc.addPage([300, 400]);
  rotated.setCropBox(10, 20, 200, 300);
  rotated.setRotation(degrees(90));
  rotated.drawText('Later', { x: 40, y: 100, size: 12 });
  const bytes = await doc.save();
  assert.equal((await inspectPdf(bytes)).textPages, undefined);
  const { kind, textPages } = await inspectPdf(bytes, { extractText: true });
  assert.equal(kind, 'ordinary');
  assert.deepEqual(textPages.map(p => p.pageNumber), [1, 2, 3]);
  const [a, b, c] = textPages;
  assert.deepEqual(a.items.filter(i => i.str).map(i => [i.str, i.x, i.y]),
    [['Name: Renée', 30, 50], ['Notes', 30, 320]]);
  assert.ok(a.items[0].width > 0);
  assert.equal(a.items[0].transform.length, 6);
  assert.deepEqual(b.items, []);
  assert.deepEqual([c.rotation, c.width, c.height], [90, 300, 200]);
  assert.deepEqual([c.items[0].str, c.items[0].x, c.items[0].y], ['Later', 80, 30]);
});

test('standard forms do not leak printed labels into ordinary text extraction', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  page.drawText('Name');
  doc.getForm().createTextField('Name').addToPage(page);
  const result = await inspectPdf(await doc.save(), { extractText: true });
  assert.equal(result.kind, 'acroform');
  assert.equal(result.textPages, undefined);
});
