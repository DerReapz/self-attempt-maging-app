import { useTheme } from '../context/ThemeContext.jsx';
import { getCharacterEditionSettings } from './editionSettings.js';

export default function CharacterEditionSettings({ record, onBack }) {
  const G = useTheme();
  const settings = getCharacterEditionSettings(record);
  const button = { background: 'transparent', color: G.gold, border: `1px solid ${G.goldDim}`, padding: '8px 14px', borderRadius: 4, cursor: 'pointer', fontFamily: 'Cinzel,serif' };
  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', background: G.bg, color: G.text, padding: 16, boxSizing: 'border-box' }}>
      <div style={{ maxWidth: 650, margin: '0 auto' }}>
        <button style={button} onClick={onBack}>← Back</button>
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
            <button disabled style={{ ...button, opacity: 0.5, cursor: 'not-allowed' }}>Conversion unavailable</button>
          </section>
        ))}
        <p style={{ color: G.textDim }}>No edition metadata or sheet data is changed on this screen.</p>
      </div>
    </div>
  );
}
