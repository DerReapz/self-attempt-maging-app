import test from 'node:test';
import assert from 'node:assert/strict';
import { createWebBack } from './webBack.js';

// A browser history that starts on another website, with Mage as the second entry.
function browser(steps = 0) {
  const entries = [null, null];
  let index = 1;
  const app = { steps, left: false, asked: 0 };
  const history = {
    get state() { return entries[index]; },
    pushState(state) { entries.splice(++index, Infinity, state); },
    go(by) { index += by; if (index < 1) app.left = true; else web.moved(); },
  };
  const web = createWebBack({ history, can: () => app.steps > 0, back: () => { app.asked++; app.steps--; } });
  return { app, history, settle: web.settle,
    tap(change) { app.steps += change; web.settle(true); },
    press() { history.go(-1); if (!app.left) web.settle(); },
    get index() { return index; } };
}

test('each Back goes one step back, and leaves only from the first screen', () => {
  const b = browser();
  for (let i = 0; i < 6; i++) b.tap(1);
  for (let left = 5; left >= 0; left--) { b.press(); assert.equal(b.app.steps, left); assert.equal(b.app.left, false); }
  assert.equal(b.index, 1);
  b.press(); assert.equal(b.app.left, true); assert.equal(b.app.asked, 6);
});

test('on the first screen Back leaves straight away', () => {
  const b = browser(); b.tap(0); b.press(); assert.equal(b.app.left, true);
});

test('going back with the buttons in Mage leaves no spare entries behind', () => {
  const b = browser();
  b.tap(1); b.tap(1); b.tap(-1); b.tap(-1);
  assert.equal(b.index, 1); assert.equal(b.app.asked, 0);
});

test('a refused Back, such as "keep creating", does not use up the way back', () => {
  const b = browser(); b.tap(1);
  for (let i = 0; i < 10; i++) { b.app.steps++; b.press(); }
  assert.equal(b.app.steps, 1); assert.equal(b.app.left, false);
});

test('tapping for a long time keeps the history short', () => {
  const b = browser(); b.tap(1);
  for (let i = 0; i < 500; i++) b.tap(0);
  assert.ok(b.index <= 21);
});

test('Forward does nothing in Mage', () => {
  const b = browser(); b.tap(1); b.tap(1); b.press(); b.history.go(1);
  assert.equal(b.app.steps, 1); assert.equal(b.app.asked, 1);
});

test('spare entries from before a reload are given back', () => {
  const b = browser(1); b.settle(); b.app.steps = 0;
  const again = createWebBack({ history: { state: { mageBack: 3 }, go: (by) => assert.equal(by, -3) }, can: () => false });
  again.settle();
});

test('a browser that refuses more entries does not stop Mage', () => {
  createWebBack({ history: { pushState() { throw new Error('SecurityError'); } }, can: () => true }).settle(true);
});
