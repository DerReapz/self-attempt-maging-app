import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createCharacterRecord, loadAll, saveAll, subscribe } from '../utils/storage.js';

const disk = new Map();
globalThis.localStorage = { getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, v), removeItem: (k) => disk.delete(k) };
const mock = 'data:text/javascript,export const supabase={}; export const isConfigured=()=>false;';
const hooks = registerHooks({ resolve: (s, c, next) => (s === './supabase.js' ? { url: mock, shortCircuit: true } : next(s, c)) });
const { createEditionDefaultSheet, validateEditionSheet } = await import('../editions/registry.js');
const { adoptEdits, receiveEdits, subscribeDmChanges, takeEdits } = await import('./dmEdits.js').finally(() => hooks.deregister());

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
  const merged = adoptEdits(before, after)(draft);
  assert.equal(merged.notes, 'Unsaved');
  assert.deepEqual(merged.page4.cabal.members, [m('a', 50), m('b', 99)]);
  assert.equal(adoptEdits(before, before), null);
  assert.equal(adoptEdits(before, { ...after, sheet: { ...after.sheet, notes: 'Restored from a backup' } }), null);
});

test('an open sheet takes in what was written on the relationship map', () => {
  const note = (name, bio) => ({ name, bio, log: [] });
  const before = start({ members: [m('a'), m('b')], links: [], notes: [note('Old', 'Stays')] });
  const after = { ...before, sheet: { ...before.sheet, page4: { ...before.sheet.page4, cabal: { ...before.sheet.page4.cabal, notes: [note('Old', 'Stays'), note('a', 'From the map')] } } } };
  const draft = { ...before.sheet, notes: 'Unsaved', page4: { ...before.sheet.page4, cabal: { ...before.sheet.page4.cabal, notes: [note('Old', 'Unsaved too')] } } };
  const merged = adoptEdits(before, after)(draft);
  assert.equal(merged.notes, 'Unsaved');
  assert.deepEqual(merged.page4.cabal.notes, [note('Old', 'Unsaved too'), note('a', 'From the map')]);
});

test('a chart change by the DM keeps what the player wrote, also under a new name', () => {
  start({ members: [m('a'), m('b')], links: [], notes: [{ name: 'a', bio: 'Met in Prague', log: [{ id: 'e', at: '2026-12-30', text: 'Lied' }] }] });
  takeEdits([edit(1, { a: { name: 'Alba' }, b: { x: 3 } })], links);
  assert.deepEqual(loadAll().mage.sheet.page4.cabal.notes, [{ name: 'Alba', bio: 'Met in Prague', log: [{ id: 'e', at: '2026-12-30', text: 'Lied' }] }]);
});

test('without the database update the player app asks again rarely', async () => {
  const query = { select: () => query, eq: () => query, order: () => query, limit: async () => ({ error: { code: 'PGRST205' } }) };
  assert.equal(await receiveEdits({ from: () => query }, 'me'), 300000);
});

const track = (id, patch) => ({ id, session_id: 's', source_id: 'mage', patch });
const editions = ['mage-ascension-2e', 'mummy-the-resurrection', 'werewolf-the-apocalypse-2e', 'changeling-the-dreaming-2e'];
function play(editionId, change = (sheet) => sheet) {
  const record = createCharacterRecord(change(createEditionDefaultSheet(editionId)), { id: 'mage', editionId });
  saveAll({ mage: record });
  return record;
}

test('the DM’s health changes reach every edition’s sheet, and the player is told', () => {
  for (const edition of editions) {
    play(edition);
    const told = [], stop = subscribeDmChanges((change) => told.push(change.text));
    assert.deepEqual(takeEdits([track(1, { health: { 0: 1 } }), track(2, { health: { 1: 1 }, willpower: 1 })], links, 'sheet_edits'), [1, 2]);
    assert.deepEqual(takeEdits([track(1, { health: { 0: 1 } })], links, 'sheet_edits'), [1], 'again');
    stop();
    const { sheet } = loadAll().mage;
    assert.deepEqual(sheet.health.slice(0, 3), [1, 1, 0], edition);
    assert.ok(validateEditionSheet(edition, sheet).valid);
    assert.equal(told.length, 1);
    assert.match(told[0], /^Health: Hurt −1 · Willpower: 1$/);
  }
});

test('an open sheet keeps unsaved edits when the DM changes health, also during combat', () => {
  const combat = { turn: 2, initiative: null, magic: false, stunned: false, stunNext: false, armour: 0, wounds: ['Aggravated', 'Normal', 'Normal', '', '', '', ''], treated: 3, dead: false, log: [] };
  const before = play('mage-ascension-2e', (s) => ({ ...s, health: [1, 1, 1, 0, 0, 0, 0], combat }));
  assert.ok(validateEditionSheet('mage-ascension-2e', before.sheet).valid);
  takeEdits([track(1, { health: { 2: 0, 1: 0 } }), track(2, { health: { 1: 1 } })], links, 'sheet_edits');
  const after = loadAll().mage;
  const merged = adoptEdits(before, after)({ ...before.sheet, appearance: 'Unsaved' });
  assert.equal(merged.appearance, 'Unsaved');
  assert.deepEqual([merged.health, merged.combat], [after.sheet.health, after.sheet.combat]);
  assert.ok(validateEditionSheet('mage-ascension-2e', merged).valid);
  assert.equal(adoptEdits(before, { ...after, sheet: { ...after.sheet, appearance: 'Restored' } }), null);
});

test('every edition’s sheet has room for biographies and logs', () => {
  for (const edition of [...editions, 'mage-ascension-unconfirmed']) {
    const sheet = createEditionDefaultSheet(edition);
    const cabal = { members: [], links: [], ...sheet.page4?.cabal, notes: [{ name: 'Marcus', bio: 'Docks', log: [{ id: 'e', at: '', text: 'Paid' }] }] };
    const before = validateEditionSheet(edition, sheet).valid;
    assert.equal(validateEditionSheet(edition, { ...sheet, page4: { ...sheet.page4, cabal } }).valid, before, edition);
  }
});

test('a sheet that needs review, or an edition without tracks, is not touched', () => {
  play('mage-ascension-2e', (s) => ({ ...s, arete: 99 }));
  assert.deepEqual(takeEdits([track(1, { health: { 0: 1 } })], links, 'sheet_edits'), []);
  play('mage-ascension-m20');
  const m20 = JSON.stringify(loadAll());
  assert.deepEqual(takeEdits([track(1, { health: { 0: 1 } })], links, 'sheet_edits'), [1]);
  assert.equal(JSON.stringify(loadAll()), m20);
});
