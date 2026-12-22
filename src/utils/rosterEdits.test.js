import test from 'node:test';
import assert from 'node:assert/strict';
import { insertCharacter, saveCharacterEdits } from './rosterEdits.js';

function storage(t, raw) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => prior
    ? Object.defineProperty(globalThis, 'localStorage', prior)
    : delete globalThis.localStorage);
  const state = {
    raw, writes: 0,
    getItem(key) { assert.equal(key, 'mage_chars'); return this.raw; },
    setItem(key, value) { assert.equal(key, 'mage_chars'); this.raw = value; this.writes++; },
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: state });
  return state;
}

const old = { identity: { name: 'Original' } };
const edit = { identity: { name: 'Edited' } };

test('a blank or guided character cannot overwrite an existing ID or unreadable roster', t => {
  const state = storage(t, null);
  const created = { id: 'pc', sheet: old };
  insertCharacter(created);
  assert.deepEqual(JSON.parse(state.raw), { pc: created });
  assert.throws(() => insertCharacter(created), /already in use/);
  for (const raw of ['{', 'null', '[]']) {
    state.raw = raw;
    assert.throws(() => insertCharacter(created));
    assert.throws(() => saveCharacterEdits('pc', created, edit));
    assert.equal(state.raw, raw);
  }
  assert.equal(state.writes, 1);
});

test('editing a raw legacy sheet preserves other characters and subsequent edits', t => {
  const state = storage(t, JSON.stringify({ pc: old, other: edit }));
  const first = saveCharacterEdits('pc', old, edit);
  assert.equal(first.id, 'pc');
  assert.deepEqual(first.sheet, edit);
  assert.deepEqual(JSON.parse(state.raw), { pc: first, other: edit });
  const next = { ...edit, notes: 'Another edit' };
  const second = saveCharacterEdits('pc', first, next);
  assert.deepEqual(JSON.parse(state.raw), { pc: second, other: edit });
  assert.equal(second.sheet.notes, next.notes);
});

test('a stale editor cannot overwrite a changed record or resurrect a deleted one', t => {
  const state = storage(t, null);
  for (const roster of [{}, { pc: edit }, { pc: { id: 'pc', sheet: old, updatedAt: 3 } }]) {
    state.raw = JSON.stringify(roster);
    assert.throws(() => saveCharacterEdits('pc', old, edit), /changed or was removed/);
    assert.deepEqual(JSON.parse(state.raw), roster);
  }
  assert.equal(state.writes, 0);
});
