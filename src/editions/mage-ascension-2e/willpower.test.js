import test from 'node:test';
import assert from 'node:assert/strict';
import { blank } from './schema.js';
import { updateWillpower, willpowerBoxes } from './willpower.js';

test('exactly the permanent rating is usable, even after lowering and raising',()=>{
  const s=blank();
  const spent=updateWillpower(s,['willBoxes',4],2);
  assert.equal(s.willBoxes[4],1);
  const lower=updateWillpower(spent,['willpower'],3);
  assert.deepEqual(lower.willBoxes,[1,1,2,0,0,0,0,0,0,0]);
  assert.equal(updateWillpower(lower,['willBoxes',3],2),lower);
  const higher=updateWillpower(lower,['willpower'],7);
  assert.deepEqual(higher.willBoxes,[1,1,2,1,1,1,1,0,0,0]);
  assert.equal(updateWillpower(higher,['willBoxes',2],1).willBoxes.filter(v=>v===1).length,7);
});

test('legacy manual slots respect every rating and preserve spent points up to the cap',()=>{
  const s={willBoxes:[0,2,0,0,0,1,0,2,2,1]};
  for(let n=1;n<=10;n++) {
    const b=willpowerBoxes(s,n);
    assert.equal(b.filter(Boolean).length,n);
    assert.equal(b.filter(v=>v===2).length,Math.min(n,3));
    assert.ok(b.slice(n).every(v=>v===0));
  }
});
