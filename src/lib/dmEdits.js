// Changes made by the DM: to the chart in cabal_edits (migration 022), and to health and
// other tracks in sheet_edits (migration 032). They wait there until a phone of the player
// takes them in as an ordinary edit, so only the player's app ever writes the sheet and
// the player's own changes are kept.
import { useEffect } from 'react';
import { applyPatch, diffChart, sameChart } from '../cabal/cabal.js';
import { adoptNotes, sameNotes } from '../cabal/notes.js';
import { validateEditionSheet } from '../editions/registry.js';
import { applyChange, describeChange, diffValues, joinChanges, readTracks } from '../tracks/tracks.js';
import { currentScope } from '../utils/accountScope.js';
import { saveCharacterEdits } from '../utils/rosterEdits.js';
import { normalizeCharacterRecord, readRosterForUpdate } from '../utils/storage.js';
import { getLinks } from './dmSync.js';
import { lootMissing, watchLoot } from './loot.js';
import { supabase } from './supabase.js';

const withChart = (sheet, cabal) => ({ ...sheet, page4: { ...sheet.page4, cabal } });

// What each table does to a character: the new sheet, the same one if there is nothing to
// do, or null to leave the changes waiting.
const tables = {
  cabal_edits: ({ sheet }, patches) => {
    const before = sheet.page4?.cabal, after = patches.reduce(applyPatch, before);
    return sameChart(before, after) ? sheet : withChart(sheet, after);
  },
  sheet_edits: ({ sheet, editionId, id }, patches) => {
    // A sheet that needs review is not made worse. The DM still sees the change as waiting.
    if (!validateEditionSheet(editionId, sheet).valid) return null;
    const patch = patches.filter(p => p && typeof p === 'object').reduce(joinChanges, {});
    const after = applyChange(editionId, sheet, patch);
    if (JSON.stringify(after) === JSON.stringify(sheet) || !validateEditionSheet(editionId, after).valid) return sheet;
    for (const listener of listeners) listener({ id, name: sheet.identity?.name || '', text: describeChange(editionId, after, patch) });
    return after;
  },
};

// Tells the player what the DM changed on their sheet.
const listeners = new Set();
export function subscribeDmChanges(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Returns the ids of the changes that are now on this phone.
export function takeEdits(rows, links = getLinks(), table = 'cabal_edits') {
  const done = [], groups = new Map();
  for (const row of rows) {
    // Only the phone that shares this character can also show the DM the result.
    if (links[row.session_id] !== row.source_id) continue;
    groups.set(row.source_id, [...groups.get(row.source_id) || [], row]);
  }
  for (const [id, edits] of groups) {
    const original = readRosterForUpdate()[id];
    const record = normalizeCharacterRecord(original, id);
    if (!record?.sheet) continue;
    const after = tables[table](record, edits.map(edit => edit.patch));
    if (!after) continue;
    if (after !== record.sheet) saveCharacterEdits(id, original, after);
    done.push(...edits.map(edit => edit.id));
  }
  return done;
}

// When two saved records differ only by what a DM can change, or by what the player wrote
// about people on the relationship map, returns a function that
// brings that difference into a sheet with unsaved edits. Otherwise null.
export function adoptEdits(before, after) {
  if (!before?.sheet || !after?.sheet || before.editionId !== after.editionId || before.schemaVersion !== after.schemaVersion) return null;
  const old = before.sheet.page4?.cabal, now = after.sheet.page4?.cabal, id = before.editionId;
  const chart = sameChart(old, now) && sameNotes(old, now) ? null : diffChart(old || {}, now);
  let tracks;
  try { tracks = diffValues(readTracks(id, before.sheet), readTracks(id, after.sheet)); } catch { tracks = {}; }
  if (!chart && !Object.keys(tracks).length) return null;
  const adopt = (sheet, whole = adoptNotes(applyPatch(sheet.page4?.cabal, chart), old, now)) =>
    applyChange(id, chart ? withChart(sheet, whole) : sheet, tracks);
  // The chart is compared as it was saved, because applying a change may put it in another order.
  if (!sameSheet(adopt(before.sheet, now), after.sheet)) return null;
  return sheet => adopt(sheet);
}
// Whatever the order of the keys, which a round trip through the database changes.
const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
const sameSheet = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

export async function receiveEdits(client, uid, table = 'cabal_edits') {
  const owner = currentScope();
  const { data, error } = await client.from(table).select('id,session_id,source_id,patch')
    .eq('player_id', uid).order('id').limit(500);
  if (error) return lootMissing(error) ? 300000 : 15000;
  if (owner !== currentScope() || owner.uid !== uid || !data.length) return 15000;
  const done = takeEdits(data, undefined, table);
  // If this fails the same changes are taken in again, which changes nothing.
  if (done.length) await client.from(table).delete().in('id', done);
  return data.length === 500 ? 0 : 15000;
}

export function useDmEdits(uid) {
  useEffect(() => {
    if (!uid) return;
    const watches = Object.keys(tables).map(table => watchLoot(supabase, table.replace('_', '-'),
      { table, event: 'INSERT', filter: 'player_id=eq.' + uid }, () => receiveEdits(supabase, uid, table)));
    return () => watches.forEach(watch => watch.stop());
  }, [uid]);
}
