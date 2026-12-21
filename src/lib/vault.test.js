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
    getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value),
  } });
  t.after(() => prior ? Object.defineProperty(globalThis, 'localStorage', prior) : delete globalThis.localStorage);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const writes = [];
  let rows = [], auth, realtime;
  const table = {
    select() { return this; }, eq() { return this; },
    get data() { return rows; },
    is() { return { count: rows.length }; },
    maybeSingle() { return { data: rows[0] }; },
    upsert(row) {
      if (row.edition_id) return { error: { code: 'PGRST204', message: 'missing edition_id' } };
      writes.push(row);
      return { error: null };
    },
  };
  const mockUrl = 'data:text/javascript,export const supabase = {}; export const isConfigured = () => true;';
  const { supabase } = await import(mockUrl);
  Object.assign(supabase, {
    auth: { getUser: () => ({ data: { user: { id: 'player' } } }), onAuthStateChange: f => { auth = f; } },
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
    vault, writes, table,
    setCloud(row) { rows = [row]; },
    emit(row) { realtime({ new: row }); },
    async flush() { t.mock.timers.tick(1000); await nextTurn(); },
  };
}

const record = (name, updatedAt = 10) => ({ sheet: { identity: { name } }, createdAt: 1, updatedAt });
const mixedRoster = () => ({
  modern: { ...record('M20'), editionId: 'mage-ascension-m20', schemaVersion: 1 },
  older: record('Legacy'),
});

test('automatic backup of a mixed roster still saves legacy rows before migration 012', async t => {
  const { vault, writes, table, flush } = await fixture(t);
  saveAll(mixedRoster());
  await flush();
  assert.deepEqual(writes.map(row => row.char_id), ['older']);
  assert.equal(vault.getVaultStatus(), 'error');
  assert.match(vault.getVaultLastError(), /edition_id/);
  // The next save after migration succeeds without losing the pending M20 character.
  table.upsert = row => { writes.push(row); return { error: null }; };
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
  const originalUpsert = table.upsert;
  table.upsert = row => {
    table.upsert = originalUpsert;
    saveAll({ id: record('After', 20) });
    return originalUpsert(row);
  };
  await vault.pushAllVault();
  await flush();
  assert.deepEqual(writes.map(row => row.name), ['Before', 'After']);
});

test('a cloud restore or newer incoming row supersedes a queued local save', async t => {
  const { vault, writes, setCloud, emit, flush } = await fixture(t);
  const row = { char_id: 'id', sheet: record('Restored').sheet, client_updated_at: new Date(100).toISOString() };
  setCloud(row);
  for (const action of [() => vault.restoreOneFromCloud('id'), () => vault.pullVaultNow(), () => emit(row)]) {
    saveAll({ id: record('Pending') });
    await action();
    assert.equal(loadAll().id.sheet.identity.name, 'Restored');
    await flush();
    assert.equal(writes.length, 0);
  }
});

test('backup and restore report unreadable storage without replacing the roster', async t => {
  const { vault, setCloud, emit } = await fixture(t);
  const remote = { char_id: 'id', sheet: record('Cloud').sheet };
  setCloud(remote);
  localStorage.setItem('mage_chars', '{bad');
  assert.ok((await vault.pullVaultNow()).error);
  assert.ok((await vault.restoreOneFromCloud('id')).error);
  assert.ok((await vault.pushAllVault()).error);
  emit(remote);
  assert.match(vault.getVaultLastError(), /Realtime/);
  assert.equal(localStorage.getItem('mage_chars'), '{bad');
});

test('pull requeues a newer offline edit even if the cloud has the same character ID', async t => {
  const { vault, table, setCloud, flush, writes } = await fixture(t);
  table.upsert = row => { writes.push(row); return { error: null }; };
  setCloud({ char_id: 'id', sheet: record('Cloud').sheet, client_updated_at: new Date(10).toISOString() });
  localStorage.setItem('mage_chars', JSON.stringify({ id: record('Offline', 50) }));
  await vault.pullVaultNow();
  assert.equal(vault.getVaultStatus(), 'pending');
  await flush();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].sheet.identity.name, 'Offline');
  assert.equal(vault.getVaultStatus(), 'idle');
});
