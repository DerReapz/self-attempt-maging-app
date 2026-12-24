// Chart changes made by the DM. They wait in the cabal_edits table until a phone of
// the player takes them in as an ordinary edit, so only the player's app ever writes
// the sheet and the player's own changes are kept. See migration 022.
import { useEffect } from 'react';
import { applyPatch, diffChart, sameChart } from '../cabal/cabal.js';
import { currentScope } from '../utils/accountScope.js';
import { saveCharacterEdits } from '../utils/rosterEdits.js';
import { normalizeCharacterRecord, readRosterForUpdate } from '../utils/storage.js';
import { getLinks } from './dmSync.js';
import { lootMissing, watchLoot } from './loot.js';
import { supabase } from './supabase.js';

const withChart = (sheet, cabal) => ({ ...sheet, page4: { ...sheet.page4, cabal } });

// Returns the ids of the changes that are now on this phone.
export function takeEdits(rows, links = getLinks()) {
  const done = [], groups = new Map();
  for (const row of rows) {
    // Only the phone that shares this character can also show the DM the result.
    if (links[row.session_id] !== row.source_id) continue;
    groups.set(row.source_id, [...groups.get(row.source_id) || [], row]);
  }
  for (const [id, edits] of groups) {
    const original = readRosterForUpdate()[id];
    const sheet = normalizeCharacterRecord(original, id)?.sheet;
    if (!sheet) continue;
    const before = sheet.page4?.cabal;
    const after = edits.reduce((chart, edit) => applyPatch(chart, edit.patch), before);
    if (!sameChart(before, after)) saveCharacterEdits(id, original, withChart(sheet, after));
    done.push(...edits.map(edit => edit.id));
  }
  return done;
}

// When only the chart differs between two saved records, returns a function that
// brings that difference into a sheet with unsaved edits. Otherwise null.
export function adoptChart(before, after) {
  if (!before?.sheet || !after?.sheet || before.editionId !== after.editionId || before.schemaVersion !== after.schemaVersion) return null;
  const old = before.sheet.page4?.cabal, now = after.sheet.page4?.cabal;
  if (sameChart(old, now)) return null;
  if (JSON.stringify(withChart(before.sheet, null)) !== JSON.stringify(withChart(after.sheet, null))) return null;
  const patch = diffChart(old || {}, now);
  return sheet => withChart(sheet, applyPatch(sheet.page4?.cabal, patch));
}

export async function receiveEdits(client, uid) {
  const owner = currentScope();
  const { data, error } = await client.from('cabal_edits').select('id,session_id,source_id,patch')
    .eq('player_id', uid).order('id').limit(500);
  if (error) return lootMissing(error) ? 300000 : 15000;
  if (owner !== currentScope() || owner.uid !== uid || !data.length) return 15000;
  const done = takeEdits(data);
  // If this fails the same changes are taken in again, which changes nothing.
  if (done.length) await client.from('cabal_edits').delete().in('id', done);
  return data.length === 500 ? 0 : 15000;
}

export function useCabalEdits(uid) {
  useEffect(() => {
    if (!uid) return;
    const watch = watchLoot(supabase, 'cabal-edits', { table: 'cabal_edits', event: 'INSERT', filter: 'player_id=eq.' + uid },
      () => receiveEdits(supabase, uid));
    return watch.stop;
  }, [uid]);
}
