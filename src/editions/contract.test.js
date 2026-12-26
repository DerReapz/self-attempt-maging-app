// What every edition has to offer, so that a new one cannot be half connected.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { characterCard } from './characterCard.js';
import { createEditionDefaultSheet, getEdition, listEditions, mapImportedCharacterPayload, mapPdfDraft, prepareEditionSheet, validateEditionSheet } from './registry.js';
import { importFromPDF } from '../utils/backup.js';
import { buildPDFBytes, papers } from '../utils/pdfExport.js';
import { createCharacterBackup, createCharacterRecord, parseCharacterBackup } from '../utils/storage.js';

// These two came before editions had a sheet of their own.
const plain=['mage-ascension-unconfirmed','mage-ascension-m20'];

for (const {id} of listEditions()) test('edition contract: '+id,async()=>{
  const edition=getEdition(id), sheet=createEditionDefaultSheet(id);
  assert.equal(validateEditionSheet(id,sheet).valid,true,'a blank sheet is valid');
  for (const part of ['renderer','creation']) {
    const [,file]=/import\((?:\/\*.*?\*\/)?\s*['"](.+?)['"]\)/.exec(String(edition[part].load));
    const folders=[id,'.'].map(folder=>new URL('./'+folder+'/'+file,import.meta.url));
    assert.ok(folders.some(url=>existsSync(url)),part+' exists');
  }

  sheet.identity.name='Ada Ω';
  const {name,line,rating}=characterCard({editionId:id,sheet});
  assert.equal(name,'Ada Ω');
  assert.match(edition.card.unnamed,/^Unnamed /);
  for (const text of [line,rating]) assert.ok(text && !/undefined|null|NaN|object/.test(text),text);
  // The list also shows characters whose sheet is damaged.
  for (const damaged of [undefined,null,{},{identity:null}]) assert.equal(characterCard({editionId:id,sheet:damaged}).name,edition.card.unnamed);

  const record=createCharacterRecord(prepareEditionSheet(id,sheet).sheet,{id:'one',editionId:id,schemaVersion:edition.schema.currentVersion});
  const copy=parseCharacterBackup(JSON.parse(JSON.stringify(createCharacterBackup({one:record})))).one;
  assert.deepEqual(copy.sheet,record.sheet,'a backup keeps the sheet');
  assert.equal(mapImportedCharacterPayload(id,'app-json-backup-record',copy).ok,true);

  const pdf=await importFromPDF(new Blob([buildPDFBytes(record)]));
  const restored=mapImportedCharacterPayload(id,'mage-data-pdf-payload',pdf);
  assert.equal(restored.ok,true,'its own PDF can be imported');
  assert.deepEqual(restored.character.sheet,record.sheet);
  assert.equal(mapPdfDraft(id,{kind:'acroform',fields:[]}).editionId,id,'a fillable sheet can be imported');

  if (plain.includes(id)) return;
  assert.ok(papers.has(id),'it prints on its own sheet');
  assert.ok(edition.pdfNote,'it says how checked boxes on a fillable sheet are read');
});
