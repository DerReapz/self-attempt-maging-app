import { useState } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { Divider, Lines } from '../components/SharedUI.jsx';
import { moveItem } from './inventory.js';

const backgrounds = [
  ['acolytes', 'Acolytes'], ['familiar', 'Familiar'],
  ['awakenedAllies', 'Allies, Awakened'], ['influence', 'Influence'],
  ['sleeperAllies', 'Allies, Sleeper'], ['mentor', 'Mentor'],
  ['awakenedContacts', 'Contacts, Awakened'], ['nodes', 'Node(s)'],
  ['sleeperContacts', 'Contacts, Sleeper'], ['resources', 'Resources'],
];
const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 16 };

export default function InventoryPage({ sheet, setSheet, card }) {
  const G = useTheme();
  const [notice, setNotice] = useState('');
  const heading = { display: 'block', fontFamily: 'Cinzel,serif', fontSize: 12, color: G.gold, marginBottom: 6 };
  const field = { width: '100%', minWidth: 0, boxSizing: 'border-box', background: 'transparent',
    color: G.text, fontSize: 16, padding: 6, border: '1px solid ' + G.border, borderRadius: 3 };
  const button = { minHeight: 40, cursor: 'pointer', padding: '4px 10px', color: G.gold,
    background: 'transparent', border: '1px solid ' + G.goldFaint, borderRadius: 4 };
  function note([key, label]) {
    return <label key={key} style={{ minWidth: 0 }}>
      <span style={heading}>{label}</span>
      <textarea rows={4} style={{ ...field, resize: 'vertical', lineHeight: 1.45 }}
        value={sheet.page3Notes?.[key] ?? ''} onChange={e => {
          const value = e.target.value;
          setSheet(s => ({ ...s, page3Notes: { ...s.page3Notes, [key]: value } }));
        }} />
    </label>;
  }

  function list(key, title, action, destination) {
    const rows = sheet[key];
    return <section aria-label={title} style={{ minWidth: 0 }}>
      <div style={heading}>{title}</div>
      {rows.map((item, i) => {
        const enabled = typeof item === 'string' && !!item.trim();
        return <div key={i} style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
          <input aria-label={title + ' ' + (i + 1)} style={field} value={item ?? ''}
            onChange={e => {
              const value = e.target.value;
              setNotice('');
              setSheet(s => ({ ...s, [key]: s[key].map((old, j) => i === j ? value : old) }));
            }} />
          <button type="button" disabled={!enabled} aria-label={action + ' ' + (item || 'item') + ' — row ' + (i + 1)}
            style={{ ...button, opacity: enabled ? 1 : .4, cursor: enabled ? 'pointer' : 'default' }}
            onClick={() => {
              setSheet(s => moveItem(s, key, i));
              setNotice('Moved “' + item + '” to ' + destination + '.');
            }}>{action}</button>
        </div>;
      })}
      {rows.every(value => typeof value === 'string' && value.trim()) &&
        <button type="button" style={button} onClick={() => setSheet(s => ({ ...s, [key]: [...s[key], ''] }))}>+ Add item</button>}
    </section>;
  }

  return <>
    <div style={card}>
      <Divider>Expanded Backgrounds</Divider>
      <div style={grid}>{backgrounds.map(note)}</div>
    </div>
    <div style={card}>
      <Divider>Possessions</Divider>
      <div style={grid}>
        {list('gearCarried', 'Gear (Carried)', 'Store', 'Equipment (Owned)')}
        {list('equipmentOwned', 'Equipment (Owned)', 'Carry', 'Gear (Carried)')}
      </div>
      <div role="status" style={{ color: G.goldDim, fontSize: 13, margin: '10px 0', overflowWrap: 'anywhere' }}>{notice}</div>
      <div style={grid}>{note(['foci', 'Foci'])}{note(['style', 'Style'])}</div>
    </div>
    <div style={card}>
      <Divider>Chantry</Divider>
      <div style={grid}>{note(['chantryLocation', 'Location'])}{note(['chantryDescription', 'Description'])}</div>
    </div>
    <div style={card}>
      <Divider>Vehicles</Divider>
      <Lines values={sheet.vehicles} onChange={vehicles => setSheet(s => ({ ...s, vehicles }))} />
    </div>
  </>;
}
