import { useEffect, useReducer, useRef, useState } from 'react';
import { characterCard } from '../editions/characterCard.js';
import { subscribeSessions } from '../lib/dmSync.js';
import { createNotebook } from '../lib/notebook.js';
import { openCopies, playerNotes } from '../lib/playerNotes.js';
import { supabase } from '../lib/supabase.js';
import { currentScope } from '../utils/accountScope.js';
import { loadAll, normalizeCharacterRecord, subscribe } from '../utils/storage.js';

export const CHARACTERS = 'folder:characters';

// [id, name] of the characters on this device, oldest first.
const named = (roster) => Object.entries(roster).map(([id, record]) => normalizeCharacterRecord(record, id)).filter(Boolean)
  .sort((a, b) => a.createdAt - b.createdAt).map((record) => [record.id, characterCard(record).name]);

// The notebook of the account in `scope`. It stays in sync for as long as the app is open, also
// while its window is closed, so that text written without a connection goes online, and every
// note can be read without one. `book` is null until the copies on this device are open.
export function usePlayerNotebook(scope) {
  const [, redraw] = useReducer((n) => n + 1, 0);
  const [book, setBook] = useState(null);
  const [email, setEmail] = useState('');
  const [characters, setCharacters] = useState(() => named(loadAll()));
  const mine = () => currentScope() === scope;

  useEffect(() => {
    if (!scope.uid) return;
    let made, stopped = false;
    openCopies(scope.uid).then((copies) => {
      if (stopped) return;
      made = createNotebook(supabase, playerNotes(scope.uid), redraw, { copies, mine });
      setBook(made);
    });
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email || ''), () => {});
    // Send what is left before the app goes to the background, and look again on return. When the
    // player leaves a chronicle, its DM can no longer read any note.
    const sync = () => void made?.sync();
    const joined = subscribeSessions(sync);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('online', sync);
    return () => { stopped = true; joined(); document.removeEventListener('visibilitychange', sync); window.removeEventListener('online', sync); made?.stop(); };
  }, []);

  useEffect(() => subscribe((roster) => {
    if (!mine()) return;
    const next = named(roster);
    // Typing on a sheet saves it all the time, but changes a name only now and then.
    setCharacters((before) => (JSON.stringify(before) === JSON.stringify(next) ? before : next));
  }), []);

  // A page has its character's name for a title. When the character is deleted, the page keeps it.
  const last = useRef(characters);
  useEffect(() => {
    const before = last.current, here = new Set(characters.map(([id]) => id));
    last.current = characters;
    if (!book) return;
    const rows = new Map(book.rows().map((row) => [row.subject, row])), written = new Set(book.written());
    const kept = before.flatMap(([id, name], position) => (here.has(id) || !written.has(id) || rows.get(id)?.title ? []
      : [[id, { ...!rows.has(id) && { kind: 'note', parent: CHARACTERS, position }, title: name.slice(0, 200) }]]));
    if (kept.length) book.change(Object.fromEntries(kept));
  }, [characters]);
  return { book, uid: scope.uid, email, characters };
}
