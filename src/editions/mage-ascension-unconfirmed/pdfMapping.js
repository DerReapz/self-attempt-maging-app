import { DEFAULT_SHEET } from './defaultSheet.js';

// Only profile-owned paths can become targets. Never interpret a document
// label as an arbitrary property path or as an edition identifier.
const labels = new Map();
const key = label => label.trim().toLowerCase().replace(/[ _-]+/g, '');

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

function convert(raw, type) {
  const value = Array.isArray(raw) && raw.length === 1 ? raw[0] : raw;
  if (typeof value !== 'string' || !value.trim()) return undefined;
  if (type === 'string') return value;
  if (type === 'number' && /^-?\d+$/.test(value.trim()) && Number.isSafeInteger(Number(value))) {
    return Number(value);
  }
  if (type === 'boolean') {
    if (/^(yes|true|on)$/i.test(value.trim())) return true;
    if (/^(no|false|off)$/i.test(value.trim())) return false;
  }
}

function evidence(source) {
  if (source.kind === 'acroform' && Array.isArray(source.fields)) {
    return source.fields.map(({ name, value }, fieldIndex) => ({ label: name, value, fieldIndex }));
  }
  if (source.kind === 'ordinary' && Array.isArray(source.textPages)) {
    return source.textPages.flatMap(({ pageNumber, items }) => items.map(({ str }, itemIndex) => {
      const match = /^([^:\n]+):\s*(.*)$/.exec(str);
      return { label: match?.[1] ?? '', value: match?.[2] ?? str, pageNumber, itemIndex };
    }));
  }
  throw new TypeError('Extract ordinary text or standard AcroForm fields before mapping.');
}

export function mapMagePdfDraft(source) {
  const candidates = evidence(source).map(entry => {
    const target = labels.get(key(entry.label));
    if (!target) return entry;
    return { ...entry, path: [...target.path], converted: convert(entry.value, target.type) };
  });
  const grouped = new Map();
  for (const candidate of candidates) {
    if (!candidate.path) continue;
    const name = candidate.path.join('.');
    if (!grouped.has(name)) grouped.set(name, []);
    grouped.get(name).push(candidate);
  }
  const assignments = [];
  for (const group of grouped.values()) {
    const { path, converted } = group[0];
    if (converted !== undefined && group.every(c => c.converted === converted)) {
      assignments.push({ path, value: converted });
    }
  }
  const unknown = candidates.filter(c => !c.path && (c.label || c.value?.trim?.() || c.fieldIndex != null));
  const missing = [];
  const ambiguous = [];
  for (const { path } of new Set(labels.values())) {
    const group = grouped.get(path.join('.'));
    const empty = c => c.value == null || (typeof c.value === 'string' && !c.value.trim())
      || (Array.isArray(c.value) && !c.value.length);
    if (!group || group.every(empty)) {
      missing.push([...path]);
    } else if (group.some(c => c.converted === undefined || c.converted !== group[0].converted)) {
      ambiguous.push({ path: [...path], candidates: group });
    }
  }
  return {
    candidates, assignments,
    review: { unknown, missing, ambiguous, warnings: source.warnings ?? [], mixedContent: !!source.mixedContent },
  };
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
