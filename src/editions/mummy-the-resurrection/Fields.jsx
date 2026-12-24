import { useState } from 'react';
import { Dots, Frame } from '../mage-ascension-2e/Fields.jsx';
import { allAbilities, amenti, attributes, backgrounds, choices, damage, extraAbilities, health, hekau, identity, tables } from './schema.js';
import { SPELLS, findSpell } from './hekau.js';
import './mummy.css';

export { Dots, Frame };
export const title=s=>s[0].toUpperCase()+s.slice(1);
export const signed=n=>n<0?'−'+-n:String(n);
const extra=new Set(Object.values(extraAbilities).flat());

export function Identity({sheet,patch}) {
  const type=amenti[sheet.identity.amenti];
  return <section><h2>Identity</h2><div className="three identity nine">
    {identity.map(k=>{
      const props={value:sheet.identity[k],onChange:e=>patch(['identity',k],e.target.value)};
      return <label key={k}>{k==='name'?'Character name':title(k)}
        {choices[k]?<select {...props} aria-label={title(k)}>
          <option value="">Choose…</option>
          {props.value && !choices[k].includes(props.value) && <option>{props.value}</option>}
          {choices[k].map(v=><option key={v}>{v}</option>)}
        </select>:<input {...props}/>}
      </label>;
    })}
  </div>
  {type && <div>
    <h3>{sheet.identity.amenti} · {type.title}</h3>
    <p>{type.path?'Favored path: '+type.path+'.':'No favored path.'} {type.soul && 'New '+type.soul+'. '}{type.without && 'Cannot take '+type.without.join(', ')+'. '}</p>
    <p>Gift · {type.gift}</p><p>Burden · {type.burden}</p><p>Rulebook p. {type.page}</p>
  </div>}
  </section>;
}

export function Traits({section,sheet,patch,phone=false,table,setTable}) {
  const [open,setOpen]=useState({});
  const isAttr=section==='attributes', groups=isAttr?attributes:allAbilities;
  const text=sheet.specialities;
  const max=name=>isAttr?Math.max(5,sheet.balance,sheet.attributes[name]):5;
  return <section><h2>{title(section)}</h2>
    {phone && <p>Tap a name to edit its speciality.</p>}
    {phone && <div className="category-switch">{Object.keys(groups).map((name,i)=>
      <button key={name} aria-pressed={table===i} onClick={e=>{setTable(i);e.currentTarget.closest('.second').scrollTop=0;}}>{name}</button>)}</div>}
    <div className="three trait-groups">{Object.entries(groups).filter((_,i)=>!phone || i===table).map(([group,names])=><div key={group}>
      {!phone && <h3>{group}</h3>}
      {names.map(name=>{
        const shown=open[name] ?? !!text[name];
        return <div className="trait" key={name}>
          <div className="row">{phone ? <button className="trait-name" aria-label={name+' speciality editor'} aria-expanded={shown}
            onClick={()=>setOpen(o=>({...o,[name]:!shown}))}>{name} <span aria-hidden="true">{shown?'−':'+'}</span></button> : <span>{name}</span>}
            <Dots label={name} max={max(name)} value={sheet[section][name]} set={v=>patch([section,name],v)}/></div>
          {(!phone || shown) && <input aria-label={name+' speciality'} placeholder="Speciality" value={text[name]}
            onChange={e=>{if(phone) setOpen(o=>({...o,[name]:true}));patch(['specialities',name],e.target.value);}}/>}
        </div>;
      })}
    </div>)}</div>
    {!isAttr && <p>{[...extra].filter(n=>!phone || Object.values(allAbilities)[table].includes(n)).join(', ')} print under Other Traits.</p>}
  </section>;
}

export function RatedRows({sheet,patch,other=false,from=0,to=99}) {
  const key=other?'otherTraits':'backgrounds';
  return <section><h2>{other?'Other Traits':'Backgrounds'}</h2>
    {!other && <datalist id="mummy-backgrounds">{backgrounds.map(name=><option key={name} value={name}/>)}</datalist>}
    {sheet[key].map((r,i)=>{
      if (i<from || i>=to) return null;
      const label=(other?'Other trait ':'Background ')+(i+1);
      return <div key={i} className="row">
        <input list={other?undefined:'mummy-backgrounds'} aria-label={label} placeholder={label} value={r.name} onChange={e=>patch([key,i,'name'],e.target.value)}/>
        <Dots label={label} value={r.value} set={v=>patch([key,i,'value'],v)}/>
      </div>;
    })}
  </section>;
}

const SpellNames=()=><datalist id="mummy-spells">{SPELLS.map(s=><option key={s.name} value={s.name}>{s.path+' '+s.level}</option>)}</datalist>;
export const facts=s=>s.path+' '+s.level+' · '+s.kind+' · '+s.trait+', difficulty '+s.difficulty+' · Sekhem '+s.sekhem+' · p. '+s.page;

export function Hekau({sheet,patch}) {
  const favored=amenti[sheet.identity.amenti]?.path;
  return <div className="two"><section><h2>Hekau</h2>
    {hekau.map(name=><div className="trait" key={name}><div className="row">
      <span>{name}{name===favored && <small> · favored</small>}</span>
      <Dots label={name} value={sheet.hekau[name]} set={v=>patch(['hekau',name],v)}/>
    </div></div>)}
    {hekau.some(name=>sheet.hekau[name]>sheet.balance) && <p>No path may exceed Balance, which is {sheet.balance}.</p>}
  </section><section><h2>Spells and rituals at hand</h2><SpellNames/>
    {sheet.spellNotes.map((v,i)=><input key={i} list="mummy-spells" aria-label={'Spell or ritual at hand '+(i+1)} value={v}
      onChange={e=>patch(['spellNotes',i],e.target.value)}/>)}
    <p>The full list is on Sheet II.</p>
  </section></div>;
}

function Boxes({name,rating,values,update}) {
  return <><small className="will-label">{name} remaining · {values.filter(v=>v===1).length}/{rating}</small>
    <div className="dots" role="group" aria-label={name+' spending'}>{values.map((v,i)=>
      <button key={i} type="button" className={'will w'+v} disabled={!v} aria-pressed={v===2}
        aria-label={name+' box '+(i+1)+' '+['unavailable','available','spent'][v]} onClick={()=>update(i,v===1?2:1)}>
        <span>{v===2?'×':''}</span></button>)}</div></>;
}
export function Advantages({sheet,patch}) {
  return <div className="three">
    <section><h2>Advantages</h2>
      <div className="arete"><h3>Balance · {sheet.balance}</h3><Dots label="Balance" min={1} max={10} value={sheet.balance} set={v=>patch(['balance'],v)}/></div>
      {[['willpower','willBoxes'],['sekhem','sekhemBoxes']].map(([key,boxes])=><div key={key} className={key==='sekhem'?'willpower sekhem':key}>
        <h3>{title(key)} · {sheet[key]}</h3>
        <Dots label={title(key)} max={10} value={sheet[key]} set={v=>patch([key],v)}/>
        <Boxes name={title(key)} rating={sheet[key]} values={sheet[boxes]} update={(i,v)=>patch([boxes,i],v)}/>
      </div>)}
      <p>Tap a box to spend or restore one point.</p>
      {sheet.sekhem>sheet.balance && <p>Permanent Sekhem may not exceed Balance, which is {sheet.balance}.</p>}
    </section>
    <section><h2>Health</h2>{health.map(([label,penalty],i)=><div className="row health-row" key={label}>
      <span>{label}{penalty?' · '+signed(penalty):''}</span>
      <button aria-label={label+' '+damage[sheet.health[i]]} onClick={()=>patch(['health',i],(sheet.health[i]+1)%4)}>{['□','⧄','☒','✱'][sheet.health[i]]}</button>
    </div>)}
      <p>Slash · bashing. Cross · lethal. Star · aggravated.</p>
    </section>
    <section><h2>Experience</h2>
      <label>Experience notes<textarea rows={3} value={sheet.experience} onChange={e=>patch(['experience'],e.target.value)}/></label>
    </section>
  </div>;
}

function Table({name,label=title(name),list,sheet,patch,note}) {
  const cols=tables[name][1];
  return <section><h2>{label}</h2><div style={{overflowX:'auto'}}><table className="entry-table">
    <thead><tr>{cols.map(c=><th key={c}>{c}</th>)}</tr></thead>
    <tbody>{sheet[name].map((r,i)=><tr key={i}>{cols.map((c,j)=><td key={c} data-label={c}>
      <input list={j===0?list:undefined} style={{minWidth:j===0?125:68}} aria-label={title(name)+' '+(i+1)+' '+c} value={r[c]} onChange={e=>patch([name,i,c],e.target.value)}/>
      {j===0 && note?.(r)}
    </td>)}</tr>)}</tbody>
  </table></div></section>;
}
export function Details({sheet,patch,part}) {
  const props={sheet,patch}, show=name=>!part || part===name;
  return <>
    {show('merits') && <div className="two"><Table name="merits" {...props}/><Table name="flaws" {...props}/></div>}
    {show('traits') && <div className="two"><RatedRows {...props} other from={6}/></div>}
    {show('spells') && <><SpellNames/><Table name="spells" label="Spells and rituals" list="mummy-spells" {...props} note={r=>{
      const spell=findSpell(r.Name);
      return spell && <small>{facts(spell)}</small>;
    }}/></>}
    {show('weapons') && <><Table name="weapons" {...props}/>
      <section><h2>Armour</h2><div className="two">{['class','rating','penalty','description'].map(key=>
        <label key={key}>{title(key)}<input value={sheet.armor[key]} onChange={e=>patch(['armor',key],e.target.value)}/></label>)}</div></section></>}
  </>;
}
