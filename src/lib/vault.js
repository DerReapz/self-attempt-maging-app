// Per-player character vault.
//
// When the user is signed in, every locally-saved character is mirrored
// into public.player_characters under their auth user id. On a fresh
// install or new device, signing in pulls the vault back down, merging
// row-by-row against any local state via last-write-wins on the
// client-side updatedAt timestamp. Realtime keeps two signed-in devices
// of the same account converged live.
//
// Deletion model: the cloud is a DURABLE BACKUP. Deleting a character on
// a device does NOT delete the cloud copy. Instead the id is recorded in
// a per-account local "graveyard" so background sync (sign-in pull,
// realtime) won't silently resurrect it. An explicit "Restore from Cloud"
// clears the graveyard and pulls every cloud character back. This lets a
// user delete a character locally and recover it from the cloud later.

import { supabase, isConfigured } from './supabase.js';
import { loadAll, readRosterForUpdate, saveAll, subscribe } from '../utils/storage.js';
import { upsertCharacter, buildPlayerVaultRow, mapPlayerVaultRowToLocal } from './characterSyncPayloads.js';

const PUSH_DEBOUNCE_MS = 700;

let snapshot         = {};               // last-known character map (id → ch)
let pending          = new Map();        // char_id → ch (live upserts only)
let pushTimer        = null;
let realtimeCh       = null;
let userId           = null;
let started          = false;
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
  try {
    const { count, error } = await supabase
      .from('player_characters')
      .select('char_id', { count: 'exact', head: true })
      .eq('player_id', userId)
      .is('deleted_at', null);
    if (error) throw error;
    setCloudCount(count ?? 0);
    return count ?? 0;
  } catch (e) {
    console.warn('[vault] count failed', e?.message || e);
    setCloudCount(null);
    return null;
  }
}

// ── Push path ─────────────────────────────────────────────────────────────

// Serialize manual and debounced writes. A failed M20 row (for example on
// a pre-012 vault) must not prevent later legacy characters from backing up.
let writeTail = Promise.resolve();

function queuePush(label) {
  const uid = userId;
  const run = writeTail.then(() => pushBatch(uid, label));
  writeTail = run.catch(() => {});
  return run;
}

async function pushBatch(uid, label) {
  const cancelled = { pushed: 0, cloudTotal: null, error: 'Account changed during backup' };
  if (!uid || uid !== userId) return cancelled;
  const batch = [...pending.entries()];
  let pushed = 0, failed = 0, firstError = '';
  setStatus('pushing');
  for (const [id, ch] of batch) {
    if (uid !== userId) return cancelled;
    // A newer edit, restore or delete can supersede a queued upload.
    if (pending.get(id) !== ch) continue;
    try {
      const payload = buildPlayerVaultRow(uid, id, ch);
      if (!payload) throw new Error('Invalid character sheet data');
      const { error } = await upsertCharacter(supabase.from('player_characters'), payload, 'player_id,char_id');
      if (error) throw error;
      if (uid !== userId) return cancelled;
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
  if (uid !== userId) return cancelled;
  const error = failed ? `${pushed} saved, ${failed} failed: ${firstError}` : null;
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
    if (!prev[id] || prev[id].updatedAt !== ch.updatedAt) {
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
      if (!graveyard.has(id)) { graveyard.add(id); graveyardChanged = true; }
    }
  }
  if (graveyardChanged) { saveGraveyard(graveyard); recomputeHidden(); }

  snapshot = allChars;
  if (pending.size) scheduleFlush();
}

// ── Pull / merge ──────────────────────────────────────────────────────────

function mergeRowInto(next, row, { force = false } = {}) {
  // Tombstoned rows are legacy artifacts from the old propagate-deletes
  // behavior. The cloud is now a durable backup: never delete a local
  // character because of a cloud tombstone — just ignore them.
  if (row.deleted_at) return;

  const localCh  = next[row.char_id];
  const remoteTs = row.client_updated_at ? new Date(row.client_updated_at).getTime() : 0;
  const localTs  = localCh?.updatedAt || 0;
  if (force || !localCh || remoteTs > localTs) {
    const restored = mapPlayerVaultRowToLocal(row, localCh);
    if (!restored) return;
    next[row.char_id] = restored;
  }
}

// Options:
//   force           — overwrite local with cloud and drop local-only chars
//                     (make local an exact mirror of the cloud).
//   ignoreGraveyard — explicit user restore: forget all local deletions so
//                     previously-deleted characters come back and stay.
export async function pullVaultNow({ force = false, ignoreGraveyard = false } = {}) {
  if (!userId) return { added: 0, updated: 0, deleted: 0, total: 0, skipped: 0, error: 'Not signed in' };
  const uid = userId;
  setStatus('pulling');
  try {
    const { data, error } = await supabase
      .from('player_characters')
      .select('*')
      .eq('player_id', userId);
    if (error) throw error;

    if (uid !== userId) throw new Error('Account changed during restore');
    if (!Array.isArray(data)) throw new Error('No vault data received');
    const before = readRosterForUpdate();
    let graveyard = loadGraveyard();
    if (force || ignoreGraveyard) graveyard = new Set();

    // An explicit restore (force or ignoreGraveyard) also recovers rows that
    // were soft-deleted by the old propagate-deletes behavior — their sheet
    // data is still in the cloud. Background pulls keep ignoring tombstones.
    const explicit = force || ignoreGraveyard;

    const next   = { ...before };
    const cloudLiveIds = new Set();
    const newerLocal = new Set();
    const resurrect    = [];              // tombstoned ids being brought back
    let added = 0, updated = 0, deleted = 0, totalLive = 0, skipped = 0;

    for (const row of (data || [])) {
      const isTomb = !!row.deleted_at;
      if (isTomb && !explicit) continue;   // background: ignore tombstones

      cloudLiveIds.add(row.char_id);
      totalLive++;

      if (!explicit && graveyard.has(row.char_id)) { skipped++; continue; }

      const hadLocal  = !!next[row.char_id];
      const cloudTime = Date.parse(row.client_updated_at);
      if (!force && hadLocal && Number.isFinite(cloudTime) && next[row.char_id].updatedAt > cloudTime) {
        newerLocal.add(row.char_id);
      }
      const localJson = hadLocal ? JSON.stringify(next[row.char_id]) : null;
      // Merge as live, dropping the deleted flag so resurrection works.
      mergeRowInto(next, isTomb ? { ...row, deleted_at: null } : row, { force });
      const hasLocal  = !!next[row.char_id];

      if (isTomb && hasLocal) resurrect.push(row.char_id);
      if (!hadLocal && hasLocal) added++;
      else if (hadLocal && hasLocal && JSON.stringify(next[row.char_id]) !== localJson) updated++;
    }

    // Force restore: drop local-only entries so local mirrors the cloud.
    if (force) {
      for (const id of Object.keys(next)) {
        if (!cloudLiveIds.has(id)) { delete next[id]; deleted++; }
      }
    }

    applyingRemote = true;
    try { saveAll(next); } finally { applyingRemote = false; }
    // Cancel superseded writes only once the local restore has succeeded.
    for (const id of pending.keys()) {
      if (next[id] !== before[id]) pending.delete(id);
    }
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

    // A local edit made while signed out also needs to reach an existing
    // older cloud row. Do not echo equal or newer incoming versions.
    if (!force) {
      for (const [id, ch] of Object.entries(next)) {
        if (!cloudLiveIds.has(id) || newerLocal.has(id)) pending.set(id, ch);
      }
    }
    if (pending.size) scheduleFlush();

    setCloudCount(totalLive);
    recomputeHidden();
    if (!pending.size) setStatus('idle');
    return { added, updated, deleted, total: totalLive, skipped, error: null };
  } catch (e) {
    const msg = e?.message || String(e);
    console.warn('[vault] pull failed', msg);
    if (uid === userId) setStatus('error', `Pull: ${msg}`);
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
  try {
    const { data, error } = await supabase
      .from('player_characters')
      .select('*')
      .eq('player_id', userId)
      .order('client_updated_at', { ascending: false });
    if (error) throw error;
    return { rows: data || [], error: null };
  } catch (e) {
    return { rows: [], error: e?.message || String(e) };
  }
}

// Pull a single character down to the device. Clears any graveyard entry and,
// if the cloud row was tombstoned, re-pushes it live to clear the tombstone.
export async function restoreOneFromCloud(charId) {
  if (!userId) return { error: 'Not signed in' };
  try {
    const { data, error } = await supabase
      .from('player_characters')
      .select('*')
      .eq('player_id', userId)
      .eq('char_id', charId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return { error: 'Not found in cloud' };

    const next = readRosterForUpdate();
    const restored = mapPlayerVaultRowToLocal({ ...data, deleted_at: null }, next[charId]);
    if (!restored) return { error: 'Cloud record contains invalid character sheet data' };
    next[charId] = restored;
    applyingRemote = true;
    try { saveAll(next); } finally { applyingRemote = false; }
    snapshot = next;
    pending.delete(charId);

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
export async function deleteFromCloud(charId) {
  if (!userId) return { error: 'Not signed in' };
  try {
    const { error } = await supabase
      .from('player_characters')
      .delete()
      .eq('player_id', userId)
      .eq('char_id', charId);
    if (error) throw error;
    knownCloudIds.delete(charId);
    lastCloudLiveIds.delete(charId);
    pending.delete(charId);   // don't immediately re-upload it from a queued edit
    recomputeHidden();
    fetchCloudCount();
    return { error: null };
  } catch (e) {
    return { error: e?.message || String(e) };
  }
}

function applyRemoteRow(row) {
  if (!row) return;
  if (row.deleted_at) return;                 // ignore tombstones; cloud is a backup
  knownCloudIds.add(row.char_id);
  if (loadGraveyard().has(row.char_id)) return; // deleted here — don't resurrect

  const next = readRosterForUpdate();
  const before = JSON.stringify(next[row.char_id]);
  mergeRowInto(next, row);
  lastCloudLiveIds.add(row.char_id);
  if (JSON.stringify(next[row.char_id]) === before) return;

  applyingRemote = true;
  try { saveAll(next); } finally { applyingRemote = false; }
  snapshot = next;
  pending.delete(row.char_id);
  fetchCloudCount();
}

// ── Auth lifecycle ────────────────────────────────────────────────────────

function subscribeRealtime(uid) {
  if (realtimeCh) { supabase.removeChannel(realtimeCh); realtimeCh = null; }
  realtimeCh = supabase
    .channel(`vault-${uid}`)
    .on('postgres_changes',
      { event: '*', schema: 'public', table: 'player_characters', filter: `player_id=eq.${uid}` },
      (payload) => {
        if (uid !== userId || payload.eventType === 'DELETE') return;
        try { applyRemoteRow(payload.new); }
        catch (e) { setStatus('error', `Realtime: ${e?.message || String(e)}`); }
      })
    .subscribe();
}

function unsubscribeRealtime() {
  if (realtimeCh) { supabase.removeChannel(realtimeCh); realtimeCh = null; }
}

async function onSignedIn(uid) {
  if (userId === uid) return;
  if (userId) onSignedOut();
  userId = uid;
  snapshot = loadAll();
  subscribeRealtime(uid);
  await pullVaultNow();
}

function onSignedOut() {
  userId = null;
  unsubscribeRealtime();
  setCloudCount(null);
  setHiddenCount(0);
  knownCloudIds.clear();
  lastCloudLiveIds = new Set();
  pending.clear();
  clearTimeout(pushTimer);
  setStatus('unauth');
}

export async function startVaultAutoSync() {
  if (started) return;
  if (!isConfigured()) { setStatus('offline'); return; }
  started = true;

  subscribe(onLocalChange);
  snapshot = loadAll();

  // Return immediately from the Auth callback so requests can acquire
  // the session lock. Ignore work superseded by a later account change.
  let generation = 0;
  supabase.auth.onAuthStateChange((evt, session) => {
    if (evt === 'SIGNED_IN' && session?.user) {
      const ticket = ++generation;
      setTimeout(() => { if (ticket === generation) onSignedIn(session.user.id); }, 0);
    } else if (evt === 'SIGNED_OUT') {
      generation++;
      onSignedOut();
    }
  });

  const { data } = await supabase.auth.getUser();
  if (generation) return;
  if (data?.user) await onSignedIn(data.user.id);
  else            setStatus('unauth');
}
