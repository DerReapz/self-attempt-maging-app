import test from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, unzipSync } from 'fflate';
import { buildPDFBytes } from './pdfExport.js';
import { buildPDFZipBytes, importFromPDF, importFromPDFZip } from './backup.js';
import { createCharacterRecord } from './storage.js';

const makeCharacter = (name) => createCharacterRecord({
  identity: { name, tradition: 'Test Tradition' },
  physical: { Strength: 2 },
  social: { Charisma: 3 },
  mental: { Intelligence: 4 },
  spheres: [],
  arete: [true, false],
  quint: [false],
  health: [],
  willpower: [],
  paradox: [],
  backgrounds: [],
  merits: [],
  flaws: [],
  physSkills: [],
  socSkills: [],
  mentSkills: [],
  notes: 'Backup round-trip test',
}, {
  id: `test-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
  createdAt: 100,
  updatedAt: 200,
});

test('app-generated PDF restores the complete canonical character record', async () => {
  const character = makeCharacter('PDF Round Trip');
  const pdfBytes = buildPDFBytes(character);
  const restored = await importFromPDF(new Blob([pdfBytes], { type: 'application/pdf' }));

  assert.deepEqual(restored, character);
});

test('app-generated PDF preserves legacy raw-sheet characters as wrapped records', async () => {
  const legacySheet = {
    identity: { name: 'Legacy PDF' },
    physical: { Strength: 1 },
  };
  const pdfBytes = buildPDFBytes(legacySheet);
  const restored = await importFromPDF(new Blob([pdfBytes], { type: 'application/pdf' }));

  assert.equal(restored.sheet.identity.name, 'Legacy PDF');
  assert.equal(restored.createdAt, 0);
  assert.ok(restored.id);
});

test('PDF ZIP backup restores supported PDFs and reports unsupported PDFs', async () => {
  const character = makeCharacter('ZIP Round Trip');
  const supported = buildPDFBytes(character);
  const unsupported = new TextEncoder().encode('%PDF-1.4 unsupported external PDF');
  const archive = zipSync({
    'zip-round-trip.pdf': supported,
    'external.pdf': unsupported,
    'notes.txt': new TextEncoder().encode('ignored non-PDF file'),
  });

  const result = await importFromPDFZip(new Blob([archive], { type: 'application/zip' }));
  assert.equal(result.chars.length, 1);
  assert.deepEqual(result.chars[0], character);
  assert.deepEqual(result.skipped, ['external.pdf']);
});

test('unsupported third-party PDFs fail explicitly instead of importing partial data', async () => {
  const unsupported = new Blob(['%PDF-1.4 no Mage Companion metadata'], {
    type: 'application/pdf',
  });
  await assert.rejects(
    () => importFromPDF(unsupported),
    /Only PDFs exported by the Mage Companion app can be re-imported/,
  );
});

test('manual and auto ZIP archives keep duplicate, suffixed and sanitised names distinct', async () => {
  const names = ['Ada', 'Ada', 'Ada_2', 'ada', 'Ada?', 'Ada_', 'Kai_2', 'Kai', 'Kai'];
  const roster = Object.fromEntries(names.map((name, i) => {
    const id = 'mage-' + i;
    return [id, { ...makeCharacter(name), id }];
  }));
  const bytes = await buildPDFZipBytes(roster);
  const files = Object.keys(unzipSync(bytes));
  assert.equal(new Set(files.map(name => name.toLowerCase())).size, names.length);
  const { chars, skipped } = await importFromPDFZip(new Blob([bytes]));
  assert.deepEqual(skipped, []);
  assert.deepEqual(Object.fromEntries(chars.map(ch => [ch.id, ch])), roster);
});
