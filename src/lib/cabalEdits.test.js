import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createCharacterRecord, loadAll, saveAll, subscribe } from '../utils/storage.js';

const disk = new Map();
globalThis.localStorage = { getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, v), removeItem: (k) => disk.delete(k) };
const mock = 'data:text/javascript,export const supabase={}; export const isConfigured=()=>false;';
const hooks = registerHooks({ resolve: (s, c, next) => (s === './supabase.js' ? { url: mock, shortCircuit: true } : next(s, c)) });
const { adoptChart, receiveEdits, takeEdits } = await import('./cabalEdits.js').finally(() => hooks.deregister());

const m = (id, x = 10) => ({ id, name: id, x, y: 20 });
const start = (cabal = { members: [m('a'), m('b')], links: [] }) => {
  const record = createCharacterRecord({ identity: { name: 'Aria' }, notes: 'Mine', page4: { goals: 'Ascend', cabal } }, { id: 'mage' });
  saveAll({ mage: record });
  return record;
};
const edit = (id, members, more = {}) => ({ id, session_id: 's', source_id: 'mage', patch: { members, links: {} }, ...more });
const links = { s: 'mage' };

test('the DM’s changes become an ordinary edit of the linked character', () => {
  const before = start(), seen = [];
  const stop = subscribe((_, change) => seen.push(change));
  assert.deepEqual(takeEdits([edit(1, { a: { x: 50 } }), edit(2, { a: { x: 60 }, c: { name: 'c', x: 1, y: 2 } })], links), [1, 2]);
  stop();
  const { sheet } = loadAll().mage;
  assert.deepEqual(sheet.page4.cabal.members, [m('a', 60), m('b'), { id: 'c', name: 'c', x: 1, y: 2 }]);
  assert.deepEqual([sheet.notes, sheet.page4.goals], ['Mine', 'Ascend']);
  assert.deepEqual(seen, [{ id: 'mage', previous: before }]);
});

test('changes for a character this phone does not share are left waiting', () => {
  start();
  assert.deepEqual(takeEdits([edit(1, { a: { x: 50 } })], { s: 'another' }), []);
  assert.deepEqual(takeEdits([edit(1, { a: { x: 50 } })], {}), []);
  assert.equal(loadAll().mage.sheet.page4.cabal.members[0].x, 10);
});

test('taking the same changes again saves nothing but clears them', () => {
  start();
  takeEdits([edit(1, { a: { x: 50 } })], links);
  let saves = 0;
  const stop = subscribe(() => { saves++; });
  assert.deepEqual(takeEdits([edit(1, { a: { x: 50 } })], links), [1]);
  stop();
  assert.equal(saves, 0);
});

test('a sheet without a chart page can receive one', () => {
  saveAll({ mage: createCharacterRecord({ identity: { name: 'Old' } }, { id: 'mage' }) });
  takeEdits([edit(1, { c: m('c') })], links);
  assert.equal(loadAll().mage.sheet.page4.cabal.members.length, 1);
});

test('an open sheet keeps its unsaved edits when the chart changes', () => {
  const before = start();
  takeEdits([edit(1, { a: { x: 50 } })], links);
  const after = loadAll().mage;
  const draft = { ...before.sheet, notes: 'Unsaved', page4: { ...before.sheet.page4, cabal: { members: [m('a'), m('b', 99)], links: [] } } };
  const merged = adoptChart(before, after)(draft);
  assert.equal(merged.notes, 'Unsaved');
  assert.deepEqual(merged.page4.cabal.members, [m('a', 50), m('b', 99)]);
  assert.equal(adoptChart(before, before), null);
  assert.equal(adoptChart(before, { ...after, sheet: { ...after.sheet, notes: 'Restored from a backup' } }), null);
});

test('without the database update the player app asks again rarely', async () => {
  const query = { select: () => query, eq: () => query, order: () => query, limit: async () => ({ error: { code: 'PGRST205' } }) };
  assert.equal(await receiveEdits({ from: () => query }, 'me'), 300000);
});
