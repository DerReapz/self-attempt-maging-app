import { useCallback, useMemo, useState } from 'react';
import { People } from '../cabal/People.jsx';
import { getLinks } from '../lib/dmSync.js';
import { READS, usePeopleNotes } from '../lib/peopleNotes.js';
import { isConfigured } from '../lib/supabase.js';

// Adds what others in the character's chronicle wrote to the Cabal chart on the sheet.
// It asks only while a chart is on the screen.
export default function PeopleNotes({ charId, children }) {
  const [charts, setCharts] = useState(0);
  const sessions = charId && isConfigured() ? Object.entries(getLinks()).filter(([, id]) => id === charId).map(([id]) => id).sort() : [];
  const others = usePeopleNotes(sessions, charts > 0);
  const watch = useCallback(() => { setCharts(n => n + 1); return () => setCharts(n => n - 1); }, []);
  const linked = sessions.length > 0;
  const people = useMemo(() => ({ id: charId, others, watch, hint: linked ? READS : 'Kept on this character’s sheet.' }), [charId, others, watch, linked]);
  return <People.Provider value={people}>{children}</People.Provider>;
}
