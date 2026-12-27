import test from 'node:test';
import assert from 'node:assert/strict';
import { zoomFrame } from './zoom.js';

const view={w:360,h:560}, page={x:10,y:90,w:340,h:440};
const at=(x,y,w,h)=>({x:10+x/612*340,y:90+y/792*440,w:w/612*340,h:h/792*440});
const seen=(f,r)=>({left:f.x+f.scale*r.x,right:f.x+f.scale*(r.x+r.w),top:f.y+f.scale*r.y,bottom:f.y+f.scale*(r.y+r.h)});

test('a full-width table still zooms, centred on the table',()=>{
  const r=at(0,227,612,193), f=zoomFrame(r,page,view), s=seen(f,r);
  assert.equal(f.scale,2);
  assert.ok(Math.abs((s.left+s.right)/2-180)<1e-6);
  assert.ok(Math.abs((s.top+s.bottom)/2-280)<1e-6);
});
test('a small table stops at the sharpness limit',()=>{
  assert.equal(zoomFrame(at(280,300,40,40),page,view).scale,3.5);
});
test('every table moves towards the middle, or grows where it is',()=>{
  const tables=[[0,0,612,139],[0,139,219,88],[219,227,174,193],[393,227,219,193],[0,420,612,81],[224,501,388,291],[0,592,612,200],[306,550,306,242]];
  for (const view of [{w:360,h:560},{w:412,h:700},{w:320,h:470}]) for (const top of [90,0,-60]) for (const t of tables) {
    const page={x:10,y:top,w:340,h:440}, r={...at(...t),y:top+t[1]/792*440}, f=zoomFrame(r,page,view);
    for (const [move,start,middle] of [[f.x,r.x+r.w/2,view.w/2],[f.y,r.y+r.h/2,view.h/2]]) {
      const end=move+f.scale*start;
      assert.ok(end>=Math.min(start,middle)-1e-6 && end<=Math.max(start,middle)+1e-6,JSON.stringify({view,top,t,start,end,middle}));
    }
  }
});
test('a table away from the edges leaves no gap past the page',()=>{
  const p=seen(zoomFrame(at(219,227,174,193),page,view),page);
  assert.ok(p.left<=1e-6 && p.right>=view.w-1e-6 && p.top<=1e-6 && p.bottom>=view.h-1e-6);
});
test('a view larger than the zoomed page keeps the table centred',()=>{
  const r=at(0,0,612,792), f=zoomFrame(r,page,{w:900,h:1200}), s=seen(f,r);
  assert.ok(Math.abs((s.top+s.bottom)/2-600)<1e-6);
});
