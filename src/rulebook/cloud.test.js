import test from 'node:test';
import assert from 'node:assert/strict';
import { createCloud } from './cloud.js';

const book={id:'b1',dm_id:'dm',name:'M.pdf',bytes:30,parts:3};
function setup({answer=path=>({data:'piece '+path})}={}) {
  const pieces=new Map(), saved={}, asked=[];
  const store={
    havePieces:async ()=>new Set(pieces.keys()), savePiece:async (id,n,data)=>{pieces.set(n,data);},
    saveBook:async (edition,value)=>{saved[edition]=value;},
  };
  const client={storage:{from:()=>({download:async path=>{asked.push(path);return {error:null,...answer(path,asked.length)};}})}};
  return {pieces,saved,asked,cloud:createCloud(client,store,{pause:async ()=>{}})};
}
test('a download that stopped goes on where it was',async ()=>{
  let online=false;
  const {pieces,saved,asked,cloud}=setup({answer:path=>path.endsWith('/1') && !online ? {error:Error('offline')} : {data:path}});
  await assert.rejects(cloud.download('mummy',book),/tap again/);
  assert.deepEqual([[...pieces.keys()],saved],[[0],{}],'half a book is not a book');
  online=true; asked.length=0;
  assert.equal(await cloud.download('mummy',book),true);
  assert.deepEqual(asked,['dm/b1/1','dm/b1/2']);
  assert.deepEqual(saved.mummy,{id:'b1',name:'M.pdf'});
});
test('closing the reader stops the download and keeps what arrived',async ()=>{
  const stop=new AbortController();
  const {pieces,saved,cloud}=setup({answer:(path,n)=>{ if (n===2) stop.abort(); return {data:path}; }});
  assert.equal(await cloud.download('mummy',book,{signal:stop.signal}),false);
  assert.deepEqual([[...pieces.keys()],saved],[[0],{}]);
});
test('without the database update there is simply no book',async ()=>{
  const client=error=>({from:()=>{ const q={select:()=>q,eq:()=>q,order:()=>q,limit:async ()=>({data:null,error})}; return q; }});
  assert.equal(await createCloud(client({code:'PGRST205'})).find('x'),null);
  await assert.rejects(createCloud(client({message:'Failed to fetch'})).find('x'),/connection/);
});
