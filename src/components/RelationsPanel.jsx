import { useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { supabase } from '../lib/supabase.js';
import { lootMissing } from '../lib/loot.js';
import { chartColours } from '../cabal/cabal.js';
import { joinCharts } from '../cabal/massChart.js';
import MassChart from '../cabal/MassChart.jsx';

// The parts of the chronicle's relationship map that the DM lets players see. The
// server leaves out the rest, so nothing hidden reaches this phone.
export default function RelationsPanel({ sessionId }) {
  const G = useTheme();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const last = useRef('');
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
      : map.nodes.length ? <MassChart map={map} keep={'mage_web_' + sessionId} />
      : <p>Your DM has not shown anyone here yet. People appear as your DM reveals them.</p>}
  </div>;
}
