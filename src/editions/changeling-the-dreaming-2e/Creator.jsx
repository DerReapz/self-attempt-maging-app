import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createCharacter } from '../CreatorFrame.jsx';
import { ID } from './schema.js';
import { draft, evaluate, fill, points, pools } from './creation.js';
import { columns } from './paper.js';
import { Frame, title } from './Fields.jsx';
import Paper, { Overflow } from './Paper.jsx';

const small=()=>window.matchMedia('(max-width: 720px)').matches;

// A new changeling is written straight onto the two pages of the rulebook's sheet. The bar
// above them counts the dots and freebies that are left.
export default function Creator({onDone,onCancel}) {
  const [sheet,setSheet]=useState(draft);
  const [open,setOpen]=useState(false), [error,show]=useState('');
  const [phone,setPhone]=useState(small), [near,setNear]=useState(null);
  const bar=useRef(null);
  const result=evaluate(sheet), errors=Object.entries(result.errors), {left}=result;
  const patch=(path,v)=>setSheet(old=>fill(old,path,v));
  useEffect(()=>{
    const media=window.matchMedia('(max-width: 720px)'), resize=()=>setPhone(media.matches);
    media.addEventListener('change',resize);
    return ()=>media.removeEventListener('change',resize);
  },[]);
  const close=phone && near?.page!=null && near;
  // Brings the tapped column to the left edge and the tapped height to the middle.
  useLayoutEffect(()=>{
    const root=bar.current.closest('.second');
    if (!close) {root.scrollTo(0,near?.back??0);return;}
    const page=root.querySelector('.paper-page').getBoundingClientRect(), first=bar.current.offsetHeight;
    root.scrollTo((close.x-6)/612*page.width,close.y*page.height-(root.clientHeight-first)/2);
  },[close]);
  function tap(e) {
    const root=bar.current.closest('.second');
    for (const page of e.currentTarget.parentNode.querySelectorAll('.paper-page')) {
      const r=page.getBoundingClientRect(), n=Number(page.dataset.page);
      if (e.clientY<r.top || e.clientY>r.bottom) continue;
      const x=(e.clientX-r.left)/r.width*612, starts=n?[61,314]:columns.map(c=>c.x);
      setNear({page:n,x:starts.filter(s=>s<=x).at(-1)??starts[0],y:(e.clientY-r.top)/r.height,back:root.scrollTop});
    }
  }
  function create() {
    if (!result.valid) {setOpen(true);return;}
    try {onDone(createCharacter(ID,result.sheet));}
    catch(e) {show(e.message);}
  }
  const props={sheet,patch,creating:true};
  return <Frame>
    <header ref={bar}>
      <div className="row"><strong>Changeling · {left} freebies left</strong>
        {close && <button data-back onClick={()=>setNear({...near,page:null})}>Whole sheet</button>}
        <button data-back={!close || undefined} data-back-confirm="Stop creating this character? Your choices so far will be lost." onClick={onCancel}>Cancel</button>
        <button className="primary" onClick={create}>Create</button></div>
      <div className="paper-left">
        {Object.entries(result.dots).map(([key,{used,of,extra}])=><span key={key} className={used===of?'done':''}
          title={pools[key]?pools[key].join(' / ')+' dots for the three columns, in any order':points[key]+' dots'}>{title(key)} {used}/{of}{extra?' +'+extra:''}</span>)}
        <button aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Hide':errors.length?'What is left':'Ready · notes'}</button>
      </div>
      {open && <div className="paper-open" role="status">
        {errors.map(([part,list])=><p key={part}><strong>{part}</strong> · {list.join(' ')}</p>)}
        {!errors.length && <p>All allocations complete.</p>}
        {result.warnings.map(text=><p key={text}>{text}</p>)}
        <p>Dots beyond the numbers above are paid with freebies: Attribute 5, Ability 2, Background 1, Art 5, Realm 3, Glamour 3, Willpower 2. Write Merits and Flaws under Other Traits.</p>
      </div>}
      {error && <p role="alert">{error}</p>}
    </header>
    {phone && !close && <p className="paper-help">Tap the part of the sheet you want to fill in.</p>}
    <div className={!phone?undefined:close?'paper-near':'paper-small'}>
      <Paper {...props} pages={close?[near.page]:undefined}/>
      {phone && !close && <button aria-label="Fill in this part of the sheet" onClick={tap}/>}
    </div>
    {!close && <Overflow {...props}/>}
  </Frame>;
}
