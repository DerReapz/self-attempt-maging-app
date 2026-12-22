import { useEffect, useState } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { listSafetyCopies, restoreSafetyCopy } from '../utils/safetyCopy.js';

// Copies made before updates. Hidden until there is one.
export default function SafetyCopies() {
  const t = useTheme();
  const [copies, setCopies] = useState([]);
  const [message, setMessage] = useState('');
  useEffect(() => { listSafetyCopies().then(setCopies).catch(() => {}); }, []);
  if (!copies.length) return null;
  const restore = async (name) => {
    try { setMessage(await restoreSafetyCopy(name)); } catch (e) { setMessage('Could not restore: ' + e.message); }
  };
  return <details style={{ marginBottom: 24, color: t.text, font: '15px/1.5 system-ui' }}>
    <summary style={{ color: t.gold, cursor: 'pointer', padding: '10px 0' }}>Safety copies ({copies.length})</summary>
    <p style={{ marginBottom: 10 }}>Mage keeps a copy of your characters on this phone before each update. Restoring never
      replaces a character. Uninstalling the app deletes these copies.</p>
    {copies.map(copy => <div key={copy.name} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center',
      justifyContent: 'space-between', padding: '8px 0', borderTop: `1px solid ${t.border}` }}>
      <span>{new Date(copy.at).toLocaleString()} · from {copy.version}</span>
      <button onClick={() => restore(copy.name)} style={{ color: t.gold, background: t.card, border: `1px solid ${t.border}`,
        borderRadius: 7, minHeight: 44, padding: '8px 14px', cursor: 'pointer' }}>Restore</button>
    </div>)}
    <p role="status">{message}</p>
  </details>;
}
