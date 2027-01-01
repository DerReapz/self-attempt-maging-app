import { useState } from 'react';
import { Dots } from '../mage-ascension-2e/Fields.jsx';
import { withField } from '../withField.js';
import { MOST, emptyRow, kinds, marks, section as tidy, symbols } from './schema.js';
import './world.css';

function Count({label,value,low=0,high,set}) {
  return <span className="step"><button type="button" aria-label={'Lower '+label} disabled={value<=low} onClick={()=>set(value-1)}>−</button>
    <output>{value}</output>
    <button type="button" aria-label={'Raise '+label} disabled={value>=high} onClick={()=>set(value+1)}>+</button></span>;
}
const Rating=({label,section:{low,high},value,set})=>high>10 ? <Count label={label} value={value} low={low} high={high} set={set}/> :
  <Dots label={label} min={low} max={high} value={value} set={set}/>;

// Names, rows and size of a section. An AI can misread them, and house rules differ.
function Layout({section,update,remove}) {
  const {kind,rows}=section, table=kind==='table', rated=['ratings','named','pool'].includes(kind);
  // Sizes go through the schema, which keeps every value within them.
  const shape=patch=>update(()=>tidy({...section,...patch}));
  const number=(label,key,low,high)=><label>{label}<select value={section[key]} onChange={e=>shape({[key]:Number(e.target.value),
    rows:rows.map(r=>({...r,value:Math.min(r.value,key==='high'?Number(e.target.value):r.value)}))})}>
    {Array.from({length:high-low+1},(_,i)=>low+i).map(n=><option key={n}>{n}</option>)}</select></label>;
  return <div className="wd-layout">
    <label>Heading<input value={section.title} maxLength={MOST.title} onChange={e=>update(s=>({...s,title:e.target.value}))}/></label>
    <div className="wd-sizes">
      <label>Kind<select value={kind} onChange={e=>shape({kind:e.target.value,high:undefined,columns:['Name','Notes'],
        rows:rows.map(r=>table?{name:r.cells[0],text:r.cells.slice(1).filter(Boolean).join(' · ')}:e.target.value==='table'?{cells:[r.name,r.text]}:r)})}>
        {Object.entries(kinds).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
      {rated && number('Lowest','low',0,Math.min(10,section.high))}
      {rated && number('Most','high',Math.max(1,section.low),Math.max(20,section.high))}
    </div>
    {(table?section.columns:rows).map((r,i)=>{
      const label=(table?'Column ':'Name ')+(i+1);
      return <div className="row" key={i}>
        <input aria-label={label} placeholder={label} maxLength={MOST.name} value={table?r:r.name}
          onChange={e=>update(s=>table?withField(s,['columns',i],e.target.value):withField(s,['rows',i,'name'],e.target.value))}/>
        <button type="button" aria-label={'Remove '+(table?r:r.name || label)} disabled={table && section.columns.length<2}
          onClick={()=>update(s=>table?{...s,columns:s.columns.filter((_,j)=>j!==i),rows:s.rows.map(x=>({cells:x.cells.filter((_,j)=>j!==i)}))}:
            {...s,rows:s.rows.filter((_,j)=>j!==i)})}>✕</button>
      </div>;
    })}
    <div className="row">
      <button type="button" disabled={table?section.columns.length>=MOST.columns:rows.length>=MOST.rows}
        onClick={()=>update(s=>table?{...s,columns:[...s.columns,''],rows:s.rows.map(x=>({cells:[...x.cells,'']}))}:{...s,rows:[...s.rows,emptyRow(s)]})}>+ Add {table?'column':'trait'}</button>
      <button type="button" onClick={()=>window.confirm('Remove “'+(section.title || 'this section')+'” with everything in it?') && remove()}>Remove section</button>
    </div>
  </div>;
}

// One section of a sheet. `update` gets a function from the old section to the new one.
export default function Section({section,update,remove}) {
  const [layout,setLayout]=useState(false);
  const {kind,title,rows}=section, name=title || 'Section';
  const set=(i,key,value)=>update(s=>withField(s,['rows',i,key],value));
  const own=['named','list','table'].includes(kind);
  function show(r,i) {
    const label=r.name || name+' '+(i+1);
    const note=(placeholder,rest)=><input aria-label={label+' '+placeholder.toLowerCase()} placeholder={placeholder} maxLength={MOST.text} value={r.text}
      onChange={e=>set(i,'text',e.target.value)} {...rest}/>;
    if (kind==='fields') return <label key={i}>{label}<input maxLength={MOST.text} value={r.text} onChange={e=>set(i,'text',e.target.value)}/></label>;
    if (kind==='notes') return <label key={i}>{label}<textarea rows={4} maxLength={MOST.text} value={r.text} onChange={e=>set(i,'text',e.target.value)}/></label>;
    if (kind==='list') return <input key={i} aria-label={label} maxLength={MOST.text} value={r.text} onChange={e=>set(i,'text',e.target.value)}/>;
    if (kind==='health') return <div className="row health-row" key={i}><span>{label}{r.text && ' · '+r.text}</span>
      <button type="button" aria-label={label+' '+marks[r.used]} onClick={()=>set(i,'used',(r.used+1)%4)}>{symbols[r.used]}</button></div>;
    if (kind==='pool') return <div className="trait" key={i}>
      <div className="row"><span>{label}</span><Rating label={label} section={section} value={r.value}
        set={v=>update(s=>withField(s,['rows',i],{...r,value:v,used:Math.min(r.used,v)}))}/></div>
      <div className="row"><small>{r.value-r.used} of {r.value} left</small><Count label={label+' left'} value={r.value-r.used} high={r.value} set={v=>set(i,'used',r.value-v)}/></div>
    </div>;
    return <div className="trait" key={i}>
      <div className="row">{kind==='named'?<input aria-label={name+' '+(i+1)} placeholder={name+' '+(i+1)} maxLength={MOST.name} value={r.name} onChange={e=>set(i,'name',e.target.value)}/>:<span>{label}</span>}
        <Rating label={label} section={section} value={r.value} set={v=>set(i,'value',v)}/></div>
      {(kind==='ratings' || r.name || r.text) && note(kind==='named'?'Note':'Speciality')}
    </div>;
  }
  return <section className={'wd wd-'+kind}>
    <div className="row wd-head"><h2>{name}</h2><button type="button" aria-expanded={layout} aria-label={(layout?'Finish changing ':'Change ')+name} onClick={()=>setLayout(v=>!v)}>{layout?'Done':'Change'}</button></div>
    {layout ? <Layout section={section} update={update} remove={remove}/> : kind==='table' ? <div style={{overflowX:'auto'}}><table className="entry-table">
      <thead><tr>{section.columns.map((c,j)=><th key={j}>{c}</th>)}</tr></thead>
      <tbody>{rows.map((r,i)=><tr key={i}>{r.cells.map((v,j)=><td key={j} data-label={section.columns[j]}>
        <input style={{minWidth:j?68:125}} aria-label={name+' '+(i+1)+' '+section.columns[j]} maxLength={MOST.text} value={v} onChange={e=>update(s=>withField(s,['rows',i,'cells',j],e.target.value))}/>
      </td>)}</tr>)}</tbody></table></div> : <div className="wd-rows">{rows.map(show)}</div>}
    {!layout && own && rows.length<MOST.rows && <button type="button" onClick={()=>update(s=>({...s,rows:[...s.rows,emptyRow(s)]}))}>+ Add line</button>}
    {!layout && kind==='health' && <p>Slash · bashing. Cross · lethal. Star · aggravated.</p>}
  </section>;
}
export const newSection=()=>tidy({title:'New section',kind:'ratings',rows:[{name:'New trait'}]});
export const AddSection=({count,add})=>count<MOST.sections && <section className="wd"><button type="button" onClick={add}>+ Add a section</button></section>;
export const Guide=({guide,game})=><section className="wd"><h2>Creating a character</h2>
  <p>{guide.length?'Read from the rulebook by an AI. The app does not check these rules, so look them up on the page when it matters.':
    'There are no notes from a rulebook on this sheet yet. Add your own here, or read the game again together with its rulebook.'}</p>
  {guide.map((g,i)=><div className="trait" key={i}><h3>{g.title || game}{g.page && <small> · p. {g.page}</small>}</h3><p className="wd-text">{g.text}</p></div>)}
</section>;
