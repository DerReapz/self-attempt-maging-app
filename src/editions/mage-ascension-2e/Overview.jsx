import { useLayoutEffect, useRef, useState } from 'react';
import { Identity, Traits, Advantages, Details } from './Fields.jsx';

// Keep the original desktop fields as the live miniature. Only the full-size
// section buttons can receive taps, focus or screen-reader navigation.
export default function Overview({sheet,page,open,initialWidth}) {
  const root=useRef(null);
  const [scale,setScale]=useState((initialWidth || 324)/1080);
  useLayoutEffect(()=>{

    setScale(root.current.clientWidth/1080);
    const observer=new ResizeObserver(([entry])=>setScale(entry.contentRect.width/1080));
    observer.observe(root.current);
    return ()=>observer.disconnect();
  },[]);
  const preview={sheet,patch:()=>{}};
  function section(key,label,content) {
    return <div className="map-section" key={key}>
      <button type="button" aria-label={'Zoom into '+label} onClick={e=>open(key,e.currentTarget)}>
        {label}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M6 10h8M10 6v8"/>
        </svg>
      </button>
      <div className="miniature" inert="" aria-hidden="true" style={{zoom:scale}}>{content}</div>
    </div>;
  }
  return <div ref={root} className="sheet-map">
    <p>Tap a section to zoom in and edit.</p>
    {page===0 ? <>
      {section('0:identity','Identity',<Identity {...preview}/>)}
      {section('0:attributes','Attributes',<Traits {...preview} section="attributes"/>)}
      {section('0:abilities','Abilities',<Traits {...preview} section="abilities"/>)}
      {section('0:spheres','Spheres & foci',<Traits {...preview} section="spheres"/>)}
      {section('0:backgrounds','Backgrounds & traits',<Advantages {...preview} part="backgrounds"/>)}
      {section('0:advantages','Advantages & health',<Advantages {...preview} part="advantages"/>)}
    </> : ['merits','effects','talismans','weapons'].map((part,i)=>
      section('1:'+part,['Merits & flaws','Effects & rotes','Talismans','Weapons & armour'][i],<Details {...preview} part={part}/>))}
  </div>;
}
