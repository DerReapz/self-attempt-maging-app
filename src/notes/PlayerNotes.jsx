import { useEffect, useState } from 'react';
import { listMySessions } from '../lib/dmSync.js';
import { supabase } from '../lib/supabase.js';
import Notes from './Notes.jsx';
import { CHARACTERS } from './usePlayerNotebook.js';

const UPDATE = 'Notes need database update 035. Until then they stay on this device.';
const WORDS = { placeholder: 'Who you met, what happened, what you suspect…', saved: 'Saved', noNotes: UPDATE, noFolders: UPDATE };

// The pages that every player has from the start.
const pages = (characters) => [
  { subject: '', kind: 'note', title: 'General notes', parent: null, position: -2 },
  { subject: CHARACTERS, kind: 'folder', title: 'Characters', parent: null, position: -1 },
  ...characters.map(([id, title], position) => ({ subject: id, kind: 'note', title, parent: CHARACTERS, position })),
];

// What is in the open notebook. `charId` is the character whose sheet is on the screen.
export default function PlayerNotes({ book, uid, email, characters, charId, open, cursor, wide, tools }) {
  // On a sheet, its character's page comes first. Otherwise the notebook opens where it was left.
  const [start, setStart] = useState({ sheet: null, times: 0 });
  if (open && charId && start.sheet !== charId) setStart({ sheet: charId, times: start.times + (book.place().current !== charId) });
  else if (!charId && start.sheet) setStart({ ...start, sheet: null });

  const [chronicles, setChronicles] = useState([]), { error, missing } = book.state(), online = !error;
  // The chronicles with a character of this player. Mage DM lists the shared notes next to it.
  const [present, setPresent] = useState(null);
  useEffect(() => {
    if (!open || !online) return;
    listMySessions().then((all) => setChronicles(all.filter((c) => c.dm_id !== uid)), () => {});
    supabase.from('characters').select('session_id').eq('player_id', uid).then(({ data }) => { if (data) setPresent(data.map((c) => c.session_id)); });
  }, [open, online]);

  return <Notes key={start.times} book={book} email={email} words={WORDS} wide={wide} always={pages(characters)} first={charId ?? undefined} closed={!open} cursor={cursor} fold tools={tools}
    former={{ title: 'Unknown character', parent: CHARACTERS, position: characters.length }}
    mark={(row) => book.shared(row.subject) && <Eye />}
    readers={(row) => row.kind === 'note' && !missing && <Readers book={book} subject={row.subject} chronicles={chronicles} present={present} />} />;
}

const Eye = () => <svg className="notebook-eye" viewBox="0 0 24 24" role="img" aria-label="Shared with the DM"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>;

// The player decides who can read a note. It shows what the server has confirmed.
function Readers({ book, subject, chronicles, present }) {
  const [asked, ask] = useState(null), [error, setError] = useState('');
  const now = book.shared(subject), known = now !== undefined || asked !== null, value = asked ?? now ?? '';
  async function share(session) {
    ask(session);
    setError('');
    // Without an answer, the notebook itself asks again who can read it.
    try { await book.share(subject, session || null); }
    catch (e) { if (e.code) setError(e.code === 'P0001' ? 'You are no longer in that chronicle.' : 'That could not be changed. Try again later.'); }
    ask(null);
  }
  return <>
    <label className="notebook-readers">Who can read it <select value={value} disabled={!known || asked !== null} onChange={(e) => void share(e.target.value)}>
      <option value="">{known ? 'Only you' : 'Checking…'}</option>
      {chronicles.map((c) => <option key={c.id} value={c.id}>You and the DM of {c.name}</option>)}
      {value && !chronicles.some((c) => c.id === value) && <option value={value}>You and your DM</option>}
    </select></label>
    {error && <p role="alert">{error}</p>}
    {now && present && !present.includes(now) && <p className="notebook-unseen">Your DM can't find it yet. First push a character to this chronicle in Settings.</p>}
  </>;
}
