import { useEffect, useMemo, useRef, useState } from 'react';
import { loadAll } from '../../utils/storage.js';
import { canvasReadable } from '../../lib/canvasReadable.js';
import { saveExport } from '../../utils/pdfExport.js';
import { createCharacter } from '../CreatorFrame.jsx';
import { Frame } from '../mage-ascension-2e/Fields.jsx';
import Section, { AddSection, Guide, newSection } from './Section.jsx';
import { ID, MOST, blank, emptied, gameName, validate } from './schema.js';
import { again, readAnswer, request } from './answer.js';
import { canSend, chats, copy, creationPages, creationScore, megabytes, prepare, readPages, send, writePages } from './handover.js';

const steps=['Files','Ask','Answer','Check'];
const remembered='mage_reader_chat';
const names={sheet:'Character sheet',rulebook:'Rulebook'};
const loadBooks=()=>import('../../rulebook/book.js');

// The games already on this device, one of each, for another character without asking again.
function knownGames() {
  const games=new Map();
  for (const record of Object.values(loadAll())) if (record?.editionId===ID && record.sheet?.game?.name?.trim() && validate(record.sheet).valid) games.set(gameName(record.sheet),record.sheet);
  return [...games];
}

function Picker({kind,picked,choose,setPages,find,finding,busy}) {
  const input=useRef(null), {name,count,pages,problem}=picked ?? {};
  return <section className="wd"><h2>{names[kind]}</h2>
    <p>{kind==='sheet'?'A PDF of the sheet, filled in or blank. Scans and fillable sheets both work.':
      'Optional, also without a sheet. It adds the notes on creating a character, and the right ranges.'}</p>
    <input ref={input} type="file" accept="application/pdf,.pdf" aria-label={names[kind]+' PDF'} hidden onChange={e=>{choose(e.target.files[0]);e.target.value='';}}/>
    {name && <p><strong>{name}</strong> · {count} {count===1?'page':'pages'}</p>}
    {problem && <p role="alert">{problem}</p>}
    <button type="button" className="wd-wide" disabled={busy} onClick={()=>input.current.click()}>{name?'Choose another file':'Choose a PDF'}</button>
    {name && <>
      <label>Pages to send, counted from the start of the file<input value={pages} placeholder={'Such as 98-112, 1 to '+count} inputMode="text" onChange={e=>setPages(e.target.value)}/></label>
      {readPages(pages,count)===null && <p role="alert">Write page numbers from 1 to {count}, such as 3-5, 9.</p>}
      {kind==='rulebook' && <button type="button" className="wd-wide" disabled={busy} onClick={find}>{finding || 'Find the pages on creating a character'}</button>}
      <button type="button" className="wd-wide" disabled={busy} onClick={()=>choose(null)}>Leave out this file</button>
    </>}
  </section>;
}

// Guided creation for a game that the app has no rules for: the person's own chat reads the
// pages. There is no key and no connection to an AI here. The app prepares the pages and the
// request, and reads what the person brings back.
export default function Reader({file,onDone,onCancel}) {
  const [step,go]=useState(0), [chatId,setChat]=useState(()=>localStorage.getItem(remembered) || 'claude');
  const [picked,setPicked]=useState({}), [busy,setBusy]=useState(''), [finding,setFinding]=useState('');
  const [files,setFiles]=useState(null), [sendable,setSendable]=useState(false), [error,setError]=useState(''), [status,setStatus]=useState('');
  const [answer,setAnswer]=useState(''), [cut,setCut]=useState(false), [draft,setDraft]=useState(null);
  const games=useMemo(knownGames,[]);
  const chat=chats.find(c=>c.id===chatId) ?? chats[0];
  const top=useRef(null), open=useRef({}), life=useRef(null), job=useRef(null), alert=useRef(null);
  useEffect(()=>{
    life.current=new AbortController();
    if (file) choose('sheet',file);
    return ()=>{ life.current.abort(); job.current?.abort(); Object.values(open.current).forEach(p=>p?.close()); open.current={}; };
  },[]);
  useEffect(()=>{ top.current.closest('.second').scrollTop=0; setError(''); setStatus(''); },[step]);
  useEffect(()=>{ if (error) alert.current?.scrollIntoView({block:'center'}); },[error]);
  // Whatever was prepared belongs to the files, pages and chat of that moment.
  const stale=()=>{ job.current?.abort(); setFiles(null); setBusy(''); setFinding(''); };

  async function choose(kind,next) {
    stale(); setError('');
    open.current[kind]?.close(); open.current[kind]=null;
    if (!next) { setPicked(p=>({...p,[kind]:null})); return; }
    setBusy('Opening '+next.name+'…');
    try {
      const book=await (await loadBooks()).openBook(next);
      if (life.current.signal.aborted) { book.close(); return; }
      open.current[kind]=book;
      setPicked(p=>({...p,[kind]:{name:next.name,file:next,count:book.count,pages:kind==='sheet'?writePages(Array.from({length:Math.min(book.count,6)},(_,i)=>i+1)):''}}));
    } catch (e) { setPicked(p=>({...p,[kind]:{problem:e.message || 'The file could not be opened.'}})); }
    setBusy('');
  }
  async function find() {
    stale(); setError('');
    const stop=job.current=new AbortController(), book=open.current.rulebook, scores=[];
    let words=0;
    try {
      for (let n=1;n<=book.count;n++) {
        if (n%5===1) setFinding('Looking at page '+n+' of '+book.count+'…');
        const text=await book.text(n);
        if (stop.signal.aborted) return;
        words+=text.length; scores.push(creationScore(text));
        // A scan has no words to look for.
        if (n===40 && words<400) break;
      }
      const found=creationPages(scores,chat.pictures?10:16);
      if (found.length) setPicked(p=>({...p,rulebook:{...p.rulebook,pages:writePages(found)}}));
      else setError(words<400?'This rulebook is a scan without text, so the app cannot search it. Look up the creation chapter and write its pages here.':'No such pages were found. Look them up in the contents and write them here.');
    } catch (e) { if (!stop.signal.aborted) setError(e.message); }
    if (!stop.signal.aborted) setFinding('');
  }

  const parts=Object.keys(names).filter(kind=>picked[kind]?.file).map(kind=>({kind,label:kind,...picked[kind],pages:readPages(picked[kind].pages,picked[kind].count)}));
  const total=parts.reduce((n,p)=>n+(p.pages?.length ?? 0),0);
  const what=parts.length>1?'both':parts[0]?.kind==='rulebook'?'book':'sheet';
  const problem=!parts.length?'Choose a character sheet or a rulebook first.':parts.some(p=>p.pages===null)?'Correct the page numbers first.':
    parts.some(p=>!p.pages.length)?'Write which pages of the '+(parts.find(p=>!p.pages.length).kind==='sheet'?'sheet':'rulebook')+' to send.':'';
  // Another chat may take more, so this is said where the chat is chosen.
  const tooMany=total>chat.pages?'That is '+total+' pages. '+chat.label+' can be sent '+chat.pages+' at once, so choose fewer'+(chat.pictures?', or another chat':'')+'.':'';
  const blocked=problem || tooMany;
  async function make() {
    stale(); setError('');
    const stop=job.current=new AbortController();
    setBusy('Preparing the pages…');
    try {
      const { discard }=await loadBooks();
      const next=await prepare({chat,parts:parts.map(p=>({...p,book:open.current[p.kind]})),readable:canvasReadable(),discard,signal:stop.signal,
        onProgress:(n,all)=>setBusy('Drawing page '+n+' of '+all+'…')});
      const can=next && await canSend(next);
      if (stop.signal.aborted) return;
      setSendable(can); setFiles(next);
    } catch (e) { if (!stop.signal.aborted) setError(e.message); }
    if (!stop.signal.aborted) setBusy('');
  }
  useEffect(()=>{ if (step===1 && !files && !blocked) make(); },[step,chatId]);

  async function act(action,said) {
    setError(''); setStatus('');
    try { const result=await action(); setStatus(said(result) || ''); }
    catch (e) { setError(e.message); }
  }
  const copyRequest=text=>act(()=>copy(text),ok=>ok?'Copied. Paste it as your message in '+chat.label+'.':'This browser did not allow copying. Open the text below, select it and copy it.');
  const saveFiles=()=>act(async()=>{ for (const f of files) await saveExport(f.name,new Uint8Array(await f.arrayBuffer()),f.type); },()=>'Saved. Attach '+(files.length>1?'the files':'the file')+' in the chat.');
  function read(text) {
    setError(''); setCut(false);
    try {
      const {sheet,unsure}=readAnswer(text);
      setDraft({sheet,unsure}); go(3);
    } catch (e) { setCut(!!e.cut); setError(e.message); }
  }
  async function pasteNow() {
    let text='';
    try { text=await navigator.clipboard.readText(); } catch { /* most phones only allow pasting by hand */ }
    if (!text) { setError('This device only allows pasting by hand. Hold a finger on the field and choose Paste.'); return; }
    setAnswer(text); read(text);
  }
  const sections=fn=>setDraft(d=>({...d,sheet:{...d.sheet,sections:fn(d.sheet.sections)}}));
  const check=draft && validate(draft.sheet);
  function create() {
    try { onDone(createCharacter(ID,draft.sheet)); } catch (e) { setError(e.message); }
  }
  const count=files?.length;
  return <Frame>
    <header ref={top}><div className="row"><strong>Read a sheet with your AI</strong>
      <button data-back={step?undefined:true} data-back-confirm={parts.length || answer || draft?'Stop reading this sheet? Nothing has been saved yet.':undefined} onClick={onCancel}>Cancel</button></div>
      <nav>{steps.map((name,i)=><button key={name} aria-current={step===i} disabled={i===3 && !draft} onClick={()=>go(i)}>{i+1} {name}</button>)}</nav>
    </header>
    {step===0 && <>
      <section className="wd"><h2>Any World of Darkness game</h2>
        <p>Your own Claude, ChatGPT or Grok reads the pages, in its app or on its website, where you are already signed in. Mage needs no key. You hand over the pages, and bring the answer back.</p>
        {games.length>0 && <><h3>Games on this device</h3><p>Start another character without asking again.</p>
          <div className="wd-sheets">{games.map(([name,sheet])=><button key={name} type="button" onClick={()=>{setDraft({sheet:emptied(sheet),unsure:[]});go(3);}}><span>{name}</span><small>Blank sheet ›</small></button>)}</div></>}
        <button type="button" className="wd-wide" onClick={()=>{setDraft({sheet:blank(),unsure:[]});go(3);}}>Start from a plain sheet without an AI</button>
      </section>
      <div className="two">{Object.keys(names).map(kind=><Picker key={kind} kind={kind} picked={picked[kind]} busy={!!busy} finding={finding}
        choose={f=>choose(kind,f)} find={find} setPages={pages=>{stale();setPicked(p=>({...p,[kind]:{...p[kind],pages}}));}}/>)}</div>
    </>}
    {step===1 && <>
      <section className="wd"><h2>Which AI?</h2>
        <div className="wd-chats">{chats.map(c=><button key={c.id} type="button" aria-pressed={c.id===chat.id}
          onClick={()=>{if (c.id===chat.id) return;stale();localStorage.setItem(remembered,c.id);setChat(c.id);}}>{c.label}</button>)}</div>
        {blocked ? <p role="alert">{blocked}</p> : <p>{total} {total===1?'page goes':'pages go'} to {chat.label}, and to nobody else. They are drawn on this device, so a large rulebook is no problem.</p>}
        {files && <p>Ready · {count===1?files[0].name:count+' files'} · {megabytes(files.reduce((n,f)=>n+f.size,0))}</p>}
        {files && chat.pictures && <p>ChatGPT gets pictures, because it does not look at the pages inside of a PDF. Its free plan takes about 3 files a day{count>3?', and these are '+count+'. Claude and Grok get a single file':''}.</p>}
        {!files && !busy && !blocked && <button type="button" className="wd-wide" onClick={make}>Prepare the pages again</button>}
      </section>
      {!blocked && <section className="wd"><h2>Hand it over</h2>
        <button type="button" className="wd-wide" onClick={()=>copyRequest(request(what))}>1 · Copy the request</button>
        {sendable && <button type="button" className="wd-wide primary" disabled={!files} onClick={()=>{copy(request(what));act(()=>send(files,chat),ok=>ok?'Handed over. The request is copied, so paste it as your message.':'');}}>2 · Send the pages to {chat.label}</button>}
        {!sendable && <button type="button" className="wd-wide" disabled={!files} onClick={saveFiles}>2 · Save the pages</button>}
        <button type="button" className="wd-wide" onClick={()=>{window.open(chat.url,'_blank','noopener,noreferrer');}}>{sendable?'Open '+chat.label:'3 · Open '+chat.label+' and attach the pages'}</button>
        <ol className="wd-steps">
          {sendable && <li>Choose {chat.label} in the list of apps. If it is not there, save the pages below and attach them in the chat.</li>}
          <li>Check that {count>1?'all '+count+' files are':'the file is'} attached, paste the request and send it.</li>
          <li>When the answer is finished, copy its code block, come back here and go to step 3. If Mage was closed in the meantime, open this page again and go straight to step 3.</li>
        </ol>
        {sendable && <button type="button" className="wd-wide" disabled={!files} onClick={saveFiles}>Save the pages instead</button>}
        <details><summary>Show the request</summary><textarea aria-label="Request" readOnly rows={10} value={request(what)} onFocus={e=>e.target.select()}/></details>
      </section>}
    </>}
    {step===2 && <section className="wd"><h2>Bring the answer back</h2>
      <p>Paste the code block from the chat. It is only read on this device. Someone who already read this game can also send you theirs.</p>
      <button type="button" className="wd-wide" onClick={pasteNow}>Paste from the clipboard</button>
      <label>Answer<textarea aria-label="Answer" rows={8} value={answer} placeholder="{ &quot;game&quot;: … }" onChange={e=>{setAnswer(e.target.value);setCut(false);setError('');}}/></label>
      <label className="wd-wide">Or open it from a file<input type="file" accept=".json,.txt,.md,application/json,text/plain" onChange={async e=>{
        const chosen=e.target.files[0]; e.target.value='';
        if (!chosen) return;
        if (chosen.size>2000000) { setError('This file is too large to be the answer.'); return; }
        const text=await chosen.text(); setAnswer(text); read(text);
      }}/></label>
      {cut && <button type="button" className="wd-wide" onClick={()=>copyRequest(again)}>Copy a message that asks for all of it</button>}
      <button type="button" className="wd-wide primary" disabled={!answer.trim()} onClick={()=>read(answer)}>Read the answer</button>
    </section>}
    {step===3 && draft && <>
      <section className="wd"><h2>Check before saving</h2>
        <p>An AI can misread dots and names. Compare with the sheet, and correct anything here or later. “Change” edits the names, the rows and the number of dots.</p>
        {draft.unsure.length>0 && <><h3>The AI was not sure</h3><ul className="wd-steps">{draft.unsure.map((text,i)=><li key={i}>{text}</li>)}</ul></>}
        <div className="wd-rows">{[['Character name','identity','name',MOST.name],['Game','game','name',MOST.title],['Edition','game','edition',MOST.title]].map(([label,a,b,most])=>
          <label key={label}>{label}<input maxLength={most} value={draft.sheet[a][b]} onChange={e=>{const v=e.target.value;setDraft(d=>({...d,sheet:{...d.sheet,[a]:{...d.sheet[a],[b]:v}}}));}}/></label>)}</div>
      </section>
      {draft.sheet.guide.length>0 && <Guide guide={draft.sheet.guide} game={gameName(draft.sheet)}/>}
      {draft.sheet.sections.map((s,i)=><Section key={i} section={s} update={fn=>sections(list=>list.map((x,j)=>i===j?fn(x):x))} remove={()=>sections(list=>list.filter((_,j)=>i!==j))}/>)}
      <AddSection count={draft.sheet.sections.length} add={()=>sections(list=>[...list,newSection()])}/>
      {!check.valid && <p role="alert">{check.errors[0]}</p>}
    </>}
    <div role="status">{busy || status}</div>
    {error && <p role="alert" ref={alert}>{error}</p>}
    <div className="row"><button data-back={!!step || undefined} disabled={!step} onClick={()=>go(step-1)}>Previous</button>
      {step<3?<button disabled={(step===0 && (!!problem || !!busy || !!finding)) || (step===2 && !draft)} onClick={()=>go(step+1)}>Next</button>:
        <button disabled={!check?.valid} onClick={create}>Create character</button>}</div>
  </Frame>;
}
