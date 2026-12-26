import { lazy, Suspense, useState } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { endZoom } from '../lib/pinch.js';
import './rulebook.css';

const Reader=lazy(()=>import('./Reader.jsx'));

// The small button below a character sheet that opens the edition's rulebook.
export default function Rulebook({editionId}) {
  const G=useTheme();
  const [open,setOpen]=useState(false);
  const toggle=value=>{ endZoom(); setOpen(value); };
  return <div className="rulebook-row">
    <button type="button" className="rulebook-open" onClick={()=>toggle(true)}
      style={{color:G.gold,background:G.card,borderColor:G.goldDim}}>
      <svg viewBox="0 0 24 20" aria-hidden="true"><path d="M12 4C9 1.5 5 1.5 2 2.500V17c3-1 7-1 10 1.5C15 16 19 16 22 17V2.500C19 1.5 15 1.5 12 4ZM12 4v14.500"/></svg>
      Rulebook
    </button>
    {open && <Suspense fallback={null}><Reader editionId={editionId} onClose={()=>toggle(false)}/></Suspense>}
  </div>;
}
