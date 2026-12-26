import Rulebook from '../../rulebook/Rulebook.jsx';
import { exportToPDF } from '../../utils/pdfExport.js';
import { useEffect, useRef, useState } from 'react';
import { readRosterForUpdate, saveAll } from '../../utils/storage.js';
import { prepareEditionSheet } from '../registry.js';
import { normalizeM20, M20_ID, validateM20 } from './schema.js';
import { experienceQuotes } from './experience.js';
import { Fields, Frame, title } from './Fields.jsx';

export default function Sheet({ charId, onBack, onEditionSettings }) {
  const [exportStatus, setExportStatus] = useState('');
  const [exporting, setExporting] = useState(false);
  const [original, setOriginal] = useState(() => readRosterForUpdate()[charId]);
  const [sheet, setSheet] = useState(() => normalizeM20(original.sheet));
  const [section, setSection] = useState('identity');
  const [status, setStatus] = useState('');
  const [dirty, setDirty] = useState(false);
  const { errors } = validateM20(sheet);
  function update(change) {
    setSheet(change);
    setDirty(true);
    setStatus('');
  }
  function save() {
    if (!dirty) return true;
    try {
      const roster = readRosterForUpdate();
      if (JSON.stringify(roster[charId]) !== JSON.stringify(original)) {
        throw new Error('This character changed elsewhere. Copy any edits you need before leaving.');
      }
      const prepared = prepareEditionSheet(M20_ID, sheet);
      const next = { ...original, sheet: prepared.sheet, updatedAt: Date.now() };
      saveAll({ ...roster, [charId]: next }, { id: charId, previous: original });
      setOriginal(next);
      setStatus('Saved');
      setDirty(false);
      return true;
    } catch (e) { setStatus(e.message); return false; }
  }
  // A version sync is about to lock the app.
  const saveNow = useRef(save);
  saveNow.current = save;
  useEffect(() => {
    const run = () => saveNow.current();
    window.addEventListener('mage-save', run);
    return () => window.removeEventListener('mage-save', run);
  }, []);
  return <Frame name={sheet.identity.name || 'Unnamed mage'} actions={<>
    <button data-back onClick={() => save() && onBack()}>Back to roster</button>
    <button onClick={() => save() && onEditionSettings()}>Character edition</button>
    <button disabled={exporting} onClick={async () => {
          setExporting(true);
          setExportStatus('Preparing PDF…');
          try { setExportStatus(await exportToPDF({ ...original, sheet })); }
          catch (e) { setExportStatus('PDF export failed: ' + e.message); }
          finally { setExporting(false); }
        }}>{exporting ? 'Exporting…' : 'PDF'}</button>
    <button className="primary" disabled={!dirty || !!errors.length} onClick={save}>Save</button>
  </>}>
    {exportStatus && <p role="status">{exportStatus}</p>}
    <nav>{['identity','attributes','abilities','backgrounds','focus','spheres','resources','notes'].map(key =>
      <button key={key} aria-current={section === key} onClick={() => setSection(key)}>{title(key)}</button>)}</nav>
    <p role="status">{status || (dirty ? 'Unsaved edits · Save before closing the app.' : 'Arete ' + sheet.arete + ' · Willpower ' + sheet.willpower.current + '/' + sheet.willpower.permanent)}</p>
    {errors.map(error => <p role="alert" key={error}>{error}</p>)}
    <Fields section={section} data={sheet} set={update} />
    {section === 'resources' && sheet.quintessence + sheet.paradox > 20 &&
      <p role="status">The standard 20-space wheel overflows. Paradox takes priority over Quintessence.
        Review both values. Your entries are preserved.</p>}
    {section === 'resources' && !errors.length && <details>
      <summary>XP costs for the next dot</summary>
      <p>Estimates only. Check training and story requirements with your Storyteller.
        This list never spends XP or changes ratings.</p>
      <p>Abilities cost 3 XP for the first dot, then twice the current rating. Background increases are optional.
        Set an affinity to see increases for known Spheres.</p>
      <ul>{experienceQuotes(sheet).map(({ name, rank, cost, note }) =>
        <li key={name}>{name} {rank} → {rank + 1} · {cost} XP {note && '· ' + note}</li>)}</ul>
    </details>}
    {dirty && <footer><button onClick={() => {
      if (window.confirm('Discard your unsaved edits and return to the roster?')) onBack();
    }}>Discard edits</button><button onClick={save} disabled={!!errors.length}>Save changes</button></footer>}
    <Rulebook editionId={M20_ID}/>
  </Frame>;
}
