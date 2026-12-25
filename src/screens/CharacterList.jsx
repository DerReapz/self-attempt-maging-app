import { currentScope, checkScope } from '../utils/accountScope.js';
import { restoreRecords as mergeBackup } from '../utils/restore.js';
import { useEffect, useState, useRef } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { Toast } from '../components/SharedUI.jsx';
import CloudVaultModal from '../components/CloudVaultModal.jsx';
import { loadAll, readRosterForUpdate, saveAll, newId, normalizeCharacterRecord, exportCharsToJson, parseCharacterBackup, subscribe } from '../utils/storage.js';
import { exportCharAsPDF } from '../utils/pdfExport.js';
import { exportAllAsPDFZip, importFromPDFZip } from '../utils/backup.js';
import { getKnownVaultIds, pushAllVault, subscribeVaultStatus } from '../lib/vault.js';
import { getUser, subscribeSyncIssue } from '../lib/dmSync.js';
import { UNCONFIRMED_EDITION_ID, resolveEditionId } from '../utils/editionMetadata.js';
import { inspectPdf } from '../utils/pdfInspection.js';
import { mapImportedCharacterPayload } from '../editions/registry.js';



export default function CharacterList({ onOpen, onStartCreate, importActionRef, onPreviewPdf }) {
  const G = useTheme();
  const card = { background: G.card, border: `1px solid ${G.border}`, borderRadius: 3, padding: '12px 14px', marginBottom: 12 };
  const btnS = (extra = {}) => ({ fontFamily: 'Cinzel,serif', fontSize: 11, letterSpacing: '.15em', border: `1px solid ${G.gold}`, borderRadius: 3, background: 'transparent', color: G.gold, padding: '9px 18px', cursor: 'pointer', ...extra });
  const [syncIssue, setSyncIssue] = useState('');
  useEffect(() => subscribeSyncIssue(setSyncIssue), []);
  const [chars,       setChars]       = useState(loadAll);
  const [toast,       setToast]       = useState('');
  const [busy,        setBusy]        = useState(false);
  const [vaultError, setVaultError] = useState('');
  const [vaultStatus, setVaultStatus] = useState('offline');
  const [signedIn,    setSignedIn]    = useState(false);
  const [showCloud,   setShowCloud]   = useState(false);
  const lastStatusRef                 = useRef('offline');

  useEffect(() => subscribe((next) => setChars(next)), []);

  useEffect(() => subscribeVaultStatus((s, error) => {
    setVaultError(error);
    // When the auto-pull on sign-in finishes, surface a toast so the user
    // knows the cloud round-trip happened (or failed visibly).
    if (lastStatusRef.current === 'pulling' && s === 'idle') {
      toast2('Cloud check complete ✓', 2500);
    } else if (lastStatusRef.current === 'pulling' && s === 'error') {
      toast2('Cloud pull failed — open Settings → DM Sync for details', 5000);
    }
    lastStatusRef.current = s;
    setVaultStatus(s);
  }), []);

  useEffect(() => { getUser().then((u) => setSignedIn(!!u)).catch(() => setSignedIn(false)); }, [vaultStatus]);

  const toast2 = (msg, ms = 2500) => {
    setToast(msg);
    setTimeout(() => setToast(''), ms);
  };

  const mapEditionImport = (payload, sourceType) => {
    const hasWrapper = payload && typeof payload === 'object'
      && Object.prototype.hasOwnProperty.call(payload, 'sheet');
    const editionId = resolveEditionId(hasWrapper ? payload.editionId : null);
    const result = mapImportedCharacterPayload(editionId, sourceType, payload);
    if (!result.ok) {
      throw new Error(result.message || `Character import rejected (${result.code || 'unknown error'}).`);
    }
    return result.character;
  };

  const handleImport = async () => {
    const owner = currentScope();
    const restoreRecords = records => {
      checkScope(owner);
      return mergeBackup(records, undefined, getKnownVaultIds());
    };
    if (busy) return;
    setBusy(true);
    try {
      const file = await new Promise((res, rej) => {
        const inp = Object.assign(document.createElement('input'), {
          type: 'file', accept: '.mage,.json,.pdf,.zip',
        });
        inp.oncancel = () => rej(new Error('No file'));
        inp.onchange = (e) => {
          const f = e.target.files?.[0];
          f ? res(f) : rej(new Error('No file'));
        };
        document.body.appendChild(inp);
        inp.click();
        document.body.removeChild(inp);
      });

      const name = file.name.toLowerCase();

      if (name.endsWith('.pdf')) {
        const pdf = await inspectPdf(new Uint8Array(await file.arrayBuffer()), {
          extractFields: true, extractText: true,
        });
        checkScope(owner);
        if (pdf.kind === 'ordinary' || pdf.kind === 'acroform') {
          onPreviewPdf({ filename: file.name, source: pdf });
          return;
        }
        if (pdf.kind === 'xfa') throw new Error('XFA forms cannot be imported. Try a standard AcroForm.');
        if (pdf.kind !== 'mage-backup') throw new Error(pdf.reason || 'No readable sheet content.');
        const payload = pdf.payload;
        const imported = mapEditionImport(payload, 'mage-data-pdf-payload');
        const record = normalizeCharacterRecord(imported, imported?.id || newId());
        if (!record?.sheet) throw new Error('The PDF did not contain a valid character sheet.');
        if (!restoreRecords([record])) return;
        toast2(`Restored "${record.sheet?.identity?.name || 'Unnamed Mage'}" from PDF ✓`);

      } else if (name.endsWith('.zip')) {
        const { chars: importedChars, skipped } = await importFromPDFZip(file);
        const records = [];
        let invalid = 0;
        for (const payload of importedChars) {
          let record;
          try {
            const imported = mapEditionImport(payload, 'mage-data-pdf-payload');
            record = normalizeCharacterRecord(imported, imported?.id || newId());
          } catch {
            invalid += 1;
            continue;
          }
          if (!record?.sheet) {
            invalid += 1;
            continue;
          }
          records.push(record);
        }
        const restored = records.length;
        if (!restored) throw new Error('No valid character sheets could be restored from this ZIP.');
        if (!restoreRecords(records)) return;
        const skippedCount = skipped.length + invalid;
        const skipNote = skippedCount ? ` (${skippedCount} skipped)` : '';
        toast2(`Restored ${restored} character${restored !== 1 ? 's' : ''} from ZIP${skipNote} ✓`, 4000);

      } else {
        const data = JSON.parse(await file.text());
        const imported = parseCharacterBackup(data);
        const mapped = Object.entries(imported).map(([id, payload]) => {
          const character = mapEditionImport(payload, 'app-json-backup-record');
          const record = normalizeCharacterRecord(character, id);
          if (!record?.sheet) throw new Error(`Character ${id} does not contain valid sheet data.`);
          return record;
        });
        if (!restoreRecords(mapped)) return;
        const count = mapped.length;
        toast2(`Restored ${count} character${count !== 1 ? 's' : ''} from JSON ✓`, 4000);
      }
    } catch (e) {
      if (e.message !== 'No file') toast2('Import failed: ' + e.message, 6000);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (importActionRef) importActionRef.current = handleImport;
  }, [importActionRef, handleImport]);

  const handleExportAll = async () => {
    try {
      const uri = await exportCharsToJson(chars);
      toast2(uri ? `Saved to ${uri}` : 'Characters exported ✓', 4000);
    } catch (e) {
      toast2('Export failed: ' + e.message);
    }
  };

  const handleBackupZip = async () => {
    if (busy) return;
    setBusy(true);
    try {
      toast2('Building PDF backup…', 60000);
      const exportable = Object.fromEntries(
        Object.entries(chars)
          .map(([id, record]) => [id, normalizeCharacterRecord(record, id)])
          .filter(([, record]) => record !== null),
      );
      toast2(await exportAllAsPDFZip(exportable), 4000);
    } catch (e) {
      toast2('Backup failed: ' + e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = (id, name) => {
    if (!window.confirm(`Delete "${name || 'Unnamed Mage'}"?`)) return;
    try {
      const updated = readRosterForUpdate();
      delete updated[id];
      saveAll(updated);
      setChars(updated);
    } catch (error) {
      toast2('Delete failed: ' + error.message, 6000);
    }
  };

  const handleExportSingleJson = async (ch) => {
    try {
      const safeName = (ch.sheet?.identity?.name || 'mage_character').replace(/[^a-z0-9_ -]/gi, '_');
      const uri = await exportCharsToJson({ [ch.id]: ch }, `${safeName}.json`);
      toast2(uri ? `Saved to ${uri}` : 'Character JSON exported ✓', 4000);
    } catch (e) {
      toast2('JSON export failed: ' + e.message);
    }
  };

  const handleExportSingle = async (ch) => {
    try {
      toast2(await exportCharAsPDF(ch), 4000);
    } catch (e) {
      toast2('PDF export failed: ' + e.message);
    }
  };

  const refreshChars = () => setChars(loadAll());

  const handleBackup = async () => {
    if (busy) return;
    setBusy(true);
    toast2('Backing up to cloud…', 60000);
    try {
      const r = await pushAllVault();
      if (r.error) {
        toast2(`Backup failed: ${r.error}`, 6000);
      } else if (r.pushed === 0) {
        toast2('No characters to back up', 2500);
      } else if (r.cloudTotal != null && r.cloudTotal < r.pushed) {
        // Push reported success but the verifying re-count saw fewer rows
        // than we just pushed — RLS silently dropping inserts, or a stale
        // session writing under a different player_id. The user needs to
        // see this, not a happy success toast.
        toast2(
          `Backup wrote ${r.pushed} but cloud only has ${r.cloudTotal} — check Settings → DM Sync`,
          7000,
        );
      } else {
        toast2(
          r.cloudTotal != null
            ? `Backed up ${r.pushed} character${r.pushed === 1 ? '' : 's'} (cloud has ${r.cloudTotal}) ✓`
            : `Backed up ${r.pushed} character${r.pushed === 1 ? '' : 's'} ✓`,
          4000,
        );
      }
    } catch (e) {
      toast2('Backup failed: ' + (e?.message || String(e)), 6000);
    } finally {
      setBusy(false);
    }
  };

  const sorted = Object.entries(chars)
    .map(([id, record]) => normalizeCharacterRecord(record, id))
    .filter(Boolean)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div style={{ minHeight: '100%', background: G.bg, backgroundImage: 'radial-gradient(ellipse at 20% 10%,#1a1208 0%,transparent 55%)', overflowY: 'auto' }}>

      <div style={{ textAlign: 'center', padding: '28px 20px 16px', borderBottom: `1px solid ${G.goldFaint}` }}>
        <div style={{ fontFamily: 'Cinzel Decorative,serif', fontSize: 28, color: G.gold, textShadow: `0 0 40px ${G.gold}44` }}>MAGE</div>
        <div style={{ fontFamily: 'Cinzel,serif', fontSize: 11, letterSpacing: '.5em', color: G.goldDim, marginTop: 2 }}>THE ASCENSION</div>
        <div style={{ fontFamily: 'EB Garamond,serif', fontStyle: 'italic', fontSize: 13, color: G.muted, marginTop: 8, maxWidth: 400, margin: '8px auto 0' }}>
          Character Roster
        </div>
      </div>

      <div style={{ padding: '12px 16px 0' }}>
        <button
          disabled={busy} onClick={onStartCreate}
          style={{
            width: '100%', fontFamily: 'Cinzel,serif', fontSize: 12, letterSpacing: '.18em',
            border: `1px solid ${G.gold}`, borderRadius: 3, cursor: 'pointer',
            background: `linear-gradient(135deg, ${G.goldFaint}, transparent)`,
            color: G.gold, padding: '14px', marginBottom: 10,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
          }}
        >
          <span style={{ fontSize: 18 }}>✦</span>
          {busy ? 'WORKING…' : 'CREATE OR IMPORT CHARACTER'}
          <span style={{ fontSize: 18 }}>✦</span>
        </button>
      </div>
      <div style={{ display: 'flex', gap: 10, padding: '0 16px 12px', flexWrap: 'wrap' }}>
        <button style={btnS({ fontSize: 10, color: G.goldDim, borderColor: `${G.gold}55` })} onClick={handleExportAll}>↓ Export JSON backup</button>
        <button style={btnS({ fontSize: 10, color: G.teal, borderColor: `${G.teal}55` })} onClick={handleBackupZip} disabled={busy}>{busy ? 'Building…' : '↓ Backup PDF ZIP'}</button>
        {signedIn && (
          <button
            onClick={() => setShowCloud(true)}
            disabled={busy || vaultStatus === 'pulling'}
            title="Browse characters stored in the cloud — restore or delete each one"
            style={btnS({
              fontSize: 10,
              color: vaultStatus === 'error' ? G.red : G.blue,
              borderColor: vaultStatus === 'error' ? `${G.red}88` : `${G.blue}66`,
            })}
          >
            {vaultStatus === 'pulling' ? 'Pulling…' : vaultStatus === 'error' ? '⚠ Cloud (error)' : '☁ Restore from Cloud'}
          </button>
        )}
        {signedIn && (
          <button
            onClick={handleBackup}
            disabled={busy || vaultStatus === 'pulling' || vaultStatus === 'pushing'}
            title="Force-push every local character up to your account vault"
            style={btnS({ fontSize: 10, color: G.teal, borderColor: `${G.teal}66` })}
          >
            {vaultStatus === 'pushing' ? 'Backing up…' : '↑ Backup to Cloud'}
          </button>
        )}
      </div>

      <div style={{ padding: '0 16px 100px', maxWidth: 620, margin: '0 auto' }}>
        {vaultError && <p role="alert" style={{ color: G.red }}>{vaultError}</p>}
        {syncIssue && <p role="alert" style={{ color: G.red, marginBottom: 10 }}>{syncIssue}</p>}
        {sorted.length === 0 && (
          <div style={{ textAlign: 'center', color: G.goldDim, fontSize: 15, fontStyle: 'italic', marginTop: 40 }}>
            No characters yet. Create your first mage above.
          </div>
        )}
        {sorted.map((ch) => {
          const s    = ch.sheet;
          const name = s?.identity?.name || 'Unnamed Mage';
          const mummy = ch.editionId === 'mummy-the-resurrection';
          const werewolf = ch.editionId === 'werewolf-the-apocalypse-2e';
          const trad = werewolf ? 'Werewolf · ' + (s?.identity?.tribe || '—') : mummy ? 'Mummy · ' + (s?.identity?.amenti || '—') : ch.editionId === 'mage-ascension-m20' ? 'M20 · ' + (s?.identity?.affiliation || 'Unaffiliated') : (ch.editionId === 'mage-ascension-2e' ? '2E · ' : '') + (s?.identity?.tradition || '—');
          const arete = werewolf ? s?.rank ?? '—' : mummy ? s?.balance ?? '—' : Array.isArray(s?.arete) ? s.arete.filter(Boolean).length : Number.isSafeInteger(s?.arete) ? s.arete : '—';
          const ts = ch.updatedAt
            ? new Date(ch.updatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
            : '—';
          return (
            <div
              key={ch.id}
              onClick={() => onOpen(ch.id)}
              style={{ ...card, cursor: 'pointer', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: 'Cinzel,serif', fontSize: 15, color: G.gold, marginBottom: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</div>
                <div style={{ fontSize: 13, color: G.textDim }}>{trad}</div>
                <div style={{ display: 'flex', gap: 14, marginTop: 5 }}>
                  <span style={{ fontFamily: 'Cinzel,serif', fontSize: 9, letterSpacing: '.15em', color: `${G.gold}77` }}>{werewolf ? 'RANK' : mummy ? 'BALANCE' : 'ARETE'} {arete}</span>
                  <span style={{ fontFamily: 'Cinzel,serif', fontSize: 9, color: `${G.gold}44` }}>{ts}</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <button
                  onClick={(e) => { e.stopPropagation(); handleExportSingleJson(ch); }}
                  title="Export character JSON backup"
                  style={{ fontFamily: 'Cinzel,serif', fontSize: 9, border: `1px solid ${G.gold}44`, borderRadius: 3, background: 'transparent', color: G.goldDim, padding: '5px 7px', cursor: 'pointer' }}
                >JSON</button>
                <button
                  onClick={(e) => { e.stopPropagation(); handleExportSingle(ch); }}
                  title="Export character PDF"
                  style={{ fontFamily: 'Cinzel,serif', fontSize: 10, border: `1px solid ${G.gold}44`, borderRadius: 3, background: 'transparent', color: G.goldDim, padding: '5px 10px', cursor: 'pointer' }}
                >PDF</button>
                <button
                  onClick={(e) => { e.stopPropagation(); handleDelete(ch.id, name); }}
                  style={{ fontFamily: 'Cinzel,serif', fontSize: 10, border: `1px solid ${G.red}`, borderRadius: 3, background: 'transparent', color: G.red, padding: '5px 10px', cursor: 'pointer' }}
                >✕</button>
              </div>
            </div>
          );
        })}
      </div>

      {showCloud && (
        <CloudVaultModal onClose={() => setShowCloud(false)} onToast={toast2} />
      )}

      <Toast msg={toast} />
    </div>
  );
}
