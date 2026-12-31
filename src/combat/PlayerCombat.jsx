import { useState } from 'react';
import { PendingSent, SendOffer } from '../editions/InventoryOffers.jsx';
import { readStack } from '../editions/inventory.js';
import { applyChange, condition, levelsOf, readTracks, tracksOf } from '../tracks/tracks.js';
import { Custom, Rolls, Timeline, Vitals, Weapons } from './Parts.jsx';
import { fighter, formsOf } from './pools.js';
import './playerCombat.css';

const colours = { '--accent': 'var(--gold)', '--card': 'var(--paper)', '--bad': '#e0706a' };
const formKey = (id) => 'mage_form:' + id;

// One player's own fight: whose turn it is, what this character can do, and an action of their own. The
// DM's cards have everything else. Health, pools and items are folded away; changes there go onto the
// sheet as if they were made on it. `rules` is the edition's own combat page.
export default function PlayerCombat({ charId, edition, sheet, setSheet, fight, open, places, rules }) {
  const [form, setForm] = useState(() => localStorage.getItem(formKey(charId)) || 'Homid');
  const [ruled, setRuled] = useState(false);
  const [sending, setSending] = useState(null); // the item, and its place in the inventory
  const [notice, setNotice] = useState('');
  const forms = formsOf(edition), who = fighter(edition, sheet, { form });
  const change = (key, value) => setSheet((now) => applyChange(edition, now, { [key]: value }));
  const carried = (sheet.gearCarried || []).map((raw, slot) => ({ bag: 'gearCarried', slot, raw })).filter(({ raw }) => typeof raw === 'string' && raw.trim());
  const at = fight?.line.findIndex((one) => one.id === fight.turn) ?? -1, next = fight?.line[(at + 1) % fight.line.length];
  const yours = fight?.turn === fight?.mine;
  const track = tracksOf(edition).health, values = readTracks(edition, sheet), hurt = values.health.some(Boolean);
  return <div className="ft ft-own" style={colours}>
    {fight && <section className="ft-turn" data-yours={yours ? '' : undefined} aria-label="Turn order">
      <div className="ft-row" role="status"><h2>{yours ? 'Your turn' : next?.id === fight.mine ? 'You are next' : (fight.line[at]?.name ?? 'Someone') + ' acts'}</h2><span>Round {fight.round}</span></div>
      <Timeline line={fight.line.map((one) => ({ ...one, name: one.id === fight.mine ? 'You' : one.name, kind: one.player ? 'player' : 'enemy' }))} turn={fight.turn} />
    </section>}
    <div className="ft-columns">
      <section><h2>Your actions</h2>
        {forms.length > 0 && <label className="ft-row ft-form">Form<select value={form} onChange={(e) => { setForm(e.target.value); localStorage.setItem(formKey(charId), e.target.value); }}>
          {forms.map((name) => <option key={name}>{name}</option>)}</select></label>}
        {who.penalty > 0 && <p className="ft-bad">Your wounds take {who.penalty} {who.penalty === 1 ? 'die' : 'dice'} from these rolls. It is counted already.</p>}
        {who.down && <p className="ft-bad">You are {who.state.toLowerCase()}. Ask your DM what you can still do.</p>}
        <Weapons who={who} />
        <Rolls who={who} />
      </section>
      <div>
        <section><h2>Custom action</h2><Custom who={who} /></section>
        <section><details className="ft-more"><summary>Health and items<strong className={hurt ? 'ft-bad' : ''}>{condition(values.health, levelsOf(sheet, track))}</strong></summary>
          <Vitals {...{ edition, sheet, change, values }} />
          <h2>Items</h2>
          {carried.length ? <ul className="ft-items">{carried.map((item) => {
            const { name, quantity } = readStack(item.raw);
            return <li key={item.slot}><span>{name}</span>{quantity > 1 && <b>{quantity}</b>}
              <button type="button" aria-label={'Send ' + name} onClick={() => { setNotice(''); setSending(item); }}>Send</button></li>;
          })}</ul> : <p>You carry nothing.</p>}
          <PendingSent charId={charId} />
          {notice && <p role="status">{notice}</p>}
          {who.armour && <p>Armour: {who.armour}</p>}
          {places.items && <button type="button" className="ft-wide" onClick={() => open(places.items)}>Open inventory</button>}
          {places.weapons && <button type="button" className="ft-wide" onClick={() => open(places.weapons)}>Edit weapons and armour</button>}
          {rules && <button type="button" className="ft-wide" aria-expanded={ruled} onClick={() => setRuled(!ruled)}>{ruled ? 'Hide the rules helper' : 'Rules helper: wound types, armour, soak and recovery'}</button>}
        </details></section>
      </div>
    </div>
    {/* An offer like those in the inventory. It costs no action. */}
    {sending && <SendOffer selection={sending} charId={charId} close={() => setSending(null)}
      sent={() => { setSending(null); setNotice('Offer sent. Waiting for the recipient.'); }} />}
    {ruled && <div className="ft-rules">{rules}</div>}
  </div>;
}
