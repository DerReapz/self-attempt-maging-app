import { createCharacterRecord, readRosterForUpdate, saveAll } from '../utils/storage.js';
import { createEditionDefaultSheet, getEditionSchemaStatus, prepareEditionSheet, validatePdfAssignments } from './registry.js';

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


export function createFromPdf(draft, edits, confirmed) {
  if (confirmed !== true) throw new Error('Confirm the reviewed values first.');
  const { editionId, schemaVersion } = draft;
  if (getEditionSchemaStatus(editionId, schemaVersion).status !== 'current') {
    throw new Error('The profile changed. Review the PDF again.');
  }
  const sheet = createEditionDefaultSheet(editionId);
  const { assignments, validation } = reviewPdf(draft, sheet, edits);
  if (!validation.valid) throw new Error('Resolve the field errors before creating a character.');
  for (const { path, value } of assignments) {
    // The profile validator has checked every segment against its editable leaves.
    const parent = fieldDefault(sheet, path.slice(0, -1));
    parent[path.at(-1)] = value;
  }
  const prepared = prepareEditionSheet(editionId, sheet);
  const record = createCharacterRecord(prepared.sheet, { editionId, schemaVersion: prepared.schemaVersion });
  const roster = readRosterForUpdate();
  if (Object.hasOwn(roster, record.id)) throw new Error('Character ID already exists. Please retry.');
  saveAll({ ...roster, [record.id]: record });
  return record.id;
}
