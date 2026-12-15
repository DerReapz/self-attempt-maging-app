import { useState } from 'react';
import { readRosterForUpdate, saveAll } from '../../utils/storage.js';
import { prepareEditionSheet } from '../registry.js';
import { normalizeM20, M20_ID, validateM20 } from './schema.js';
import { Fields, Frame, title } from './Fields.jsx';

export default function Sheet({ charId, onBack, onEditionSettings }) {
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
      saveAll({ ...roster, [charId]: next });
      setOriginal(next);
      setStatus('Saved');
      setDirty(false);
      return true;
    } catch (e) { setStatus(e.message); return false; }
  }
  return <Frame name={sheet.identity.name || 'Unnamed mage'} actions={<>
    <button onClick={() => save() && onBack()}>Back to roster</button>
    <button onClick={() => save() && onEditionSettings()}>Character edition</button>
    <button className="primary" disabled={!dirty || !!errors.length} onClick={save}>Save</button>
  </>}>
    <nav>{['identity','attributes','abilities','backgrounds','focus','spheres','resources','notes'].map(key =>
      <button key={key} aria-current={section === key} onClick={() => setSection(key)}>{title(key)}</button>)}</nav>
    <p role="status">{status || (dirty ? 'Unsaved edits · Save before closing the app.' : 'Arete ' + sheet.arete + ' · Willpower ' + sheet.willpower.current + '/' + sheet.willpower.permanent)}</p>
    {errors.map(error => <p role="alert" key={error}>{error}</p>)}
    <Fields section={section} data={sheet} set={update} />
    {dirty && <footer><button onClick={() => {
      if (window.confirm('Discard your unsaved edits and return to the roster?')) onBack();
    }}>Discard edits</button><button onClick={save} disabled={!!errors.length}>Save changes</button></footer>}
  </Frame>;
}
