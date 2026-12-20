import { currentScope } from '../utils/accountScope.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { saveAll, loadAll } from '../utils/storage.js';

// Exercise the actual sign-in, save, realtime and restore handlers without a
// live Supabase client. Give each test its own instance of the vault module.
async function fixture(t) {
  const store = new Map();
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    removeItem: key => store.delete(key), getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value),
  } });
  t.after(() => prior ? Object.defineProperty(globalThis, 'localStorage', prior) : delete globalThis.localStorage);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const writes = [];
  let rows = [], auth, realtime;
  const table = {
    select() { return this; }, eq() { return this; },
    get data() { return rows.filter(r => !r.player_id || r.player_id === currentScope().uid); },
    is() { return { count: rows.length }; },
    maybeSingle() { return { data: rows[0] }; },
    save(row) {
      if (row.edition_id === 'mage-ascension-m20') return { error: { code: 'PGRST204', message: 'missing edition_id' } };
      writes.push(row);
      return { error: null };
    },
  };
  const mockUrl = 'data:text/javascript,export const supabase = {}; export const isConfigured = () => true;';
  const { supabase } = await import(mockUrl);
  Object.assign(supabase, {
    auth: { getUser: () => ({ data: { user: { id: 'player' } } }), onAuthStateChange: f => { auth = f; } },
    rpc(name, args) {
      if (name === 'delete_vault_character') {
        if (args.p_expected !== rows[0]?.vault_revision) return { error: { message: 'Vault conflict' } };
        rows = [];
        return { data: true };
      }
      assert.equal(name, 'save_vault_character');
      const row = args.p_row;
      const current = rows.find(r => r.char_id === row.char_id && (!r.player_id || row.player_id === r.player_id));
      if (args.p_expected !== (current?.vault_revision ?? null)) return { error: { message: 'Vault conflict' } };
      const { error } = table.save(row);
      if (error) return { error };
      const data = 'saved-' + writes.length;
      rows = [...rows.filter(r => r !== current), { ...row, vault_revision: data }];
      return { data };
    },
    from: () => table, removeChannel() {},
    channel: () => ({ on(_event, _filter, f) { realtime = f; return this; }, subscribe() { return this; } }),
  });
  const hooks = registerHooks({ resolve(specifier, context, next) {
    if (specifier === './supabase.js') return { url: mockUrl, shortCircuit: true };
    return next(specifier, context);
  } });
  const vault = await import('./vault.js?' + encodeURIComponent(t.name)).finally(() => hooks.deregister());
  await vault.startVaultAutoSync();
  t.after(() => auth('SIGNED_OUT'));
  return {
    vault, writes, table, store, auth,
    channel: () => realtime,
    setCloud(row) { rows = [{ vault_revision: 'r1', ...row }]; },
    emit(row) { realtime({ new: row }); },
    async flush() { t.mock.timers.tick(1000); await nextTurn(); },
  };
}

const record = (name, updatedAt = 10) => ({ sheet: { identity: { name } }, createdAt: 1, updatedAt });
const mixedRoster = () => ({
  modern: { ...record('M20'), editionId: 'mage-ascension-m20', schemaVersion: 1 },
  older: record('Legacy'),
});

test('automatic backup of a mixed roster still saves legacy rows on a row-specific metadata failure', async t => {
  const { vault, writes, table, flush } = await fixture(t);
  saveAll(mixedRoster());
  await flush();
  assert.deepEqual(writes.map(row => row.char_id), ['older']);
  assert.equal(vault.getVaultStatus(), 'error');
  assert.match(vault.getVaultLastError(), /edition_id/);
  // The next save after recovery succeeds without losing the pending M20 character.
  table.save = row => { writes.push(row); return { error: null }; };
  saveAll({ ...mixedRoster(), older: record('Updated', 20) });
  await flush();
  assert.equal(vault.getVaultStatus(), 'idle');
  assert.deepEqual(writes.map(row => row.char_id), ['older', 'modern', 'older']);
  assert.equal(writes[1].edition_id, 'mage-ascension-m20');
});

test('manual backup reports partial failure and never strips M20 metadata', async t => {
  const { vault, writes } = await fixture(t);
  saveAll(mixedRoster());
  const result = await vault.pushAllVault();
  assert.equal(result.pushed, 1);
  assert.match(result.error, /edition_id/);
  assert.deepEqual(writes.map(row => row.char_id), ['older']);
});

test('manual backup does not discard an edit saved while it was uploading', async t => {
  const { vault, table, writes, flush } = await fixture(t);
  saveAll({ id: record('Before') });
  const originalSave = table.save;
  table.save = row => {
    table.save = originalSave;
    saveAll({ id: record('After', 20) });
    return originalSave(row);
  };
  await vault.pushAllVault();
  await flush();
  assert.deepEqual(writes.map(row => row.name), ['Before', 'After']);
});

test('only a confirmed restore supersedes a divergent queued draft', async t => {
  const { vault, writes, setCloud, emit, flush } = await fixture(t);
  const row = { char_id: 'id', sheet: record('Restored').sheet, client_updated_at: new Date(100).toISOString() };
  setCloud(row);
  for (const [expected, action] of [['Restored', () => vault.pullVaultNow()], ['Changed', () => emit(row)]]) {
    saveAll({ id: record('Pending') });
    await action();
    await flush();
    assert.equal(loadAll().id.sheet.identity.name, 'Pending');
    assert.equal(writes.length, 0);
    assert.equal((await vault.restoreOneFromCloud('id')).error, null);
    assert.equal(loadAll().id.sheet.identity.name, expected);
    setCloud({ ...row, vault_revision: 'r2', sheet: record('Changed').sheet });

    assert.equal(writes.length, 0);
  }
});

test('backup and restore report unreadable storage without replacing the roster', async t => {
  const { vault, setCloud, emit } = await fixture(t);
  const remote = { char_id: 'id', sheet: record('Cloud').sheet };
  setCloud(remote);
  localStorage.setItem('mage_chars:user:player', '{bad');
  assert.ok((await vault.pullVaultNow()).error);
  assert.ok((await vault.restoreOneFromCloud('id')).error);
  assert.ok((await vault.pushAllVault()).error);
  emit(remote);
  await nextTurn();
  assert.match(vault.getVaultLastError(), /Pull/);
  assert.equal(localStorage.getItem('mage_chars:user:player'), '{bad');
});

test('pull requeues a newer offline edit even if the cloud has the same character ID', async t => {
  const { vault, table, setCloud, flush, writes } = await fixture(t);
  table.save = row => { writes.push(row); return { error: null }; };
  setCloud({ char_id: 'id', sheet: record('Cloud').sheet, client_updated_at: new Date(10).toISOString() });
  await vault.pullVaultNow();
  localStorage.setItem('mage_chars:user:player', JSON.stringify({ id: record('Offline', 50) }));
  await vault.pullVaultNow();
  assert.equal(vault.getVaultStatus(), 'pending');
  await flush();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].sheet.identity.name, 'Offline');
  assert.equal(vault.getVaultStatus(), 'idle');
});

test('unassigned device characters stay separate across login, logout and re-login', async t => {
  const {auth, store, writes, flush, vault} = await fixture(t);
  const device = { same: record('Device') };
  store.set('mage_chars', JSON.stringify(device));
  saveAll({same:record('First')});
  auth('SIGNED_OUT');
  assert.deepEqual(loadAll(), device);
  auth('SIGNED_IN',{user:{id:'second'}});
  assert.deepEqual(loadAll(), {});
  await flush();
  await vault.pushAllVault();
  assert.deepEqual(writes, []);
  saveAll({same:record('Second')});
  await flush();
  assert.deepEqual(writes.map(w=>[w.player_id,w.name]), [['second','Second']]);
  auth('SIGNED_IN',{user:{id:'player'}});
  await flush();
  assert.equal(loadAll().same.sheet.identity.name,'First');
  await flush();
  assert.deepEqual(writes.map(w=>[w.player_id,w.name]), [['second','Second'],['player','First']]);
  assert.deepEqual(JSON.parse(store.get('mage_chars')),device);
});

test('late restore, realtime and queued manual backup cannot cross an account switch', async t => {
  const {auth,table,vault,writes,channel,flush}=await fixture(t);
  const delayed=channel();
  let finish;
  table.maybeSingle=()=>new Promise(resolve=>{finish=resolve;});
  const restore=vault.restoreOneFromCloud('same');
  await nextTurn();
  saveAll({same:record('Private')});
  const upload=vault.pushAllVault();
  auth('SIGNED_IN',{user:{id:'other'}});
  const old={player_id:'player',char_id:'same',sheet:record('Old').sheet};
  finish({data:old});
  delayed({new:old});
  assert.match((await restore).error,/account changed/i);
  assert.equal((await upload).pushed,0);
  await flush();
  assert.deepEqual(loadAll(),{});
  assert.deepEqual(writes,[]);
  assert.equal(vault.getKnownVaultIds().size,0);
});

test('rapid switches ignore delayed connects and an earlier session of the same owner', async t=>{
  const {auth,channel,flush,vault,writes}=await fixture(t);
  const first=channel();
  auth('SIGNED_OUT');
  auth('SIGNED_IN',{user:{id:'cancelled'}});
  auth('SIGNED_OUT');
  await flush();
  assert.equal(vault.getVaultStatus(),'unauth');
  auth('SIGNED_IN',{user:{id:'player'}});
  await flush();
  first({new:{player_id:'player',char_id:'old',sheet:record('Stale').sheet}});
  assert.deepEqual(loadAll(),{});
  assert.deepEqual(writes,[]);
});

const cloud = (name, revision, time = 10) => ({
  char_id: 'id', sheet: record(name).sheet, vault_revision: revision,
  client_updated_at: new Date(time).toISOString(),
});

test('two devices editing the same revision keep both drafts through backup, restart and restore', async t => {
  const { vault, writes, setCloud, auth, flush } = await fixture(t);
  setCloud(cloud('Base', 'r1'));
  await vault.pullVaultNow();
  saveAll({ id: record('Local', 9999) });
  setCloud(cloud('Remote', 'r2', 1));
  assert.match((await vault.pushAllVault()).error, /Vault conflict/);
  auth('SIGNED_OUT');
  auth('SIGNED_IN', { user: { id: 'player' } });
  await flush();
  await flush();
  assert.match(vault.getVaultLastError(), /Vault conflict/);
  assert.match((await vault.pullVaultNow({ ignoreGraveyard: true })).error, /Vault conflict/);
  assert.ok((await vault.deleteFromCloud('id', 'r1')).error);
  assert.ok((await vault.restoreOneFromCloud('id', 'r1')).error);
  assert.equal(loadAll().id.sheet.identity.name, 'Local');
  assert.equal(writes.length, 0);
  assert.equal((await vault.restoreOneFromCloud('id', 'r2')).error, null);
  assert.equal(loadAll().id.sheet.identity.name, 'Remote');
  saveAll({ id: record('After', 1) });
  await flush();
  assert.deepEqual(writes.map(w => w.name), ['After']);
});

test('a clean device accepts a changed revision even with a slow clock', async t => {
  const { vault, writes, setCloud, emit, flush } = await fixture(t);
  setCloud(cloud('A', 'r1', 100));
  await vault.pullVaultNow();
  setCloud(cloud('B', 'r2', 1));
  emit(cloud('Delayed event', 'r0', 500));
  await flush();
  assert.equal(loadAll().id.sheet.identity.name, 'B');
  assert.equal(writes.length, 0);
});

test('missing migration never falls back to a blind upsert', async t => {
  const { vault, setCloud, writes, table } = await fixture(t);
  setCloud(cloud('Old server', null));
  assert.match((await vault.pullVaultNow()).error, /015/);
  saveAll({ local: record('Keep') });
  table.save = () => ({ error: { code: 'PGRST202' } });
  assert.match((await vault.pushAllVault()).error, /015/);
  assert.equal(loadAll().local.sheet.identity.name, 'Keep');
  assert.equal(writes.length, 0);
});

test('an edit made while restore loads is never discarded', async t => {
  const { vault, table } = await fixture(t);
  saveAll({ id: record('Before') });
  let finish;
  table.maybeSingle = () => new Promise(resolve => { finish = resolve; });
  const restore = vault.restoreOneFromCloud('id', 'r1');
  await nextTurn();
  saveAll({ id: record('During restore') });
  finish({ data: cloud('Remote', 'r1') });
  assert.match((await restore).error, /Vault conflict/);
  assert.equal(loadAll().id.sheet.identity.name, 'During restore');
});

test('explicit cloud removal stays deleted on pull and permits a fresh backup', async t => {
  const { vault, writes, setCloud, flush } = await fixture(t);
  setCloud(cloud('Cloud', 'r1'));
  await vault.pullVaultNow();
  assert.equal((await vault.deleteFromCloud('id', 'r1')).error, null);
  await vault.pullVaultNow();
  await flush();
  assert.equal(writes.length, 0);
  assert.equal((await vault.pushAllVault()).pushed, 1);
  assert.equal(writes[0].name, 'Cloud');
});

test('delayed autosave cannot overwrite a second device and clean rows still save', async t => {
  const { vault, writes, setCloud, flush } = await fixture(t);
  setCloud(cloud('Base', 'r1'));
  await vault.pullVaultNow();
  saveAll({ id: record('Local'), other: record('Unrelated') });
  setCloud(cloud('Remote', 'r2'));
  await flush();
  assert.match(vault.getVaultLastError(), /Vault conflict/);
  assert.deepEqual(writes.map(w => w.name), ['Unrelated']);
  assert.equal(loadAll().id.sheet.identity.name, 'Local');
});
