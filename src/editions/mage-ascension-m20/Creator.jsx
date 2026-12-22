import { useState } from 'react';
import { createCharacterRecord, readRosterForUpdate, saveAll } from '../../utils/storage.js';
import { prepareEditionSheet } from '../registry.js';
import { defaultM20 } from './schema.js';
import { evaluateCreation, newPurchases } from './guided.js';
import { Field, Fields, Frame, title } from './Fields.jsx';

const steps = {
  identity: 'Choose a name and affiliation. Your affiliation determines which affinity Spheres are available.',
  attributes: 'Allocate 7, 5 and 3 additional dots across the three groups in any order. Keep at least one dot in every trait.',
  abilities: 'Allocate 13, 9 and 5 dots in any order. Each primary Ability can start with up to three dots.',
  backgrounds: 'Spend 7 points. Enhancement, Sanctum and Totem cost two per dot. Check special eligibility and permanent Paradox with your Storyteller.',
  focus: 'Describe a paradigm, a practice and at least seven distinct instruments.',
  spheres: 'Choose one affinity and give it at least one dot. Allocate 6 dots in total. Each rank is limited by Arete. Raising Arete above 1 costs 4 freebie points per dot, up to 3.',
  freebies: 'Enter extra dots, not final ratings. Attributes and Abilities may reach five dots after purchases. Use a blank M20 sheet for custom allocations.',
  review: 'Confirm eligibility and special traits with your Storyteller. Secondary abilities and optional rules require manual review.',
};

const messages = {
  'identity.name': 'Enter the character name.',
  'attributes.budget': 'Allocate 7, 5 and 3 Attribute dots.',
  'abilities.budget': 'Allocate 13, 9 and 5 Ability dots.',
  'focus.beliefs': 'Enter a paradigm and practice.',
  'focus.instruments': 'List seven different instruments.',
  'backgrounds.budget': 'Spend seven Background points.',
  'spheres.budget': 'Allocate six initial Sphere dots.',
  'spheres.ratings': 'Keep Sphere ranks within Arete.',
  'affiliation.entropy': 'Ahl-i-Batin cannot take Entropy.',
  'affiliation.union': 'Requisitions and Secret Weapons require the Technocratic Union.',
  affinity: 'Select an affiliation and an allowed affinity with at least one dot.',
  arete: 'Starting Arete must be 1–3.',
  meritsAndFlaws: 'Enter descriptions and matching point totals. Flaws are capped at seven.',
  'freebies.budget': 'Spend exactly the available freebie points.',
  'freebies.quantity': 'Check freebie purchase quantities.',
  permanentParadox: 'Check permanent Paradox against Enhancement.',
};

export default function Creator({ editionId, onDone, onCancel }) {
  const [base, setBase] = useState(defaultM20);
  const [extras, setExtras] = useState(newPurchases);
  const [step, setStep] = useState('identity');
  const [error, setError] = useState('');
  const result = evaluateCreation(base, extras);
  const order = Object.keys(steps);
  const index = order.indexOf(step);
  const move = next => { setStep(next); setError(''); };
  function create() {
    if (!result.valid) return;
    try {
      const prepared = prepareEditionSheet(editionId, result.sheet);
      const record = createCharacterRecord(prepared.sheet, { editionId, schemaVersion: prepared.schemaVersion });
      const roster = readRosterForUpdate();
      if (Object.hasOwn(roster, record.id)) throw new Error('ID collision. Please retry.');
      saveAll({ ...roster, [record.id]: record });
      onDone(record.id);
    } catch (e) { setError(e.message); }
  }
  return <Frame name="Create a mage" actions={<button data-back data-back-confirm="Stop creating this character? Your choices so far will be lost." onClick={onCancel}>Cancel</button>}>
    <nav>{order.map(key => <button key={key} aria-current={key === step} onClick={() => move(key)}>{title(key)}</button>)}</nav>
    <div key={step}>
      <div className="totals"><span>Backgrounds {result.backgroundCost}/7</span>
        <span>Freebies left {result.remaining ?? '—'}</span><span>Arete {base.arete}</span></div>
      <p>{steps[step]}</p>
      {step === 'freebies' ? <>
        <div className="m20-grid">
          {['willpower','bundles','meritPoints','flawPoints'].map((key,i) =>
            <Field data={extras} set={setExtras} key={key} path={[key]} label={['Extra Willpower','Quintessence bundles of four','Merit points spent','Flaw points gained'][i]} />)}
          {['merits','flaws'].map(key => <Field data={base} set={setBase} key={key} path={[key]} long />)}
        </div>
        {['attributes','abilities','backgrounds','spheres'].map((section,i) => <details key={section}>
          <summary>Extra {section} · {['5 per dot','2 per dot','1 per dot, double for special costs','7 per dot'][i]}</summary>
          <Fields data={extras} set={setExtras} section={section} guided extra base={base} />
        </details>)}
      </> : step === 'review' ? <>
        <h2>{result.sheet.identity.name || 'Unnamed mage'}</h2>
        <p>Willpower {result.sheet.willpower.permanent} · Quintessence {result.sheet.quintessence} · Paradox {result.sheet.paradox}</p>
        <details><summary>Inspect all final values</summary><pre style={{whiteSpace:'pre-wrap'}}>{JSON.stringify(result.sheet,null,2)}</pre></details>
        {result.errors.length > 0 && <ul>{result.errors.map((code,i) =>
          <li key={i}>{messages[code] ?? (code.includes('.') && !code.includes(' ') ? 'Check rating — ' + code.replaceAll('.', ' › ') : code)}</li>)}</ul>}
      </> : <>
        <Fields data={base} set={setBase} section={step} guided />
        {step === 'backgrounds' && !!base.backgrounds.Enhancement && <div className="m20-grid">
          <Field data={base} set={setBase} path={['permanentParadox']} />
        </div>}
      </>}
      {error && <p role="alert">{error}</p>}
      <footer>
        <button data-back={!!index || undefined} disabled={!index} onClick={() => move(order[index - 1])}>Previous</button>
        {step === 'review' ? <button className="primary" disabled={!result.valid} onClick={create}>Create character</button>
          : <button className="primary" onClick={() => move(order[index + 1])}>Next · {title(order[index+1])}</button>}
      </footer>
    </div>
  </Frame>;
}
