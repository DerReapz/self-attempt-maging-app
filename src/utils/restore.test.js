import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreRecords } from './restore.js';
import { readRosterForUpdate } from './storage.js';

const character = (id, notes, updatedAt = 1) => ({
  id, sheet: { identity: { name: 'Ada' }, notes }, updatedAt, editionId: 'mage-ascension-m20', schemaVersion: 1,
});

function fixture(t) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let roster = JSON.stringify({ a: character('a', 'current', 50) });
  let writes = 0;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: () => roster, setItem: (_, raw) => { writes++; roster = raw; },
  } });
  t.after(() => prior ? Object.defineProperty(globalThis, 'localStorage', prior) : delete globalThis.localStorage);
  return () => writes;
}

test('cancelling an import with a collision writes no characters', t => {
  const writes = fixture(t);
  assert.equal(restoreRecords([character('b', 'unique'), character('a', 'stale')], () => false), false);
  assert.equal(writes(), 0);
});

test('restore creates distinct copies without changing the original timestamps, notes or keys', t => {
  const writes = fixture(t);
  const original = readRosterForUpdate().a;
  assert.equal(restoreRecords([character('a', 'stale'), character('b', 'one'), character('b', 'two')], () => true), true);
  const all = readRosterForUpdate();
  assert.deepEqual(all.a, original);
  assert.equal(writes(), 1);
  assert.deepEqual(Object.values(all).map(x => x.sheet.notes).sort(), ['current', 'one', 'stale', 'two']);
  for (const [id, ch] of Object.entries(all)) assert.equal(id, ch.id);
});

test('a concurrent change during confirmation cancels the import', t => {
  fixture(t);
  assert.throws(() => restoreRecords([character('a', 'older')], () => {
    localStorage.setItem('mage_chars', JSON.stringify({ a: character('a', 'edited') }));
    return true;
  }), /changed/);
  assert.equal(readRosterForUpdate().a.sheet.notes, 'edited');
});

test('an ID hidden on the device but present in the vault is also protected', t => {
  fixture(t);
  restoreRecords([character('cloud', 'backup')], () => true, new Set(['cloud']));
  const all = readRosterForUpdate();
  assert.ok(!all.cloud);
  assert.ok(Object.values(all).some(record => record.sheet.notes === 'backup'));
});
