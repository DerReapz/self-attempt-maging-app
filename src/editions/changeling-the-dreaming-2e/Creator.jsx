import { useState } from 'react';
import CreatorFrame from '../CreatorFrame.jsx';
import { ID, abilities, attributes, backgrounds, bonus, realms, tracks } from './schema.js';
import { costs, draft, evaluate, points, pools } from './creation.js';
import { arts } from './arts.js';
import { flaws, merits, prices } from './traits.js';
import { Dots, Identity, Threshold, artFacts, realmFacts, title } from './Fields.jsx';
import { Allocation, Step } from '../SheetFields.jsx';
import { withField } from '../SheetShell.jsx';

const steps=['Identity','Attributes','Abilities','Backgrounds','Arts & Realms','Merits','Freebies','Review'];
const sum=list=>list.reduce((a,b)=>a+b,0);
const plus=d=>Object.entries(bonus(d.identity)).map(([name,n])=>name+' +'+n).join(', ');

function Chart({d,patch,section}) {
  const isAttr=section==='attributes', gift=isAttr && bonus(d.identity);
  return <section><h2>{title(section)}</h2>
    <p>{isAttr?'Add '+pools.attributes.join(' / ')+' dots in any priority order. Every Attribute begins at one.':
      'Allocate '+pools.abilities.join(' / ')+' dots in any priority order, up to three per Ability.'}</p>
    {isAttr && plus(d) && <p>The {d.identity.kith.toLowerCase()} then adds {plus(d)}, even above five.</p>}
    <Allocation groups={isAttr?attributes:abilities} given={d.own[section]} base={isAttr?1:0} max={isAttr?5:3} specialities={d.specialities} patch={patch} layer={['own',section]}
      note={name=>isAttr && gift[name] && 'kith +'+gift[name]}/>
  </section>;
}

// Dots from one of the chart's smaller pools.
function Pool({d,patch,section,label,names,facts,children}) {
  const given=d.own[section];
  return <section><h2>{label} · {sum(Object.values(given))} / {points[section]}</h2>
    {names.map(name=>{
      const note=facts?.(name,given[name]||0);
      return <div key={name}><div className="row"><span>{name}</span><Dots label={name} value={given[name]||0} set={v=>patch(['own',section,name],v)}/></div>
        {note && <small>{note}</small>}</div>;
    })}
    {children}
  </section>;
}

function Merits({d,patch,result}) {
  function list(kind,label,book) {
    const rows=d[kind], set=next=>patch([kind],next);
    return <section key={kind}><h2>{label} · {sum(rows.map(r=>r.points||0))}</h2>
      {rows.map((row,i)=>{
        const known=prices(kind,row.name), {low,high}=known??{low:1,high:7};
        const edit=change=>set(rows.map((r,j)=>j===i?{...r,...change}:r));
        return <div className="row merit-row" key={i}>
          {known?<span>{row.name}<small> · p. {book[row.name][0]}{low===high && ' · '+low+(low===1?' pt':' pts')}</small></span>:
            <input aria-label={label+' '+(i+1)+' name'} placeholder="Name" value={row.name} onChange={e=>edit({name:e.target.value})}/>}
          {low!==high && <input aria-label={(known?row.name:label+' '+(i+1))+' points'} type="number" min={low} max={high} value={row.points||''} onChange={e=>edit({points:Number(e.target.value)})}/>}
          <button aria-label={'Remove '+(row.name||label+' '+(i+1))} onClick={()=>set(rows.filter((_,j)=>j!==i))}>Remove</button>
        </div>;
      })}
      <label>Add from the rulebook<select value="" onChange={e=>set([...rows,{name:e.target.value,points:prices(kind,e.target.value).low}])}>
        <option value="">Choose…</option>
        {Object.keys(book).filter(name=>!rows.some(r=>r.name===name)).sort().map(name=>{
          const {low,high}=prices(kind,name);
          return <option key={name} value={name}>{name} · {low===high?low:low+'–'+high}</option>;
        })}
      </select></label>
      <button onClick={()=>set([...rows,{name:'',points:1}])}>+ Add another</button>
    </section>;
  }
  return <><section><h2>Merits and Flaws · {result.left} freebies left</h2><p>Optional. Merits cost freebie points. Flaws give up to {points.flaws} more.</p></section>
    <div className="two">{list('merits','Merits',merits)}{list('flaws','Flaws',flaws)}</div></>;
}

function Freebies({d,patch,result}) {
  const {sheet,left}=result;
  const base=(section,name)=>(section==='attributes'?1:0)+(d.own[section][name]||0)+(d.extras[section][name]||0);
  const row=(section,name)=><Step key={name} name={name} note={costs[section]+(costs[section]===1?' pt':' pts')}
    value={section==='attributes'?sheet.attributes[name]:base(section,name)} added={d.extras[section][name]||0}
    full={base(section,name)>=5 || costs[section]>left} set={v=>patch(['extras',section,name],v)}/>;
  const group=(section,label,names)=><section key={section}><h2>{label}</h2>{names.map(name=>row(section,name))}</section>;
  return <>
    <section><h2>Freebies · {left} left</h2>
      {tracks.map(key=><Step key={key} name={title(key)} note={costs[key]+' pts'} value={sheet[key]} added={d.extras[key]}
        full={sheet[key]>=10 || costs[key]>left} set={v=>patch(['extras',key],v)}/>)}
      <p>{result.gained?points.freebies+' points and '+result.gained+' from Flaws. ':''}Freebies cannot change Banality, now {sheet.banality}.</p>
    </section>
    <div className="three">
      {group('attributes','Attributes',Object.values(attributes).flat())}
      {group('abilities','Abilities',Object.values(abilities).flat())}
      <div>{group('arts','Arts',Object.keys(arts))}{group('realms','Realms',realms)}{group('backgrounds','Backgrounds',backgrounds)}</div>
    </div>
  </>;
}

export default function Creator({onDone,onCancel}) {
  const [d,setDraft]=useState(draft);
  const result=evaluate(d), {sheet}=result;
  const patch=(path,v)=>setDraft(old=>withField(old,path,v));
  const props={d,patch,result};
  const dotted=rows=>rows.filter(([,n])=>n).map(([name,n])=>name+' '+n).join(', ');
  const summary=<>
      <p>{[sheet.identity.court,sheet.identity.seeming,sheet.identity.kith,sheet.identity.house].filter(Boolean).join(' · ')}</p>
      <p>Glamour {sheet.glamour} · Willpower {sheet.willpower} · Banality {sheet.banality}</p>
      <p>{dotted([...sheet.arts.map(r=>[r.name,r.value]),...Object.entries(sheet.realms)])}</p>
      <p>{sheet.otherTraits.filter(Boolean).join(', ')}</p>
  </>;
  return <CreatorFrame id={ID} label="Changeling" unnamed="Review your changeling" steps={steps} result={result} summary={summary} onDone={onDone} onCancel={onCancel}>{step=><>
    {step===0 && <><Identity sheet={d} patch={patch}/><Threshold sheet={d} patch={patch}/></>}
    {(step===1 || step===2) && <Chart key={step} {...props} section={steps[step].toLowerCase()}/>}
    {step===3 && <Pool {...props} section="backgrounds" label="Backgrounds" names={backgrounds}><p>Chimera can be bought for a companion and for an item. Rulebook pp. 146–150.</p></Pool>}
    {step===4 && <div className="two">
      <Pool {...props} section="arts" label="Arts" names={Object.keys(arts)} facts={(name,level)=>artFacts(sheet,name,level)}/>
      <Pool {...props} section="realms" label="Realms" names={realms} facts={(name,level)=>realmFacts(sheet,name,level)}><p>An Art works on the kinds of targets its Realms cover. Rulebook pp. 188–189.</p></Pool>
    </div>}
    {step===5 && <Merits {...props}/>}
    {step===6 && <Freebies {...props}/>}
  </>}</CreatorFrame>;
}
