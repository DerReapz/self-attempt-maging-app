import { useState } from 'react';
import { SPHERE_COLORS } from '../palette.js';
import { useTheme } from '../context/ThemeContext.jsx';
import { casting, castingRules, combinations, damageChart, ritualRules, rituals, rotes } from '../data/secondEditionSpells.js';

function Chart({ headers, rows, label }) {
  const G = useTheme();
  const cell = { padding: '8px 5px', borderBottom: '1px solid ' + G.border, textAlign: 'left' };
  return (
    <table aria-label={label} style={{ width: '100%', fontSize: 14, borderCollapse: 'collapse', lineHeight: 1.3 }}>
      <thead><tr>{headers.map(h => <th key={h} scope="col" style={{ ...cell, color: G.gold }}>{h}</th>)}</tr></thead>
      <tbody>{rows.map(([name, ...values]) => (
        <tr key={name}>
          <th scope="row" style={{ ...cell, fontWeight: 400 }}>{name}</th>
          {values.map((v, i) => <td key={i} style={cell}>{v}</td>)}
        </tr>
      ))}</tbody>
    </table>
  );
}

function Entries({ items }) {
  const G = useTheme();
  return items.map(item => (
    <details key={item.name} style={{ borderBottom: '1px solid ' + G.border }}>
      <summary style={{ cursor: 'pointer', padding: '12px 4px', color: G.text }}>
        {item.name}
        <span style={{ display: 'block', marginLeft: 18, color: G.gold, fontSize: 14 }}>{item.req}</span>
      </summary>
      <div style={{ padding: '0 8px 14px 22px', color: G.textDim }}>
        {item.effect}
        <div style={{ fontSize: 13, color: G.goldDim, marginTop: 6 }}>
          2E core · {/[–,]/.test(item.pages) ? 'pp.' : 'p.'} {item.pages}
        </div>
      </div>
    </details>
  ));
}

function Casting({ rank, modifier, setRank, setModifier }) {
  const G = useTheme();
  const select = { display: 'block', width: '100%', background: G.card, color: G.text, border: '1px solid ' + G.border, padding: 9, marginTop: 4 };
  return <>
    <p>Roll up to your usable Arete. Choose the highest Sphere rank the Effect uses and the net ordinary modifier.</p>
    <div style={{ display: 'flex', gap: 12, margin: '12px 0' }}>
      <label style={{ flex: 1 }}>Highest rank
        <select style={select} value={rank} onChange={e => setRank(Number(e.target.value))}>
          {[1,2,3,4,5].map(v => <option key={v}>{v}</option>)}
        </select>
      </label>
      <label style={{ flex: 1 }}>Modifier
        <select style={select} value={modifier} onChange={e => setModifier(Number(e.target.value))}>
          {[-3,-2,-1,0,1,2,3].map(v => <option key={v} value={v}>{v > 0 ? '+' + v : v}</option>)}
        </select>
      </label>
    </div>
    <div aria-live="polite">
      <Chart label="Single-roll difficulty and Paradox" headers={['Effect', 'Difficulty', 'Success', 'Botch']}
        rows={casting(rank, modifier).map(r => [r.context, r.difficulty, r.success, r.botch])}/>
    </div>
    <p style={{ color: G.textDim, fontSize: 14, margin: '8px 0 18px' }}>
      Success and Botch show total Paradox for one roll. Base difficulties are rank +3, +4 and +5 respectively.
      A Sleeper must be present and able to observe the act. See Rituals for extended rolls. 2E core · pp. 163–164, 167, 171.
    </p>
    <h2 style={{ color: G.gold, fontSize: 17 }}>Damage, healing and duration</h2>
    <Chart label="Damage and duration" headers={['Successes', 'Levels', 'Duration']} rows={damageChart}/>
    <p style={{ color: G.textDim, fontSize: 14, margin: '8px 0' }}>
      For damage only, add one success for Forces or subtract one for Mind before lookup. Duration uses the original successes. 2E core · pp. 165–166, 171.
    </p>
    <Entries items={castingRules}/>
  </>;
}

export default function SpellsRituals() {
  const G = useTheme();
  const [tab, setTab] = useState('Rotes');
  const [rank, setRank] = useState(1);
  const [modifier, setModifier] = useState(0);
  const heading = { fontFamily: 'Cinzel,serif', fontSize: 15, color: G.gold, marginTop: 18 };
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: G.bg, color: G.text }}>
      <header style={{ textAlign: 'center', paddingTop: 16 }}>
        <h1 style={{ fontFamily: 'Cinzel Decorative,serif', color: G.gold, fontSize: 20 }}>Spells & Rituals</h1>
        <div style={{ color: G.textDim, fontSize: 13 }}>Second Edition · WW4300</div>
        <nav aria-label="Magick reference" style={{ display: 'flex', marginTop: 10, overflowX: 'auto', scrollbarWidth: 'none' }}>
          {['Rotes', 'Rituals', 'Casting'].map(name => (
            <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)} style={{
              flex: '1 0 auto', background: tab === name ? G.goldFaint : 'transparent', border: 'none',
              borderBottom: '2px solid ' + (tab === name ? G.gold : G.border), padding: '12px 8px',
              color: tab === name ? G.gold : G.textDim, cursor: 'pointer', fontFamily: 'Cinzel,serif',
            }}>{name}</button>
          ))}
        </nav>
      </header>
      <div key={tab} style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
        <div style={{ maxWidth: 760, margin: 'auto', padding: '14px 14px 110px', lineHeight: 1.5 }}>
          {tab === 'Rotes' && <>
            <p style={{ color: G.textDim, marginBottom: 14 }}>These are example workings. The Storyteller judges the method, witnesses and required successes. Use Casting for the Arete roll and Paradox.</p>
            {Object.entries({ ...rotes, 'Combined Effects & variants': combinations }).map(([sphere, items]) => {
              const color = SPHERE_COLORS[sphere] || G.gold;
              return (
                <details key={sphere} style={{ border: '1px solid ' + G.border, borderLeft: '3px solid ' + color, borderRadius: 4, marginBottom: 8, background: G.card }}>
                  <summary style={{ ...heading, margin: 0, cursor: 'pointer', padding: 12 }}>
                    {sphere} <small style={{ color: G.textDim }}>· {items.length}</small>
                  </summary>
                  <div style={{ padding: '0 10px 4px' }}><Entries items={items}/></div>
                </details>
              );
            })}
          </>}
          {tab === 'Rituals' && <>
            <p>Use the same casting rules over several rolls. Extra time may lower difficulty. It does not halve Paradox.</p>
            <h2 style={heading}>Core rules</h2>
            <Entries items={ritualRules}/>
            <h2 style={heading}>Example workings</h2>
            <Entries items={rituals}/>
          </>}
          {tab === 'Casting' && <Casting {...{rank, modifier, setRank, setModifier}}/>}
        </div>
      </div>
    </div>
  );
}
