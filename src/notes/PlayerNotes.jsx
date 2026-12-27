import { useState } from 'react';
import Notes from './Notes.jsx';

const CHARACTERS = 'folder:characters';
const UPDATE = 'Notes need database update 035. Until then they stay on this device.';
const WORDS = { placeholder: 'Who you met, what happened, what you suspect…', saved: 'Saved', noNotes: UPDATE, noFolders: UPDATE };

// The pages that every player has from the start.
const pages = (characters) => [
  { subject: '', kind: 'note', title: 'General notes', parent: null, position: -2 },
  { subject: CHARACTERS, kind: 'folder', title: 'Characters', parent: null, position: -1 },
  ...characters.map(([id, title], position) => ({ subject: id, kind: 'note', title, parent: CHARACTERS, position })),
];

// What is in the open notebook. `charId` is the character whose sheet is on the screen.
export default function PlayerNotes({ book, email, characters, charId, open, cursor, wide, tools }) {
  // On a sheet, its character's page comes first. Otherwise the notebook opens where it was left.
  const [start, setStart] = useState({ sheet: null, times: 0 });
  if (open && charId && start.sheet !== charId) setStart({ sheet: charId, times: start.times + (book.place().current !== charId) });
  else if (!charId && start.sheet) setStart({ ...start, sheet: null });
  return <Notes key={start.times} book={book} email={email} words={WORDS} wide={wide} always={pages(characters)} first={charId ?? undefined} cursor={cursor} fold tools={tools}
    former={{ title: 'Unknown character', parent: CHARACTERS, position: characters.length }} />;
}
