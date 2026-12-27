import { useTheme } from '../context/ThemeContext.jsx';
import { getEdition, listEditions } from './registry.js';

export default function EditionSelectionScreen({ onSelect, onBack, onCancel, forPdf = false }) {
  const G = useTheme();
  const editions = listEditions().filter(({ id, creationId }) => forPdf ? getEdition(id).mapPdfDraft && getEdition(id).validatePdfAssignments : creationId);

  // Kept short, so that every edition is in view on a phone. A list that ends
  // exactly at the edge of the screen looks complete. More than five only fit
  // without their descriptions.
  const short = editions.length > 5;
  return (
    <div style={{
      height: '100%', overflowY: 'auto',
      boxSizing: 'border-box', padding: '18px 18px',
      display: 'flex', justifyContent: 'center',
      background: G.bg, color: G.text, fontFamily: 'EB Garamond,serif',
    }}>
      <div style={{ width: '100%', maxWidth: 680, margin: 'auto 0' }}>
        <div style={{
          fontFamily: 'Cinzel,serif', fontSize: 18, letterSpacing: '.14em',
          color: G.gold, marginBottom: 8, textAlign: 'center',
        }}>
          CHARACTER SHEET EDITION
        </div>
        <p style={{
          maxWidth: 520, margin: '0 auto 14px', textAlign: 'center',
          color: G.textDim, fontSize: 15, lineHeight: 1.55,
        }}>
          {forPdf
            ? 'Choose the sheet profile to use for this PDF preview. Nothing has been saved.'
            : 'Choose the rules profile this character will use.'}
        </p>

        {editions.length === 0 ? (
          <div style={{
            padding: 18, border: `1px solid ${G.border}`,
            borderRadius: 4, background: G.card, textAlign: 'center',
            color: G.muted, lineHeight: 1.5,
          }}>
            No character-creation editions are currently registered. No character
            has been created or changed.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 7 }}>
            {editions.map((edition) => (
              <button
                key={edition.id}
                type="button"
                onClick={() => onSelect?.(edition.id)}
                style={{
                  width: '100%', padding: '9px 14px',
                  border: `1px solid ${G.gold}`, borderRadius: 4,
                  background: G.card, color: G.text, cursor: 'pointer',
                  textAlign: 'left', fontFamily: 'inherit',
                  transition: 'border-color .12s, background .12s',
                }}
              >
                <div style={{
                  display: 'flex', alignItems: 'center',
                  justifyContent: 'space-between', gap: 12,
                }}>
                  <span style={{
                    fontFamily: 'Cinzel,serif', color: G.gold,
                    fontSize: 14, letterSpacing: '.08em',
                  }}>
                    {edition.name}
                  </span>
                  <span style={{
                    fontFamily: 'Cinzel,serif', color: G.goldDim,
                    fontSize: 10, letterSpacing: '.08em', whiteSpace: 'nowrap',
                  }}>
                    {edition.id === 'mage-ascension-2e' ? 'PRIMARY →' : 'SELECT →'}
                  </span>
                </div>
                {edition.description && !short && (
                  <p style={{
                    margin: '5px 0 0', color: G.textDim,
                    fontSize: 14, lineHeight: 1.3,
                  }}>
                    {edition.description}
                  </p>
                )}
              </button>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 14 }}>
          {onBack && <button
            type="button"
            data-back
            onClick={onBack}
            style={{
              padding: '9px 18px', border: `1px solid ${G.border}`,
              borderRadius: 3, background: 'transparent', color: G.muted,
              cursor: 'pointer', fontFamily: 'Cinzel,serif',
              fontSize: 11, letterSpacing: '.1em',
            }}
          >
            BACK
          </button>}
          <button
            type="button"
            data-back={onBack ? undefined : true}
            onClick={onCancel}
            style={{
              padding: '9px 18px', border: `1px solid ${G.border}`,
              borderRadius: 3, background: 'transparent', color: G.muted,
              cursor: 'pointer', fontFamily: 'Cinzel,serif',
              fontSize: 11, letterSpacing: '.1em',
            }}
          >
            CANCEL
          </button>
        </div>
      </div>
    </div>
  );
}
