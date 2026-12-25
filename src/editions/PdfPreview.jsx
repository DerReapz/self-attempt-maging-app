import { useMemo, useState } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { createFromPdf, fieldDefault, reviewPdf } from './pdfReview.js';
import { createEditionDefaultSheet, getEdition, mapPdfDraft } from './registry.js';
import './pdfPreview.css';

function label(path) {
  return path.map(part => /^\d+$/.test(part) ? Number(part) + 1 :
    part.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase())).join(' › ');
}

function Evidence({ entries, source }) {
  return entries.map(({ fieldIndex, pageNumber, label, value }, i) => {
    const page = pageNumber ?? source.fields?.[fieldIndex]?.pageNumber;
    return <div key={i} className="pdf-row">
      <span>{page ? 'Page ' + page : 'Unplaced'} · {label || 'Unlabelled'}</span>
      <strong>{Array.isArray(value) ? JSON.stringify(value) : String(value ?? '') || '(empty)'}</strong>
    </div>;
  });
}

export default function PdfPreview({ filename, source, editionId, onCancel, onDone }) {
  const G = useTheme();
  const draft = useMemo(() => mapPdfDraft(editionId, source), [editionId, source]);
  const sheet = useMemo(() => createEditionDefaultSheet(editionId), [editionId]);
  const [edits, setEdits] = useState(new Map());
  const [query, setQuery] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  function save() {
    try {
      const id = createFromPdf(draft, edits, confirmed);
      onDone(id);
    } catch (e) {
      setError(e.message);
    }
  }
  const { review, assignments } = draft;
  const reviewed = reviewPdf(draft, sheet, edits);
  function nameOf(path) {
    const row = sheet[path[0]]?.[path[1]];
    return row?.label ? row.label + ' › ' + label(path.slice(2)) : label(path);
  }
  function editor({ path, value }) {
    const key = path.join('.');
    const type = typeof fieldDefault(sheet, path);
    const changed = edits.has(key);
    const input = changed ? edits.get(key) : String(value ?? '');
    const issue = reviewed.validation.errors.find(e => e.path?.join('.') === key);
    const update = text => {
      const next = new Map(edits);
      if (text == null) next.delete(key);
      else next.set(key, text);
      setConfirmed(false);
      setError('');
      setEdits(next);
    };
    const props = { value: input, 'aria-label': nameOf(path), 'aria-invalid': !!issue,
      onChange: e => update(e.target.value) };
    return <div key={key} className="pdf-row">
      <span>{nameOf(path)}</span>
      <div>
        {type === 'boolean' ? <select {...props}>
          <option value="">Sheet default</option><option value="true">Yes</option><option value="false">No</option>
        </select> : type === 'number' ? <input {...props} inputMode="text" placeholder="Sheet default" /> :
          <textarea {...props} rows={input.length > 36 || input.includes('\n') ? 4 : 1} placeholder="Sheet default" />}
        {issue && <div role="alert">{issue.message ?? (issue.min == null ? 'Enter a whole number.' :
          `Enter a whole number from ${issue.min} to ${issue.max}.`)}</div>}
        {changed && <button className="undo" onClick={() => update(null)}>Undo edit</button>}
      </div>
    </div>;
  }
  const visible = review.missing.filter(path => nameOf(path).toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <section className="pdf-review" aria-label="PDF import preview" style={{
      '--accent': G.gold, '--line': G.border, '--panel': G.card, '--subtle': G.textDim,
      color: G.text, background: G.bg,
    }}>
      <div>
        <header><h1>Import preview</h1><button data-back data-back-confirm="Stop this import? Nothing has been saved yet." onClick={onCancel}>Cancel</button></header>
        <p>{filename} · {source.kind === 'acroform' ? 'Fillable form' : 'Text PDF'}</p>
        <p>{getEdition(editionId).name}</p>
        {editionId === 'mage-ascension-2e' && <p>Review the wheel as two ten-box tracks. Checked Willpower boxes count as spent. Each journal imports as a single undated entry. Add the Cabal diagram and sketch separately.</p>}
        {editionId === 'mummy-the-resurrection' && <p>Checked Willpower and Sekhem boxes count as spent. Add the group chart and sketch separately.</p>}
        {editionId === 'werewolf-the-apocalypse-2e' && <p>Checked Rage, Gnosis and Willpower boxes count as spent. The values under each form are worked out from the Attributes. Add the pack chart and sketch separately.</p>}
        <p>Check each value against the PDF. Clear a field to use its sheet default. Nothing has been saved.</p>
        {review.mixedContent && <p>Images detected. Only text was read.</p>}
        {review.warnings.map((w, i) => <p key={i}>Incomplete form data · {w.code.replaceAll('-', ' ')} {w.id}</p>)}
        <h2>Proposed values ({assignments.length})</h2>
        {!assignments.length && <p>No values matched this profile automatically.</p>}
        {assignments.map(editor)}
        <details open={!!review.ambiguous.length}>
          <summary>Needs clarification ({review.ambiguous.length})</summary>
          {review.ambiguous.map(({ path, candidates }) => <div key={path.join('.')}>
            {editor({ path })}<Evidence entries={candidates} source={source} />
          </div>)}
        </details>
        <details><summary>Unmatched entries ({review.unknown.length})</summary>
          <Evidence entries={review.unknown} source={source} />
        </details>
        <details><summary>Missing or blank in PDF ({review.missing.length})</summary>
          <p>These fields will use sheet defaults. Many are optional.</p>
          <input type="search" aria-label="Find a sheet field" placeholder="Find a sheet field" value={query} onChange={e => setQuery(e.target.value)} />
          {visible.map(path => editor({ path }))}
          {!visible.length && <p>No matching fields.</p>}
        </details>
        <details><summary>All extracted entries ({draft.candidates.length})</summary>
          <Evidence entries={draft.candidates} source={source} />
        </details>
        <h2>Final review</h2>
        {reviewed.validation.valid ? <>
          <details>
            <summary>Values to save ({reviewed.assignments.length})</summary>
            {reviewed.assignments.map(({ path, value }) =>
              <div className="pdf-row" key={path.join('.')}><span>{nameOf(path)}</span><strong>{String(value)}</strong></div>)}
          </details>
          <p>All other fields use sheet defaults. The original PDF and unmatched entries stay out of the character record. Keep your PDF for reference.</p>
          <p>The new character uses your usual sync and backup settings.</p>
          <label className="confirm">
            <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
            I reviewed the values and agree to leave out any unresolved, unmatched or cleared information.
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={!confirmed} onClick={save}>Create new character</button>
        </> : <p role="alert">{reviewed.assignments.length
          ? 'Correct these fields before saving — ' + reviewed.validation.errors.map(e => nameOf(e.path)).join(', ')
          : 'Enter at least one value to create a character.'}</p>}
      </div>
    </section>
  );
}
