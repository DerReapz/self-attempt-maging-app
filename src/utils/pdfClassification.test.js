import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyPdfBytes, classifyPdfInventory } from './pdfClassification.js';
const bytes = s => new TextEncoder().encode(s);
test('recognises backup candidates and rejects malformed markers', () => {
  assert.equal(classifyPdfBytes(bytes('%PDF-1.4 MAGE_DATA:' + btoa(JSON.stringify({sheet:{}})))).kind, 'mage-backup');
  assert.equal(classifyPdfBytes(bytes('%PDF-1.4 MAGE_DATA:AAAA')).kind, 'invalid-backup');
  assert.equal(classifyPdfBytes(bytes('not a PDF')).kind, 'invalid');
});
test('raw form hints remain provisional and XFA takes precedence', () => {
  assert.equal(classifyPdfBytes(bytes('%PDF-1.7 /AcroForm')).kind, 'acroform');
  assert.equal(classifyPdfBytes(bytes('%PDF-1.7 /AcroForm /XFA')).kind, 'xfa');
  assert.equal(classifyPdfBytes(bytes('%PDF-1.7 /Encrypt /AcroForm')).kind, 'unknown');
  assert.equal(classifyPdfBytes(bytes('%PDF-1.7 /Subtype /Image')).kind, 'unknown');
});
test('parsed inventory distinguishes forms, text, images and ambiguous pages', () => {
  assert.equal(classifyPdfInventory({hasXfa:true,hasAcroForm:true}).kind, 'xfa');
  assert.equal(classifyPdfInventory({hasAcroForm:true}).kind, 'acroform');
  assert.equal(classifyPdfInventory({pages:[{inspected:true,hasText:true,hasImages:true}]}).kind, 'ordinary');
  assert.equal(classifyPdfInventory({pages:[{inspected:true,hasImages:true}]}).kind, 'image-only');
  assert.equal(classifyPdfInventory({pages:[{inspected:true}]}).kind, 'unknown');
  assert.equal(classifyPdfInventory({pages:[{inspected:false,hasText:true}]}).kind, 'unknown');
});
