import { useState, useEffect, useRef } from 'react';
import { createCharacterRecord } from '../../utils/storage.js';
import { insertCharacter } from '../../utils/rosterEdits.js';
import { prepareEditionSheet } from '../registry.js';
import { ID, allAbilities, amenti, attributes, backgrounds, flaws, hekau, merits, mortalBackgrounds } from './schema.js';
import { costs, draft, evaluate, points, pools, worth } from './creation.js';
import { SPELLS, VARIETIES, findSpell } from './hekau.js';
import { Dots, Frame, Identity, facts, title } from './Fields.jsx';
import { withField } from '../SheetShell.jsx';

const steps=['Identity','Attributes','Abilities','Backgrounds','Rebirth','Hekau','Merits','Freebies','Review'];
const sum=list=>list.reduce((a,b)=>a+b,0);

// One trait with buttons that add to a single layer of the draft.
function Step({name,value,added,set,note,full}) {
  return <div className="row"><span>{name}{note && <small> · {note}</small>}</span>
    <span className="step"><button aria-label={'Lower '+name} disabled={!added} onClick={()=>set(added-1)}>−</button>
      <output>{value}</output>
      <button aria-label={'Raise '+name} disabled={full} onClick={()=>set(added+1)}>+</button></span></div>;
}

function Mortal({d,patch,section}) {
  const isAttr=section==='attributes', groups=isAttr?attributes:allAbilities, base=isAttr?1:0;
  return <section><h2>{title(section)} · Second Life</h2>
    <p>The person before the union. {isAttr?'Add '+pools.attributes.join(' / ')+' dots in any priority order. Every Attribute begins at one.':
      'Allocate '+pools.abilities.join(' / ')+' dots in any priority order, up to three per Ability.'}</p>
    <div className="three trait-groups">{Object.entries(groups).map(([group,names])=><div key={group}>
      <h3>{group} · {sum(names.map(n=>d.mortal[section][n]||0))}</h3>
      {names.map(name=><div className="trait" key={name}>
        <div className="row"><span>{name}</span><Dots label={name} min={base} max={isAttr?5:3} value={base+(d.mortal[section][name]||0)}
          set={v=>patch(['mortal',section,name],v-base)}/></div>
        <input aria-label={name+' speciality'} placeholder="Speciality" value={d.specialities[name]} onChange={e=>patch(['specialities',name],e.target.value)}/>
      </div>)}
    </div>)}</div>
  </section>;
}

function MortalBackgrounds({d,patch}) {
  return <section><h2>Backgrounds · Second Life</h2>
    <p>{sum(Object.values(d.mortal.backgrounds))} / {points.backgrounds} points. More Backgrounds open up after the rebirth.</p>
    {mortalBackgrounds.map(name=><div className="row" key={name}><span>{name}</span>
      <Dots label={name} max={3} value={d.mortal.backgrounds[name]||0} set={v=>patch(['mortal','backgrounds',name],v)}/></div>)}
  </section>;
}

function Rebirth({d,patch,sheet}) {
  const barred=amenti[d.identity.amenti]?.without||[];
  const value=(section,name)=>section==='backgrounds'?sheet.backgrounds.find(r=>r.name===name)?.value||0:sheet[section][name];
  function layer(section,label,groups) {
    const used=sum(Object.values(d.reborn[section])), all=points.reborn[section];
    return <section key={section}><h2>{label} · {used} / {all}</h2>
      {Object.entries(groups).map(([group,names])=><div key={group}>{group && <h3>{group}</h3>}
        {names.map(name=><Step key={name} name={name} value={value(section,name)} added={d.reborn[section][name]||0}
          note={barred.includes(name)?'not for the '+d.identity.amenti:''}
          full={used>=all || value(section,name)>=5 || barred.includes(name)} set={v=>patch(['reborn',section,name],v)}/>)}
      </div>)}
    </section>;
  }
  return <>
    <section><h2>Rebirth</h2><p>The tem-akh joins the mortal and adds to what was there. Abilities may now pass three.</p></section>
    <div className="three">{layer('attributes','Attributes',attributes)}{layer('abilities','Abilities',allAbilities)}{layer('backgrounds','Backgrounds',{'':backgrounds})}</div>
  </>;
}

function Hekau({d,patch,sheet}) {
  const [pick,setPick]=useState(''), [variety,setVariety]=useState('');
  const favored=amenti[d.identity.amenti]?.path;
  const open=SPELLS.filter(s=>s.level<=sheet.hekau[s.path] && (VARIETIES.test(s.name) || !d.spells.includes(s.name)));
  const chosen=open.find(s=>s.name===pick), several=chosen && VARIETIES.test(chosen.name);
  const labels=[...new Set(open.map(s=>s.path+' '+s.level))];
  return <div className="two">
    <section><h2>Hekau · {sum(Object.values(d.hekau))} / {points.hekau}</h2>
      <p>{favored?'One dot belongs in '+favored+', the path of the '+d.identity.amenti+'.':'Any path is open to the '+(d.identity.amenti||'character')+'.'} No path may exceed Balance, now {sheet.balance}. Raise Balance under Freebies to go further.</p>
      {hekau.map(name=><div className="row" key={name}><span>{name}{name===favored && <small> · favored</small>}</span>
        <Dots label={name} max={3} value={d.hekau[name]||0} set={v=>patch(['hekau',name],v)}/></div>)}
    </section>
    <section><h2>Spells and rituals</h2>
      <p>Two level one spells and two level one rituals are free. Each further one costs a freebie point.</p>
      {d.spells.map((name,i)=><div className="row" key={name}><span>{name}<small> · {findSpell(name) && facts(findSpell(name))}</small></span>
        <button aria-label={'Remove '+name} onClick={()=>patch(['spells'],d.spells.filter((_,j)=>j!==i))}>Remove</button></div>)}
      {open.length ? <>
        <label>Add from the rulebook<select value={chosen?pick:''} onChange={e=>{setPick(e.target.value);setVariety('');}}>
          <option value="">Choose…</option>
          {labels.map(label=><optgroup key={label} label={label}>
            {open.filter(s=>s.path+' '+s.level===label).map(s=><option key={s.name} value={s.name}>{s.name} · {s.kind}</option>)}
          </optgroup>)}
        </select></label>
        {chosen && <p>{facts(chosen)}</p>}
        {several && <label>Variety<input value={variety} onChange={e=>setVariety(e.target.value)}/></label>}
        <button disabled={!chosen || (several && !variety.trim())} onClick={()=>{
          patch(['spells'],[...d.spells,several?pick+': '+variety.trim():pick]);
          setPick('');setVariety('');
        }}>Add</button>
      </> : <p>Put a dot in a path to see what it teaches.</p>}
    </section>
  </div>;
}

function Merits({d,patch}) {
  const type=d.identity.amenti;
  function list(kind,label,book) {
    const rows=d[kind], set=next=>patch([kind],next);
    return <section key={kind}><h2>{label} · {sum(rows.map(r=>r.points||0))}</h2>
      {rows.map((row,i)=>{
        const listed=Object.hasOwn(book,row.name);
        const edit=change=>set(rows.map((r,j)=>j===i?{...r,...change}:r));
        return <div className="row merit-row" key={i}>
          {listed?<span>{row.name} · {row.points}</span>:<>
            <input aria-label={label+' '+(i+1)+' name'} placeholder="Name" value={row.name} onChange={e=>edit({name:e.target.value})}/>
            <input aria-label={label+' '+(i+1)+' points'} type="number" min={1} max={7} value={row.points||''} onChange={e=>edit({points:Number(e.target.value)})}/></>}
          <button aria-label={'Remove '+(row.name||label+' '+(i+1))} onClick={()=>set(rows.filter((_,j)=>j!==i))}>Remove</button>
        </div>;
      })}
      <label>Add from the rulebook<select value="" onChange={e=>set([...rows,{name:e.target.value,points:worth(kind,e.target.value,type)}])}>
        <option value="">Choose…</option>
        {Object.keys(book).filter(name=>!rows.some(r=>r.name===name)).map(name=><option key={name} value={name}>{name} · {worth(kind,name,type)}</option>)}
      </select></label>
      <button onClick={()=>set([...rows,{name:'',points:1}])}>+ Add another</button>
    </section>;
  }
  return <><section><h2>Merits and Flaws</h2><p>Optional. Merits cost freebie points. Flaws give up to {points.flaws} more.</p></section>
    <div className="two">{list('merits','Merits',merits)}{list('flaws','Flaws',flaws)}</div></>;
}

function Freebies({d,patch,result}) {
  const {sheet,left,mortalSpent}=result, barred=amenti[d.identity.amenti]?.without||[];
  const row=(section,name,value,max,key=[section,name])=><Step key={name} name={name} note={costs[section]+(costs[section]===1?' pt':' pts')}
    value={value} added={key.length===1?d.extras[key[0]]||0:d.extras[section][name]||0}
    full={value>=max || costs[section]>left || barred.includes(name)} set={v=>patch(['extras',...key],v)}/>;
  return <>
    <section><h2>Freebies · {left} left</h2>
      <p>{Math.min(points.mortal,mortalSpent)} / {points.mortal} spent on the Second Life: Attributes, Abilities, Willpower or {mortalBackgrounds.join(', ')}. The rest may go anywhere.</p>
      {row('balance','Balance',sheet.balance,3,['balance'])}
      {row('willpower','Willpower',sheet.willpower,10,['willpower'])}
      {hekau.map(name=>row('hekau',name,sheet.hekau[name],Math.min(3,sheet.balance)))}
      <p>Permanent Sekhem starts equal to Balance.</p>
    </section>
    <div className="three">
      <section><h2>Attributes</h2>{Object.values(attributes).flat().map(n=>row('attributes',n,sheet.attributes[n],5))}</section>
      <section><h2>Abilities</h2>{Object.values(allAbilities).flat().map(n=>row('abilities',n,sheet.abilities[n],5))}</section>
      <section><h2>Backgrounds</h2>{backgrounds.map(n=>row('backgrounds',n,sheet.backgrounds.find(r=>r.name===n)?.value||0,5))}</section>
    </div>
  </>;
}

export default function Creator({onDone,onCancel}) {
  const [d,setDraft]=useState(draft);
  const [step,go]=useState(0), [error,show]=useState('');
  const result=evaluate(d), {sheet}=result, last=steps.length-1;
  const bar=useRef(null);
  function patch(path,v) {
    setDraft(old=>{
      const next=withField(old,path,v);
      // Some Merits and Flaws are priced by Amenti.
      if (path[1]==='amenti') for (const kind of ['merits','flaws']) {
        next[kind]=next[kind].map(r=>({...r,points:worth(kind,r.name,v)??r.points}));
      }
      // A spell goes when its path no longer reaches it.
      if (path[0]==='hekau' || path[1]==='hekau') {
        const reach=evaluate(next).sheet.hekau;
        next.spells=next.spells.filter(name=>{const s=findSpell(name);return !s || s.level<=reach[s.path];});
      }
      return next;
    });
  }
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
    <header><div className="row"><strong>Mummy · {result.left} freebies left</strong><button data-back data-back-confirm="Stop creating this character? Your choices so far will be lost." onClick={onCancel}>Cancel</button></div>
      <nav ref={bar}>{steps.map((name,i)=><button key={name} aria-current={step===i} onClick={()=>go(i)}>{name}</button>)}</nav>
    </header>
    {step===0 && <Identity sheet={d} patch={patch}/>}
    {(step===1 || step===2) && <Mortal key={step} {...props} section={steps[step].toLowerCase()}/>}
    {step===3 && <MortalBackgrounds {...props}/>}
    {step===4 && <Rebirth {...props}/>}
    {step===5 && <Hekau {...props}/>}
    {step===6 && <Merits {...props}/>}
    {step===7 && <Freebies {...props}/>}
    {step===last && <section>
      <h2>{sheet.identity.name || 'Review your mummy'}</h2>
      <p>{sheet.identity.amenti} · Balance {sheet.balance} · Willpower {sheet.willpower} · Sekhem {sheet.sekhem}</p>
      <p>{hekau.filter(n=>sheet.hekau[n]).map(n=>n+' '+sheet.hekau[n]).join(' · ')}</p>
      {d.spells.length>0 && <p>{d.spells.join(', ')}</p>}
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
