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
test('tables at the page edges stay visible without showing past the page',()=>{
  for (const r of [at(0,0,612,139),at(0,550,306,242),at(306,550,306,242),at(224,501,388,291)]) {
    const f=zoomFrame(r,page,view), p=seen(f,page), s=seen(f,r);
    assert.ok(p.left<=1e-6 && p.right>=view.w-1e-6 && p.top<=1e-6 && p.bottom>=view.h-1e-6);
    assert.ok(s.top<view.h/2+1 && s.bottom>view.h/2-1 || s.top>=0 || s.bottom<=view.h);
    assert.ok(s.right>view.w/2 && s.left<view.w/2);
  }
});
test('a view larger than the zoomed page keeps the table centred',()=>{
  const r=at(0,0,612,792), f=zoomFrame(r,page,{w:900,h:1200}), s=seen(f,r);
  assert.ok(Math.abs((s.top+s.bottom)/2-600)<1e-6);
});
