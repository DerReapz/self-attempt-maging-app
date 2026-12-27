import test from 'node:test';
import assert from 'node:assert/strict';
import { frame, GAP, near, pageAt, pageTop, readPage, sharpness } from './layout.js';

test('a page that was jumped to is the page being read',()=>{
  const {height}=frame(390,612/792,1);
  for (const page of [1,2,88,293]) assert.equal(pageAt(pageTop(page,height),height,293),page);
  assert.equal(pageAt(1e9,height,293),293);
  assert.equal(pageAt(-50,height,293),1);
});
test('only the pages around the screen are drawn',()=>{
  assert.deepEqual(near(0,700,500,300),[1,2,3]);
  assert.deepEqual(near(100*(500+GAP),700,500,300),[100,101,102,103]);
  assert.deepEqual(near(299*(500+GAP),700,500,300),[299,300]);
  assert.deepEqual(near(0,700,500,1),[1]);
});
test('page numbers',()=>{
  assert.equal(readPage(' 88 ',293),88);
  assert.equal(readPage('999',293),293);
  for (const text of ['','0','-3','1.5','x']) assert.equal(readPage(text,293),null);
});
test('a large zoom does not ask for more picture memory than a phone has',()=>{
  assert.equal(sharpness(390,505,3),3);
  const {width,height}=frame(390,612/792,4);
  const scale=sharpness(width,height,3);
  assert.ok(width*height*scale**2<=5.01e6);
});
