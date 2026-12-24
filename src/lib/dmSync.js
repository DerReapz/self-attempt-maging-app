import { accountKey, currentScope, checkScope } from '../utils/accountScope.js';
import { publishEdit, publishConfirmed } from './sessionWrites.js';
// DM sync — opt-in cloud push of character sheets to a Supabase backend.
//
// Storage layout (all in localStorage):
//   mage_session_links : { [session_id]: localCharId }
// One linked character per session; a player can be in many sessions.
//
// Hook into the existing save path via storage.subscribe().

import { supabase, isConfigured } from './supabase.js';
import { loadAll, subscribe } from '../utils/storage.js';
import { buildSessionCharacterRow } from './characterSyncPayloads.js';

const LINKS_KEY = 'mage_session_links';

export function getLinks() {
  try { return JSON.parse(localStorage.getItem(accountKey(LINKS_KEY)) || '{}'); }
  catch { return {}; }
}

function saveLinks(links) {
  localStorage.setItem(accountKey(LINKS_KEY), JSON.stringify(links));
}

export function getLink(sessionId) {
  return getLinks()[sessionId] || null;
}

export function setLink(sessionId, localCharId) {
  const next = { ...getLinks(), [sessionId]: localCharId };
  saveLinks(next);
}

export function clearLink(sessionId) {
  const next = { ...getLinks() };
  delete next[sessionId];
  saveLinks(next);
}

// ── Auth helpers ───────────────────────────────────────────────────────────

export async function getUser() {
  if (!isConfigured()) return null;
  const { data } = await supabase.auth.getUser();
  return data?.user || null;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

// ── Session management ────────────────────────────────────────────────────

export async function listMySessions() {
  if (!isConfigured()) return [];
  // RLS combines sessions where the user is DM with sessions where they are a member.
  const { data, error } = await supabase
    .from('game_sessions')
    .select('id, name, invite_code, dm_id, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

// The Chronicle and Map tabs stay mounted, so they need to hear when the
// player joins or leaves a chronicle in Settings.
const sessionListeners = new Set();
export function subscribeSessions(listener) {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}
function notifySessions() {
  for (const listener of sessionListeners) listener();
}

// Join by invite code. Calls a SECURITY DEFINER RPC so the player can look up
// the session by code without needing to SELECT it first (RLS blocks that
// pre-membership). The RPC inserts the membership and returns the session.
export async function joinSession(code) {
  const normalized = (code || '').trim().toUpperCase();
  if (!normalized) throw new Error('Enter an invite code');
  const { data, error } = await supabase.rpc('join_session_by_code', { p_code: normalized });
  if (error) throw error;
  if (!data) throw new Error('Invite code not found');
  notifySessions();
  return data;
}

export async function leaveSession(sessionId) {
  const owner = currentScope();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  // Stop sharing first. A sync still under way would find the shared copy gone
  // and create it again after the player had left.
  const localId = getLink(sessionId);
  clearLink(sessionId);
  try {
    await sending.get(sessionId);
    await removeFromSession(sessionId, user.id);
  } catch (error) {
    if (localId && owner === currentScope() && !getLink(sessionId)) setLink(sessionId, localId);
    throw error;
  }
  checkScope(owner);
  notifySessions();
}

// Removes the shared DM-visible copy, then the membership. The player's local
// character and private vault backup remain untouched.
async function removeFromSession(sessionId, playerId) {
  const { error: characterError } = await supabase
    .from('characters')
    .delete()
    .eq('session_id', sessionId)
    .eq('player_id', playerId);
  if (characterError) throw characterError;

  const { error: membershipError } = await supabase
    .from('session_members')
    .delete()
    .eq('session_id', sessionId)
    .eq('player_id', playerId);
  if (membershipError) throw membershipError;
}

async function isMember(sessionId, playerId) {
  const { data, error } = await supabase
    .from('session_members')
    .select('player_id')
    .eq('session_id', sessionId)
    .eq('player_id', playerId)
    .maybeSingle();
  if (error) throw error;
  return !!data;
}

// ── Pushing a character ───────────────────────────────────────────────────

async function pushOne(sessionId, ch, localId) {
  const owner = currentScope();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  checkScope(owner);
  if (owner.uid !== user.id) throw new Error('Account changed before sharing.');
  const payload = buildSessionCharacterRow(sessionId, user.id, ch, localId);
  if (!payload) throw new Error('Character has no valid sheet data');
  if (!await isMember(sessionId, user.id)) throw new Error('You are no longer in this chronicle.');
  const current = () => owner === currentScope() && getLink(sessionId) === localId &&
    JSON.stringify(loadAll()[localId]) === JSON.stringify(ch);
  const sent = await publishConfirmed(supabase, payload, current, row => {
    const target = row ? (row.name || 'Unnamed Mage') + ' (' + (row.edition_id || 'unconfirmed') + ')' : null;
    return window.confirm(target
      ? 'Replace ' + target + ' with ' + payload.name + ' (' + payload.edition_id + ')? This replaces the shared sheet, including changes from other devices.'
      : 'Share ' + payload.name + ' with this chronicle?');
  });
  checkScope(owner);
  if (sent) shared.delete(sessionId);
  if (sent && current()) reportSyncIssue('');
}

export async function pushBoundCharacter(sessionId) {
  const localId = getLink(sessionId);
  if (!localId) throw new Error('No character bound to this session');
  const ch = loadAll()[localId];
  if (!ch) throw new Error('Bound character no longer exists');
  await pushOne(sessionId, ch, localId);
}

// ── Shared story log ──────────────────────────────────────────────────────
// One row per session in public.story_log; DM + every member can read/write.
// Last-write-wins; clients subscribe to postgres_changes for live updates.

export async function fetchStoryLog(sessionId) {
  if (!isConfigured()) return null;
  const { data, error } = await supabase
    .from('story_log')
    .select('content, updated_at, updated_by')
    .eq('session_id', sessionId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveStoryLog(sessionId, content) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const { error } = await supabase
    .from('story_log')
    .upsert(
      { session_id: sessionId, content, updated_by: user.id, updated_at: new Date().toISOString() },
      { onConflict: 'session_id' },
    );
  if (error) throw error;
}

export function subscribeStoryLog(sessionId, onChange) {
  if (!isConfigured()) return () => {};
  const ch = supabase
    .channel(`story-log-${sessionId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'story_log', filter: `session_id=eq.${sessionId}` },
      (payload) => onChange(payload.new || payload.old || null),
    )
    .subscribe();
  return () => { supabase.removeChannel(ch); };
}

// ── Chronicle chapters (story_pages) ──────────────────────────────────────
// Multiple named pages per session. Editing different chapters never
// collides; each row syncs independently via realtime.

// Trash listing: soft-deleted chapters for this session, newest deletion first.
export async function fetchDeletedStoryPages(sessionId) {
  if (!isConfigured()) return [];
  const { data, error } = await supabase
    .from('story_pages')
    .select('id, title, content, position, created_by, deleted_at, deleted_by, updated_at, profiles:deleted_by(handle)')
    .eq('session_id', sessionId)
    .not('deleted_at', 'is', null)
    .order('deleted_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createStoryPage(sessionId, title, position = 0) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const { data, error } = await supabase
    .from('story_pages')
    .insert({
      session_id: sessionId,
      title: title || 'New Chapter',
      content: '',
      position,
      created_by: user.id,
      updated_by: user.id,
    })
    .select('id, title, content, position, created_by, created_at, updated_at')
    .single();
  if (error) throw error;
  return data;
}

export async function updateStoryPageTitle(pageId, title) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const { error } = await supabase
    .from('story_pages')
    .update({ title, updated_by: user.id })
    .eq('id', pageId);
  if (error) throw error;
}

// Soft-delete: moves the chapter to Trash. Recoverable via restoreStoryPage.
export async function deleteStoryPage(pageId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const { error } = await supabase
    .from('story_pages')
    .update({ deleted_at: new Date().toISOString(), deleted_by: user.id })
    .eq('id', pageId);
  if (error) throw error;
}

// Bring a soft-deleted chapter back into the active list.
export async function restoreStoryPage(pageId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const { error } = await supabase
    .from('story_pages')
    .update({ deleted_at: null, deleted_by: null, updated_by: user.id })
    .eq('id', pageId);
  if (error) throw error;
}

// Permanent purge from Trash. Gated to the DM by RLS.
export async function purgeStoryPage(pageId) {
  const { error } = await supabase.from('story_pages').delete().eq('id', pageId);
  if (error) throw error;
}

export function subscribeStoryPages(sessionId, onChange) {
  if (!isConfigured()) return () => {};
  const ch = supabase
    .channel(`story-pages-${sessionId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'story_pages', filter: `session_id=eq.${sessionId}` },
      (payload) => onChange(payload),
    )
    .subscribe();
  return () => { supabase.removeChannel(ch); };
}

// ── Auto-sync on save ─────────────────────────────────────────────────────

// Only editor saves include an edit descriptor. Vault pulls, imports,
// creation, deletion and unrelated saves cannot publish a linked sheet.
const jobs = new Map();
const shared = new Map(); // sessionId -> the last copy the DM has, while newer edits wait
const sending = new Map(); // sessionId -> promise of the sync under way
let activeUser = null;
let started = false;
let issue = '';
const issueListeners = new Set();

export function subscribeSyncIssue(listener) {
  issueListeners.add(listener);
  listener(issue);
  return () => issueListeners.delete(listener);
}
function reportSyncIssue(message) {
  issue = message;
  for (const listener of issueListeners) listener(message);
}

function scheduleSync(chars, edit) {
  if (!activeUser || !edit?.previous || !chars[edit.id]) return;
  const uid = activeUser;
  const owner = currentScope();
  if (owner.uid !== uid) return;
  for (const [sessionId, id] of Object.entries(getLinks())) {
    if (id !== edit.id) continue;
    const pending = jobs.get(sessionId);
    clearTimeout(pending?.timer);
    // An edit can replace one that is still on its way, so compare with what was really sent.
    if (shared.get(sessionId)?.id !== id) shared.set(sessionId, { id, record: edit.previous });
    const record = chars[id];
    const current = () => owner === currentScope() && activeUser === uid && getLink(sessionId) === id &&
      JSON.stringify(loadAll()[id]) === JSON.stringify(record);
    const publish = async () => {
      try {
        if (!current() || (await getUser())?.id !== uid) return;
        const payload = buildSessionCharacterRow(sessionId, uid, record, id);
        if (!payload) throw new Error('Invalid character data');
        if (!await isMember(sessionId, uid)) {
          // The player left on another device. Stop sharing from this one too.
          if (current()) { clearLink(sessionId); notifySessions(); }
          return;
        }
        const base = shared.get(sessionId);
        if (!await publishEdit(supabase, payload, base?.id === id ? base.record : edit.previous, current)) return;
        if (jobs.has(sessionId)) shared.set(sessionId, { id, record });
        else shared.delete(sessionId);
      } catch {
        shared.delete(sessionId);
        if (current()) reportSyncIssue('DM sync paused. Check the shared character with your DM before using Push Now in Settings.');
      }
    };
    const timer = setTimeout(() => {
      jobs.delete(sessionId);
      const work = (sending.get(sessionId) || Promise.resolve()).then(publish).finally(() => { if (sending.get(sessionId) === work) sending.delete(sessionId); });
      sending.set(sessionId, work);
    }, 800);
    jobs.set(sessionId, { timer });
  }
}

export function startAutoSync() {
  if (started || !isConfigured()) return;
  started = true;
  subscribe(scheduleSync);
  supabase.auth.onAuthStateChange((_event, session) => {
    const uid = session?.user?.id || null;
    if (uid === activeUser) return;
    for (const job of jobs.values()) clearTimeout(job.timer);
    jobs.clear();
    shared.clear();
    activeUser = uid;
    reportSyncIssue('');
  });
}
