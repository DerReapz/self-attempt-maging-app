import { useState } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { Popup, action, controls } from '../editions/Popup.jsx';
import { MAX_DICE, EASIEST, HARDEST, STANDARD, isSuccess, rollDice, tally } from './dice.js';
import './dice.css';

function DieShape() {
  return <svg viewBox="0 0 40 44" aria-hidden="true">
    <path d="M20 1 39 17v10L20 43 1 27V17Z" />
    <path className="facet" d="M20 1 8 26l12 6 12-6ZM1 27l7-1M39 27l-7-1M20 32v11" />
  </svg>;
}

function Stepper({ label, value, set, min = 0, max = MAX_DICE, less = 'Fewer ', more = 'More ' }) {
  return <div className="dice-stepper" role="group" aria-label={label}>
    <span>{label}</span>
    <button type="button" aria-label={less + label} disabled={value === min}
      onClick={() => set((n) => Math.max(min, n - 1))}>−</button>
    <output aria-label={label}>{value}</output>
    <button type="button" aria-label={more + label} disabled={value === max}
      onClick={() => set((n) => Math.min(max, n + 1))}>+</button>
  </div>;
}

function Rolled({ label, dice, difficulty, paradox }) {
  if (!dice.length) return null;
  return <section className={paradox ? 'dice-rolled paradox-dice' : 'dice-rolled'} aria-label={label + ' rolled'}>
    <h3>{label} <small>{tally(dice, difficulty)}</small></h3>
    <ul>{dice.map((value, i) =>
      <li key={i} className={[value === 10 && 'ten', value === 1 && 'one', isSuccess(value, difficulty) && 'success'].filter(Boolean).join(' ')}><DieShape /><b>{value}</b></li>)}</ul>
  </section>;
}

// Floats over every page of a character sheet. Rolls are never saved.
// `paradox` is off for characters that have no Paradox, such as mummies.
export default function DiceRoller({ paradox = true }) {
  const G = useTheme();
  const [open, setOpen] = useState(false);
  const [dice, setDice] = useState(5);
  const [paradoxDice, setParadoxDice] = useState(0);
  const [difficulty, setDifficulty] = useState(STANDARD);
  const [rolled, setRolled] = useState(null);
  const roll = () => setRolled((last) => ({
    id: (last?.id ?? 0) + 1, dice: rollDice(dice), paradox: rollDice(paradoxDice),
  }));
  return <>
    <button type="button" className="dice-open" aria-label="Roll dice" onClick={() => setOpen(true)}
      style={{ background: G.card, color: G.gold, borderColor: G.gold }}><DieShape /></button>
    {open && <Popup title="Roll dice" close={() => setOpen(false)}>
      <Stepper label="D10" value={dice} set={setDice} />
      {paradox && <Stepper label="Paradox dice" value={paradoxDice} set={setParadoxDice} />}
      <Stepper label="Difficulty" value={difficulty} set={setDifficulty} min={EASIEST} max={HARDEST} less="Lower " more="Higher " />
      <div style={controls}>
        <button type="button" style={{ ...action, flex: 1, background: '#c8a84b', color: '#191819' }}
          className="dice-roll" disabled={!dice && !paradoxDice} onClick={roll}>Roll</button>
        <button type="button" style={action} onClick={() => setOpen(false)}>Close</button>
      </div>
      <div role="status">{rolled && <div key={rolled.id} className="dice-result">
        <Rolled label="D10" dice={rolled.dice} difficulty={difficulty} />
        <Rolled label="Paradox dice" dice={rolled.paradox} difficulty={difficulty} paradox />
      </div>}</div>
    </Popup>}
  </>;
}
