// What is written about the people on the charts. This player's own words are on the sheet
// (src/cabal/notes.js). Others' come from people_notes in migration 038, which leaves out
// everything that the DM does not show.
import { useCallback, useEffect, useRef, useState } from 'react';
import { changeNotes, listNotes, nameKey } from '../cabal/notes.js';
import { emptyChart } from '../cabal/cabal.js';
import { validateEditionSheet } from '../editions/registry.js';
import { saveCharacterEdits } from '../utils/rosterEdits.js';
import { normalizeCharacterRecord, readRosterForUpdate } from '../utils/storage.js';
import { lootMissing } from './loot.js';
import { supabase } from './supabase.js';

export const READS = 'Your DM reads what you write here and chooses what other players see.';

const withNotes = (sheet, name, fn) => ({ ...sheet, page4: { ...sheet.page4, cabal: changeNotes({ ...emptyChart, ...sheet.page4?.cabal }, name, fn) } });

// null when this character's sheet has no place for them.
export function listOwn(charId) {
  const record = charId && normalizeCharacterRecord(readRosterForUpdate()[charId], charId);
  if (!record?.sheet) return null;
  const { editionId, sheet } = record;
  const trial = withNotes(sheet, 'Trial', () => ({ bio: 'Trial', log: [] }));
  return validateEditionSheet(editionId, trial).valid || !validateEditionSheet(editionId, sheet).valid ? listNotes(sheet.page4?.cabal) : null;
}

export function writeNotes(charId, name, fn) {
  const original = readRosterForUpdate()[charId], record = normalizeCharacterRecord(original, charId);
  if (!record?.sheet) throw new Error('This character is no longer on this device.');
  saveCharacterEdits(charId, original, withNotes(record.sheet, name, fn));
}

// Returns a function that lists what others wrote about someone.
export function usePeopleNotes(sessions, active = true) {
  const [notes, setNotes] = useState([]);
  const last = useRef('[]'), key = JSON.stringify(sessions);
  useEffect(() => {
    if (!active || key === '[]') return undefined;
    let stopped = false, timer;
    const load = async () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const results = await Promise.all(JSON.parse(key).map(id => supabase.rpc('people_notes', { p_session: id })));
      if (stopped) return;
      // Without a connection, what was read before stays.
      if (results.every(r => !r.error)) {
        const next = results.flatMap(r => (Array.isArray(r.data) ? r.data : [])), text = JSON.stringify(next);
        if (text !== last.current) { last.current = text; setNotes(next); }
      }
      clearTimeout(timer);
      timer = setTimeout(load, results.some(r => lootMissing(r.error)) ? 300000 : 15000);
    };
    void load();
    window.addEventListener('online', load);
    document.addEventListener('visibilitychange', load);
    return () => {
      stopped = true; clearTimeout(timer);
      window.removeEventListener('online', load);
      document.removeEventListener('visibilitychange', load);
    };
  }, [key, active]);
  return useCallback(name => notes.filter(n => nameKey(n.person) === nameKey(name)), [notes]);
}
