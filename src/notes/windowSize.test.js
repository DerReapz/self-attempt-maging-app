import assert from 'node:assert/strict';
import test from 'node:test';
import { firstSize, getSide, keepSize, keptSize, released, setSide, shown, stretch, subscribeSide } from './windowSize.js';

const computer = { width: 1486, height: 756 }, phone = { width: 390, height: 700 }, sideways = { width: 844, height: 340 };
const memory = (values = {}) => ({ getItem: (key) => values[key] ?? null, setItem: (key, value) => { values[key] = String(value); } });

test('at first it covers a corner of the screen, or the lower part of a phone', () => {
  assert.deepEqual(shown(firstSize(computer), computer), { width: 420, height: 529 });
  assert.deepEqual(shown(firstSize(phone), phone), { width: 390, height: 434 });
  // A phone on its side is too low for less than the full height.
  assert.deepEqual(shown(firstSize(sideways), sideways), { width: 420, height: 340 });
});

test('it is never larger than the room for it, nor too small to use', () => {
  assert.deepEqual(shown({ width: 9000, height: 9000 }, computer), computer);
  assert.deepEqual(shown({ width: 1, height: 1 }, computer), { width: 280, height: 200 });
  assert.deepEqual(shown({ width: 1, height: 1 }, { width: 200, height: 120 }), { width: 200, height: 120 });
});

test('it follows the pointer while an edge is dragged', () => {
  const from = shown(firstSize(computer), computer);
  assert.deepEqual(stretch(from, 100, 0, computer), { width: 520, height: 529 });
  assert.deepEqual(stretch(from, -50, 60, computer), { width: 370, height: 589 });
  assert.deepEqual(stretch(from, 9000, -9000, computer), { width: 1486, height: 200 });
  // On a phone held upright only its height changes.
  assert.deepEqual(stretch(shown(firstSize(phone), phone), -100, 50, phone), { width: 390, height: 484 });
});

test('let go close to the whole screen, it fills it, and can go back to the size before', () => {
  const size = firstSize(computer), from = shown(size, computer);
  const whole = released(size, from, { width: 1470, height: 740 }, computer);
  assert.deepEqual(shown(whole, computer), computer);
  assert.deepEqual(shown({ ...whole, whole: false }, computer), from);
  // On a phone the height alone is enough, on a computer it is not.
  assert.equal(released(firstSize(phone), { width: 390, height: 434 }, { width: 390, height: 690 }, phone).whole, true);
  assert.equal(released(size, from, { width: 420, height: 756 }, computer).whole, false);
});

test('made a little smaller than the whole height, it stays that way', () => {
  const size = { width: 420, height: 700, whole: false };
  assert.deepEqual(released(size, phone, { width: 390, height: 690 }, phone), { width: 420, height: 690, whole: false });
});

test('a drag changes only what it moved', () => {
  // The keyboard leaves little room, so less of the height is shown than was chosen.
  const size = { width: 420, height: 529, whole: false }, low = { width: 1000, height: 300 };
  const from = shown(size, low);
  assert.deepEqual(from, { width: 420, height: 300 });
  assert.deepEqual(released(size, from, stretch(from, 80, 0, low), low), { width: 500, height: 529, whole: false });
  // A phone held upright shows it at full width. On its side it is as wide as before.
  const upright = shown(size, phone);
  assert.deepEqual(released(size, upright, stretch(upright, 0, -100, phone), phone), { width: 420, height: 429, whole: false });
});

test('this device remembers the size', () => {
  const storage = memory();
  assert.equal(keptSize(storage), null);
  keepSize({ width: 500, height: 600, whole: true }, storage);
  assert.deepEqual(keptSize(storage), { width: 500, height: 600, whole: true });
  for (const broken of ['{', '7', 'null', '{"width":"wide","height":3}', '{"width":300}']) assert.equal(keptSize(memory({ mage_notes_size: broken })), null, broken);
  // A full device only means that the size is forgotten.
  keepSize({ width: 1, height: 1, whole: false }, { setItem() { throw new Error('full'); } });
});

test('the button is on the right, unless this device was set to the left', () => {
  const before = globalThis.localStorage;
  globalThis.localStorage = memory();
  try {
    let told = 0;
    const stop = subscribeSide(() => { told++; });
    assert.equal(getSide(), 'right');
    setSide('left');
    assert.deepEqual([getSide(), told], ['left', 1]);
    stop();
    setSide('right');
    assert.deepEqual([getSide(), told], ['right', 1]);
  } finally { globalThis.localStorage = before; }
});
