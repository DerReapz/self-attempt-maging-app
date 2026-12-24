import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createCharacterRecord, loadAll, saveAll } from '../utils/storage.js';
import { selectAccount } from '../utils/accountScope.js';

// A small in-memory stand-in for the server tables, with row policies left out.
const db = { characters: [], session_members: [] };
const net = { fail: null, before: null };
let signedIn;
const user = { id: 'me' };
function from(table) {
  const q = { filters: [], op: 'select' };
  const run = async () => {
    await net.before?.(table, q.op);
    if (net.fail === `${table}.${q.op}`) return { data: null, error: new Error('offline') };
    const match = (r) => q.filters.every(([k, v]) => r[k] === v);
    if (q.op === 'insert') { db[table].push({ id: 'new', session_revision: 1, ...q.row }); return { data: [{ id: 'new' }], error: null }; }
    const rows = db[table].filter(match);
    if (q.op === 'delete') db[table] = db[table].filter((r) => !match(r));
    if (q.op === 'update') rows.forEach((r) => Object.assign(r, q.row));
    return { data: q.single ? rows[0] || null : rows, error: null };
  };
  const b = {
    select: () => b, eq: (k, v) => { q.filters.push([k, v]); return b; },
    insert: (row) => { q.op = 'insert'; q.row = row; return b; }, update: (row) => { q.op = 'update'; q.row = row; return b; },
    delete: () => { q.op = 'delete'; return b; }, maybeSingle: () => { q.single = true; return b; },
    then: (ok, no) => run().then(ok, no),
  };
  return b;
}
globalThis.testSupabase = { from, auth: {
  getUser: async () => ({ data: { user } }),
  onAuthStateChange: (fn) => { signedIn = fn; },
} };
const disk = new Map();
globalThis.localStorage = { getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, v), removeItem: (k) => disk.delete(k) };
const mock = 'data:text/javascript,export const supabase=globalThis.testSupabase; export const isConfigured=()=>true;';
const hooks = registerHooks({ resolve: (s, c, next) => (s === './supabase.js' ? { url: mock, shortCircuit: true } : next(s, c)) });
const dm = await import('./dmSync.js').finally(() => hooks.deregister());

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
selectAccount('me');
dm.startAutoSync();
signedIn('SIGNED_IN', { user });

function join() {
  net.fail = null; net.before = null;
  saveAll({ mage: createCharacterRecord({ identity: { name: 'Aria' } }, { id: 'mage' }) });
  db.session_members = [{ session_id: 's', player_id: 'me' }, { session_id: 's', player_id: 'other' }];
  db.characters = [{ id: 'c1', session_id: 's', player_id: 'me', source_char_id: 'mage', session_revision: 1,
    edition_id: loadAll().mage.editionId, schema_version: loadAll().mage.schemaVersion, sheet: loadAll().mage.sheet },
    { id: 'c2', session_id: 's', player_id: 'other' }];
  dm.setLink('s', 'mage');
}
const rename = (name) => {
  const previous = loadAll().mage;
  saveAll({ mage: { ...previous, sheet: { identity: { name } } } }, { id: 'mage', previous });
};
const mine = () => db.characters.filter((c) => c.player_id === 'me');

test('leaving removes only this player and keeps their own character', async () => {
  join();
  await dm.leaveSession('s');
  assert.deepEqual(db.characters.map((c) => c.id), ['c2']);
  assert.deepEqual(db.session_members.map((m) => m.player_id), ['other']);
  assert.equal(dm.getLink('s'), null);
  assert.ok(loadAll().mage);
});

test('an edit just before leaving does not bring the character back', async () => {
  join();
  net.before = () => wait(300);
  rename('Aria edited');
  await wait(500);
  await dm.leaveSession('s');
  await wait(1500);
  assert.deepEqual(mine(), []);
});

test('a save already on its way does not bring the character back', async () => {
  join();
  db.characters = [];
  net.before = (table, op) => (op === 'insert' ? wait(500) : undefined);
  rename('Aria edited');
  await wait(900);
  await dm.leaveSession('s');
  await wait(700);
  assert.deepEqual(mine(), []);
});

test('if leaving fails the character stays linked', async () => {
  join();
  net.fail = 'characters.delete';
  await assert.rejects(dm.leaveSession('s'), /offline/);
  assert.equal(dm.getLink('s'), 'mage');
  assert.equal(mine().length, 1);
});

test('another device stops sharing after the player has left', async () => {
  join();
  db.characters = []; db.session_members = [];
  rename('Edited elsewhere');
  await wait(1200);
  assert.deepEqual(mine(), []);
  assert.equal(dm.getLink('s'), null);
});

test('an edit saved while the one before is on its way still reaches the DM', async () => {
  join();
  const issues = [];
  const stop = dm.subscribeSyncIssue((text) => { if (text) issues.push(text); });
  net.before = (table, op) => (table === 'characters' && op === 'select' ? wait(300) : undefined);
  rename('First');
  await wait(900);
  rename('Second');
  await wait(1700);
  stop();
  assert.deepEqual(issues, []);
  assert.equal(mine()[0].sheet.identity.name, 'Second');
});
