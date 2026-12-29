// The turn order that the DM shows during a fight (migration 037). It holds names and whose turn
// it is. Enemies' health and stats never leave the DM's account.
import { useEffect, useState } from 'react';
import { getLinks } from '../lib/dmSync.js';
import { lootMissing, watchLoot } from '../lib/loot.js';
import { isConfigured, supabase } from '../lib/supabase.js';
import { currentScope } from '../utils/accountScope.js';

// The fight that this character is in, or null: { round, turn, line: [{ id, name, player }], mine }.
export function fightOf(rows, uid) {
  for (const { round, turn, line, removed } of rows) {
    if (removed || !turn || !Array.isArray(line)) continue;
    const mine = line.find((one) => one.player === uid);
    if (mine) return { round, turn, line, mine: mine.id };
  }
  return null;
}

export function useTurns(charId) {
  const [fight, setFight] = useState(null);
  useEffect(() => {
    const { uid } = currentScope();
    const sessions = Object.entries(getLinks()).filter(([, linked]) => linked === charId).map(([id]) => id);
    if (!isConfigured() || !uid || !sessions.length) return undefined;
    let live = true;
    const watch = watchLoot(supabase, 'fight-turns', { table: 'fight_turns', filter: `id=in.(${sessions.join(',')})` }, async () => {
      const { data, error } = await supabase.from('fight_turns').select('round,turn,line,removed').in('id', sessions);
      if (error) return lootMissing(error) ? 300000 : 15000;
      if (live) setFight(fightOf(data, uid));
      return 15000;
    });
    return () => { live = false; watch.stop(); };
  }, [charId]);
  return fight;
}
