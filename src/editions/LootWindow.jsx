import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { pullVaultNow } from '../lib/vault.js';
import { answerable, awaiting, colourOf, lootError, lootMissing, rewardFields, rewardLabel, tapTarget, watchLoot } from '../lib/loot.js';
import { startPresence, touchPresence } from '../lib/presence.js';
import { Popup, action, controls } from './Popup.jsx';

const names = list => list.length < 3 ? list.join(' and ') : list.slice(0, -1).join(', ') + ' and ' + list.at(-1);
const away = '#97917f';
const small = { ...action, minHeight: 40, padding: '6px 10px', fontSize: 14 };

// Opens for every chosen player and stays until the group agrees or the DM withdraws it.
export default function LootWindow({ uid, onOpen }) {
  const [offers, setOffers] = useState([]);
  const [online, setOnline] = useState(true);
  const [picked, setPicked] = useState({});  // taps still on their way: item id -> holder
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [following, setFollowing] = useState([]);  // offers this screen has shown while open
  const watch = useRef(null);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latest.current;
    const { data, error } = await supabase.rpc('my_loot');
    if (request !== latest.current) return 1000;
    if (error) {
      if (lootMissing(error)) return 300000;
      setOnline(false);
      return 3000;
    }
    setOnline(true);
    setOffers(data);
    return data.some(o => o.status === 'open') ? 3000 : 15000;
  }, []);

  useEffect(() => {
    const stop = startPresence();
    let live = true;
    // Say we are here first, so the window never opens showing us as away.
    touchPresence().then(() => { if (live) watch.current = watchLoot(supabase, 'loot-' + uid, {}, load); });
    return () => { live = false; stop(); watch.current?.stop(); watch.current = null; };
  }, [uid, load]);

  const offer = offers.find(o => following.includes(o.id) && o.status !== 'open') || offers.find(o => o.status === 'open');
  const open = offer?.status === 'open';
  useEffect(() => { onOpen(!!offer); }, [!!offer]);
  useEffect(() => {
    if (!offer) return;
    setNotice('');
    setPicked({});
    if (open) {
      setFollowing(ids => ids.includes(offer.id) ? ids : [...ids, offer.id]);
      // Save the open sheet, so the reward is added to its latest version.
      window.dispatchEvent(new Event('mage-save'));
    } else if (offer.status === 'delivered') void pullVaultNow();
  }, [offer?.id, offer?.status]);
  if (!offer) return null;

  const me = offer.players.find(p => p.id === uid);
  const items = offer.items.map(i => i.id in picked ? { ...i, holder: picked[i.id] } : i);
  const view = { ...offer, items };
  const who = id => offer.players.find(p => p.id === id);
  const label = p => p.id === uid ? p.name + ' (you)' : p.name;

  async function call(name, args) {
    setNotice('');
    try {
      const { error } = await supabase.rpc(name, args);
      if (error) throw error;
    } catch (e) { setNotice(lootError(e)); }
    await load();
  }
  async function give(item, holder) {
    setPicked(p => ({ ...p, [item.id]: holder }));
    await call('claim_loot', { p_item: item.id, p_holder: holder });
    setPicked(({ [item.id]: _, ...rest }) => rest);
  }
  async function answer(agree) {
    setBusy(true);
    await call('answer_loot', { p_offer: offer.id, p_allocation: offer.allocation, p_agree: agree });
    setBusy(false);
  }
  async function done() {
    setBusy(true);
    try {
      // This window was the receipt, so the inbox need not repeat it.
      const { data } = await supabase.from('dm_rewards').select('id').eq('recipient', uid)
        .eq('offer_id', offer.id).eq('status', 'accepted').is('seen_at', null);
      await Promise.all((data || []).map(r => supabase.rpc('respond_reward', { p_id: r.id, p_action: 'seen' })));
    } catch { /* the inbox shows the receipt instead */ }
    setFollowing(ids => ids.filter(id => id !== offer.id));
    setBusy(false);
    window.dispatchEvent(new Event('mage-offers'));
  }

  if (!open) return <Popup key={offer.id + 'closed'} title={offer.status === 'delivered' ? 'Rewards shared out' : 'Offer withdrawn'} close={done}>
    <p>{offer.campaign}</p>
    {offer.status === 'delivered' ? <>
      <ul style={{ listStyle: 'none', margin: '10px 0' }}>
        {offer.items.map(i => <li key={i.id} style={{ padding: '6px 0' }}>
          {rewardLabel(i)} → <strong style={{ color: colourOf(offer.players, i.holder) }}>{who(i.holder) ? label(who(i.holder)) : 'Player'}</strong></li>)}
      </ul>
      <p>Items go to Equipment (Owned) and talismans to Talismans. Mummies and werewolves keep both in Equipment (Owned). Anything still syncing waits under Review rewards.</p>
    </> : <p>Your DM withdrew these rewards. Nothing was handed out.</p>}
    <div style={controls}><button style={action} disabled={busy} onClick={done}>Done</button></div>
  </Popup>;

  const saving = Object.keys(picked).length > 0;
  const waiting = awaiting(offer);
  const against = offer.players.filter(p => p.answer === false);
  const free = items.filter(i => !i.holder).length;
  const absent = offer.players.filter(p => !p.active && p.id !== uid);
  const status = against.length ? names(against.map(label)) + (against.length === 1 && against[0].id !== uid ? ' disagrees' : ' disagree') +
      '. Talk it over, then change the split or confirm.'
    : free ? free + (free === 1 ? ' item still needs' : ' items still need') + ' a player.'
    : me?.answer ? waiting.length ? 'You confirmed. Waiting for ' + names(waiting.map(p => p.name)) + '.' : 'Everyone agrees. Handing out the rewards…'
    : 'Check the split, then confirm.';
  return <Popup key={offer.id} title="Share the rewards" close={() => setNotice('This stays open until everyone agrees.')}>
    <p>{offer.campaign} · Tap an item to take it. Tap again to put it back.</p>
    <ul style={{ listStyle: 'none', margin: '12px 0' }}>
      {items.map(item => {
        const holder = who(item.holder);
        const next = tapTarget(view, item, uid);
        const colour = holder ? holder.active ? colourOf(offer.players, holder.id) : away : '#aa9361';
        const blocked = !online || item.id in picked || busy;
        const free = !item.holder || next === null;
        return <li key={item.id} style={{ borderTop: '1px solid #aa936155', padding: '10px 0' }}>
          <button role="checkbox" aria-checked={!!holder} disabled={blocked || next === undefined} onClick={() => give(item, next)}
            aria-label={rewardLabel(item) + (holder ? ', ' + label(holder) : '')}
            style={{ display: 'flex', gap: 12, width: '100%', minHeight: 44, textAlign: 'left', background: 'none', border: 0,
              color: 'inherit', alignItems: 'flex-start', cursor: 'pointer', font: 'inherit' }}>
            <span aria-hidden style={{ flex: 'none', width: 28, height: 28, borderRadius: 5, border: '2px solid ' + colour,
              background: holder ? colour : 'none', color: '#151515', display: 'grid', placeItems: 'center', fontWeight: 700 }}>{holder && '✓'}</span>
            <span style={{ minWidth: 0 }}>
              <strong>{rewardLabel(item)}</strong>
              {holder && <span style={{ color: colour, fontWeight: 600, display: 'block' }}>
                {label(holder)}{!holder.active && holder.id !== uid && ' · away'}</span>}
              {[item.kind === 'talisman' && 'Talisman', rewardFields(item), item.note].filter(Boolean)
                .map(t => <span key={t} style={{ display: 'block', fontSize: 14, color: '#c9c2b2' }}>{t}</span>)}
            </span>
          </button>
          {free && absent.length > 0 && <label style={{ display: 'block', margin: '6px 0 0 40px', fontSize: 14, color: away }}>
            Give to an away player{' '}
            <select style={{ ...small, maxWidth: '100%', color: away }} disabled={blocked} value={holder && !holder.active ? holder.id : ''}
              onChange={e => give(item, e.target.value || null)}>
              <option value="">Nobody</option>
              {absent.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>}
        </li>;
      })}
    </ul>
    <div style={{ position: 'sticky', bottom: -20, margin: '0 -20px -20px', padding: '12px 20px 20px', background: '#191819', borderTop: '1px solid #aa9361' }}>
    <ul aria-label="Players" style={{ listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: '6px 14px', fontSize: 14 }}>
      {offer.players.map(p => {
        const here = p.active || p.id === uid;
        return <li key={p.id} style={{ color: here ? colourOf(offer.players, p.id) : away }}>
          {p.answer ? '✓ ' : p.answer === false ? '✗ ' : ''}{label(p)}{!here && ' · away'}</li>;
      })}
    </ul>
    <p role="status" style={{ marginTop: 12 }}>{online ? notice || status : 'Reconnecting…'}</p>
    {online && notice && <p>{status}</p>}
    <div style={controls}>
      <button style={action} disabled={!online || busy || saving || me?.answer === false} onClick={() => answer(false)}>Disagree</button>
      <button style={{ ...action, background: '#aa9361', color: '#151515', fontWeight: 700,
        opacity: answerable(view) && online && !me?.answer ? 1 : 0.45 }}
        disabled={!online || busy || saving || !answerable(view) || !!me?.answer} onClick={() => answer(true)}>
        {me?.answer ? 'Confirmed' : 'Confirm'}</button>
    </div>
    </div>
  </Popup>;
}
