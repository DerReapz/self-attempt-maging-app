import { Advisor, RulesCheck } from './Advisor.jsx';
import { requestFor, parseAdvice } from '../data/advisors.js';
import { useState, useRef } from 'react';
import { SPHERE_COLORS } from '../palette.js';
import { useTheme } from '../context/ThemeContext.jsx';
import { PROVIDERS, WEB_PROVIDERS, getStoredProvider, getStoredKey, callAI, getStoredMode, getStoredWebProvider, openInWeb } from '../utils/aiProvider.js';


const LEVEL_DOTS = ['','●','●●','●●●','●●●●','●●●●●'];

const EXAMPLES = [
  'Cast a lightning bolt at a target',
  'Teleport across the city',
  'Shapeshift into a wolf',
  'Read surface thoughts of a stranger',
  'Accelerate decay on a steel vault door',
  'Astral project across the country',
  'Create a permanent gravity-free zone',
  'Rewrite a person\'s fate threads',
];

function ResultBlock({ data }) {
  const G = useTheme();
  if (!data) return null;
  const { ruling, paradox, combination_note, higher_level, attack, area_effects } = data;

  return (
    <div style={{ marginTop: 16 }}>
      {ruling && (
        <div style={{ fontFamily: 'EB Garamond,serif', fontSize: 14, color: G.text, lineHeight: 1.75, marginBottom: 10, fontStyle: 'italic', borderLeft: `2px solid ${G.goldDim}`, paddingLeft: 10 }}
          >{ruling}</div>
      )}

      {paradox && (
        <div style={{ background: '#1a0a0a', border: `1px solid ${G.red}33`, borderRadius: 2, padding: '8px 12px', marginBottom: 8 }}>
          <span style={{ fontFamily: 'Cinzel,serif', fontSize: 9, letterSpacing: '.15em', color: G.red, display: 'block', marginBottom: 4 }}>PARADOX ASSESSMENT</span>
          <p style={{ fontSize: 13, color: G.textDim, lineHeight: 1.6 }}>{paradox}</p>
        </div>
      )}

      {combination_note && (
        <div style={{ background: '#0a1018', border: `1px solid ${G.blue}33`, borderRadius: 2, padding: '8px 12px', marginBottom: 8 }}>
          <span style={{ fontFamily: 'Cinzel,serif', fontSize: 9, letterSpacing: '.15em', color: G.blue, display: 'block', marginBottom: 4 }}>SPHERE SYNERGY</span>
          <p style={{ fontSize: 13, color: G.textDim }}>{combination_note}</p>
        </div>
      )}

      {higher_level && (
        <div style={{ background: '#0e0e0a', border: `1px solid ${G.goldDim}`, borderRadius: 2, padding: '8px 12px', marginBottom: 8 }}>
          <span style={{ fontFamily: 'Cinzel,serif', fontSize: 9, letterSpacing: '.15em', color: G.goldDim, display: 'block', marginBottom: 4 }}>ONE LEVEL HIGHER</span>
          <p style={{ fontSize: 13, color: G.textDim }}>{higher_level}</p>
        </div>
      )}

      {attack?.is_attack && (
        <div style={{ background: '#1a0808', border: `1px solid ${G.red}66`, borderRadius: 2, padding: '10px 12px', marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
            <span style={{ fontSize: 16 }}>☠</span>
            <span style={{ fontFamily: 'Cinzel,serif', fontSize: 11, letterSpacing: '.15em', color: G.red }}>COMBAT STATISTICS</span>
          </div>
          {[['Damage', attack.damage],['Damage Type', attack.damage_type],['Casting Roll', attack.roll],['Range', attack.range],['Area', attack.area],['Soak', [attack.soak_allowed ? 'Yes' : 'No',attack.soak_note].filter(Boolean).join(' · ')]].filter(([, v]) => v).map(([l, v]) => (
            <div key={l} style={{ display: 'flex', gap: 8, marginBottom: 4, alignItems: 'baseline' }}>
              <span style={{ fontFamily: 'Cinzel,serif', fontSize: 9, color: G.goldDim, minWidth: 80, flexShrink: 0 }}>{l.toUpperCase()}</span>
              <span style={{ fontSize: 13, color: G.text }}>{v}</span>
            </div>
          ))}
          {attack.special && <div style={{ marginTop: 6, padding: '6px', background: 'rgba(0,0,0,0.3)', borderLeft: `2px solid ${G.red}`, fontSize: 12, color: G.textDim }}><strong style={{ color: G.red, fontFamily: 'Cinzel,serif', fontSize: 9 }}>SPECIAL: </strong>{attack.special}</div>}
          {attack.scaling && <div style={{ marginTop: 4, padding: '6px', background: 'rgba(0,0,0,0.3)', borderLeft: '2px solid #7a5020', fontSize: 12, color: G.textDim }}><strong style={{ color: '#a07040', fontFamily: 'Cinzel,serif', fontSize: 9 }}>SCALING: </strong>{attack.scaling}</div>}
        </div>
      )}

      {area_effects && (
        <div style={{ background: '#080e18', border: `1px solid ${G.blue}44`, borderRadius: 2, padding: '10px 12px', marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
            <span style={{ fontSize: 14 }}>🌐</span>
            <span style={{ fontFamily: 'Cinzel,serif', fontSize: 11, letterSpacing: '.15em', color: G.blue }}>ENVIRONMENTAL IMPACT</span>
          </div>
          {[['Blast Radius', area_effects.blast_radius],['Environment', area_effects.immediate_environment],['Collateral', area_effects.collateral_damage],['Hazards', area_effects.persistent_hazards],['Response', area_effects.narrative_fallout]].filter(([, v]) => v).map(([l, v]) => (
            <div key={l} style={{ display: 'flex', gap: 8, marginBottom: 6, alignItems: 'flex-start' }}>
              <span style={{ fontFamily: 'Cinzel,serif', fontSize: 9, color: G.blue, minWidth: 72, flexShrink: 0, paddingTop: 2 }}>{l.toUpperCase()}</span>
              <span style={{ fontSize: 13, color: G.textDim, lineHeight: 1.5 }}>{v}</span>
            </div>
          ))}
          {area_effects.power_scale_note && (
            <div style={{ marginTop: 6, padding: '6px', background: 'rgba(0,0,0,0.3)', borderLeft: `2px solid ${G.blue}`, fontSize: 12, color: G.text, fontStyle: 'italic' }}>
              <strong style={{ color: G.blue, fontFamily: 'Cinzel,serif', fontSize: 9 }}>POWER SCALE: </strong>{area_effects.power_scale_note}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ProviderBadge() {
  const G = useTheme();
  const mode = getStoredMode();
  if (mode === 'web') {
    const wpId  = getStoredWebProvider();
    const wProv = WEB_PROVIDERS.find(p => p.id === wpId) || WEB_PROVIDERS[0];
    return (
      <div style={{ textAlign: 'center', fontSize: 10, color: G.muted }}>
        <span style={{ color: G.teal }}>◉</span>
        {' '}Browser · {wProv.label}{' · '}
        <span style={{ fontFamily: 'Cinzel,serif', color: G.goldDim }}>⚙ Settings</span>
      </div>
    );
  }
  const id     = getStoredProvider();
  const label  = PROVIDERS.find(p => p.id === id)?.label || id;
  const hasKey = !!getStoredKey(id);
  return (
    <div style={{ textAlign: 'center', fontSize: 10, color: G.muted }}>
      <span style={{ color: hasKey ? G.teal : '#c08080' }}>{hasKey ? '●' : '○'}</span>
      {' '}{label}{' · '}
      <span style={{ fontFamily: 'Cinzel,serif', color: G.goldDim }}>⚙ Settings</span>
    </div>
  );
}

export default function OracleScreen() {
  return <Advisor Panel={Consultation}/>;
}

function Consultation({children,context}) {
  const G = useTheme();
  const [query,   setQuery]   = useState('');
  const [loading, setLoading] = useState(false);
  const [result,  setResult]  = useState(null);
  const [error,   setError]   = useState('');
  const [info,    setInfo]    = useState('');
  const [fallback,setFallback] = useState('');
  const [history, setHistory] = useState([]);
  const inputRef = useRef(null);

  const ask = async () => {
    const q = query.trim();
    if (!q) return;

    if (loading) return;
    const {system,userMessage,prompt}=requestFor('oracle',{effect:q},context);
    setFallback('');
    setInfo('');
    const mode = getStoredMode();

    // ── Browser / web mode ─────────────────────────────────────────────────
    if (mode === 'web') {
      const wpId  = getStoredWebProvider();
      const prov  = WEB_PROVIDERS.find(p => p.id === wpId) || WEB_PROVIDERS[0];
      setError('');
      setResult(null);
      const { copied } = await openInWeb(wpId, prompt);
      if (!copied) setFallback(prompt);
      setInfo(
        copied
          ? `Prompt copied to clipboard — paste it into ${prov.label} to get your ruling.`
          : `Opening ${prov.label} — copy the full prompt below and paste it into the chat.`
      );
      return;
    }

    // ── Direct API mode ────────────────────────────────────────────────────
    const provider = getStoredProvider();
    const apiKey   = getStoredKey(provider);
    if (!apiKey) { setError('No API key set — configure one in ⚙ Settings.'); return; }

    setLoading(true);
    setError('');
    setInfo('');
    setResult(null);

    try {
      const raw = await callAI({provider,apiKey,system,userMessage,maxTokens:4096});
      const parsed = parseAdvice('oracle',raw);
      setResult(parsed);
      setHistory((h) => [{ query: q, data: parsed }, ...h.slice(0, 7)]);
    } catch (e) {
      setError('Oracle error: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: G.bg }}>
      <div style={{ background: '#0a0806', borderBottom: '1px solid #3a2e1e', padding: '10px 16px', flexShrink: 0 }}>
        <div style={{ textAlign: 'center', marginBottom: 6 }}>
          <span style={{ fontFamily: 'Cinzel Decorative,serif', fontSize: 16, color: G.gold }}>⚗ The Sphere Oracle</span>
          <p style={{ fontFamily: 'Cinzel,serif', fontSize: 9, color: G.muted, letterSpacing: '.2em', textTransform: 'uppercase', marginTop: 2 }}>Ask what spheres your effect requires</p>
        </div>
        <ProviderBadge />
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px 90px' }}>
        {children}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
          {EXAMPLES.map((ex) => (
            <button key={ex} onClick={() => setQuery(ex)}
              style={{ fontFamily: 'Cinzel,serif', fontSize: 9, letterSpacing: '.08em', border: `1px solid #3a2e1e`, borderRadius: 2, background: 'transparent', color: G.muted, padding: '4px 8px', cursor: 'pointer' }}>
              {ex}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <textarea
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') ask(); }}
            placeholder="Describe a magical effect… (Ctrl+Enter to ask)"
            rows={3}
            style={{ flex: 1, background: '#1a1510', border: `1px solid #3a2e1e`, borderRadius: 2, color: G.text, fontFamily: 'EB Garamond,serif', fontSize: 14, padding: '8px 10px', outline: 'none', resize: 'vertical', lineHeight: 1.6 }}
          />
          <button onClick={ask} disabled={loading}
            style={{ fontFamily: 'Cinzel,serif', fontSize: 11, letterSpacing: '.15em', border: `1px solid ${G.gold}`, borderRadius: 2, background: loading ? '#1a1208' : 'transparent', color: G.gold, padding: '0 16px', cursor: loading ? 'not-allowed' : 'pointer', flexShrink: 0, opacity: loading ? 0.6 : 1 }}>
            {loading ? '⬡' : 'ASK'}
          </button>
        </div>

        {error && <p style={{ color: '#c08080', fontStyle: 'italic', fontSize: 13, marginBottom: 10 }}>{error}</p>}
        {info  && <p style={{ color: G.teal,    fontStyle: 'italic', fontSize: 13, marginBottom: 10 }}>{info}</p>}
        {loading && (
          <div style={{ textAlign: 'center', color: G.goldDim, fontFamily: 'Cinzel,serif', fontSize: 12, letterSpacing: '.2em', padding: 20 }}>
            Consulting the Tellurian…
          </div>
        )}
        {fallback && <textarea aria-label="Full prompt" readOnly rows={6} style={{width:'100%'}} value={fallback} onFocus={e=>e.target.select()}/>}
        {result && <RulesCheck data={result} context={context}/>}
        {result && <ResultBlock data={result} />}

        {history.length > 0 && (
          <div style={{ marginTop: 20, borderTop: `1px solid #3a2e1e`, paddingTop: 12 }}>
            <div style={{ fontFamily: 'Cinzel,serif', fontSize: 9, letterSpacing: '.2em', color: G.muted, marginBottom: 8 }}>RECENT QUERIES</div>
            {history.map((item, i) => (
              <div key={i} onClick={() => { setQuery(item.query); setResult(item.data); }}
                style={{ padding: '8px 10px', border: `1px solid #3a2e1e`, borderRadius: 2, marginBottom: 6, cursor: 'pointer', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <span style={{ flex: 1, fontSize: 13, color: G.textDim, fontStyle: 'italic', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.query}</span>
                <div style={{ display: 'flex', gap: 4, flexShrink: 0, flexWrap: 'wrap' }}>
                  {(item.data.spheres || []).map((s, j) => {
                    const c = SPHERE_COLORS[s.name] || G.gold;
                    const dots = LEVEL_DOTS[s.level] || '';
                    return <span key={j} style={{ fontFamily: 'Cinzel,serif', fontSize: 9, color: c, border: `1px solid ${c}44`, borderRadius: 2, padding: '1px 4px', whiteSpace: 'nowrap' }}>{s.name} {dots}</span>;
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
