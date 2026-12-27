import { useSyncExternalStore } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { isConfigured } from '../lib/supabase.js';
import { getSide, subscribeSide } from './windowSize.js';
import './notebook.css';

// The player's notebook: a button at the side of every screen, and the window that it opens.
// `children` are the app's pages.
export default function NotebookWindow({ children }) {
  const G = useTheme();
  const side = useSyncExternalStore(subscribeSide, getSide);
  const colors = { '--accent': G.gold, '--edge': G.goldDim, '--line': G.border, '--ink': G.text, '--dim': G.textDim, '--base': G.bg, '--card': G.card };
  return <div className="notebook-room" data-side={side}>
    <div className="notebook-pages">{children}</div>
    {isConfigured() && <button type="button" className="notebook-tab" style={colors}><span>Notebook</span></button>}
  </div>;
}
