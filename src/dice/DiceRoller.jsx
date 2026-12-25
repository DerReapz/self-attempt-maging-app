import { useEffect, useState, useSyncExternalStore } from 'react';
import { v4 as uuid } from 'uuid';
import { useTheme } from '../context/ThemeContext.jsx';
import { Popup, action, controls } from '../editions/Popup.jsx';
import { loadAll, subscribe } from '../utils/storage.js';
import { DieShape, Rolled } from './Dice.jsx';
import { paradoxOf } from './paradox.js';
import { chroniclesOf, diceLog } from './sendRolls.js';
import { MAX_DICE, EASIEST, HARDEST, STANDARD, rerollTens, rollPool } from './dice.js';

function Stepper({ label, note, value, set, min = 0, max = MAX_DICE, less = 'Fewer ', more = 'More ' }) {
  return <div className="dice-stepper" role="group" aria-label={label}>
    <span>{label}{note && <small>{note}</small>}</span>
    <button type="button" aria-label={less + label} disabled={value === min}
      onClick={() => set(value - 1)}>−</button>
    <output aria-label={label}>{value}</output>
    <button type="button" aria-label={more + label} disabled={value === max}
      onClick={() => set(value + 1)}>+</button>
  </div>;
}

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
  const G = useTheme();
  const [open, setOpen] = useState(false);
  const [dice, setDice] = useState(5);
  const [difficulty, setDifficulty] = useState(STANDARD);
  const [rolled, setRolled] = useState(null);
  // As many dice of every roll are Paradox dice as the character has Paradox now.
  // − and + are for a roll that differs.
  const owned = useSyncExternalStore(subscribe, () => paradox ? paradoxOf(loadAll()[charId]?.sheet) : 0);
  const [wanted, setWanted] = useState(owned);
  const paradoxDice = Math.min(wanted, dice);
  useEffect(() => { if (open) setWanted(owned); }, [open, owned]);
  const log = useSyncExternalStore(diceLog.subscribe, diceLog.state);
  const show = (next) => { setRolled(next); diceLog.send(next); };
  // The difficulty belongs to the roll. Changing it afterwards is for the next one.
  const roll = () => show({ id: uuid(), chronicles: chroniclesOf(charId), difficulty, ...rollPool(dice, paradoxDice) });
  const reroll = () => show({ ...rolled, dice: rerollTens(rolled.dice), paradox: rerollTens(rolled.paradox) });
  return <>
    <button type="button" className="dice-open" aria-label="Roll dice" onClick={() => setOpen(true)}
      style={{ background: G.card, color: G.gold, borderColor: G.gold }}><DieShape /></button>
    {open && <Popup title="Roll dice" close={() => setOpen(false)}>
      <Stepper label="D10" value={dice} set={setDice} />
      {paradox && <Stepper label="Paradox dice" note="of these D10" value={paradoxDice} set={setWanted} max={dice} />}
      <Stepper label="Difficulty" value={difficulty} set={setDifficulty} min={EASIEST} max={HARDEST} less="Lower " more="Higher " />
      <div style={controls}>
        <button type="button" style={{ ...action, flex: 1, background: '#c8a84b', color: '#191819' }}
          className="dice-roll" disabled={!dice} onClick={roll}>Roll</button>
        <button type="button" style={action} onClick={() => setOpen(false)}>Close</button>
      </div>
      {chroniclesOf(charId).length > 0 && <p className="dice-note">{NOTES[log]}</p>}
      <div role="status">{rolled && <div key={rolled.id} className="dice-result">
        <Rolled roll={rolled} reroll={reroll} />
      </div>}</div>
    </Popup>}
  </>;
}
