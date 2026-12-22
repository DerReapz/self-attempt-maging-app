import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFName } from 'pdf-lib';
import { jsPDF } from 'jspdf';
import { zipSync } from 'fflate';
import { inspectPdf } from './pdfInspection.js';
import { importFromPDF, importFromPDFZip } from './backup.js';

async function fixture(draw) {
  const doc = await PDFDocument.create();
  await draw(doc, doc.addPage());
  return doc.save({ useObjectStreams: true, updateFieldAppearances: false });
}

test('compressed form dictionaries, including hybrid XFA, outrank page text', async () => {
  for (const xfa of [false, true]) {
    const bytes = await fixture((doc, page) => {
      page.drawText('Character');
      const form = doc.getForm();
      const field = form.createTextField('Name');
      field.setText('Rowan');
      field.addToPage(page);
      if (xfa) {
        const xml = doc.context.flateStream('<xdp:xdp xmlns:xdp="http://ns.adobe.com/xdp/"/>');
        form.acroForm.dict.set(PDFName.of('XFA'), doc.context.register(xml));
      }
    });
    assert.equal(Buffer.from(bytes).includes('/AcroForm'), false);
    assert.equal((await inspectPdf(bytes)).kind, xfa ? 'xfa' : 'acroform');
    await assert.rejects(importFromPDF(new Blob([bytes])), xfa ? /XFA/ : /AcroForm/);
  }
});

test('only painted images count, and later text pages make the document mixed', async () => {
  const draw = async (doc, page) => {
    const image = await doc.embedPng('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==');
    if (page) page.drawImage(image, { width: 500, height: 700 });
  };
  const scan = await fixture(draw);
  const before = scan.slice();
  assert.equal((await inspectPdf(scan)).kind, 'image-only');
  assert.deepEqual(scan, before);
  const mixed = await fixture(async (doc, page) => {
    await draw(doc, page);
    doc.addPage().drawText('Notes');
  });
  assert.deepEqual(await inspectPdf(mixed), { kind: 'ordinary', confidence: 'high', mixedContent: true });
  const vector = await fixture(async (doc, page) => {
    await draw(doc);
    page.drawRectangle({ width: 50, height: 50 });
  });
  assert.equal((await inspectPdf(vector)).kind, 'unknown');
  assert.equal((await inspectPdf(await fixture(() => {}))).kind, 'unknown');
});

test('only current Keywords can restore a payload, including inside ZIPs', async () => {
  const payload = { id: 'old', sheet: { identity: { name: 'Renée' }, custom: [42] } };
  const marker = 'MAGE_DATA:' + Buffer.from(JSON.stringify(payload)).toString('base64');
  const doc = new jsPDF();
  doc.text('/XFA /AcroForm /Encrypt ' + marker, 10, 20);
  const printed = new Uint8Array(doc.output('arraybuffer'));
  assert.ok(Buffer.from(printed).includes(marker));
  assert.equal((await inspectPdf(printed)).kind, 'ordinary');
  await assert.rejects(importFromPDF(new Blob([printed])), /PDF with text/);
  const valid = await fixture(doc => doc.setKeywords([marker]));
  const damaged = await fixture(doc => doc.setKeywords(['MAGE_DATA:!!!']));
  assert.equal((await inspectPdf(damaged)).kind, 'invalid-backup');
  const archive = zipSync({ 'real.pdf': valid, 'printed.pdf': printed, 'broken.pdf': damaged });
  assert.deepEqual(await importFromPDFZip(new Blob([archive])), {
    chars: [payload], skipped: ['printed.pdf', 'broken.pdf'],
  });
});

test('malformed input and password or permissions encryption fail closed', async () => {
  for (const text of ['', 'not PDF', '%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>']) {
    assert.equal((await inspectPdf(new TextEncoder().encode(text))).kind, 'invalid');
  }
  for (const userPassword of ['private', '']) {
    const doc = new jsPDF({ encryption: { userPassword, ownerPassword: 'owner' } });
    doc.text('Protected', 20, 20);
    const bytes = new Uint8Array(doc.output('arraybuffer'));
    assert.equal((await inspectPdf(bytes)).kind, 'encrypted');
    await assert.rejects(importFromPDF(new Blob([bytes])), /Encrypted/);
  }
});
