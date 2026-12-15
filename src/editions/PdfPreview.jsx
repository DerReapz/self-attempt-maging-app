import { useMemo } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { getEdition, mapPdfDraft } from './registry.js';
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
  const { review, assignments, validation } = draft;
  return (
    <section className="pdf-review" aria-label="PDF import preview" style={{
      '--accent': G.gold, '--line': G.border, '--panel': G.card, '--subtle': G.textDim,
      color: G.text, background: G.bg,
    }}>
      <div>
        <header><h1>Import preview</h1><button onClick={onCancel}>Cancel</button></header>
        <p>{filename} · {source.kind === 'acroform' ? 'Fillable form' : 'Text PDF'}</p>
        <p>{getEdition(editionId).name}</p>
        <p>Review the proposed values against your original PDF. Nothing has been saved.</p>
        {review.mixedContent && <p>Images detected. Only text was read.</p>}
        {review.warnings.map((w, i) => <p key={i}>Incomplete form data · {w.code.replaceAll('-', ' ')} {w.id}</p>)}
        <h2>Proposed values ({assignments.length})</h2>
        {!assignments.length && <p>No values matched this profile automatically.</p>}
        {assignments.map(({ path, value }) => <div key={path.join('.')} className="pdf-row">
          <span>{label(path)}</span><strong>{String(value)}</strong>
        </div>)}
        {validation.errors.filter(e => e.path).map(e =>
          <p role="alert" key={e.path.join('.')}>{label(e.path)} needs a value from {e.min} to {e.max}.</p>)}
        <details open={!!review.ambiguous.length}>
          <summary>Needs clarification ({review.ambiguous.length})</summary>
          {review.ambiguous.map(({ path, candidates }) => <div key={path.join('.')}>
            <h3>{label(path)}</h3><Evidence entries={candidates} source={source} />
          </div>)}
        </details>
        <details><summary>Unmatched entries ({review.unknown.length})</summary>
          <Evidence entries={review.unknown} source={source} />
        </details>
        <details><summary>Missing or blank ({review.missing.length})</summary>
          <p>These fields will use sheet defaults. Many are optional.</p>
          {review.missing.map(path => <div key={path.join('.')}>{label(path)}</div>)}
        </details>
        <details><summary>All extracted entries ({draft.candidates.length})</summary>
          <Evidence entries={draft.candidates} source={source} />
        </details>
      </div>
    </section>
  );
}
