import { useEffect, useState } from 'react';
import { supabase, isConfigured } from '../lib/supabase.js';
import { pullVaultNow } from '../lib/vault.js';
import { readStack } from './inventory.js';
import { talismanBag } from './talismanBag.js';
import { rewardFields, rewardLabel } from '../lib/loot.js';
import LootWindow from './LootWindow.jsx';
import { Popup, action, controls } from './Popup.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

const input = { ...action, width: '100%', boxSizing: 'border-box', margin: '4px 0 12px', background: '#151515' };
const message = error => ['42P01','PGRST202','PGRST205'].includes(error.code)
  ? 'Transfers need database update 013. Your inventory is unchanged.' : error.message;

// The DM app shows the same sheets for enemies, who have nobody to offer things to.
export const offers = true;

export function SendOffer({ selection, charId, close, sent }) {
  const { raw, bag, slot } = selection;
  const stack = readStack(raw);
  const [peers, setPeers] = useState(null);
  const [peer, setPeer] = useState('');
  const [amount, setAmount] = useState('1');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    async function load() {
      const session = isConfigured() && (await supabase.auth.getSession()).data.session;
      if (!session) throw new Error('Sign in and link your character to a campaign first.');
      const result = await supabase.rpc('inventory_peers', { p_char: charId });
      if (result.error) throw result.error;
      if (!result.data?.length) throw new Error('No eligible players. Both players need linked, synced characters in the same campaign.');
      if (active) setPeers(result.data);
    }
    load().catch(e => { if (active) setError(message(e)); });
    return () => { active = false; };
  }, [charId]);

  async function send(e) {
    e.preventDefault();
    if (busy || !peer) return;
    setBusy(true);
    try {
      const result = await supabase.rpc('offer_inventory', {
        p_char: charId, p_peer: peer, p_bag: bag, p_slot: slot, p_expected: raw, p_quantity: Number(amount),
      });
      if (result.error) throw result.error;
      sent();
      window.dispatchEvent(new Event('mage-offers'));
    } catch (e) { setError(message(e)); } finally { setBusy(false); }
  }

  return <Popup title="Offer an item" close={() => !busy && close()}>
    <p>{stack.name} · {stack.quantity} available</p>
    <form onSubmit={send}>
      {!peers && !error && <p>Finding campaign characters…</p>}
      {peers && <>
        <label>Receiving character
          <select required style={input} value={peer} onChange={e => setPeer(e.target.value)}>
            <option value="">Choose a character</option>
            {peers.map(p => <option key={p.peer} value={p.peer}>{p.character_name} · {p.player_handle} · {p.campaign}</option>)}
          </select>
        </label>
        <label>Quantity to send
          <input style={input} type="number" min="1" max={stack.quantity} required value={amount} onChange={e => setAmount(e.target.value)} />
        </label>
        {stack.quantity > 1 && <button type="button" style={action} onClick={() => setAmount(String(stack.quantity))}>All {stack.quantity}</button>}
        <p>Your item stays here until the recipient accepts. Editing or moving it may invalidate this offer.</p>
      </>}
      {error && <p role="alert">{error}</p>}
      <div style={controls}>
        <button type="button" style={action} disabled={busy} onClick={close}>Cancel</button>
        {peers && <button style={action} disabled={busy || !peer}>Send offer</button>}
      </div>
    </form>
  </Popup>;
}

export function PendingSent({ charId }) {
  const G = useTheme();
  const [offers, setOffers] = useState([]);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const update = e => setOffers(e.detail.filter(o => o.from_char === charId));
    window.addEventListener('mage-outbox', update);
    window.dispatchEvent(new Event('mage-offers'));
    return () => window.removeEventListener('mage-outbox', update);
  }, [charId]);
  return <>
    {offers.map(o => <p key={o.id} style={{ color: G.text, overflowWrap: 'anywhere' }}>
      Pending · {o.quantity} × {o.item} for {o.to_name} · {o.campaign}{' '}
      <button style={action} type="button" onClick={async () => {
        const { data, error } = await supabase.rpc('resolve_inventory', { p_id: o.id, p_action: 'cancel' });
        setNotice(error ? message(error) : 'Offer ' + data + '.');
        window.dispatchEvent(new Event('mage-offers'));
      }}>Cancel offer</button>
    </p>)}
    {notice && <p role="status" style={{ color: G.text }}>{notice}</p>}
  </>;
}

// Persistent offers survive an offline recipient. Poll on foreground/resume as
// well as periodically so a dropped websocket never silently loses an offer.
export default function InventoryOffers() {
  const [uid, setUid] = useState(null);
  useEffect(() => {
    if (!isConfigured()) return;
    const { data } = supabase.auth.onAuthStateChange((_, session) => setUid(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  return uid ? <Offers key={uid} uid={uid}/> : null;
}

// The shared loot window comes first; everything else waits for it to close.
function Offers({ uid }) {
  const [sharing, setSharing] = useState(false);
  return <><Inbox uid={uid} paused={sharing}/><LootWindow uid={uid} onOpen={setSharing}/></>;
}

function Inbox({ uid, paused }) {
  const [rewards, setRewards] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [later, setLater] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    setIncoming([]); setLater([]); setNotice('');
    const outbox = rows => window.dispatchEvent(new CustomEvent('mage-outbox', { detail: rows }));
    outbox([]);
    if (!uid) return;
    let version = 0;
    async function load() {
      if (document.hidden) return;
      const request = ++version;
      const { data, error } = await supabase.from('inventory_offers')
        .select('id,recipient,sender,from_char,from_name,to_name,item,quantity,campaign')
        .eq('status','pending').or('recipient.eq.' + uid + ',sender.eq.' + uid).order('created_at');
      if (request !== version || error) return;
      setIncoming(data.filter(o => o.recipient === uid));
      outbox(data.filter(o => o.sender === uid));
    }
    async function loadRewards(request) {
      const { data, error } = await supabase.from('dm_rewards').select('*')
        .eq('recipient',uid).is('seen_at',null).order('created_at');
      if (request === version && !error) setRewards(data.filter(r => r.recipient === uid));
    }
    const refresh = () => {
      if (document.hidden) return;
      void load();
      void loadRewards(version);
    };
    refresh();
    const timer = setInterval(refresh, 15000);
    window.addEventListener('online', refresh);
    window.addEventListener('mage-offers', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      version++; clearInterval(timer);
      window.removeEventListener('online', refresh);
      window.removeEventListener('mage-offers', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [uid]);

  const pending = incoming.filter(o => o.recipient === uid);
  const current = [...rewards,...pending].find(o => !later.includes(o.id));
  async function resolve(kind) {
    if (busy || !current) return;
    setBusy(true);
    try {
      const reward = !!current.kind;
      const { data, error } = await supabase.rpc(reward ? 'respond_reward' : 'resolve_inventory',
        { p_id: current.id, p_action: kind });
      if (error) throw error;
      if (reward) setRewards(rows => rows.filter(r => r.id !== current.id));
      setIncoming(rows => rows.filter(o => o.id !== current.id));
      window.dispatchEvent(new Event('mage-offers'));
      if (reward) {
        const bag = current.kind === 'talisman' ? talismanBag(current.source_id) : 'Equipment (Owned)';
        if (kind === 'seen' && data === 'accepted') { void pullVaultNow(); setNotice(''); return; }
        if (data === 'accepted' || data === 'awarded') {
          const sync = await pullVaultNow();
          setNotice(sync.error ? 'Saved in the cloud. Review vault sync before editing.' :
            data === 'awarded' ? 'XP recorded in advancement history.' : 'Accepted into ' + bag + '.');
        } else setNotice(data === 'stale' ? 'Character link changed. Ask the DM to resend.' : 'Reward declined.');
        return;
      }
      if (data === 'accepted') {
        setNotice('Accepted. Updating Equipment (Owned)…');
        const sync = await pullVaultNow();
        setNotice(sync.error ? 'Accepted in the cloud. Check vault sync.' : 'Accepted into ' + current.to_name + '’s Equipment (Owned).');
      } else setNotice(data === 'stale' ? 'Item or character changed. Ask for a new offer.' : 'Offer ' + data + '.');
    } catch (e) { setNotice(message(e)); } finally { setBusy(false); }
  }
  if (!uid || paused) return null;
  const postpone = () => { if (!busy) { setLater(ids => [...ids, current.id]); setNotice(''); } };
  if (current?.kind) {
    const xp = current.kind === 'xp', talisman = current.kind === 'talisman';
    const received = current.status === 'accepted';  // already on the sheet, from a shared window
    const bag = talisman ? talismanBag(current.source_id) : 'Equipment (Owned)';
    return <Popup key={current.id} title={xp ? 'XP awarded' : received ? 'You received' : talisman ? 'Talisman from your DM' : 'Item from your DM'} close={postpone}>
      <p>{current.campaign} · For <strong>{current.character_name}</strong></p>
      <p>{xp ? current.quantity + ' XP added to your cloud character.' : rewardLabel(current)}</p>
      {talisman && <p>{rewardFields(current)}</p>}
      <p>{current.note}</p>
      <p>{xp ? 'Already recorded. Do not enter this award again.' : received ? 'The group shared this out. It is already in ' + bag + '.' : 'Accept to add this to ' + bag + '.'}</p>
      {notice && <p role="status">{notice}</p>}
      <div style={controls}>
        <button style={action} disabled={busy} onClick={postpone}>Later</button>
        {xp || received ? <button style={action} disabled={busy} onClick={()=>resolve('seen')}>Got it</button> : <>
          <button style={action} disabled={busy} onClick={()=>resolve('decline')}>Decline</button>
          <button style={action} disabled={busy} onClick={()=>resolve('accept')}>Accept</button>
        </>}
      </div>
    </Popup>;
  }
  if (current) return <Popup key={current.id} title="Incoming item" close={postpone}>
    <p>{current.campaign} · For <strong>{current.to_name}</strong></p>
    <p><strong>{current.from_name}</strong> offers {current.quantity} × {current.item}.</p>
    <p>Accept to add it to Equipment (Owned). Declining leaves both inventories unchanged.</p>
    {notice && <p role="status">{notice}</p>}
    <div style={controls}>
      <button style={action} disabled={busy} onClick={postpone}>Later</button>
      <button style={action} disabled={busy} onClick={() => resolve('decline')}>Decline</button>
      <button style={action} disabled={busy} onClick={() => resolve('accept')}>Accept</button>
    </div>
  </Popup>;
  return <div style={{ position: 'fixed', right: 12, bottom: 86, zIndex: 220, maxWidth: '90%' }}>
    {notice && <button style={action} onClick={() => setNotice('')}>{notice} ×</button>}
    {rewards.length > 0 && <button style={action} onClick={() => setLater([])}>Review rewards ({rewards.length})</button>}
    {pending.length > 0 && <button style={action} onClick={() => setLater([])}>Review offers ({pending.length})</button>}
  </div>;
}
