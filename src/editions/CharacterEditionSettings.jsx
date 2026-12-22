import { ID as SECOND } from './mage-ascension-2e/schema.js';
import { useState } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { getCharacterEditionSettings, previewConversion, saveConvertedCopy } from './editionSettings.js';

function SecondEditionSummary({sheet}) {
  const ratings=values=>Object.entries(values).filter(([,n])=>n).map(([k,n])=>k+' '+n).join(', ')||'None';
  return <section>
    <h4>Proposed Second Edition copy</h4>
    <p>{sheet.identity.name||'Unnamed'} · {sheet.identity.tradition||'Tradition unassigned'}</p>
    <p>Arete {sheet.arete} · Willpower {sheet.willBoxes.filter(v=>v===1).length}/{sheet.willpower}
      {' '}· Quintessence {sheet.quintessence} · Paradox {sheet.paradox} · Wounds {sheet.health.filter(Boolean).length}/7</p>
    <p><strong>Attributes</strong> · {ratings(sheet.attributes)}</p>
    <p><strong>Abilities</strong> · {ratings(sheet.abilities)}</p>
    <p><strong>Spheres</strong> · {ratings(sheet.spheres)}</p>
    {sheet.conversionNotes && <details><summary>Conversion notes included in copy</summary>
      <p style={{whiteSpace:'pre-wrap'}}>{sheet.conversionNotes}</p></details>}
  </section>;
}

export default function CharacterEditionSettings({ record, onBack, onConverted }) {
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [accepted, setAccepted] = useState(false);
  function save() {
    try {
      const id = saveConvertedCopy(preview, { confirmed: true, acceptLosses: accepted });
      onConverted(id);
    } catch (e) { setError(e.message); }
  }
  function review(id) {
    setAccepted(false);
    setError('');
    setPreview(null);
    try { setPreview(previewConversion(record, id)); }
    catch (e) { setError(e.message); }
  }
  const G = useTheme();
  const settings = getCharacterEditionSettings(record);
  const button = { background: 'transparent', color: G.gold, border: `1px solid ${G.goldDim}`, padding: '8px 14px', borderRadius: 4, cursor: 'pointer', fontFamily: 'Cinzel,serif' };
  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', background: G.bg, color: G.text, padding: 16, boxSizing: 'border-box' }}>
      <div style={{ overflowWrap: 'anywhere', maxWidth: 650, margin: '0 auto' }}>
        <button data-back style={button} onClick={onBack}>← Back</button>
        <h2 style={{ color: G.gold, fontFamily: 'Cinzel,serif' }}>Character edition</h2>
        <p>{record?.sheet?.identity?.name || 'Unnamed character'}</p>
        <section style={{ padding: 16, border: `1px solid ${G.border}`, background: G.card, borderRadius: 4 }}>
          <h3 style={{ color: G.gold, marginTop: 0 }}>{settings.name}</h3>
          <p>Edition ID: {settings.editionId || 'Unknown'}</p>
          <p>Sheet schema: {settings.schemaVersion ?? 'Unknown'} ({settings.schemaStatus.status})</p>
          {settings.publishedEdition === null && <p>The published rules edition has not been verified.</p>}
        </section>
        <h3 style={{ color: G.gold }}>Change edition</h3>
        <p>Edition changes require an explicit conversion and review. Selecting a different edition must never simply relabel your existing sheet.</p>
        {settings.choices.length === 0 ? <p>No alternative edition is currently registered.</p> : settings.choices.map(choice => (
          <section key={choice.id} style={{ border: `1px solid ${G.border}`, padding: 12, marginBottom: 8 }}>
            <strong>{choice.name}</strong>
            <p>{choice.change.message}</p>
            {choice.change.allowed
              ? <button style={button} onClick={() => review(choice.id)}>Preview conversion{choice.id===SECOND?' to 2E':''}</button>
              : <button disabled style={{ ...button, opacity: 0.5, cursor: 'not-allowed' }}>Conversion unavailable</button>}
            {preview?.targetEditionId === choice.id && <div>
              <h3>Conversion review</h3>
              <p>{settings.name} → {choice.name}</p>
              {choice.id===SECOND && <SecondEditionSummary sheet={preview.sheet}/>}
              <p>{preview.losses.length ? 'Changes, defaults and information left on the original' : 'The converter reported no losses.'}</p>
              {preview.losses.map((loss, i) => <p key={i}>{loss}</p>)}
              {preview.warnings.map((warning, i) => <p key={i}>{String(warning)}</p>)}
              {[['Original sheet', preview.source.sheet], ['Converted sheet', preview.sheet]].map(([title, sheet]) =>
                <details key={title}><summary>{title}</summary>
                  <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{JSON.stringify(sheet, null, 2)}</pre>
                </details>)}
              <p>Save a new character with a separate ID. Your original stays in the roster with its existing session links. Normal vault sync applies to the copy.</p>
              {preview.losses.length > 0 && <label style={{ display: 'block', margin: '12px 0' }}>
                <input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />
                {' '}I accept the listed losses in the new copy.
              </label>}
              <button style={button} disabled={preview.losses.length > 0 && !accepted} onClick={save}>Confirm and create copy</button>
              <button data-back style={button} onClick={() => { setPreview(null); setError(''); }}>Cancel preview</button>
            </div>}
          </section>
        ))}
        {error && <p role="alert">{error}</p>}
        <p style={{ color: G.textDim }}>The original character is never overwritten.</p>
      </div>
    </div>
  );
}
