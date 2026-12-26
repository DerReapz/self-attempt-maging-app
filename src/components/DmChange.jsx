import { useEffect, useRef, useState } from 'react';
import { subscribeDmChanges } from '../lib/dmEdits.js';
import '../dice/dice.css';

// Tells the player what the DM has just changed on their sheet, over any screen.
export default function DmChange() {
  const [change, setChange] = useState(null);
  const card = useRef(null);
  useEffect(() => subscribeDmChanges(setChange), []);
  useEffect(() => {
    if (!change) return undefined;
    if (card.current.showPopover && !card.current.matches(':popover-open')) card.current.showPopover();
    const timer = setTimeout(() => setChange(null), 10000);
    return () => clearTimeout(timer);
  }, [change]);
  if (!change) return null;
  return <aside ref={card} popover="manual" className="dice-shown" role="status" aria-label="Changed by the DM">
    <header><strong>The DM changed {change.name ? change.name + '’s sheet' : 'your sheet'}</strong>
      <button type="button" aria-label="Close" onClick={() => setChange(null)}>×</button></header>
    <p>{change.text}</p>
  </aside>;
}
