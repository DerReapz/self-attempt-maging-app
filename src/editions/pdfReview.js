import { validatePdfAssignments } from './registry.js';

export function fieldDefault(sheet, path) {
  return path.reduce((value, key) => value[key], sheet);
}

// Corrections are keyed only by paths supplied by the registered mapper.
// Keep incomplete input visible and let validation reject it without coercion.
export function reviewPdf(draft, sheet, edits) {
  const { review } = draft;
  const rows = [...draft.assignments, ...review.ambiguous, ...review.missing.map(path => ({ path }))];
  const assignments = [];
  for (const { path, value } of rows) {
    const key = path.join('.');
    if (!edits.has(key)) {
      if (value !== undefined) assignments.push({ path, value });
      continue;
    }
    const raw = edits.get(key);
    if (!raw.trim()) continue;
    const type = typeof fieldDefault(sheet, path);
    let corrected = raw;
    if (type === 'number' && /^-?\d+$/.test(raw.trim())) corrected = Number(raw);
    if (type === 'boolean' && ['true', 'false'].includes(raw)) corrected = raw === 'true';
    assignments.push({ path, value: corrected });
  }
  return { assignments, validation: validatePdfAssignments(draft.editionId, assignments) };
}
