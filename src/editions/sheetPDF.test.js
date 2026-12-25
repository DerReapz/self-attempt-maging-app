import test from 'node:test';
import assert from 'node:assert/strict';
import { canvasReadable } from '../lib/canvasReadable.js';
import { buildPDFBytes } from '../utils/pdfExport.js';
import { createCharacterRecord } from '../utils/storage.js';
import { inspectPdf } from '../utils/pdfInspection.js';
import { blank } from './werewolf-the-apocalypse-2e/schema.js';

// A browser canvas that answers with `read(i)` for each byte.
function browser(t,read) {
  globalThis.document={createElement:()=>({
    getContext:()=>({fillRect() {},getImageData:()=>({data:Uint8ClampedArray.from({length:1024},(_,i)=>read(i))})}),
    toDataURL:()=>assert.fail('A canvas that cannot be read must not go into the PDF'),
  })};
  t.after(()=>{delete globalThis.document;});
}
const drawn=i=>i<512 ? [16,29,53,255][i%4] : 0;

test('only a canvas that returns noise counts as unreadable',t=>{
  browser(t,drawn);
  assert.equal(canvasReadable(),true);
  browser(t,i=>drawn(i)+(i%7===0 ? 2 : 0));
  assert.equal(canvasReadable(),true);
  browser(t,i=>[11,125,38,61,125,30,247,243][i%8]);
  assert.equal(canvasReadable(),false);
});

test('a browser that hides its canvas still exports a complete sheet',async t=>{
  browser(t,i=>[11,125,38,61,125,30,247,243][i%8]);
  const sheet=blank();
  sheet.identity.name='Zoë Жук';
  sheet.identity.concept='Courier';
  const bytes=buildPDFBytes(createCharacterRecord(sheet,{id:'w',editionId:'werewolf-the-apocalypse-2e',schemaVersion:1}));
  delete globalThis.document;
  const source=JSON.stringify(await inspectPdf(bytes));
  assert.match(source,/Zoë Жук/);
  assert.match(source,/Courier/);
});
