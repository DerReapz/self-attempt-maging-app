import test from 'node:test';
import assert from 'node:assert/strict';
import { everyCharacter, listSafetyCopies, restoreSafetyCopy, saveSafetyCopy } from './safetyCopy.js';

const character = (id, name) => ({ id, createdAt: 1, updatedAt: 2, editionId: 'mage-ascension-2e', schemaVersion: 1, sheet: { identity: { name } } });
function setup(t, data) {
  const values = new Map(Object.entries(data).map(([k, v]) => [k, JSON.stringify(v)]));
  const storage = { get length() { return values.size; }, key: i => [...values.keys()][i],
    getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) };
  globalThis.localStorage = storage;
  t.after(() => { delete globalThis.localStorage; });
  const disk = new Map();
  return { storage, disk, store: { list: async () => [...disk.keys()], write: async (n, d) => { disk.set(n, d); },
    read: async n => disk.get(n), remove: async n => { disk.delete(n); } } };
}
const tick = () => new Promise(r => setTimeout(r, 3));

test('a copy holds every roster on the phone and nothing else', async t => {
  const { store, disk } = setup(t, { mage_chars: { a: character('a', 'Ada') },
    'mage_chars:user:1': { b: character('b', 'Bo') }, mage_cloud_token: 'secret' });
  assert.equal(await saveSafetyCopy('2.2.3', store), true);
  const [saved] = disk.values();
  assert.deepEqual(Object.keys(JSON.parse(saved).rosters), ['mage_chars', 'mage_chars:user:1']);
  assert.ok(!saved.includes('secret'));
  assert.equal(await saveSafetyCopy('2.2.3', store), false, 'an identical copy is not repeated');
});

test('only the newest five copies stay', async t => {
  const { store, storage, disk } = setup(t, { mage_chars: {} });
  assert.equal(await saveSafetyCopy('1', store), false, 'an empty phone needs no copy');
  for (let i = 1; i <= 7; i++) {
    storage.setItem('mage_chars', JSON.stringify({ a: character('a', 'Ada ' + i) }));
    await saveSafetyCopy('v' + i, store);
    await tick();
  }
  assert.equal(disk.size, 5);
  assert.deepEqual((await listSafetyCopies(store)).map(c => c.version), ['v7', 'v6', 'v5', 'v4', 'v3']);
});

test('restoring brings back lost characters and keeps newer edits', async t => {
  const { store, storage } = setup(t, { mage_chars: { a: character('a', 'Ada'), b: character('b', 'Bo'), c: character('c', 'Cy') } });
  await saveSafetyCopy('2.2.3', store);
  storage.setItem('mage_chars', JSON.stringify({ a: character('a', 'Ada edited'), c: character('c', 'Cy') }));
  const [{ name }] = await listSafetyCopies(store);
  assert.equal(await restoreSafetyCopy(name, () => false, store), 'Nothing was changed.');
  assert.equal(await restoreSafetyCopy(name, () => true, store), 'Restored 2 characters.');
  const names = Object.values(JSON.parse(storage.getItem('mage_chars'))).map(r => r.sheet.identity.name).sort();
  assert.deepEqual(names, ['Ada', 'Ada edited', 'Bo', 'Cy']);
});

test('the full backup keeps both of two characters that share an ID', t => {
  const { storage } = setup(t, { mage_chars: { a: character('a', 'Local') }, 'mage_chars:user:1': { a: character('a', 'Account') } });
  assert.deepEqual(Object.values(everyCharacter(storage)).map(r => r.sheet.identity.name), ['Local', 'Account']);
});
