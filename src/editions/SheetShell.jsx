import { captureZoom, playZoom, stopZoom } from './zoom.js';
import { endZoom } from '../lib/pinch.js';
import Rulebook from '../rulebook/Rulebook.jsx';
import { useLayoutEffect, useEffect, useState, useRef } from 'react';
import { readRosterForUpdate, subscribe } from '../utils/storage.js';
import { saveCharacterEdits } from '../utils/rosterEdits.js';
import { exportToPDF } from '../utils/pdfExport.js';
import { adoptEdits } from '../lib/dmEdits.js';
import { withField } from './withField.js';
import PlayerCombat from '../combat/PlayerCombat.jsx';
import { useTurns } from '../combat/useTurns.js';
import { tracksOf } from '../tracks/tracks.js';
import { Frame } from './mage-ascension-2e/Fields.jsx';

const roman=['I','II','III','IV'];
const card={background:'var(--paper)',border:'1px solid var(--line)',padding:14,marginBottom:12,borderRadius:6,minWidth:0};
export { withField };
// The player's combat page, on every sheet whose health and pools the app knows. An edition's own combat
// page (tab 5, from 2nd Edition Mage) is part of it.
const COMBAT=6, RULES=5;
const placeOf=(menu,...wanted)=>wanted.find(value=>menu.some(([,items])=>items.some(([id])=>id===value)));

// `book` is one edition's sheet: its rules, section menu, page map and screens.
export default function SheetShell({book,charId,onBack,onEditionSettings}) {
  const {validate,Overview,Screen}=book;
  const [exportStatus, setExportStatus] = useState('');
  const [exporting, setExporting] = useState(false);
  const [record,setRecord]=useState(()=>readRosterForUpdate()[charId]);
  const [sheet,setSheet]=useState(record.sheet);
  const tools=tracksOf(record.editionId).health ? [[COMBAT,'Combat','Combat'],...book.tools.filter(([value])=>value!==RULES)] : book.tools;
  const fight=useTurns(charId);
  // Lights up on the other pages when it is this character's turn.
  const lit=value=>value===COMBAT && fight && fight.turn===fight.mine && tab!==COMBAT ? 'ft-now' : undefined;
  // A sheet that describes its own game has sections of its own.
  const menu=typeof book.menu==='function' ? book.menu(sheet) : book.menu;
  const label=typeof book.label==='function' ? book.label(sheet) : book.label;
  const [tab,select]=useState(0);
  const [phone,setPhone]=useState(()=>window.matchMedia('(max-width: 720px)').matches);
  const [part,setPart]=useState('identity');
  const [detail,setDetail]=useState('merits');
  useEffect(()=>{
    const media=window.matchMedia('(max-width: 720px)');
    const resize=()=>setPhone(media.matches);
    media.addEventListener('change',resize);
    return ()=>media.removeEventListener('change',resize);
  },[]);
  const [overview,setOverview]=useState(true);
  const [mapPage,setMapPage]=useState(0);
  const [panel,setPanel]=useState('');
  const header=useRef(null);
  const scroll=useRef([0,0,0,0]);
  const pendingScroll=useRef(null);
  const zoom=useRef(null);
  useEffect(()=>stopZoom,[]);
  const showingMap=phone && overview;
  function open(value,trigger) {
    const root=header.current.closest('.second');
    if (showingMap) scroll.current[mapPage]=root.scrollTop;
    // Only a tapped table zooms in. The section menu jumps straight there.
    stopZoom();
    zoom.current=trigger ? captureZoom(root,value) : null;
    root.toggleAttribute('data-zoomed',!!zoom.current);
    endZoom();
    const [page,section]=value.split(':');
    const isMap=page==='map';
    if (isMap) setMapPage(Number(section));
    else if (+page<4) setMapPage(+page);
    setPanel(section || '');
    if (page==='0') setPart(section);
    if (page==='1') setDetail(section);
    select(isMap?Number(section):Number(page));
    setOverview(isMap);
    pendingScroll.current=isMap?scroll.current[+section]:0;
    if (trigger) header.current.querySelector('button').focus({preventScroll:true});
  }
  useLayoutEffect(()=>{
    if (pendingScroll.current!==null) {
      header.current.closest('.second').scrollTop=pendingScroll.current;
      pendingScroll.current=null;
    }
    if (zoom.current) {
      const root=header.current.closest('.second'), move=zoom.current;
      zoom.current=null;
      if (move.layer) playZoom(root,move);
      else {
        const page=captureZoom(root,move.from);
        if (page) playZoom(root,page,true);
      }
    }
  });
  function navigate(event) { open(event.target.value); }
  function zoomOut() {
    open('map:'+mapPage);
    if (tab<4) zoom.current={from:tab+':'+(tab===0?part:tab===1?detail:panel)};
  }
  useEffect(()=>{
    if (!phone || overview) return;
    const escape=e=>{if(e.key==='Escape' && !e.defaultPrevented) zoomOut();};
    window.addEventListener('keydown',escape);
    return ()=>window.removeEventListener('keydown',escape);
  },[phone,overview,mapPage]);
  const [error,setError]=useState('');
  useEffect(()=>{
    if (!exportStatus || exporting) return;
    const timer=setTimeout(()=>setExportStatus(''),6000);
    return ()=>clearTimeout(timer);
  },[exportStatus,exporting]);
  const dirty=record.sheet!==sheet;
  const saved=useRef(record);
  const validation=validate(sheet);
  function save() {
    if (!dirty || saved.current.sheet===sheet) return true;
    try { return commit(sheet); }
    catch (e) { setError(e.message); return false; }
  }
  // Combat and XP changes must be written together against the original record.
  function commit(updated) {
    updated=book.settle(updated);
    const check=validate(updated);
    if (!check.valid) throw new Error(check.errors[0]);
    const next=saveCharacterEdits(charId,record,updated);
    saved.current=next;
    setRecord(next);
    setSheet(next.sheet);
    setError('');
    return true;
  }
  useEffect(()=>{
    if (!dirty) return;
    const timer=setTimeout(save,500);
    return ()=>clearTimeout(timer);
  },[sheet,dirty]);
  useEffect(()=>subscribe(roster=>{
    const next=roster[charId];
    // The DM's changes join whatever is being edited here.
    const adopt=adoptEdits(saved.current,next);
    if (adopt) {
      saved.current=next;
      setRecord(next);
      setSheet(s=>s===record.sheet ? next.sheet : adopt(s));
      return;
    }
    if (dirty || next?.editionId!==record.editionId || next.schemaVersion!==record.schemaVersion ||
        !next.sheet || (next.sheet.inventoryRevision===record.sheet.inventoryRevision &&
          JSON.stringify(next.sheet.xpLog)===JSON.stringify(record.sheet.xpLog)) ||
        !validate(next.sheet).valid) return;
    saved.current=next;
    setRecord(next);
    setSheet(next.sheet);
  }),[charId,dirty,record]);
  const props={sheet,patch:(path,v)=>setSheet(s=>book.change(s,path,v))};
  return <Frame player>
    <header ref={header}>
      <div className="row sheet-top">
        {phone && !overview ? <button data-back aria-label="Back to sheet" onClick={zoomOut}>‹ Sheet</button> :
          <button data-back onClick={()=>save() && onBack()}>Back</button>}
        <div className="sheet-name"><strong>{sheet.identity?.name || book.unnamed}</strong>
        {phone ? <small role="status">{label} · {dirty?'Unsaved':'Saved'}</small> : ' · '+label}</div>
        <button disabled={exporting} onClick={async () => {
          setExporting(true);
          setExportStatus('Preparing PDF…');
          try { setExportStatus(await exportToPDF({ ...record, sheet })); }
          catch (e) { setExportStatus('PDF export failed: ' + e.message); }
          finally { setExporting(false); }
        }}>{exporting ? 'Exporting…' : 'PDF'}</button>
      </div>
      {phone ? <div className="phone-nav" style={tools.length<2?{gridTemplateColumns:'minmax(0,1fr) auto'}:undefined}>
        <select aria-label="Sheet section" value={showingMap?'map:'+mapPage:tab===0?'0:'+part:tab===1?'1:'+detail:tab<4 && panel?tab+':'+panel:String(tab)} onChange={navigate}>
          {book.pages.map((name,i)=><option key={name} value={'map:'+i}>Sheet {roman[i]} · {name}</option>)}
          {menu.map(([group,items])=><optgroup key={group} label={group}>
            {items.map(([value,name])=><option key={value} value={value}>{name}</option>)}
          </optgroup>)}
          {tools.map(([value,,name])=><option key={value} value={value}>{name}</option>)}
        </select>
        {tools.map(([value,name])=>
          <button key={value} className={lit(value)} aria-pressed={tab===value} onClick={()=>open(String(value))}>{name}</button>)}
      </div> : <><div className="row"><small role="status">{dirty?'Unsaved changes':'Saved'}</small>
        {tools.map(([value,name])=>
          <button key={value} className={lit(value)} aria-pressed={tab===value} onClick={e=>{e.currentTarget.closest(".second").scrollTop=0;select(value);}}>{name}</button>)}
        <button onClick={()=>save() && onEditionSettings()}>Character edition</button></div>
      <nav>{roman.map((label,i)=>
        <button key={label} aria-current={i===tab} onClick={e=>{e.currentTarget.closest(".second").scrollTop=0;select(i);}}>Sheet {label}</button>)}</nav></>}
      {exportStatus && <div role="status">{exportStatus}</div>}
      {error && <div role="alert">{error} <button onClick={save}>Retry</button>
        <button onClick={()=>window.confirm('Discard unsaved changes?') && onBack()}>Discard</button></div>}
    </header>
    {!validation.valid?<p role="alert">This sheet needs review. {validation.errors[0]}</p>:showingMap?<>
      <nav aria-label="Sheet pages">{roman.map((label,i)=>
        <button key={label} aria-current={mapPage===i} onClick={()=>open('map:'+i)}>Sheet {label}</button>)}</nav>
      <Overview sheet={sheet} page={mapPage} open={open}/>
    </>:tab===COMBAT?<PlayerCombat {...{charId,sheet,setSheet,fight}} edition={record.editionId}
      open={value=>phone?open(value):open(value.split(':')[0])}
      places={{weapons:placeOf(menu,'1:weapons'),items:placeOf(menu,'2:possessions','2:expanded','2')}}
      rules={book.tools.some(([value])=>value===RULES) && <Screen {...{props,sheet,commit}} tab={RULES}/>}/>:<Screen {...{open,tab,part,setPart,detail,panel,phone,props,charId,sheet,setSheet,commit,card}}
      settings={()=>save() && onEditionSettings()}/>}
    <Rulebook editionId={book.rulebook?.(sheet) ?? record.editionId}/>
  </Frame>;
}
