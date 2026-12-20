import { useEffect, useState } from 'react';
import { loadAll, subscribe } from '../utils/storage.js';
import { candidates, compare } from '../data/advisors.js';
import { useTheme } from '../context/ThemeContext.jsx';

// Isolate drafts, response history and outstanding requests whenever the mage changes.
export function Advisor({Panel}) {
  const G=useTheme();
  const [list,setList]=useState(()=>candidates(loadAll()));
  const [id,select]=useState('');
  useEffect(()=>{
    function refresh(roster) {
      const next=candidates(roster);
      setList(next);
      select(prev=>next.some(r=>r.id===prev)?prev:'');
    }
    const onStorage=()=>refresh(loadAll());
    const stop=subscribe(refresh);
    window.addEventListener('storage',onStorage);
    return ()=>{stop();window.removeEventListener('storage',onStorage);};
  },[]);
  const chosen=list.find(r=>r.id===id);
  const context=chosen?.context;
  return <Panel key={JSON.stringify(chosen)||'general'} context={context}>
    <section style={{marginBottom:14,color:G.textDim,fontSize:14,lineHeight:1.5,overflowWrap:'anywhere'}}>
      <label>Second Edition · WW4300
        <select aria-label="Second Edition character" value={id} onChange={e=>select(e.target.value)}
          style={{display:'block',width:'100%',color:G.text,background:G.bg,border:'1px solid '+G.goldDim,padding:8,fontSize:16}}>
          <option value="">General question · no sheet</option>
          {list.map(({id,label},i)=><option key={id} value={id}>{i+1} · {label}</option>)}
        </select>
      </label>
      {context?<><p>Usable Arete {context.usableArete} · {context.tradition||'No Tradition recorded'}</p>
        <details><summary>Sheet data included with your question</summary>
          <pre style={{whiteSpace:'pre-wrap'}}>{JSON.stringify(context,null,2)}</pre></details>
        <small>Submitting sends these fields to your provider or copies them in web mode. Changing character clears this consultation.</small>
      </>:<small>Only validated Second Edition characters can share sheet details. Choose one before typing.</small>}
    </section>
  </Panel>;
}

export function RulesCheck({data,context}) {
  const G=useTheme();
  const {rows,rolls}=compare(data.spheres,context);
  return <section style={{color:G.text,lineHeight:1.5,fontSize:14,marginTop:12,overflowWrap:'anywhere'}}>
    <strong>{!rows.length?'No rank proposal to check':!context?'Proposed requirements':
      rows.some(r=>r.missing)?'Insufficient ranks':'Proposed ranks met'}</strong>
    {rows.map(r=><p key={r.name} style={{margin:'8px 0'}}>
      <strong style={{color:r.missing?G.red:G.gold}}>{r.name} {r.level}{context?' · usable '+r.available:''}</strong>
      <br/>{r.title} · pp. {r.pages}<br/>{r.reason}
    </p>)}
    {!!rolls.length&&<details><summary>Ordinary casting · base difficulty and Paradox</summary>
      {rolls.map(r=><p key={r.context}>{r.context} · difficulty {r.difficulty} · success +{r.success} · botch +{r.botch}</p>)}
      <small>Before modifiers. Extended workings and special effects may differ.</small>
    </details>}
    <small>The app calculates these values from the proposed ranks. Your Storyteller decides whether the proposal fits.</small>
  </section>;
}
