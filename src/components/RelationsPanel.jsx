import { useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { supabase } from '../lib/supabase.js';
import { lootMissing } from '../lib/loot.js';
import { chartColours } from '../cabal/cabal.js';
import { joinCharts } from '../cabal/massChart.js';
import MassChart from '../cabal/MassChart.jsx';
import { getLink } from '../lib/dmSync.js';
import { READS, listOwn, usePeopleNotes, writeNotes } from '../lib/peopleNotes.js';
import { nameKey } from '../cabal/notes.js';
import { subscribe } from '../utils/storage.js';

// The parts of the chronicle's relationship map that the DM lets players see. The
// server leaves out the rest, so nothing hidden reaches this phone.
export default function RelationsPanel({ sessionId }) {
  const G = useTheme();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const last = useRef('');
  const others = usePeopleNotes([sessionId]);
  const charId = getLink(sessionId);
  // What this player writes goes onto the sheet of the character that they play here.
  const [own, setOwn] = useState(() => listOwn(charId));
  useEffect(() => { setOwn(listOwn(charId)); return subscribe(() => setOwn(listOwn(charId))); }, [charId]);
  const people = { id: sessionId, names: (own || []).map(n => n.name), about: name => ({
    own: own && (own.find(n => nameKey(n.name) === nameKey(name)) || { bio: '', log: [] }), others: others(name),
    hint: own ? READS : 'Share a character with this chronicle in Settings to write here.',
    save: fn => { try { writeNotes(charId, name, fn); } catch (e) { window.alert('Not saved. ' + e.message); } } }) };
  useEffect(() => {
    let active = true, timer;
    const load = async () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const result = await supabase.rpc('relationship_map', { p_session: sessionId });
      if (!active) return;
      setError(!result.error ? '' : lootMissing(result.error) ? 'The relationship map needs database update 022.'
        : 'Could not refresh the map. Trying again.');
      const text = JSON.stringify(result.data);
      if (!result.error && text !== last.current) { last.current = text; setData(result.data); }
      clearTimeout(timer);
      timer = setTimeout(load, 15000);
    };
    void load();
    window.addEventListener('online', load);
    document.addEventListener('visibilitychange', load);
    return () => {
      active = false; clearTimeout(timer);
      window.removeEventListener('online', load);
      document.removeEventListener('visibilitychange', load);
    };
  }, [sessionId]);
  const map = useMemo(() => data && joinCharts(data), [data]);
  return <div className="history-iv" style={chartColours(G)}>
    <h2>Relationship map</h2>
    {error && <p role="alert">{error}</p>}
    {!map ? !error && <p role="status">Opening the map…</p>
      : map.nodes.length ? <MassChart map={map} keep={'mage_web_' + sessionId} people={people} />
      : <p>Your DM has not shown anyone here yet. People appear as your DM reveals them.</p>}
  </div>;
}
