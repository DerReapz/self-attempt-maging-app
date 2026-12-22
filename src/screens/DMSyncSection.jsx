import AccountForm, { RecoveryAddress } from '../components/AccountForm.jsx';
import { useEffect, useState } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { isConfigured } from '../lib/supabase.js';
import {
  getUser, signOut,
  listMySessions, joinSession, leaveSession,
  getLinks, setLink, clearLink, pushBoundCharacter, subscribeSyncIssue,
} from '../lib/dmSync.js';
import { pullVaultNow, subscribeVaultStatus } from '../lib/vault.js';
import { loadAll, normalizeCharacterRecord } from '../utils/storage.js';

function Hint({ children }) {
  const G = useTheme();
  return <p style={{ fontSize: 11, color: G.muted, lineHeight: 1.65, marginTop: 6 }}>{children}</p>;
}

function Field({ label, children }) {
  const G = useTheme();
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{
        fontFamily: 'Cinzel,serif', fontSize: 9, letterSpacing: '.22em',
        color: G.goldDim, textTransform: 'uppercase', marginBottom: 4,
      }}>{label}</div>
      {children}
    </div>
  );
}

export default function DMSyncSection() {
  const G = useTheme();
  const inputS = {
    width: '100%', background: G.surface, border: `1px solid ${G.border}`,
    color: G.text, fontFamily: 'EB Garamond,serif', fontSize: 14,
    padding: '8px 10px', borderRadius: 2, boxSizing: 'border-box',
  };
  const btnS = (color = G.gold, extra = {}) => ({
    width: '100%', fontFamily: 'Cinzel,serif', fontSize: 11, letterSpacing: '.15em',
    padding: '11px', borderRadius: 2, cursor: 'pointer',
    border: `1px solid ${color}`, background: 'transparent', color, ...extra,
  });

  const configured = isConfigured();
  const [user,      setUser]      = useState(null);
  const [busy,      setBusy]      = useState(false);
  const [err,       setErr]       = useState('');
  const [syncIssue, setSyncIssue] = useState('');
  useEffect(() => subscribeSyncIssue(setSyncIssue), []);
  const [sessions,  setSessions]  = useState([]);
  const [links,     setLinks]     = useState(getLinks());
  const [invite,    setInvite]    = useState('');

  const refreshUser = async () => setUser(await getUser());
  const refreshAll  = async () => {
    setLinks(getLinks());
    try { setSessions(await listMySessions()); }
    catch (e) { setErr(e.message); }
  };

  useEffect(() => { refreshUser(); }, []);
  useEffect(() => { if (user) refreshAll(); else setSessions([]); }, [user?.id]);

  if (!configured) {
    return (
      <Section title="DM Sync">
        <Hint>
          Cloud sync is not configured in this build. Provide VITE_SUPABASE_URL and
          VITE_SUPABASE_ANON_KEY at build time (see <code>.env.example</code>) to enable it.
        </Hint>
      </Section>
    );
  }

  const tryAsync = async (fn) => {
    if (busy) return;
    setErr(''); setBusy(true);
    try { await fn(); }
    catch (e) { setErr(e.message || String(e)); }
    finally   { setBusy(false); }
  };

  const handleSignOut = () => tryAsync(async () => {
    await signOut();
    setUser(null);
  });

  const handleJoin = () => tryAsync(async () => {
    await joinSession(invite);
    setInvite('');
    await refreshAll();
  });

  const handleLeave = (session, character) => tryAsync(async () => {
    if (!window.confirm(`Leave "${session.name}"? ${character || 'Your character'} will be removed from the chronicle, and the DM will no longer see them. The character stays on this device. To return, you need invite code ${session.invite_code}.`)) return;
    await leaveSession(session.id);
    await refreshAll();
  });

  const handleBind = (sessionId, localId) => {
    if (!localId) clearLink(sessionId);
    else          setLink(sessionId, localId);
    setLinks(getLinks());
  };

  const handlePush = (sessionId) => tryAsync(async () => {
    await pushBoundCharacter(sessionId);
  });

  // ── Sign in / sign up form ─────────────────────────────────────────────
  if (!user) {
    return (
      <Section title="DM Sync">
        <Hint>
          Sign in to push your character sheet to a Storyteller's dashboard. You'll then
          enter an invite code your DM has shared and pick which local character syncs
          to that chronicle. Signed-out characters stay on this device. Export a backup before signing in
          and import it into your account to copy them.
        </Hint>
        <AccountForm onSignedIn={refreshUser} />
      </Section>
    );
  }

  // ── Signed in: sessions list + join + bindings ─────────────────────────
  const myChars = Object.entries(loadAll())
    .map(([id, record]) => normalizeCharacterRecord(record, id))
    .filter(Boolean);
  return (
    <Section title="DM Sync">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <div style={{ fontSize: 12, color: G.textDim }}>Signed in as <strong style={{ color: G.gold }}>{user.email}</strong></div>
        <button onClick={handleSignOut} style={{
          fontFamily: 'Cinzel,serif', fontSize: 10, letterSpacing: '.12em',
          padding: '6px 12px', borderRadius: 2, cursor: 'pointer',
          border: `1px solid ${G.gold}55`, background: 'transparent', color: G.goldDim,
        }}>Sign out</button>
      </div>

      <Hint>Each account has its own roster and session links. For older device-only characters,
        sign out, export them, then sign back in and import the backup. Check your chronicle links before sharing.</Hint>
      <RecoveryAddress user={user} />
      <VaultStatusCard />
      {syncIssue && <p role="alert" style={{ color: G.red }}>{syncIssue}</p>}

      <Field label="Join a chronicle (invite code)">
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            style={inputS} type="text" value={invite}
            // Codes pasted from a chat can bring spaces with them.
            onChange={(e) => setInvite(e.target.value.replace(/\s/g, '').toUpperCase().slice(0, 8))}
            placeholder="6-character code"
          />
          <button onClick={handleJoin} disabled={busy || !invite}
            style={{ ...btnS(G.gold), width: 'auto', padding: '8px 14px' }}>
            JOIN
          </button>
        </div>
      </Field>

      {err && <div style={{ color: G.red, fontSize: 12, margin: '6px 0' }}>{err}</div>}

      {sessions.length === 0 ? (
        <Hint>You're not in any chronicles yet. Ask your DM for an invite code.</Hint>
      ) : (
        <div style={{ marginTop: 12 }}>
          {sessions.map((s) => {
            const isDm   = s.dm_id === user.id;
            const linked = links[s.id] || '';
            return (
              <div key={s.id} style={{
                background: G.card, border: `1px solid ${G.border}`,
                borderRadius: 3, padding: '10px 12px', marginBottom: 10,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginBottom: isDm ? 0 : 10 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontFamily: 'Cinzel,serif', fontSize: 14, color: G.gold, overflowWrap: 'anywhere' }}>{s.name}</div>
                    <div style={{ fontFamily: 'Cinzel,serif', fontSize: 9, letterSpacing: '.15em', color: G.muted, marginTop: 2 }}>
                      {isDm ? 'YOU ARE DM' : `CODE ${s.invite_code}`}
                    </div>
                  </div>
                  {!isDm && (
                    <button onClick={() => handleLeave(s, myChars.find((c) => c.id === linked)?.sheet?.identity?.name)} disabled={busy}
                      style={{ ...btnS(G.red), width: 'auto', flexShrink: 0, padding: '8px 12px', fontSize: 10, letterSpacing: '.08em', opacity: busy ? 0.45 : 1 }}>
                      Leave Chronicle
                    </button>
                  )}
                </div>
                {isDm && (
                  <Hint>You run this chronicle with this account, so it has no character here to sync or remove. Manage it in the DM app. To take part as a player, sign in with a different account and join with code {s.invite_code}.</Hint>
                )}
                {!isDm && (
                  <>
                    <Field label="Sync this character to the chronicle">
                      <select
                        value={linked}
                        onChange={(e) => handleBind(s.id, e.target.value)}
                        style={{ ...inputS, padding: '8px 10px' }}
                      >
                        <option value="">— None (don't sync) —</option>
                        {myChars.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.sheet?.identity?.name || 'Unnamed Mage'}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                      <button onClick={() => handlePush(s.id)} disabled={!linked || busy}
                        style={{ ...btnS(G.teal), opacity: linked ? 1 : 0.45 }}>
                        ↑ PUSH NOW
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Hint>
        Edits to the linked character sync after a short delay. When changing characters, use Push Now to confirm the switch.
        Unbind by selecting "None".
      </Hint>
    </Section>
  );
}

function VaultStatusCard() {
  const G = useTheme();
  const [status,      setStatus]      = useState('idle');
  const [lastError,   setLastError]   = useState('');
  const [cloudCount,  setCloudCount]  = useState(null);
  const [hiddenCount, setHiddenCount] = useState(0);
  const [busy,        setBusy]        = useState(false);
  useEffect(() => subscribeVaultStatus((s, err, count, hidden) => {
    setStatus(s);
    setLastError(err || '');
    setCloudCount(count ?? null);
    setHiddenCount(hidden ?? 0);
  }), []);

  const isMissingTable =
    lastError && /relation .*player_characters.* does not exist/i.test(lastError);

  const countLine = cloudCount == null
    ? null
    : `Cloud vault: ${cloudCount} character${cloudCount === 1 ? '' : 's'}`;

  const hiddenLine = hiddenCount > 0
    ? `${hiddenCount} deleted on this device — Restore brings them back`
    : null;

  const label =
    status === 'pulling' ? 'Pulling from cloud…' :
    status === 'pending' ? 'Local changes waiting for backup…' :
    status === 'pushing' ? 'Pushing changes…' :
    status === 'error'   ? (isMissingTable
                              ? 'Vault table missing — apply migration 005_player_vault.sql'
                              : 'Sync error') :
    status === 'offline' ? 'Cloud not configured' :
    status === 'unauth'  ? 'Sign in to sync' :
                           'Auto-sync on — characters saved to your account';

  const color =
    status === 'error'                                   ? G.red  :
    status === 'pulling' || status === 'pushing'         ? G.teal :
                                                           G.goldDim;

  const pull = async (force = false) => {
    if (busy) return;
    if (force && !window.confirm(
      'Force pull will overwrite local characters with the cloud copy and ' +
      'drop any characters that exist locally but not in the cloud. Continue?'
    )) return;
    setBusy(true);
    // The vault card's PULL/FORCE are explicit restores: forget local
    // deletions so cloud-backed characters return.
    try { await pullVaultNow({ force, ignoreGraveyard: true }); }
    finally { setBusy(false); }
  };

  const disabled = busy || status === 'offline' || status === 'unauth';

  return (
    <div style={{
      background: G.card, border: `1px solid ${G.border}`,
      borderRadius: 3, padding: '10px 12px', marginBottom: 12,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontFamily: 'Cinzel,serif', fontSize: 9, letterSpacing: '.22em',
            color: G.goldDim, textTransform: 'uppercase', marginBottom: 2,
          }}>Character vault</div>
          <div style={{ fontSize: 12, color }}>{label}</div>
          {countLine && (
            <div style={{ fontSize: 11, color: G.textDim, marginTop: 2 }}>{countLine}</div>
          )}
          {hiddenLine && (
            <div style={{ fontSize: 11, color: G.blue, marginTop: 2 }}>{hiddenLine}</div>
          )}
        </div>
        <button
          onClick={() => pull(false)}
          disabled={disabled}
          style={{
            fontFamily: 'Cinzel,serif', fontSize: 10, letterSpacing: '.12em',
            border: `1px solid ${G.gold}55`, borderRadius: 2,
            background: 'transparent', color: G.goldDim,
            padding: '6px 10px', cursor: busy ? 'default' : 'pointer',
            opacity: busy ? 0.5 : 1,
          }}
        >
          {busy ? '…' : '↓ PULL'}
        </button>
        <button
          onClick={() => pull(true)}
          disabled={disabled}
          title="Overwrite local characters with the cloud copy"
          style={{
            fontFamily: 'Cinzel,serif', fontSize: 10, letterSpacing: '.12em',
            border: `1px solid ${G.red}55`, borderRadius: 2,
            background: 'transparent', color: G.red,
            padding: '6px 10px', cursor: busy ? 'default' : 'pointer',
            opacity: busy ? 0.5 : 1,
          }}
        >
          ⚠ FORCE
        </button>
      </div>
      {status === 'error' && lastError && (
        <div style={{
          marginTop: 8, padding: '6px 8px',
          background: `${G.red}15`, border: `1px solid ${G.red}55`, borderRadius: 2,
          fontFamily: 'EB Garamond,serif', fontSize: 11, color: G.red,
          wordBreak: 'break-word',
        }}>
          {lastError}
        </div>
      )}
    </div>
  );
}

// Tiny local copy of Settings' Section component so this module doesn't depend
// on internals of SettingsScreen.jsx.
function Section({ title, children }) {
  const G = useTheme();
  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{
        fontFamily: 'Cinzel,serif', fontSize: 10, letterSpacing: '.28em',
        color: G.gold, textTransform: 'uppercase',
        paddingBottom: 8, marginBottom: 12,
        borderBottom: `1px solid ${G.goldFaint}`,
      }}>
        {title}
      </div>
      {children}
    </div>
  );
}
