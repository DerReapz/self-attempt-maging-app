import { useLayoutEffect, useRef } from 'react';
import { paint, paper, inventoryPaper, pageHeight } from './paper.js';

// Hit regions use the original page coordinates. The Back button returns
// to the same leaf even when a user jumps via the section menu.
const regions=[
  [
    ['0:identity','Identity',0,0,612,139],
    ['0:physical','Physical',0,139,219,88],
    ['0:social','Social',219,139,174,88],
    ['0:mental','Mental',393,139,219,88],
    ['0:talents','Talents',0,227,219,193],
    ['0:skills','Skills',219,227,174,193],
    ['0:knowledges','Knowledges',393,227,219,193],
    ['0:spheres','Spheres & foci',0,420,612,81],
    ['0:backgrounds','Backgrounds & traits',0,501,224,291],
    ['0:advantages','Advantages & health',224,501,388,291],
  ],
  [
    ['1:merits','Merits & flaws',0,0,612,225],
    ['1:effects','Effects & rotes',0,225,612,247],
    ['1:talismans','Talismans',0,472,612,120],
    ['1:weapons','Weapons & armour',0,592,612,200],
  ],
  [
    ['2:expanded','Expanded backgrounds',0,0,612,460],
    ['2:talismans','Talismans',0,460,612,120],
    ['2:possessions','Possessions',0,580,612,195],
    ['2:chantry','Chantry',0,775,612,137],
  ],
  [
    ['3:history','History',0,0,612,369],
    ['3:description','Description',0,369,612,181],
    ['3:cabal','Cabal chart',0,550,306,242],
    ['3:sketch','Character sketch',306,550,306,242],
  ],
];
export default function Overview({sheet,page,open}) {
  const layer=useRef(null);
  const height=pageHeight(page);
  useLayoutEffect(()=>{paint(layer.current,sheet,page);},[sheet,page]);
  return <div className="sheet-map">
    <p>Tap a section to zoom in and edit.</p>
    <div className="original-page" style={{aspectRatio:'612/'+height,backgroundImage:'url('+(page===2?inventoryPaper:paper[page])+')'}}>
      <canvas ref={layer} width="1224" height={height*2} aria-hidden="true"/>
      {page===3 && sheet.page4?.sketch && <img src={sheet.page4.sketch} alt="" />}
      {regions[page].map(([key,label,x,y,w,h])=>
        <button className="map-section" key={key} data-section={key} type="button" aria-label={'Zoom into '+label}
          style={{left:x/612*100+'%',top:y/height*100+'%',width:w/612*100+'%',height:h/height*100+'%'}}
          onClick={e=>open(key,e.currentTarget)}/>)}
    </div>
  </div>;
}
