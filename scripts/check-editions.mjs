// Run from the player checkout with node scripts/check-editions.mjs ../dm
// No network or authentication. Only the two local repositories are needed.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { inspectPdf } from '../src/utils/pdfInspection.js';
import { createCharacterRecord } from '../src/utils/storage.js';
import { UNCONFIRMED_EDITION_ID as profile } from '../src/utils/editionMetadata.js';
import { createFromPdf } from '../src/editions/pdfReview.js';
import { createEditionDefaultSheet, getEdition, listEditions, mapPdfDraft, validateEditionSheet } from '../src/editions/registry.js';
import { DEFAULT_SHEET, mergeSheet } from '../src/data/defaultSheet.js';
import { buildSessionCharacterRow, buildPlayerVaultRow, mapPlayerVaultRowToLocal } from '../src/lib/characterSyncPayloads.js';

import { previewConversion, saveConvertedCopy } from '../src/editions/editionSettings.js';
import { M20_ID } from '../src/editions/mage-ascension-m20/schema.js';

const dm = pathToFileURL(resolve(process.argv[2] || '../dm', 'src') + '/');
const mirror = await import(new URL('data/defaultSheet.js', dm));
const { characterSummary, describeCharacter } = await import(new URL('lib/characterEdition.js', dm));
const transfer = row => JSON.parse(JSON.stringify(row));

test('both apps have equivalent defaults and legacy merge behaviour', () => {
  assert.deepEqual(mirror.DEFAULT_SHEET, DEFAULT_SHEET);
  const legacy = { identity: { name: 'Older', custom: true }, health: [1, 0], extra: ['preserved'] };
  assert.deepEqual(mirror.mergeSheet(legacy), mergeSheet(legacy));
  assert.equal(describeCharacter({ sheet: legacy }).supported, true);
});

test('compressed AcroForm → corrections → vault restore → DM display → M20 copy and read-only DM fallback', async t => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => prior ? Object.defineProperty(globalThis, 'localStorage', prior) : delete globalThis.localStorage);
  const memory = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value),
  } });
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  for (const [name, value] of [['Name', 'Rowan'], ['Strength', '8'], ['Unmapped', 'Keep']]) {
    const field = doc.getForm().createTextField(name);
    field.setText(value);
    field.addToPage(page);
  }
  const draft = mapPdfDraft(profile, await inspectPdf(await doc.save(), { extractFields: true }));
  assert.equal(draft.review.unknown[0].value, 'Keep');
  assert.equal(draft.validation.valid, false);
  const id = createFromPdf(draft, new Map([['physical.Strength', '4'], ['notes', 'Keep']]), true);
  const character = JSON.parse(memory.get('mage_chars'))[id];
  const restored = mapPlayerVaultRowToLocal(transfer(buildPlayerVaultRow('p', id, character)));
  assert.deepEqual(restored, character);
  const shared = transfer(buildSessionCharacterRow('s', 'p', restored, id));
  assert.equal(shared.source_char_id, id);
  const view = describeCharacter(shared);
  assert.equal(view.supported, true);
  assert.equal(view.name, 'Rowan');
  assert.equal(view.id, character.editionId);
  assert.equal(view.version, character.schemaVersion);
  const sheet = mirror.mergeSheet(shared.sheet);
  assert.equal(sheet.physical.Strength, 4);
  assert.equal(sheet.notes, 'Keep');
  assert.deepEqual(sheet, character.sheet);

  const preview = previewConversion(character, M20_ID);
  const copyId = saveConvertedCopy(preview, { confirmed: true, acceptLosses: true });
  const roster = JSON.parse(memory.get('mage_chars'));
  assert.deepEqual(roster[id], character);
  const copy = mapPlayerVaultRowToLocal(transfer(buildPlayerVaultRow('p', copyId, roster[copyId])));
  assert.deepEqual(copy, roster[copyId]);
  const session = transfer(buildSessionCharacterRow('s', 'p', copy, copyId));
  const m20 = describeCharacter(session);
  assert.equal(m20.supported, false);
  assert.equal(m20.id, M20_ID);
  assert.equal(m20.version, 1);
  assert.equal(session.source_char_id, copyId);
  assert.deepEqual(session.sheet, preview.sheet);
  assert.equal(session.sheet.attributes.physical.Strength, 4);
  assert.equal(session.sheet.notes, 'Keep');
});

test('unknown profile and newer schema survive transfer without current edition rendering', () => {
  for (const metadata of [{ editionId: 'other-profile' }, { schemaVersion: 23 }]) {
    const record = createCharacterRecord({ custom: [1, 2] }, metadata);
    const restored = mapPlayerVaultRowToLocal(transfer(buildPlayerVaultRow('p', record.id, record)));
    assert.deepEqual(restored, record);
    const shared = transfer(buildSessionCharacterRow('s', 'p', restored, record.id));
    const view = describeCharacter(shared);
    assert.equal(view.supported, false);
    assert.equal(view.id, record.editionId);
    assert.equal(view.version, record.schemaVersion);
    assert.deepEqual(shared.sheet, record.sheet);
  }
});

// M20 has no page in the DM app yet, which shows its data as text instead.
test('the DM app has a page for every other edition, and names a character as the player app does', () => {
  for (const { id } of listEditions().filter(edition => edition.id !== M20_ID)) {
    const sheet = createEditionDefaultSheet(id);
    assert.equal(validateEditionSheet(id, sheet).valid, true);
    const row = transfer(buildSessionCharacterRow('s', 'p', createCharacterRecord(sheet, { editionId: id, schemaVersion: 1 }), 'one'));
    const view = describeCharacter(row);
    assert.equal(view.supported, true, id);
    const { unnamed, rating: [label] } = getEdition(id).card;
    assert.equal(view.name, unnamed, id);
    assert.ok(characterSummary(row).rating.startsWith(label.toUpperCase()), id);
  }
});

// The DM app shows enemies on these sheets. Its frame around them is its own.
test('the sheets in the DM app are the same files as here', () => {
  const own = ['SheetShell.jsx', 'InventoryOffers.jsx'], here = fileURLToPath(new URL('../src/editions/', import.meta.url)), there = fileURLToPath(new URL('editions/', dm));
  const files = readdirSync(there, { recursive: true }).filter(name => /\.\w+$/.test(name) && !own.includes(name));
  assert.ok(files.length > 50);
  for (const name of files) assert.ok(readFileSync(join(here, name)).equals(readFileSync(join(there, name))), name + ' differs');
  for (const name of ['tracks/tracks.js', 'combat/pools.js', 'combat/pools.test.js', 'combat/Parts.jsx', 'combat/combat.css', 'dice/ask.js', 'dice/Roller.jsx', 'dice/dice.css'])
    assert.ok(readFileSync(new URL('../src/' + name, import.meta.url)).equals(readFileSync(new URL(name, dm))), name + ' differs');
});
