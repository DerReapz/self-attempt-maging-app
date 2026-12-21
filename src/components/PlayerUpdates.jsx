import { useState, useEffect } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { useTheme } from '../context/ThemeContext.jsx';

const api=registerPlugin('PlayerUpdates');
const supported=()=>Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('PlayerUpdates');
let boot;
export function confirmPlayerBoot() {
  if (supported()) {
    boot ??= api.ready();
    boot.catch(()=>{});
  }
}

export default function PlayerUpdates() {
  const theme=useTheme();
  const [current,setCurrent]=useState(null);
  const [available,setAvailable]=useState('');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  async function check(install) {
    setBusy(true);
    setMessage(install?'Verifying update…':'Checking for updates…');
    try {
      const result=await api.check({install}) || {};
      setAvailable(result.available || '');
      setMessage(result.installed?'Restarting…':result.empty?'No updates published yet.':
        result.available?'A newer interface is available.':'You have the latest interface.');
    } catch(e) { setMessage(e.message || 'Unable to check for updates.'); }
    finally { setBusy(false); }
  }
  useEffect(()=>{
    if (!supported()) return;
    let mounted=true;
    confirmPlayerBoot();
    boot.then(info=>{
      if (!mounted) return;
      setCurrent(info);
      check();
    }).catch(()=>{});
    return ()=>{mounted=false;};
  },[]);
  if (!current) return null;
  const style={color:theme.gold,background:theme.card,border:'1px solid '+theme.border,
    borderRadius:6,minHeight:44,padding:'8px 14px',fontSize:15};
  return <section aria-label="Player updates" style={{marginBottom:24,color:theme.text}}>
    <h3 style={{color:theme.gold}}>{current.channel==='mage-player-public-v1'?'Mage Player':'Player Staging'} updates</h3>
    <p style={{margin:'8px 0'}}>Installed build {current.version}</p>
    {current.version!==current.bundled && <p style={{marginBottom:8,color:theme.textDim}}>
      Web update installed · {current.channel==='mage-player-public-v1'?'Public':'Experimental'} channel
    </p>}
    <p role="status" style={{marginBottom:12}}>{message}</p>
    <div style={{display:'flex',flexWrap:'wrap',gap:8}}>
      <button style={style} disabled={busy} onClick={()=>check()}>Check for updates</button>
      {available && <button style={style} disabled={busy} onClick={()=>{
        if (window.confirm('Install build '+available+' and restart Mage? Save any open edits first.')) check(available);
      }}>Install update</button>}
      {current.version!==current.bundled && <button style={style} disabled={busy} onClick={()=>{
        if (window.confirm('Restart with the interface originally installed in this APK?'))
          api.restore().catch(e=>setMessage(e.message));
      }}>Restore bundled version</button>}
    </div>
  </section>;
}
