import { accountKey, selectAccount, currentScope, checkScope } from '../utils/accountScope.js';
// Per-player character vault.
//
// When the user is signed in, only characters in that account’s roster are mirrored
// into public.player_characters under their auth user id. On a fresh
// install, sync compares server revisions, never device clocks.
//
// Deletion model: the cloud is a DURABLE BACKUP. Deleting a character on
// a device does NOT delete the cloud copy. Instead the id is recorded in
// a per-account local "graveyard" so background sync (sign-in pull,
// realtime) won't silently resurrect it. An explicit "Restore from Cloud"
// clears the graveyard and pulls every cloud character back. This lets a
// user delete a character locally and recover it from the cloud later.

import { supabase, isConfigured } from './supabase.js';
import { normalizeCharacterRecord, loadAll, readRosterForUpdate, saveAll, subscribe } from '../utils/storage.js';
import { buildPlayerVaultRow, mapPlayerVaultRowToLocal } from './characterSyncPayloads.js';

const PUSH_DEBOUNCE_MS = 700;

let snapshot         = {};               // last-known character map (id → ch)
let pending          = new Map();        // char_id → ch (live upserts only)
let pushTimer        = null;
let realtimeCh       = null;
let userId           = null;
let startup;
let applyingRemote   = false;            // suppress push handler during merges
let knownCloudIds = new Set();
export const getKnownVaultIds = () => new Set(knownCloudIds);
let lastCloudLiveIds = new Set();        // best-effort view of live cloud ids

const status     = { current: 'offline', lastError: '', cloudCount: null, hiddenCount: 0 };
const listeners  = new Set();

const notify = () => {
  for (const fn of listeners) {
    try { fn(status.current, status.lastError, status.cloudCount, status.hiddenCount); }
    catch { /* ignore */ }
  }
};

const setStatus = (s, lastError) => {
  status.current = s;
  if (lastError !== undefined) status.lastError = lastError;
  if (s !== 'error') status.lastError = '';
  notify();
};

const setCloudCount = (n) => {
  if (status.cloudCount === n) return;
  status.cloudCount = n;
  notify();
};

const setHiddenCount = (n) => {
  if (status.hiddenCount === n) return;
  status.hiddenCount = n;
  notify();
};

export const getVaultStatus    = () => status.current;
export const getVaultLastError = () => status.lastError;
export const getCloudCount     = () => status.cloudCount;
export const getHiddenCount    = () => status.hiddenCount;
export const subscribeVaultStatus = (fn) => {
  listeners.add(fn);
  try { fn(status.current, status.lastError, status.cloudCount, status.hiddenCount); } catch { /* ignore */ }
  return () => listeners.delete(fn);
};

// ── Local graveyard (per account) ───────────────────────────────────────────
// Ids the user has deleted on THIS device. Suppresses background resurrection
// without touching the cloud copy.

const GRAVEYARD_PREFIX = 'mage_vault_graveyard_';
const graveyardKey = () => GRAVEYARD_PREFIX + (userId || 'anon');

function loadGraveyard() {
  try { return new Set(JSON.parse(localStorage.getItem(graveyardKey()) || '[]')); }
  catch { return new Set(); }
}
function saveGraveyard(set) {
  try { localStorage.setItem(graveyardKey(), JSON.stringify([...set])); } catch { /* ignore */ }
}

// hiddenCount = graveyard ids that still exist live in the cloud (i.e.
// recoverable). Recomputed against the last known cloud view.
function recomputeHidden() {
  const g = loadGraveyard();
  let n = 0;
  for (const id of g) if (lastCloudLiveIds.has(id)) n++;
  setHiddenCount(n);
}

// Returns the number of live (non-tombstoned) rows in the cloud vault
// for the signed-in user. Updates the broadcast status so any subscriber
// (the vault card, the Characters screen) sees a fresh count.
export async function fetchCloudCount() {
  if (!userId) { setCloudCount(null); return null; }
  const owner = currentScope();
  try {
    const { count, error } = await supabase
      .from('player_characters')
      .select('char_id', { count: 'exact', head: true })
      .eq('player_id', userId)
      .is('deleted_at', null);
    checkScope(owner);
    if (error) throw error;
    setCloudCount(count ?? 0);
    return count ?? 0;
  } catch (e) {
    if (owner !== currentScope()) return null;
    console.warn('[vault] count failed', e?.message || e);
    setCloudCount(null);
    return null;
  }
}

// ── Push path ─────────────────────────────────────────────────────────────

// Persist the exact acknowledged content separately from editable/exported
// records. JSONB object keys can arrive in a different order on each read.
const conflict = 'Vault conflict. Local copy kept. Export it before restoring the cloud copy.';
const upgrade = 'Cloud backup requires database migration 015. Local copy kept.';
const baseKey = id => accountKey('mage_vault_base') + ':' + id;
const bases = new Map();
const unresolved = new Map();
function conflictMessage() {
  return [...unresolved.values()].join(', ') + ': ' + conflict;
}
function forget(id) {
  unresolved.delete(id);
  bases.delete(id);
  localStorage.removeItem(baseKey(id));
}
function baseline(id) {
  if (!bases.has(id)) bases.set(id, JSON.parse(localStorage.getItem(baseKey(id)) || 'null'));
  return bases.get(id);
}
function content(ch) {
  const { sheet, editionId, schemaVersion } = normalizeCharacterRecord(ch, 'snapshot');
  return JSON.stringify([sheet, editionId, schemaVersion], (_, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]])) : value);
}
function remember(id, revision, ch) {
  const base = { revision, content: content(ch) };
  localStorage.setItem(baseKey(id), JSON.stringify(base));
  bases.set(id, base);
  unresolved.delete(id);
}

// Serialize pulls with writes so an old response cannot roll back a save.
let writeTail = Promise.resolve();
function serialize(task) {
  const run = writeTail.then(task);
  writeTail = run.catch(() => {});
  return run;
}

function queuePush(label) {
  const uid = userId;
  const owner = currentScope();
  return serialize(() => pushBatch(uid, label, owner));
}

async function pushBatch(uid, label, owner) {
  const cancelled = { pushed: 0, cloudTotal: null, error: 'Account changed during backup' };
  if (!uid || uid !== userId || owner !== currentScope()) return cancelled;
  const batch = [...pending.entries()];
  let pushed = 0, failed = 0, firstError = '';
  setStatus('pushing');
  for (const [id, ch] of batch) {
    if (uid !== userId || owner !== currentScope()) return cancelled;
    // A newer edit, restore or delete can supersede a queued upload.
    if (pending.get(id) !== ch) continue;
    try {
      const payload = buildPlayerVaultRow(uid, id, ch);
      if (!payload) throw new Error('Invalid character sheet data');
      const current = readRosterForUpdate()[id];
      if (!current || content(current) !== content(ch)) throw new Error(conflict);
      const { data, error } = await supabase.rpc('save_vault_character', {
        p_row: payload, p_expected: baseline(id)?.revision ?? null,
      });
      checkScope(owner);
      if (error?.code === 'PGRST202') throw new Error(upgrade);
      if (error?.message === 'Vault conflict') {
        unresolved.set(id, payload.name);
        throw new Error(conflictMessage());
      }
      if (error) throw error;
      if (!data) throw new Error(upgrade);
      if (readRosterForUpdate()[id]) remember(id, data, ch);
      if (pending.get(id) === ch) pending.delete(id);
      knownCloudIds.add(id);
      lastCloudLiveIds.add(id);
      pushed++;
    } catch (e) {
      // Keep failed rows for the next save or explicit backup; never
      // automatically retry a newer edition without its metadata.
      failed++;
      firstError ||= e?.message || String(e);
    }
  }
  if (uid !== userId || owner !== currentScope()) return cancelled;
  const error = failed ? `${pushed} saved, ${failed} failed: ${firstError}` : unresolved.size ? conflictMessage() : null;
  setStatus(error ? 'error' : pending.size ? 'pending' : 'idle', error ? `${label}: ${error}` : '');
  const cloudTotal = await fetchCloudCount();
  return { pushed, cloudTotal, error };
}

function scheduleFlush() {
  setStatus('pending');
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    if (pending.size) queuePush('Push');
  }, PUSH_DEBOUNCE_MS);
}

function onLocalChange(allChars) {
  if (applyingRemote || !userId) { snapshot = allChars; return; }

  const prev = snapshot;
  const graveyard = loadGraveyard();
  let graveyardChanged = false;

  for (const [id, ch] of Object.entries(allChars)) {
    if (!prev[id] || JSON.stringify(prev[id]) !== JSON.stringify(ch)) {
      pending.set(id, ch);
    }
    // A character that's present locally again (re-created, re-imported) is no
    // longer "deleted on this device" — clear any stale graveyard entry.
    if (graveyard.delete(id)) graveyardChanged = true;
  }

  // A character removed locally is a DEVICE-LOCAL deletion only: record it in
  // the graveyard so background sync won't bring it back, but leave the cloud
  // copy untouched so it can be restored later.
  for (const id of Object.keys(prev)) {
    if (!(id in allChars)) {
      pending.delete(id);
      forget(id);
      if (!graveyard.has(id)) { graveyard.add(id); graveyardChanged = true; }
    }
  }
  if (graveyardChanged) { saveGraveyard(graveyard); recomputeHidden(); }

  snapshot = allChars;
  if (pending.size) scheduleFlush();
}

// ── Pull / merge ──────────────────────────────────────────────────────────

export function pullVaultNow(options = {}) {
  const owner = currentScope();
  const original = options.force && JSON.stringify(loadAll());
  return serialize(() => owner === currentScope() ? pull(options, original) : { error: 'Account changed' });
}

// Options:
//   force           — overwrite local with cloud and drop local-only chars
//                     (make local an exact mirror of the cloud).
//   ignoreGraveyard — explicit user restore: forget all local deletions so
//                     previously-deleted characters come back and stay.
async function pull({ force = false, ignoreGraveyard = false }, original) {
  if (!userId) return { added: 0, updated: 0, deleted: 0, total: 0, skipped: 0, error: 'Not signed in' };
  const uid = userId;
  const owner = currentScope();
  setStatus('pulling');
  try {
    const { data, error } = await supabase
      .from('player_characters')
      .select('*')
      .eq('player_id', userId);
    if (error) throw error;

    checkScope(owner);
    if (!Array.isArray(data)) throw new Error('No vault data received');
    if (data.some(row => row.player_id && row.player_id !== uid)) throw new Error('Unexpected vault owner.');
    const before = readRosterForUpdate();
    if (force && original !== JSON.stringify(before)) throw new Error(conflict);
    let graveyard = loadGraveyard();
    if (force || ignoreGraveyard) graveyard = new Set();

    // An explicit restore (force or ignoreGraveyard) also recovers rows that
    // were soft-deleted by the old propagate-deletes behavior — their sheet
    // data is still in the cloud. Background pulls keep ignoring tombstones.
    const explicit = force || ignoreGraveyard;

    const next   = { ...before };
    const cloudLiveIds = new Set();
    const accepted = new Map();
    const conflicts = new Set();
    const dirty = new Set();
    const resurrect    = [];              // tombstoned ids being brought back
    let added = 0, updated = 0, deleted = 0, totalLive = 0, skipped = 0;

    for (const row of (data || [])) {
      const isTomb = !!row.deleted_at;
      if (isTomb && !explicit) continue;   // background: ignore tombstones

      cloudLiveIds.add(row.char_id);
      totalLive++;

      if (!explicit && graveyard.has(row.char_id)) { skipped++; continue; }

      const id = row.char_id;
      const local = before[id];
      const remote = mapPlayerVaultRowToLocal(row, local);
      if (!remote || !row.vault_revision) throw new Error(remote ? upgrade : 'Invalid cloud record');
      const base = baseline(id);
      if (!force && local && content(local) !== content(remote)) {
        if (!base?.revision || base.content !== content(local)) {
          if (base?.revision === row.vault_revision && !isTomb) dirty.add(id);
          else conflicts.add(id);
          continue;
        }
      }
      if (!local) added++;
      else if (content(local) !== content(remote)) updated++;
      if (force || !local || content(local) !== content(remote)) next[id] = remote;
      accepted.set(id, row.vault_revision);
      if (isTomb) resurrect.push(id);
    }

    // Force restore: drop local-only entries so local mirrors the cloud.
    if (force) {
      for (const id of Object.keys(next)) {
        if (!cloudLiveIds.has(id)) { delete next[id]; deleted++; }
      }
    }

    if (added || updated || deleted || force) {
      applyingRemote = true;
      try { saveAll(next); } finally { applyingRemote = false; }
    }
    for (const [id, revision] of accepted) {
      pending.delete(id);
      remember(id, revision, next[id]);
    }
    for (const id of pending.keys()) if (!next[id] || conflicts.has(id)) pending.delete(id);
    for (const id of Object.keys(before)) if (!next[id]) forget(id);
    if (explicit) saveGraveyard(graveyard);
    snapshot = next;
    lastCloudLiveIds = cloudLiveIds;
    knownCloudIds = new Set(data.map(row => row.char_id));

    // Prune graveyard ids that no longer exist in the cloud (tidy up).
    if (!explicit && graveyard.size) {
      let changed = false;
      for (const id of [...graveyard]) {
        if (!cloudLiveIds.has(id)) { graveyard.delete(id); changed = true; }
      }
      if (changed) saveGraveyard(graveyard);
    }

    // Re-push resurrected rows as live so the cloud tombstone is cleared.
    for (const id of resurrect) {
      if (next[id]) pending.set(id, next[id]);
    }

    // Only retry edits based on the current revision or first-time inserts.
    if (!force) {
      for (const [id, ch] of Object.entries(next)) {
        if (dirty.has(id) || (!knownCloudIds.has(id) && !baseline(id))) pending.set(id, ch);
      }
    }
    if (pending.size) scheduleFlush();

    setCloudCount(totalLive);
    recomputeHidden();
    for (const id of conflicts) unresolved.set(id, next[id].sheet?.identity?.name || id);
    if (unresolved.size) {
      const error = conflictMessage();
      setStatus('error', error);
      return { added, updated, deleted, total: totalLive, skipped: skipped + conflicts.size, error };
    }
    if (!pending.size) setStatus('idle');
    return { added, updated, deleted, total: totalLive, skipped, error: null };
  } catch (e) {
    const msg = e?.message || String(e);
    console.warn('[vault] pull failed', msg);
    if (owner === currentScope()) setStatus('error', `Pull: ${msg}`);
    return { added: 0, updated: 0, deleted: 0, total: 0, skipped: 0, error: msg };
  }
}

// Force-push every local character to the cloud. Bypasses the debounced
// diff queue — used by the "Backup to Cloud" button so the user gets an
// unambiguous "yes everything is up there" round-trip on demand.
// Verifies by re-counting the live rows in the cloud after the writes;
// returns that count so the caller can prove the persistence to the user.
export async function pushAllVault() {
  if (!userId) return { pushed: 0, cloudTotal: null, error: 'Not signed in' };
  try {
    const chars = readRosterForUpdate();
    clearTimeout(pushTimer);
    pending = new Map(Object.entries(chars));
    snapshot = chars;
    return await queuePush('Backup');
  } catch (e) {
    const msg = e?.message || String(e);
    setStatus('error', `Backup: ${msg}`);
    return { pushed: 0, cloudTotal: null, error: msg };
  }
}

// ── Cloud browser (popup) ───────────────────────────────────────────────────
// List, restore, and delete individual cloud rows. Powers the "Restore from
// Cloud" popup. Includes tombstoned rows so the user can recover or purge
// characters deleted under the old behavior.

export async function listCloudCharacters() {
  if (!userId) return { rows: [], error: 'Not signed in' };
  const owner = currentScope();
  try {
    const { data, error } = await supabase
      .from('player_characters')
      .select('*')
      .eq('player_id', userId)
      .order('client_updated_at', { ascending: false });
    checkScope(owner);
    if (error) throw error;
    return { rows: (data || []).filter(row => !row.player_id || row.player_id === userId), error: null };
  } catch (e) {
    return { rows: [], error: e?.message || String(e) };
  }
}

// Pull a single character down to the device. Clears any graveyard entry and,
// if the cloud row was tombstoned, re-pushes it live to clear the tombstone.
export function restoreOneFromCloud(charId, expected) {
  const owner = currentScope();
  const original = JSON.stringify(loadAll()[charId]);
  return serialize(() => owner === currentScope()
    ? restore(charId, expected, original) : { error: 'Account changed' });
}

async function restore(charId, expected, original) {
  if (!userId) return { error: 'Not signed in' };
  const owner = currentScope();
  try {
    const { data, error } = await supabase
      .from('player_characters')
      .select('*')
      .eq('player_id', userId)
      .eq('char_id', charId)
      .maybeSingle();
    checkScope(owner);
    if (error) throw error;
    if (!data || (data.player_id && data.player_id !== userId)) return { error: 'Not found in cloud' };

    const next = readRosterForUpdate();
    if (!data.vault_revision) throw new Error(upgrade);
    if ((expected && expected !== data.vault_revision) || JSON.stringify(next[charId]) !== original)
      throw new Error(conflict);
    const restored = mapPlayerVaultRowToLocal({ ...data, deleted_at: null }, next[charId]);
    if (!restored) return { error: 'Cloud record contains invalid character sheet data' };
    next[charId] = restored;
    applyingRemote = true;
    try { saveAll(next); } finally { applyingRemote = false; }
    snapshot = next;
    remember(charId, data.vault_revision, restored);
    pending.delete(charId);
    if (unresolved.size) setStatus('error', conflictMessage());
    else if (!pending.size) setStatus('idle');

    const g = loadGraveyard();
    if (g.delete(charId)) saveGraveyard(g);

    knownCloudIds.add(charId);
    lastCloudLiveIds.add(charId);
    if (data.deleted_at) { pending.set(charId, next[charId]); scheduleFlush(); }

    recomputeHidden();
    fetchCloudCount();
    const name = data.sheet?.identity?.name || data.name || 'Unnamed Mage';
    return { error: null, name };
  } catch (e) {
    return { error: e?.message || String(e) };
  }
}

// Hard-delete a row from the cloud vault. Explicit, destructive, owner-only.
export function deleteFromCloud(charId, expected) {
  const owner = currentScope();
  return serialize(() => owner === currentScope()
    ? removeCloudRow(charId, expected) : { error: 'Account changed' });
}

async function removeCloudRow(charId, expected) {
  if (!userId) return { error: 'Not signed in' };
  const owner = currentScope();
  try {
    if (!expected) throw new Error(upgrade);
    const { data, error } = await supabase.rpc('delete_vault_character', {
      p_owner: userId, p_char: charId, p_expected: expected,
    });
    checkScope(owner);
    if (error) throw error;
    if (data !== true) throw new Error(conflict);
    // Suppress re-creation on sign-in. The next deliberate save on this
    // device may only insert, never replace a remotely re-created row.
    const local = readRosterForUpdate()[charId];
    if (local) remember(charId, null, local);
    else forget(charId);
    knownCloudIds.delete(charId);
    lastCloudLiveIds.delete(charId);
    pending.delete(charId);
    if (!pending.size && !unresolved.size) setStatus('idle');
    recomputeHidden();
    fetchCloudCount();
    return { error: null };
  } catch (e) {
    return { error: e?.message || String(e) };
  }
}

// ── Auth lifecycle ────────────────────────────────────────────────────────

function subscribeRealtime(uid) {
  const owner = currentScope();
  if (realtimeCh) { supabase.removeChannel(realtimeCh); realtimeCh = null; }
  realtimeCh = supabase
    .channel(`vault-${uid}`)
    .on('postgres_changes',
      { event: '*', schema: 'public', table: 'player_characters', filter: `player_id=eq.${uid}` },
      (payload) => {
        if (owner !== currentScope() || uid !== userId || payload.eventType === 'DELETE') return;
        if (payload.new?.player_id && payload.new.player_id !== uid) return;
        // Read the current row instead of trusting a delayed event payload.
        if (!payload.new?.vault_revision || payload.new.vault_revision !== bases.get(payload.new.char_id)?.revision)
          void pullVaultNow();
      })
    .subscribe();
}

function unsubscribeRealtime() {
  if (realtimeCh) { supabase.removeChannel(realtimeCh); realtimeCh = null; }
}

// Invalidate work synchronously inside the Auth callback. Only network
// work is deferred, so a sign-out cannot race a queued sign-in timer.
function activate(uid, defer) {
  if (uid === userId) {
    if (!uid) setStatus('unauth');
    return;
  }
  userId = uid;
  clearTimeout(pushTimer);
  pending.clear();
  bases.clear();
  unresolved.clear();
  writeTail = Promise.resolve();
  unsubscribeRealtime();
  knownCloudIds.clear();
  lastCloudLiveIds = new Set();
  selectAccount(uid);
  snapshot = loadAll();
  setCloudCount(null);
  setHiddenCount(0);
  setStatus(uid ? 'pulling' : 'unauth');
  if (!uid) return;
  const owner = currentScope();
  const connect = () => {
    if (owner !== currentScope()) return;
    subscribeRealtime(uid);
    return pullVaultNow();
  };
  if (defer) setTimeout(connect, 0);
  else return connect();
}

async function initialize() {
  if (!isConfigured()) { setStatus('offline'); return; }
  subscribe(onLocalChange);
  let changed = false;
  supabase.auth.onAuthStateChange((event, session) => {
    if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT' && event !== 'INITIAL_SESSION') return;
    changed = true;
    activate(event === 'SIGNED_OUT' ? null : session?.user?.id || null, true);
  });
  // A cached Supabase session identifies the local partition offline.
  // Server access is still subject to the authenticated session and RLS.
  const auth = supabase.auth;
  const { data, error } = auth.getSession ? await auth.getSession() : await auth.getUser();
  if (changed) return;
  if (error) throw error;
  const uid = data?.session?.user?.id || data?.user?.id || null;
  if (!uid) setStatus('unauth');
  return activate(uid, !!auth.getSession);
}

export function startVaultAutoSync() {
  return startup ??= initialize();
}
