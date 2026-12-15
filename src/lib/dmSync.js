// DM sync — opt-in cloud push of character sheets to a Supabase backend.
//
// Storage layout (all in localStorage):
//   mage_session_links : { [session_id]: localCharId }
// One linked character per session; a player can be in many sessions.
//
// Hook into the existing save path via storage.subscribe().

import { supabase, ensureProfile, isConfigured } from './supabase.js';
import { loadAll, subscribe } from '../utils/storage.js';
import { upsertCharacter, buildSessionCharacterRow } from './characterSyncPayloads.js';

const LINKS_KEY = 'mage_session_links';

export function getLinks() {
  try { return JSON.parse(localStorage.getItem(LINKS_KEY) || '{}'); }
  catch { return {}; }
}

function saveLinks(links) {
  localStorage.setItem(LINKS_KEY, JSON.stringify(links));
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

export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  await ensureProfile();
}

export async function signUp(email, password, handle) {
  const { error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  const { data: { session } } = await supabase.auth.getSession();
  if (session) await ensureProfile(handle);
}

export async function signOut() {
  await supabase.auth.signOut();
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

// Join by invite code. Calls a SECURITY DEFINER RPC so the player can look up
// the session by code without needing to SELECT it first (RLS blocks that
// pre-membership). The RPC inserts the membership and returns the session.
export async function joinSession(code) {
  const normalized = (code || '').trim().toUpperCase();
  if (!normalized) throw new Error('Enter an invite code');
  const { data, error } = await supabase.rpc('join_session_by_code', { p_code: normalized });
  if (error) throw error;
  if (!data) throw new Error('Invite code not found');
  return data;
}

export async function leaveSession(sessionId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  // Remove the shared DM-visible copy before leaving the session. The
  // player's local character and private vault backup remain untouched.
  const { error: characterError } = await supabase
    .from('characters')
    .delete()
    .eq('session_id', sessionId)
    .eq('player_id', user.id);
  if (characterError) throw characterError;

  const { error: membershipError } = await supabase
    .from('session_members')
    .delete()
    .eq('session_id', sessionId)
    .eq('player_id', user.id);
  if (membershipError) throw membershipError;
  clearLink(sessionId);
}

// ── Pushing a character ───────────────────────────────────────────────────

async function pushOne(sessionId, ch, localId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const payload = buildSessionCharacterRow(sessionId, user.id, ch, localId);
  if (!payload) throw new Error('Character has no valid sheet data');
  const { error } = await upsertCharacter(supabase.from('characters'), payload, 'session_id,player_id');
  if (error) throw error;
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

export async function fetchStoryPages(sessionId) {
  if (!isConfigured()) return [];
  const { data, error } = await supabase
    .from('story_pages')
    .select('id, title, content, position, created_by, created_at, updated_at, deleted_at')
    .eq('session_id', sessionId)
    .is('deleted_at', null)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data || [];
}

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

export async function updateStoryPageContent(pageId, content) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const { error } = await supabase
    .from('story_pages')
    .update({ content, updated_by: user.id })
    .eq('id', pageId);
  if (error) throw error;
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

let debounceTimer = null;
let pendingChars  = null;

function scheduleSync(allChars) {
  pendingChars = allChars;
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(async () => {
    const chars = pendingChars;
    pendingChars = null;
    debounceTimer = null;
    if (!isConfigured()) return;
    const user = await getUser().catch(() => null);
    if (!user) return;
    const links = getLinks();
    const tasks = Object.entries(links)
      .filter(([, localId]) => chars[localId])
      .map(([sessionId, localId]) => pushOne(sessionId, chars[localId], localId).catch((e) => {
        // eslint-disable-next-line no-console
        console.warn('[dmSync] push failed', sessionId, e.message);
      }));
    await Promise.all(tasks);
  }, 800);
}

let started = false;
export function startAutoSync() {
  if (started) return;
  started = true;
  subscribe(scheduleSync);
}
