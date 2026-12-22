import { mapPdfEvidence, pdfKey as key } from '../pdfEvidence.js';
import { DEFAULT_SHEET } from './defaultSheet.js';

// Only profile-owned paths can become targets. Never interpret a document
// label as an arbitrary property path or as an edition identifier.
const labels = new Map();

function indexSheet(value, path = []) {
  if (value !== null && typeof value === 'object') {
    for (const [part, child] of Object.entries(value)) indexSheet(child, [...path, part]);
    return;
  }
  const target = { path, type: typeof value };
  labels.set(key(path.join('.')), target);
  if (['identity', 'physical', 'social', 'mental'].includes(path[0])) {
    labels.set(key(path[1]), target);
  }
}
indexSheet(DEFAULT_SHEET);
labels.set('charactername', labels.get('identity.name'));
for (const section of ['physSkills', 'socSkills', 'mentSkills']) {
  DEFAULT_SHEET[section].forEach(({ label }, index) => {
    labels.delete(key(`${section}.${index}.label`));
    labels.set(key(label), labels.get(key(`${section}.${index}.value`)));
  });
}

export function mapMagePdfDraft(source) {
  return mapPdfEvidence(source, labels);
}

const targets = new Map([...labels.values()].map(target => [target.path.join('.'), target]));

// Validate editor values for existing characters. Creation budgets and starting
// caps do not apply to a sheet that may already have earned experience.
export function validateMagePdfAssignments(assignments) {
  const errors = [];
  if (!assignments.length) errors.push({ code: 'no-mapped-values' });
  const seen = new Set();
  for (const { path, value } of assignments) {
    const name = path.join('.');
    const target = targets.get(name);
    if (!target || target.path.length !== path.length || target.path.some((part, i) => part !== path[i])) {
      errors.push({ path, code: 'unknown-target' });
      continue;
    }
    if (seen.has(name)) errors.push({ path, code: 'duplicate-target' });
    seen.add(name);
    if (typeof value !== target.type) {
      errors.push({ path, code: 'wrong-type', expected: target.type });
    } else if (target.type === 'number') {
      const damage = ['health', 'willpower', 'paradox'].includes(path[0]);
      const min = damage ? -1 : 0;
      const max = damage ? 2 : 5;
      if (!Number.isInteger(value) || value < min || value > max) {
        errors.push({ path, code: damage ? 'invalid-track-state' : 'invalid-rating', min, max });
      }
    }
  }
  return { valid: errors.length === 0, errors };
}
