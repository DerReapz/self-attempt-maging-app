import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTheme } from '../context/ThemeContext.jsx';
import { getEdition } from '../editions/registry.js';
import { discard, openBook } from './book.js';
import { frame, near, pageAt, pageTop, readPage, ZOOMS } from './layout.js';
import { createCloud, megabytes } from './cloud.js';
import * as store from './store.js';
import { isConfigured, supabase } from '../lib/supabase.js';
import { currentScope } from '../utils/accountScope.js';

const { keepBooks, lastPage, loadBook, removeBook, saveBook, savePage }=store;
const cloud=createCloud(supabase,store);

function Page({book,number,size}) {
  const place=useRef(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const stop=new AbortController();
    setFailed(false);
    book.draw(number,size,stop.signal).then(canvas=>{
      if (!canvas) return;
      if (stop.signal.aborted) return discard(canvas);
      // After a zoom the old picture stays, stretched, until the sharp one is ready.
      place.current.querySelectorAll('canvas').forEach(discard);
      place.current.replaceChildren(canvas);
    },()=>{ if (!stop.signal.aborted) setFailed(true); });
    return ()=>stop.abort();
  },[book,number,size.width,size.height]);
  useEffect(()=>{
    const element=place.current;
    return ()=>element.querySelectorAll('canvas').forEach(discard);
  },[]);
  return <div className="rulebook-page" role="img" aria-label={'Page '+number}
    style={{top:pageTop(number,size.height),width:size.width,height:size.height}}>
    <div ref={place}/>
    {failed && <p role="alert">Page {number} could not be shown.</p>}
  </div>;
}

function Pages({book,editionId}) {
  const view=useRef(null), at=useRef(lastPage(editionId));
  const [room,setRoom]=useState(null);
  const [zoom,setZoom]=useState(1);
  const [top,setTop]=useState(0);
  const [page,setPage]=useState(()=>Math.min(at.current,book.count));
  const [typed,setTyped]=useState(null);
  // The place in the book, in pages, and the middle of the screen across it.
  const spot=useRef({page:page-1,across:.5});
  const size=room && frame(room.width,book.ratio,zoom);

  useLayoutEffect(()=>{
    // While the book closes it has no size and jumps to its start. That is not a place to keep.
    const measure=()=>{ if (view.current?.clientHeight) setRoom({width:view.current.clientWidth,height:view.current.clientHeight}); };
    measure();
    const watch=new ResizeObserver(measure);
    watch.observe(view.current);
    return ()=>watch.disconnect();
  },[]);
  // Zooming or turning the phone keeps the same place in view.
  useLayoutEffect(()=>{
    if (!size) return;
    const {page:whole,across}=spot.current;
    view.current.scrollTop=whole*pageTop(2,size.height);
    view.current.scrollLeft=across*size.width-room.width/2;
    setTop(view.current.scrollTop);
  },[size?.width,size?.height,room?.width]);
  function moved() {
    if (!size || !view.current?.clientHeight) return;
    const {scrollTop,scrollLeft}=view.current;
    spot.current={page:scrollTop/pageTop(2,size.height),across:(scrollLeft+room.width/2)/Math.max(size.width,room.width)};
    setTop(scrollTop);
    const now=pageAt(scrollTop,size.height,book.count);
    if (now!==page) { setPage(now); savePage(editionId,now); }
  }
  function go(number) {
    view.current.scrollTop=pageTop(Math.min(book.count,Math.max(1,number)),size.height);
  }
  function jump(event) {
    event?.preventDefault();
    const number=typed===null ? null : readPage(typed,book.count);
    setTyped(null);
    if (number) go(number);
  }
  const step=ZOOMS.indexOf(zoom);
  return <>
    <div className="rulebook-view" ref={view} onScroll={moved} tabIndex={0} aria-label="Book pages">
      {size && <div className="rulebook-pages" style={{width:size.width,height:pageTop(book.count+1,size.height)}}>
        {near(top,room.height,size.height,book.count).map(number=><Page key={number} {...{book,number,size}}/>)}
      </div>}
    </div>
    <div className="rulebook-bar">
      <button aria-label="Previous page" disabled={page<=1} onClick={()=>go(page-1)}>‹</button>
      <form onSubmit={jump}>
        <input aria-label="Go to page" inputMode="numeric" enterKeyHint="go" autoComplete="off" value={typed ?? page}
          onFocus={e=>e.target.select()} onChange={e=>setTyped(e.target.value)} onBlur={()=>jump()}/>
        <span>of {book.count}</span>
      </form>
      <button aria-label="Next page" disabled={page>=book.count} onClick={()=>go(page+1)}>›</button>
      <i/>
      <button aria-label="Zoom out" disabled={step<1} onClick={()=>setZoom(ZOOMS[step-1])}>−</button>
      <button aria-label="Zoom in" disabled={step===ZOOMS.length-1} onClick={()=>setZoom(ZOOMS[step+1])}>+</button>
    </div>
  </>;
}

export default function Reader({editionId,onClose}) {
  const G=useTheme();
  const dialog=useRef(null), file=useRef(null), life=useRef(null), current=useRef(null);
  const [book,setBook]=useState(null);
  const [kept,setKept]=useState(null); // { id, name } of the book on this phone
  const [offer,setOffer]=useState(null); // the DM's book, if it is not the one on this phone
  const [changing,setChanging]=useState(false);
  const [busy,setBusy]=useState('Opening the book…');
  const [error,setError]=useState('');
  const signedIn=isConfigured() && !!currentScope().uid;

  function show(next) {
    current.current?.close();
    current.current=next;
    if (life.current.signal.aborted) { next?.close(); return; }
    setBook(next); setChanging(false);
  }
  async function openKept() {
    const found=await loadBook(editionId);
    if (life.current.signal.aborted) return null;
    setKept(found ? {id:found.id,name:found.name} : null);
    show(found ? await openBook(found.file) : null);
    return found;
  }
  async function work(label,action) {
    const {signal}=life.current;
    setBusy(label); setError('');
    try { await action(signal); }
    catch (e) { if (!signal.aborted) setError(e.message || 'The book could not be opened.'); }
    if (!signal.aborted) setBusy('');
  }
  async function look(have,signal) {
    if (!signedIn) return;
    const found=await cloud.find(editionId);
    // Someone who chose their own file is not asked to replace it.
    if (!signal.aborted) setOffer(found && found.id!==have?.id && (!have || have.id) ? found : null);
  }
  useEffect(()=>{
    const stop=life.current=new AbortController();
    dialog.current.showModal();
    work('Opening the book…',async signal=>{
      const have=await openKept();
      if (signal.aborted) return;
      // A book on this phone opens at once. It is not kept waiting for the connection.
      if (have) look(have,signal).catch(()=>{});
      else { setBusy('Looking for the book…'); await look(null,signal); }
    });
    return ()=>{ stop.abort(); current.current?.close(); current.current=null; };
  },[]);
  const download=()=>work('Downloading…',async signal=>{
    await keepBooks();
    const done=await cloud.download(editionId,offer,{signal,onProgress:part=>{
      if (!signal.aborted) setBusy('Downloading '+Math.floor(part*100)+'% of '+megabytes(offer.bytes)+'. If you close this, it goes on from here next time.');
    }});
    if (!done) return;
    setOffer(null);
    await openKept();
  });
  function choose(event) {
    const picked=event.target.files[0];
    event.target.value='';
    if (!picked) return;
    work('Adding the book…',async ()=>{
      // Opened first, so that a file that cannot be read never replaces a good book.
      (await openBook(picked)).close();
      await keepBooks();
      await saveBook(editionId,{name:picked.name,file:picked});
      setOffer(null);
      await openKept();
    });
  }
  function remove() {
    if (!window.confirm('Remove this book from this device?')) return;
    work('Removing the book…',async signal=>{ await removeBook(editionId); setKept(null); show(null); await look(null,signal); });
  }
  const panel=!busy && (!book || changing);
  return createPortal(<dialog ref={dialog} className="rulebook" aria-label="Rulebook" onClose={onClose}
    onKeyDown={e=>{ if (e.key==='Escape') e.stopPropagation(); }}
    style={{'--gold':G.gold,'--paper':G.card,'--ink':G.text,'--dim':G.textDim,'--line':G.border,'--base':G.bg}}>
    <header>
      <button onClick={()=>dialog.current.close()}>‹ Sheet</button>
      <strong>{getEdition(editionId)?.name || 'Rulebook'}</strong>
      {book && !busy && <button onClick={()=>{ setError(''); setChanging(v=>!v); }}>{changing?'Read':'Change'}</button>}
    </header>
    <input ref={file} type="file" accept="application/pdf,.pdf" aria-label="Rulebook PDF" hidden onChange={choose}/>
    {busy && <p className="rulebook-note" role="status">{busy}</p>}
    {panel && <div className="rulebook-note">
      {error && <p role="alert">{error}</p>}
      {kept && <p>{kept.name}</p>}
      {offer && <>
        <p>{kept?'Your DM has shared a newer copy.':'Your DM has shared this book with you.'} It is downloaded once, and then opens without a connection.</p>
        <button className="primary" onClick={download}>Download · {megabytes(offer.bytes)}</button>
      </>}
      {!kept && !offer && !error && <p>{signedIn ? 'Your DM has not shared this rulebook yet.' :
        'To get this rulebook from your DM, sign in under Settings and join their chronicle.'}</p>}
      <button onClick={()=>file.current.click()}>Use a PDF from this device</button>
      {kept && <button onClick={remove}>Remove from this device</button>}
      <small>A PDF that you choose yourself stays on this device and is not shared.</small>
    </div>}
    {book && !busy && !changing && <>
      {offer && <button className="rulebook-offer" onClick={()=>setChanging(true)}>Your DM has shared a newer copy</button>}
      <Pages book={book} editionId={editionId}/>
    </>}
  </dialog>,document.body);
}
