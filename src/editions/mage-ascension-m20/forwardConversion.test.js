import test from 'node:test';
import assert from 'node:assert/strict';
import { getEditionChangeStatus, previewConversion, saveConvertedCopy } from '../editionSettings.js';
import { createEditionDefaultSheet, mapImportedCharacterPayload } from '../registry.js';
import { M20_ID } from './schema.js';
import { zipSync } from 'fflate';
import { buildPDFBytes } from '../../utils/pdfExport.js';
import { importFromPDF, importFromPDFZip } from '../../utils/backup.js';
import { UNCONFIRMED_EDITION_ID as LEGACY } from '../../utils/editionMetadata.js';
import { createCharacterRecord, createCharacterBackup, parseCharacterBackup } from '../../utils/storage.js';
import { buildPlayerVaultRow, mapPlayerVaultRowToLocal, buildSessionCharacterRow } from '../../lib/characterSyncPayloads.js';

test('production forward converter preserves source, requires consent, rejects stale previews and round-trips the copy', async t => {
  const sheet = createEditionDefaultSheet(LEGACY);
  sheet.identity.name = 'Rowan';
  sheet.social.Composure = 4;
  sheet.notes = 'Keep these notes';
  sheet.custom = { secret: 'Retain in original' };
  sheet.arete[0] = true;
  const original = createCharacterRecord(sheet, { id: 'original', editionId: LEGACY, schemaVersion: 1, createdAt: 100, updatedAt: 200, customMetadata: 'retain' });
  const before = structuredClone(original);
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const memory = new Map([['mage_chars', JSON.stringify({ original })], ['unrelated', 'unchanged']]);
  let writes = 0;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => memory.get(k) ?? null,
    setItem(k,v) { writes++; memory.set(k,v); },
  } });
  t.after(() => prior ? Object.defineProperty(globalThis,'localStorage',prior) : delete globalThis.localStorage);
  assert.equal(getEditionChangeStatus(original, M20_ID).allowed, true);
  assert.equal(getEditionChangeStatus({ ...original, schemaVersion: 2 }, M20_ID).allowed, false);
  const preview = previewConversion(original, M20_ID);
  assert.equal(preview.sheet.identity.name, 'Rowan');
  assert.equal(preview.sheet.notes, sheet.notes);
  assert.ok(preview.losses.some(x => x.includes('Composure = 4')));
  assert.ok(preview.losses.some(x => x.includes('Retain in original')));
  assert.deepEqual(original,before);
  assert.throws(() => saveConvertedCopy(preview), /confirm/);
  assert.throws(() => saveConvertedCopy(preview, { confirmed: true }), /losses/);
  assert.throws(() => saveConvertedCopy({ ...preview, losses: [] }, { confirmed: true, acceptLosses: true }), /changed/);
  assert.equal(writes,0);
  const changed = structuredClone(original);
  changed.sheet.notes = 'Later edit';
  memory.set('mage_chars', JSON.stringify({ original: changed }));
  assert.throws(() => saveConvertedCopy(preview,{ confirmed: true, acceptLosses: true }), /original changed/);
  assert.equal(writes,0);
  memory.set('mage_chars', JSON.stringify({ original }));
  const id = saveConvertedCopy(preview,{ confirmed: true, acceptLosses: true });
  const roster = JSON.parse(memory.get('mage_chars'));
  assert.equal(writes,1);
  assert.notEqual(id,original.id);
  assert.deepEqual(roster.original,before);
  assert.equal(memory.get('unrelated'),'unchanged');
  const copy = roster[id];
  assert.equal(copy.editionId,M20_ID);
  assert.equal(copy.schemaVersion,1);
  assert.deepEqual(copy.sheet,preview.sheet);
  assert.equal(getEditionChangeStatus(copy,LEGACY).allowed,false);
  const restored = parseCharacterBackup(createCharacterBackup(roster));
  assert.deepEqual(restored,roster);
  assert.deepEqual(mapImportedCharacterPayload(M20_ID,'app-json-backup-record',restored[id]).character,copy);
  assert.deepEqual(mapPlayerVaultRowToLocal(JSON.parse(JSON.stringify(buildPlayerVaultRow('player',id,copy)))),copy);
  const pdfBytes = buildPDFBytes(copy);
  const pdf = await importFromPDF(new Blob([pdfBytes]));
  const zip = await importFromPDFZip(new Blob([zipSync({ 'converted.pdf': pdfBytes })]));
  for (const payload of [pdf, zip.chars[0]]) {
    assert.deepEqual(mapImportedCharacterPayload(M20_ID, 'mage-data-pdf-payload', payload).character, copy);
  }
  const shared = buildSessionCharacterRow('session','player',copy,id);
  assert.equal(shared.source_char_id,id);
  assert.equal(shared.edition_id,M20_ID);
  assert.equal(shared.schema_version,1);
  assert.deepEqual(shared.sheet,copy.sheet);
});
