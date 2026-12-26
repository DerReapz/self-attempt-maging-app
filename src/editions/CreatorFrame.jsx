import { useEffect, useRef, useState } from 'react';
import { createCharacterRecord } from '../utils/storage.js';
import { insertCharacter } from '../utils/rosterEdits.js';
import { prepareEditionSheet } from './registry.js';
import { Frame } from './mage-ascension-2e/Fields.jsx';

// Saves a finished sheet as a new character and returns its id.
export function createCharacter(id,sheet) {
  const prepared=prepareEditionSheet(id,sheet);
  const ch=createCharacterRecord(prepared.sheet,{editionId:id,schemaVersion:prepared.schemaVersion});
  insertCharacter(ch);
  return ch.id;
}

// The frame of a guided creator: the steps along the top, what is still open below, and the
// review that saves the character. The last step is the review. `children` draws the others
// from their number, and `summary` is what the review says about the finished character.
export default function CreatorFrame({id,label,unnamed,steps,result,summary,onDone,onCancel,children}) {
  const [step,go]=useState(0), [error,show]=useState('');
  const {sheet}=result, last=steps.length-1;
  const bar=useRef(null);
  function create() {
    if (!result.valid) return;
    try {onDone(createCharacter(id,sheet));}
    catch(e) {show(e.message);}
  }
  useEffect(()=>{
    bar.current?.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
    bar.current.closest('.second').scrollTop=0;
  },[step]);
  return <Frame>
    <header><div className="row"><strong>{label} · {result.left} freebies left</strong><button data-back data-back-confirm="Stop creating this character? Your choices so far will be lost." onClick={onCancel}>Cancel</button></div>
      <nav ref={bar}>{steps.map((name,i)=><button key={name} aria-current={step===i} onClick={()=>go(i)}>{name}</button>)}</nav>
    </header>
    {step!==last && children(step)}
    {step===last && <section>
      <h2>{sheet.identity.name || unnamed}</h2>
      {summary}
      {steps.map((name,i)=>result.errors[name] && <div key={name}><button onClick={()=>go(i)}>{name}</button><p>{result.errors[name].join(' ')}</p></div>)}
      {result.warnings.map(text=><p key={text}>{text}</p>)}
      {result.valid && <p>All allocations complete. Further notes can be added on the sheet.</p>}
      {error && <p role="alert">{error}</p>}
    </section>}
    {step!==last && <p role="status">{result.errors[steps[step]]?.join(' ') || 'Allocation complete.'}</p>}
    <div className="row"><button data-back={!!step || undefined} disabled={!step} onClick={()=>go(step-1)}>Previous</button>
      {step<last?<button onClick={()=>go(step+1)}>Next</button>:
        <button disabled={!result.valid} onClick={create}>Create character</button>}</div>
  </Frame>;
}
