import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { Rolled } from './Dice.jsx';

const SECONDS = 15;

// Shows what the DM rolls for everyone, on every screen, for a while. The chronicle
// keeps the earlier ones. The database sends players nothing else.
export default function ShownRoll({ uid }) {
  const [roll, setRoll] = useState(null);
  const card = useRef(null);
  useEffect(() => {
    if (!uid) return undefined;
    const channel = supabase.channel(`shown-dice-${uid}`);
    for (const event of ['INSERT', 'UPDATE']) {
      channel.on('postgres_changes', { event, schema: 'public', table: 'dice_rolls' },
        ({ new: row }) => { if (row?.is_public && row.player_id !== uid) setRoll(row); });
    }
    channel.subscribe();
    return () => { setRoll(null); supabase.removeChannel(channel); };
  }, [uid]);
  useEffect(() => {
    if (!roll) return undefined;
    // Above an open dialog as well, where the browser can do that.
    if (card.current.showPopover && !card.current.matches(':popover-open')) card.current.showPopover();
    const timer = setTimeout(() => setRoll(null), SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [roll]);
  if (!roll) return null;
  return <aside ref={card} popover="manual" className="dice-shown" role="status" aria-label="The DM rolled">
    <header><strong>{roll.player_name} rolled</strong>
      <button type="button" aria-label="Close" onClick={() => setRoll(null)}>×</button></header>
    {roll.action && <p className="dice-for">{roll.action}</p>}
    <Rolled roll={roll} />
  </aside>;
}
