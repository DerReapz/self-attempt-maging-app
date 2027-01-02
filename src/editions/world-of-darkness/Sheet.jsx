import SheetShell from '../SheetShell.jsx';
import { withField } from '../withField.js';
import InventoryPage from '../InventoryPage.jsx';
import HistoryPage from '../history/HistoryPage.jsx';
import ExperienceLog from '../ExperienceLog.jsx';
import { historyOf } from '../experienceLog.js';
import { balance } from '../mage-ascension-2e/experience.js';
import Section, { AddSection, Guide, newSection } from './Section.jsx';
import { MOST, gameName, validate } from './schema.js';
import { useState } from 'react';

const {append,award}=historyOf(validate);
const leaf={
  story:[['History','history',12]], journals:[], chart:'Group chart',
  bio:[['Age','trueAge'],['Apparent age','apparentAge'],['Date of birth','dob'],['Hair','hair'],['Eyes','eyes'],['Race','race'],
    ['Nationality','nationality'],['Height','height'],['Weight','weight'],['Sex','sex']],
  description:[['Description','appearance',10]],
};

function Spend({sheet,submit,clear}) {
  const [amount,setAmount]=useState(''), [on,setOn]=useState('');
  const cost=Number(amount), xp=balance(sheet);
  const ready=Number.isSafeInteger(cost) && cost>0 && cost<=xp && on.trim();
  return <section><h2>Record spending</h2>
    <p>The app does not know the prices of this game. Look them up, enter what was paid, and raise the trait on the sheet yourself.</p>
    <label>XP spent<input type="number" min="1" step="1" value={amount} onChange={e=>{setAmount(e.target.value);clear();}}/></label>
    <label>Spent on<input value={on} onChange={e=>{setOn(e.target.value);clear();}}/></label>
    <button disabled={!ready} onClick={()=>submit(()=>append(sheet,-cost,on.trim()),()=>{setAmount('');setOn('');})}>Spend XP</button>
    {cost>xp && <p>Only {xp} XP are left.</p>}
  </section>;
}
const Game=({sheet,patch})=><section className="wd"><h2>Character</h2><div className="wd-rows">
  {[['Character name',['identity','name'],MOST.name],['Game',['game','name'],MOST.title],['Edition',['game','edition'],MOST.title]].map(([label,path,most])=>
    <label key={label}>{label}<input maxLength={most} value={sheet[path[0]][path[1]]} onChange={e=>patch(path,e.target.value)}/></label>)}
</div></section>;

const amount=s=>s.kind==='table'?s.rows.filter(r=>r.cells.some(c=>c.trim())).length:s.rows.filter(r=>r.text.trim() && s.kind!=='health' || r.value>s.low || r.used).length;
function Overview({sheet,page,open}) {
  const entry=(value,title,note)=><button key={value} onClick={()=>open(value)}><span>{title}</span><small>{note} ›</small></button>;
  return <div className="wd-sheets">
    {page===0 && [entry('0:identity','Character',sheet.identity.name || 'Name and game'),
      ...sheet.sections.map((s,i)=>entry('0:'+i,s.title || 'Section '+(i+1),s.kind==='health'?(amount(s)?amount(s)+' marked':'Unhurt'):s.rows.length?amount(s)+' of '+s.rows.length:'Empty')),
      entry('0:all','The whole sheet','All sections')]}
    {page===1 && entry('1:guide','Creating a character',sheet.guide.length+(sheet.guide.length===1?' note':' notes'))}
    {page===2 && entry('2:possessions','Possessions',[...sheet.gearCarried,...sheet.equipmentOwned].filter(v=>v.trim()).length+' items')}
    {page===3 && [['3:history','History'],['3:description','Description'],['3:cabal','Group chart'],['3:sketch','Character sketch']].map(([v,t])=>entry(v,t,''))}
  </div>;
}

function Screen({tab,part,panel,phone,props,charId,sheet,setSheet,commit,card,settings}) {
  if (tab===4) return <ExperienceLog sheet={sheet} commit={commit} award={award} starting="Starting with an existing character?" note="Prices differ from game to game.">
    {(submit,clear)=><Spend sheet={sheet} submit={submit} clear={clear}/>}</ExperienceLog>;
  if (tab===1) return <Guide guide={sheet.guide} game={gameName(sheet)}/>;
  if (tab===2) return <InventoryPage panel="possessions" charId={charId} sheet={sheet} setSheet={setSheet} card={card} hideVehicles
    notes={[]} possessions={[['other','Other possessions']]} place={['','',[]]}/>;
  if (tab===3) return <HistoryPage panel={phone?panel:null} sheet={sheet} setSheet={setSheet} card={card} leaf={leaf}/>;
  const sections=fn=>setSheet(s=>({...s,sections:fn(s.sections)}));
  const show=i=><Section key={i} section={sheet.sections[i]} update={fn=>sections(list=>list.map((s,j)=>i===j?fn(s):s))}
    remove={()=>sections(list=>list.filter((_,j)=>i!==j))}/>;
  const add=<AddSection count={sheet.sections.length} add={()=>sections(list=>[...list,newSection()])}/>;
  if (phone && part==='identity') return <><Game {...props}/>{add}<button className="edition-switch" onClick={settings}>Character edition</button></>;
  if (phone && sheet.sections[part]) return show(Number(part));
  return <><Game {...props}/>{sheet.sections.map((_,i)=>show(i))}{add}</>;
}

const book={
  label:gameName,unnamed:'Unnamed character',validate,Overview,Screen,
  settle:sheet=>sheet,change:withField,
  rulebook:sheet=>('world-of-darkness '+gameName(sheet)).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60).replace(/-$/,''),
  pages:['Character','Rules','Inventory','History'],
  tools:[[4,'XP','Experience']],
  menu:sheet=>[
    ['Character',[['0:identity','Name and game'],...sheet.sections.map((s,i)=>['0:'+i,s.title || 'Section '+(i+1)]),['0:all','The whole sheet']]],
    ['Rules',[['1:guide','Creating a character']]],
    ['Inventory',[['2:possessions','Possessions']]],
    ['History',[['3:history','History'],['3:description','Description'],['3:cabal','Group chart'],['3:sketch','Character sketch']]],
  ],
};
export default function Sheet(props) { return <SheetShell {...props} book={book}/>; }
