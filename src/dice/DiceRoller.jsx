import { useSyncExternalStore } from 'react';
import { loadAll, subscribe } from '../utils/storage.js';
import Roller from './Roller.jsx';
import { paradoxOf } from './paradox.js';
import { chroniclesOf, diceLog } from './sendRolls.js';

const NOTES = {
  sent: 'Your DM sees these rolls in the Dice Log.',
  waiting: 'Not with your DM yet. Rolls are sent as soon as you are online.',
  refused: 'The last roll did not reach your DM’s Dice Log.',
  missing: 'The Dice Log is not switched on yet, so your DM does not see these rolls.',
};

// Floats over every page of a character sheet. A character that is shared with a
// chronicle also sends its rolls to the DM.
// `paradox` is off for characters that have no Paradox, such as mummies.
export default function DiceRoller({ charId, paradox = true }) {
  // As many dice of every roll are Paradox dice as the character has Paradox now.
  // − and + are for a roll that differs.
  const owned = useSyncExternalStore(subscribe, () => paradox ? paradoxOf(loadAll()[charId]?.sheet) : 0);
  return <Roller log={diceLog} owned={owned} paradox={paradox}
    begin={() => ({ chronicles: chroniclesOf(charId) })}
    note={(state) => chroniclesOf(charId).length > 0 && NOTES[state]} />;
}
