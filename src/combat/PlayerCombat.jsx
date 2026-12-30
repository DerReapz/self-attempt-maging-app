import { useLayoutEffect, useRef, useState } from 'react';
import { readStack } from '../editions/inventory.js';
import { applyChange, readTracks } from '../tracks/tracks.js';
import { Rolls, Stats, Timeline, Vitals, Weapons } from './Parts.jsx';
import { fighter, formsOf } from './pools.js';
import './playerCombat.css';

const colours = { '--accent': 'var(--gold)', '--card': 'var(--paper)', '--bad': '#e0706a' };
const PARTS = ['Health', 'Weapons', 'Rolls', 'Stats', 'Items'];
const formKey = (id) => 'mage_form:' + id;

// One player's own fight: whose turn it is, health and pools, rolls, weapons and what they carry.
// Changes go onto the sheet as if they were made there. `rules` is the edition's own combat page.
export default function PlayerCombat({ charId, edition, sheet, setSheet, fight, open, places, rules }) {
  const [form, setForm] = useState(() => localStorage.getItem(formKey(charId)) || 'Homid');
  const [ruled, setRuled] = useState(false);
  const forms = formsOf(edition), who = fighter(edition, sheet, { form });
  const change = (key, value) => setSheet((now) => applyChange(edition, now, { [key]: value }));
  const carried = (sheet.gearCarried || []).filter((item) => typeof item === 'string' && item.trim()).map(readStack);
  const at = fight?.line.findIndex((one) => one.id === fight.turn) ?? -1, next = fight?.line[(at + 1) % fight.line.length];
  const yours = fight?.turn === fight?.mine;
  // On a phone the page is longer than the screen. A row of its parts stays below the sheet's own header.
  const page = useRef(null);
  useLayoutEffect(() => {
    const header = page.current.closest('.second')?.querySelector('header');
    if (!header) return undefined;
    const watch = new ResizeObserver(() => page.current?.style.setProperty('--header', `${header.offsetHeight}px`));
    watch.observe(header);
    return () => watch.disconnect();
  }, []);
  const jump = (part) => page.current.querySelector(`[data-part=${part}]`).scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  return <div ref={page} className="ft ft-own" style={colours}>
    <nav className="ft-jump" aria-label="Parts of this page">{PARTS.map((part) => <button key={part} type="button" onClick={() => jump(part)}>{part}</button>)}</nav>
    {fight && <section className="ft-turn" data-yours={yours ? '' : undefined} aria-label="Turn order">
      <div className="ft-row" role="status"><h2>{yours ? 'Your turn' : next?.id === fight.mine ? 'You are next' : (fight.line[at]?.name ?? 'Someone') + ' acts'}</h2><span>Round {fight.round}</span></div>
      <Timeline line={fight.line.map((one) => ({ ...one, name: one.id === fight.mine ? 'You' : one.name, kind: one.player ? 'player' : 'enemy' }))} turn={fight.turn} />
    </section>}
    <div className="ft-columns">
      <div>
        <section data-part="Health" aria-label="Health and pools"><Vitals {...{ edition, sheet, change }} values={readTracks(edition, sheet)} /></section>
        <section data-part="Weapons"><h2>Weapons</h2>
          {who.weapons.length > 0 ? <Weapons who={who} /> : <p>{places.weapons ? 'No weapons on your sheet yet.' : 'This sheet has no list of weapons. Use the rolls, or make your own.'}</p>}
          {who.armour && <p>Armour: {who.armour}</p>}
          {places.weapons && <button type="button" className="ft-wide" onClick={() => open(places.weapons)}>Edit weapons and armour</button>}
        </section>
      </div>
      <div>
        <section data-part="Rolls"><h2>Rolls</h2>
          {forms.length > 0 && <label className="ft-row ft-form">Form<select value={form} onChange={(e) => { setForm(e.target.value); localStorage.setItem(formKey(charId), e.target.value); }}>
            {forms.map((name) => <option key={name}>{name}</option>)}</select></label>}
          {who.penalty > 0 && <p className="ft-bad">Your wounds take {who.penalty} {who.penalty === 1 ? 'die' : 'dice'} from these rolls. It is counted already.</p>}
          {who.down && <p className="ft-bad">You are {who.state.toLowerCase()}. Ask your DM what you can still do.</p>}
          <Rolls who={who} />
        </section>
        <section data-part="Stats"><h2>Stats</h2><p>Choose an attribute and an ability to roll them together.</p><Stats who={who} /></section>
        <section data-part="Items"><h2>Items</h2>
          {carried.length ? <ul className="ft-items">{carried.map(({ name, quantity }, i) => <li key={i}><span>{name}</span>{quantity > 1 && <b>{quantity}</b>}</li>)}</ul> : <p>You carry nothing.</p>}
          {places.items && <button type="button" className="ft-wide" onClick={() => open(places.items)}>Open inventory</button>}
        </section>
      </div>
    </div>
    {rules && <button type="button" className="ft-wide" aria-expanded={ruled} onClick={() => setRuled(!ruled)}>{ruled ? 'Hide the rules helper' : 'Rules helper: wound types, armour, soak and recovery'}</button>}
    {ruled && <div className="ft-rules">{rules}</div>}
  </div>;
}
