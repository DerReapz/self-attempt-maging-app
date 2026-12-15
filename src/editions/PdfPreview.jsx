import { useMemo, useState } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { fieldDefault, reviewPdf } from './pdfReview.js';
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

export default function PdfPreview({ filename, source, editionId, onCancel }) {
  const G = useTheme();
  const draft = useMemo(() => mapPdfDraft(editionId, source), [editionId, source]);
  const sheet = useMemo(() => createEditionDefaultSheet(editionId), [editionId]);
  const [edits, setEdits] = useState(new Map());
  const [query, setQuery] = useState('');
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
        {issue && <div role="alert">{issue.min == null ? 'Enter a whole number.' :
          `Enter a whole number from ${issue.min} to ${issue.max}.`}</div>}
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
        <header><h1>Import preview</h1><button onClick={onCancel}>Cancel</button></header>
        <p>{filename} · {source.kind === 'acroform' ? 'Fillable form' : 'Text PDF'}</p>
        <p>{getEdition(editionId).name}</p>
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
      </div>
    </section>
  );
}
