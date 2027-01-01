import test from 'node:test';
import assert from 'node:assert/strict';
import { chats, creationPages, creationScore, prepare, readPages, writePages } from './handover.js';

test('page numbers are read as people write them',()=>{
  assert.deepEqual(readPages('3-5, 9',20),[3,4,5,9]);
  assert.deepEqual(readPages(' 9 , 3 – 5;4',20),[3,4,5,9]);
  assert.deepEqual(readPages('18-40',20),[18,19,20]);
  assert.deepEqual(readPages('',20),[]);
  for (const wrong of ['a','0','5-3','21','3-','-3']) assert.equal(readPages(wrong,20),null,wrong);
  assert.equal(writePages([3,4,5,9]),'3-5, 9');
});

test('the pages about making a character are found by their words',()=>{
  const chart='Character Creation. Step One: concept. Step Two: Attributes 7/5/3. Step Three: Abilities 13/9/5. Freebie points 15.';
  const scores=Array.from({length:30},(_,i)=>creationScore([11,12].includes(i)?chart:'The night was long, and her abilities failed.'));
  assert.deepEqual(creationPages(scores),[12,13]);
});

const book=(text,fields=[])=>({text:async n=>text&&text+n,fields:async()=>fields,draw:async()=>({width:1400,height:1800,toBlob:done=>done(new Blob([jpeg],{type:'image/jpeg'}))})});
const jpeg=Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=','base64');
const run=(chat,parts,readable=true)=>prepare({chat:chats.find(c=>c.id===chat),readable,discard(){},signal:new AbortController().signal,
  parts:parts.map(p=>({file:new File(['%PDF'],p.label+'.pdf'),pages:[1,2],...p}))});
const long='words '.repeat(100);

test('Claude and Grok get one PDF, ChatGPT gets pictures and the words',async()=>{
  const sheet={label:'sheet',book:book('',[{name:'Clan',type:'text',value:'Brujah'},{name:'Age',type:'text',value:''},{name:'dot2',type:'checkbox',value:'Off'}])};
  const parts=[sheet,{label:'rulebook',book:book(long)}];
  for (const id of ['claude','grok']) {
    const files=await run(id,parts);
    assert.deepEqual(files.map(f=>f.type),['application/pdf']);
    const { inspectPdf }=await import('../../utils/pdfInspection.js');
    const read=await inspectPdf(new Uint8Array(await files[0].arrayBuffer()),{extractText:true});
    assert.equal(read.textPages.length,5);
    const last=read.textPages[4].items.map(i=>i.str).join(' ');
    assert.match(last,/Clan = Brujah/);
    assert.doesNotMatch(last,/Age|dot2/);
  }
  const files=await run('chatgpt',parts);
  assert.deepEqual(files.map(f=>f.name),['sheet-page-1.jpg','sheet-page-2.jpg','words-of-the-pages.txt']);
  assert.match(await files[2].text(),/Clan = Brujah[^]*rulebook page 2\nwords/);
});

test('a browser that hides pictures sends the file itself, or says what to do',async()=>{
  assert.equal((await run('claude',[{label:'sheet',book:book('')}],false))[0].name,'sheet.pdf');
  await assert.rejects(run('chatgpt',[{label:'sheet',book:book('')}],false),/hides pictures/);
  assert.deepEqual((await run('chatgpt',[{label:'rulebook',book:book(long)}],false)).map(f=>f.type),['text/plain']);
});
