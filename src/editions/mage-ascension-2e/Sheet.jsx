import { updateWillpower, willpowerBoxes } from './willpower.js';
import Combat from './Combat.jsx';
import { manualMark } from './combat.js';
import Overview from "./Overview.jsx";
import { captureZoom, playZoom, stopZoom } from './zoom.js';
import { useLayoutEffect, useEffect, useState, useRef } from 'react';
import { readRosterForUpdate, subscribe } from '../../utils/storage.js';
import { saveCharacterEdits } from '../../utils/rosterEdits.js';
import { exportToPDF } from '../../utils/pdfExport.js';
import { attributes, abilities, validate, tables, talismanRows } from './schema.js';
import { Frame, Identity, Traits, Advantages, Details } from './Fields.jsx';
import Experience from './Experience.jsx';
import InventoryPage from '../InventoryPage.jsx';
import HistoryPage from '../history/HistoryPage.jsx';
import { adoptChart } from '../../lib/cabalEdits.js';

// Each attribute and ability table is its own selection on the page and in the section menu.
const traitTables=Object.entries({attributes,abilities}).map(([section,groups])=>
  ({section,names:Object.keys(groups).map(name=>name.toLowerCase())}));
const card={background:'var(--paper)',border:'1px solid var(--line)',padding:14,marginBottom:12,borderRadius:6,minWidth:0};
export function withField(sheet,[key,...rest],value) {
  const next=Array.isArray(sheet)?sheet.slice():{...sheet};
  next[key]=rest.length?withField(sheet[key],rest,value):value;
  return next;
}

export default function Sheet({charId,onBack,onEditionSettings}) {
  const [exportStatus, setExportStatus] = useState('');
  const [exporting, setExporting] = useState(false);
  const [record,setRecord]=useState(()=>readRosterForUpdate()[charId]);
  const [sheet,setSheet]=useState(record.sheet);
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
  const traits=traitTables.find(t=>t.names.includes(part));
  function open(value,trigger) {
    const root=header.current.closest('.second');
    if (showingMap) scroll.current[mapPage]=root.scrollTop;
    // Only a tapped table zooms in. The section menu jumps straight there.
    stopZoom();
    zoom.current=trigger ? captureZoom(root,value) : null;
    root.toggleAttribute('data-zoomed',!!zoom.current);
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
    updated={...updated,willBoxes:willpowerBoxes(updated)};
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
    // The DM's chart changes join whatever is being edited here.
    const adopt=adoptChart(saved.current,next);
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
  const props={sheet,patch:(path,v)=>setSheet(s=>{
    if (path[0]==='willpower' || path[0]==='willBoxes') return updateWillpower(s,path,v);
    return path[0]==='health' ? manualMark(s,path[1]) : withField(s,path,v);
  })};
  return <Frame player>
    <header ref={header}>
      <div className="row sheet-top">
        {phone && !overview ? <button data-back aria-label="Back to sheet" onClick={zoomOut}>‹ Sheet</button> :
          <button data-back onClick={()=>save() && onBack()}>Back</button>}
        <div className="sheet-name"><strong>{sheet.identity?.name || 'Unnamed Mage'}</strong>
        {phone ? <small role="status">2nd Edition · {dirty?'Unsaved':'Saved'}</small> : ' · 2nd Edition'}</div>
        <button disabled={exporting} onClick={async () => {
          setExporting(true);
          setExportStatus('Preparing PDF…');
          try { setExportStatus(await exportToPDF({ ...record, sheet })); }
          catch (e) { setExportStatus('PDF export failed: ' + e.message); }
          finally { setExporting(false); }
        }}>{exporting ? 'Exporting…' : 'PDF'}</button>
      </div>
      {phone ? <div className="phone-nav">
        <select aria-label="Sheet section" value={showingMap?'map:'+mapPage:tab===0?'0:'+part:tab===1?'1:'+detail:tab<4 && panel?tab+':'+panel:String(tab)} onChange={navigate}>
          <option value="map:0">Sheet I · Character</option>
          <option value="map:1">Sheet II · Details</option>
          <option value="map:2">Sheet III · Inventory</option>
          <option value="map:3">Sheet IV · History</option>
          <optgroup label="Character">
            <option value="0:identity">Identity</option>
            <option value="0:physical">Physical</option>
            <option value="0:social">Social</option>
            <option value="0:mental">Mental</option>
            <option value="0:talents">Talents</option>
            <option value="0:skills">Skills</option>
            <option value="0:knowledges">Knowledges</option>
            <option value="0:spheres">Spheres &amp; foci</option>
            <option value="0:advantages">Advantages &amp; health</option>
            <option value="0:backgrounds">Backgrounds &amp; traits</option>
          </optgroup>
          <optgroup label="Details">
            <option value="1:merits">Merits &amp; flaws</option>
            <option value="1:effects">Effects &amp; rotes</option>
            <option value="1:talismans">Talismans</option>
            <option value="1:weapons">Weapons &amp; armour</option>
            <option value="2">Inventory &amp; contacts</option>
            <option value="3">History &amp; cabal</option>
          </optgroup>
          <optgroup label="Inventory">
            <option value="2:expanded">Expanded backgrounds</option>
            <option value="2:talismans">Talismans (inventory)</option>
            <option value="2:possessions">Possessions</option>
            <option value="2:chantry">Chantry</option>
          </optgroup>
          <optgroup label="History">
            <option value="3:history">History</option>
            <option value="3:description">Description</option>
            <option value="3:cabal">Cabal chart</option>
            <option value="3:sketch">Character sketch</option>
          </optgroup>
          <option value="5">Combat</option><option value="4">Experience</option>
        </select>
        <button aria-pressed={tab===5} onClick={()=>open('5')}>Combat</button>
        <button aria-pressed={tab===4} onClick={()=>open('4')}>XP</button>
      </div> : <><div className="row"><small role="status">{dirty?'Unsaved changes':'Saved'}</small>
        <button aria-pressed={tab===5} onClick={e=>{e.currentTarget.closest(".second").scrollTop=0;select(5);}}>Combat</button>
        <button aria-pressed={tab===4} onClick={e=>{e.currentTarget.closest(".second").scrollTop=0;select(4);}}>XP</button>
        <button onClick={()=>save() && onEditionSettings()}>Character edition</button></div>
      <nav>{['Sheet I','Sheet II','Sheet III','Sheet IV'].map((label,i)=>
        <button key={label} aria-current={i===tab} onClick={e=>{e.currentTarget.closest(".second").scrollTop=0;select(i);}}>{label}</button>)}</nav></>}
      {exportStatus && <div role="status">{exportStatus}</div>}
      {error && <div role="alert">{error} <button onClick={save}>Retry</button>
        <button onClick={()=>window.confirm('Discard unsaved changes?') && onBack()}>Discard</button></div>}
    </header>
    {!validation.valid?<p role="alert">This sheet needs review. {validation.errors[0]}</p>:showingMap?<>
      <nav aria-label="Sheet pages">{['I','II','III','IV'].map((label,i)=>
        <button key={label} aria-current={mapPage===i} onClick={()=>open('map:'+i)}>Sheet {label}</button>)}</nav>
      <Overview sheet={sheet} page={mapPage} open={open}/>
    </>:tab===5?<Combat sheet={sheet} commit={commit}/>:tab===4?<Experience sheet={sheet} commit={commit}/>:tab===0 && phone ? (part==='identity' ? <>
      <Identity {...props}/><button className="edition-switch" onClick={()=>save() && onEditionSettings()}>Character edition</button>
    </> : ['advantages','backgrounds'].includes(part) ? <Advantages {...props} part={part}/> :
      traits ? <Traits phone key={traits.section} {...props} section={traits.section}
        table={traits.names.indexOf(part)} setTable={i=>setPart(traits.names[i])}/> :
      <Traits phone key={part} {...props} section={part}/>) : tab===0?<>
      <Identity {...props}/><Traits {...props} section="attributes"/><Traits {...props} section="abilities"/>
      <Traits {...props} section="spheres"/><Advantages {...props}/>
    </>:tab===1?<Details {...props} part={phone?detail:null}/>:tab===2?<InventoryPage panel={phone?panel:null} charId={charId} sheet={sheet} setSheet={setSheet} card={card} hideVehicles
      talismans={{columns:tables.talismans[1],rows:talismanRows(sheet)}}/>:
      <HistoryPage panel={phone?panel:null} sheet={sheet} setSheet={setSheet} card={card}/>}
  </Frame>;
}
