import { useState, useEffect, useRef } from 'react';
import { createCharacterRecord } from '../../utils/storage.js';
import { insertCharacter } from '../../utils/rosterEdits.js';
import { prepareEditionSheet } from '../registry.js';
import { ID, abilities, attributes, auspices, backgrounds, deformities, renown, renownFor, strange, tracks, tribes } from './schema.js';
import { barred, costs, draft, evaluate, points, pools } from './creation.js';
import { GIFTS, RITES, findGift, findRite, giftFacts, listsOf, riteFacts, riteLevels } from './gifts.js';
import { Dots, Frame, Identity, title } from './Fields.jsx';
import { Allocation, Options, Step } from '../SheetFields.jsx';
import { withField } from '../SheetShell.jsx';

const steps=['Identity','Attributes','Abilities','Backgrounds','Gifts','Freebies','Review'];
const sum=list=>list.reduce((a,b)=>a+b,0);
const firstGifts=group=>GIFTS.filter(g=>g.group===group && g.level===1);

function Birth({d,patch}) {
  const {breed,auspice}=d.identity, moon=auspices[auspice];
  return <>
    <Identity sheet={d} patch={patch}/>
    {breed==='Metis' && <section><h2>Deformity</h2><Options id="metis-deformities" items={deformities}/>
      <label>Choose one or describe your own<input list="metis-deformities" value={d.deformity} onChange={e=>patch(['deformity'],e.target.value)}/></label>
      <p>A hairless metis cannot take Pure Breed. Rulebook p. 86.</p></section>}
    {moon && <section><h2>Renown</h2>
      {moon.any ? <><p>Divide three points as you like.</p>{renown.map(name=>
        <div className="row" key={name}><span>{name}</span><Dots label={name} max={3} value={d.renown[name]||0} set={v=>patch(['renown',name],v)}/></div>)}</> :
        <p>A new {auspice} starts with {renownFor(auspice,1)}.</p>}
      <p>Everyone starts at Rank 1, Cliath.</p></section>}
  </>;
}

function Chart({d,patch,section}) {
  const isAttr=section==='attributes', lupus=d.identity.breed==='Lupus';
  return <section><h2>{title(section)}</h2>
    <p>{isAttr?'Add '+pools.attributes.join(' / ')+' dots in any priority order. Every Attribute begins at one.':
      'Allocate '+pools.abilities.join(' / ')+' dots in any priority order, up to three per Ability.'}</p>
    <Allocation groups={isAttr?attributes:abilities} given={d.own[section]} base={isAttr?1:0} max={isAttr?5:3} specialities={d.specialities} patch={patch} layer={['own',section]}
      note={name=>!isAttr && lupus && strange.includes(name) && 'freebies only'}/>
  </section>;
}

function Backgrounds({d,patch}) {
  const closed=barred(d), least=tribes[d.identity.tribe]?.least;
  return <section><h2>Backgrounds · {sum(Object.values(d.own.backgrounds))} / {points.backgrounds}</h2>
    {least && <p>The {d.identity.tribe} put at least three of these points in {least[0]}.</p>}
    {backgrounds.map(name=><div className="row" key={name}><span>{name}{closed.includes(name) && <small> · not open to this character</small>}</span>
      <Dots label={name} limit={closed.includes(name)?0:5} value={d.own.backgrounds[name]||0} set={v=>patch(['own','backgrounds',name],v)}/></div>)}
    <p>Rites lets you choose rites in the next step. Rulebook pp. 111–113.</p>
  </section>;
}

function Picker({label,options,groupOf,facts,add}) {
  const [pick,setPick]=useState('');
  const chosen=options.find(o=>o.name===pick), headings=[...new Set(options.map(groupOf))];
  return <>
    <label>{label}<select aria-label={label} value={chosen?pick:''} onChange={e=>setPick(e.target.value)}>
      <option value="">Choose…</option>
      {headings.map(h=><optgroup key={h} label={h}>{options.filter(o=>groupOf(o)===h).map(o=><option key={o.name} value={o.name}>{o.name}</option>)}</optgroup>)}
    </select></label>
    {chosen && <p>{facts(chosen)}</p>}
    <button disabled={!chosen} onClick={()=>{add(pick);setPick('');}}>Add</button>
  </>;
}
function Gifts({d,patch,sheet,result}) {
  const lists=listsOf(d.identity), taken=[...Object.values(d.gifts),...d.extras.gifts];
  const more=[...new Map(lists.flatMap(firstGifts).filter(g=>!taken.includes(g.name)).map(g=>[g.name,g])).values()];
  const dots=(d.own.backgrounds.Rites||0)+(d.extras.backgrounds.Rites||0), left=dots-riteLevels(d.rites);
  const open=RITES.filter(r=>r.level<=sheet.abilities.Rituals && (r.level||.5)<=left && !d.rites.includes(r.name));
  const without=(list,i)=>list.filter((_,j)=>j!==i);
  return <>
    <div className="three">{Object.keys(d.gifts).map((key,i)=><section key={key}><h2>{title(key)} Gift</h2>
      {lists[i] ? <label>{lists[i]}<select aria-label={title(key)+' Gift'} value={d.gifts[key]} onChange={e=>patch(['gifts',key],e.target.value)}>
        <option value="">Choose…</option>
        {firstGifts(lists[i]).map(g=><option key={g.name}>{g.name}</option>)}
      </select></label> : <p>Choose the {key} first.</p>}
      {d.gifts[key] && <p>{giftFacts(findGift(d.gifts[key],{[key]:lists[i]}))}</p>}
    </section>)}</div>
    <div className="two">
      <section><h2>More Gifts</h2><p>Each further Level One Gift costs {costs.gifts} freebie points. {result.left} left.</p>
        {d.extras.gifts.map((name,i)=><div className="row" key={name}><span>{name}<small> · {giftFacts(findGift(name,d.identity))}</small></span>
          <button aria-label={'Remove '+name} onClick={()=>patch(['extras','gifts'],without(d.extras.gifts,i))}>Remove</button></div>)}
        {result.left>=costs.gifts && <Picker label="Add a Gift" options={more} groupOf={g=>g.group} facts={giftFacts} add={name=>patch(['extras','gifts'],[...d.extras.gifts,name])}/>}
      </section>
      <section><h2>Rites · {dots-left} / {dots}</h2>
        <p>The Rites Background gives its rating in levels of rites. Two minor rites count as one level. A rite needs as many dots of Rituals as its level.</p>
        {d.rites.map((name,i)=><div className="row" key={name}><span>{name}<small> · {findRite(name) && riteFacts(findRite(name))}</small></span>
          <button aria-label={'Remove '+name} onClick={()=>patch(['rites'],without(d.rites,i))}>Remove</button></div>)}
        {open.length ? <Picker label="Add a rite" options={open} groupOf={r=>r.kind+(r.level?' '+r.level:'')} facts={riteFacts} add={name=>patch(['rites'],[...d.rites,name])}/> :
          !dots && <p>Put a dot in the Rites Background to know rites from the start.</p>}
      </section>
    </div>
  </>;
}

function Freebies({d,patch,result}) {
  const {sheet,left}=result, closed=barred(d);
  const row=(section,name,value,max,key=[section,name])=><Step key={name} name={name} note={costs[section]+(costs[section]===1?' pt':' pts')}
    value={value} added={key.length===1?d.extras[key[0]]:d.extras[section][name]||0}
    full={value>=max || costs[section]>left || closed.includes(name)} set={v=>patch(['extras',...key],v)}/>;
  return <>
    <section><h2>Freebies · {left} left</h2>
      {tracks.map(key=>row(key,title(key),sheet[key],10,[key]))}
      <p>Further Level One Gifts cost {costs.gifts} points each and are chosen under Gifts.</p>
    </section>
    <div className="three">
      <section><h2>Attributes</h2>{Object.values(attributes).flat().map(n=>row('attributes',n,sheet.attributes[n],5))}</section>
      <section><h2>Abilities</h2>{Object.values(abilities).flat().map(n=>row('abilities',n,sheet.abilities[n],5))}</section>
      <section><h2>Backgrounds</h2>{backgrounds.map(n=>row('backgrounds',n,(d.own.backgrounds[n]||0)+(d.extras.backgrounds[n]||0),5))}</section>
    </div>
  </>;
}

// A new breed, auspice or tribe takes its Gifts along.
function follow(next,key) {
  if (!Object.hasOwn(next.gifts,key)) return next;
  const lists=listsOf(next.identity);
  return {...next,gifts:{...next.gifts,[key]:''},
    extras:{...next.extras,gifts:next.extras.gifts.filter(name=>lists.includes(findGift(name,next.identity)?.group))}};
}

export default function Creator({onDone,onCancel}) {
  const [d,setDraft]=useState(draft);
  const [step,go]=useState(0), [error,show]=useState('');
  const result=evaluate(d), {sheet}=result, last=steps.length-1;
  const bar=useRef(null);
  const patch=(path,v)=>setDraft(old=>{
    const next=withField(old,path,v);
    return path[0]==='identity'?follow(next,path[1]):next;
  });
  const props={d,patch,sheet,result};
  function create() {
    if (!result.valid) return;
    try {
      const prepared=prepareEditionSheet(ID,sheet);
      const ch=createCharacterRecord(prepared.sheet,{editionId:ID,schemaVersion:prepared.schemaVersion});
      insertCharacter(ch);
      onDone(ch.id);
    } catch(e) {show(e.message);}
  }
  useEffect(()=>{
    bar.current?.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
    bar.current.closest('.second').scrollTop=0;
  },[step]);
  return <Frame>
    <header><div className="row"><strong>Werewolf · {result.left} freebies left</strong><button data-back data-back-confirm="Stop creating this character? Your choices so far will be lost." onClick={onCancel}>Cancel</button></div>
      <nav ref={bar}>{steps.map((name,i)=><button key={name} aria-current={step===i} onClick={()=>go(i)}>{name}</button>)}</nav>
    </header>
    {step===0 && <Birth {...props}/>}
    {(step===1 || step===2) && <Chart key={step} {...props} section={steps[step].toLowerCase()}/>}
    {step===3 && <Backgrounds {...props}/>}
    {step===4 && <Gifts {...props}/>}
    {step===5 && <Freebies {...props}/>}
    {step===last && <section>
      <h2>{sheet.identity.name || 'Review your werewolf'}</h2>
      <p>{[sheet.identity.breed,sheet.identity.auspice,sheet.identity.tribe].filter(Boolean).join(' · ')}</p>
      <p>{tracks.map(key=>title(key)+' '+sheet[key]).join(' · ')} · {renown.map(name=>name+' '+sheet.renown[name]).join(' · ')}</p>
      <p>{[...sheet.gifts,...sheet.rites].filter(Boolean).join(', ')}</p>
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
