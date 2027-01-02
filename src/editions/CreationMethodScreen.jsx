import { useTheme } from '../context/ThemeContext.jsx';

const METHODS = [
  {
    id: 'guided',
    title: 'GUIDED CREATION',
    description: 'Build a character through the edition-specific creation steps.',
  },
  {
    id: 'blank',
    title: 'BLANK SHEET',
    description: 'Create an empty interactive sheet using the selected edition.',
  },
  {
    id: 'import',
    title: 'IMPORT / RESTORE',
    description: 'Preview a text or fillable PDF, let your own AI read a scan or another game, or restore a Mage app JSON, PDF or ZIP backup.',
  },
];

export default function CreationMethodScreen({ onSelect, onCancel }) {
  const G = useTheme();

  return (
    <div style={{
      height: '100%', overflowY: 'auto',
      boxSizing: 'border-box', padding: '28px 18px',
      display: 'flex', justifyContent: 'center',
      background: G.bg, color: G.text, fontFamily: 'EB Garamond,serif',
    }}>
      <div style={{ width: '100%', maxWidth: 680, margin: 'auto 0' }}>
        <div style={{
          fontFamily: 'Cinzel,serif', fontSize: 18, letterSpacing: '.14em',
          color: G.gold, marginBottom: 8, textAlign: 'center',
        }}>
          CREATE OR IMPORT CHARACTER
        </div>
        <p style={{
          maxWidth: 520, margin: '0 auto 24px', textAlign: 'center',
          color: G.textDim, fontSize: 15, lineHeight: 1.55,
        }}>
          Choose how you want to start. New characters use an edition-specific
          sheet; restored characters keep the edition recorded in their backup.
        </p>

        <div style={{ display: 'grid', gap: 12 }}>
          {METHODS.map((method) => (
            <button
              key={method.id}
              type="button"
              onClick={() => onSelect?.(method.id)}
              style={{
                width: '100%', padding: '18px', border: `1px solid ${G.gold}`,
                borderRadius: 4, background: G.card, color: G.text,
                cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
              }}
            >
              <div style={{
                fontFamily: 'Cinzel,serif', color: G.gold,
                fontSize: 13, letterSpacing: '.09em',
              }}>{method.title}</div>
              <div style={{
                marginTop: 7, color: G.textDim,
                fontSize: 14, lineHeight: 1.5,
              }}>{method.description}</div>
            </button>
          ))}
        </div>

        <div style={{
          marginTop: 18, color: G.muted, fontSize: 12,
          lineHeight: 1.5, textAlign: 'center',
        }}>
          XFA forms and encrypted PDFs cannot be imported. Your own AI can read any other World of Darkness game: build a character and pick the last edition in the list.
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 22 }}>
          <button
            type="button"
            data-back
            onClick={onCancel}
            style={{
              padding: '9px 18px', border: `1px solid ${G.border}`,
              borderRadius: 3, background: 'transparent', color: G.muted,
              cursor: 'pointer', fontFamily: 'Cinzel,serif',
              fontSize: 11, letterSpacing: '.1em',
            }}
          >CANCEL</button>
        </div>
      </div>
    </div>
  );
}
