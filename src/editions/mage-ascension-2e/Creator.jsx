import { useState, useEffect, useRef } from 'react';
import { createCharacterRecord } from '../../utils/storage.js';
import { insertCharacter } from '../../utils/rosterEdits.js';
import { prepareEditionSheet } from '../registry.js';
import { blank, ID } from './schema.js';
import { evaluate, backgroundSpend } from './creation.js';
import { Frame, Identity, Traits, RatedRows, Freebies } from './Fields.jsx';
import { withField } from '../SheetShell.jsx';

const steps=['Identity','Attributes','Abilities','Backgrounds','Spheres','Freebies','Review'];
export default function Creator({onDone,onCancel}) {
  const [base,setBase]=useState(blank), [extras,setExtras]=useState({});
  const [step,go]=useState(0),[error,show]=useState('');
  const result=evaluate(base,extras);
  const bar=useRef(null);
  const props={sheet:base,guided:true,patch:(path,v)=>setBase(s=>withField(s,path,v))};
  function create() {
    if (!result.valid) return;
    try {
      const prepared=prepareEditionSheet(ID,result.sheet);
      const ch=createCharacterRecord(prepared.sheet,{editionId:ID,schemaVersion:prepared.schemaVersion});
      insertCharacter(ch);
      onDone(ch.id);
    } catch(e) {show(e.message);}
  }
  // Next and Back can move to a step whose button is scrolled out of view.
  useEffect(()=>{ bar.current?.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest',inline:'nearest'}); },[step]);
  const s=result.sheet;
  return <Frame>
    <header><div className="row"><strong>2nd Edition · {15-result.spent} freebies left</strong><button data-back data-back-confirm="Stop creating this character? Your choices so far will be lost." onClick={onCancel}>Cancel</button></div>
      <nav ref={bar}>{steps.map((name,i)=><button key={name} aria-current={step===i} onClick={()=>go(i)}>{name}</button>)}</nav>
    </header>
    {step===0 && <Identity {...props}/>}
    {[1,2,4].includes(step) && <Traits {...props} section={steps[step].toLowerCase()}/>}
    {step===3 && <><p>{backgroundSpend(base.backgrounds)} / 7 Background points. A Talisman costs two per dot. Start a named item with “Talisman”. Avatar sets starting Quintessence.</p><RatedRows {...props}/></>}
    {step===5 && <Freebies base={base} result={result} extras={extras}
      setExtra={(key,delta)=>setExtras(e=>({...e,[key]:(e[key]||0)+delta}))}/>}
    {step===6 && <section>
      <h2>{s.identity.name || 'Review your mage'}</h2>
      <p>{s.identity.tradition} · Arete {s.arete} · Willpower {s.willpower} · Quintessence {s.quintessence}</p>
      <p>{Object.entries(s.spheres).filter(([,v])=>v).map(([name,v])=>name+' '+v).join(' · ')}</p>
      {steps.map((name,i)=><div key={name}>
        {result.errors[name]?.length>0 && <><button onClick={()=>go(i)}>{name}</button>
          <p>{result.errors[name].join(' ')}</p></>}
      </div>)}
      {result.valid && <p>All allocations complete. Further notes and optional traits can be added on your sheet.</p>}
      {error && <p role="alert">{error}</p>}
    </section>}
    {step!==6 && <p role="status">{result.errors[steps[step]]?.join(' ') || 'Allocation complete.'}</p>}
    <div className="row"><button data-back={!!step || undefined} disabled={!step} onClick={()=>go(step-1)}>Previous</button>
      {step<6?<button onClick={()=>go(step+1)}>Next</button>:
        <button disabled={!result.valid} onClick={create}>Create character</button>}</div>
  </Frame>;
}
