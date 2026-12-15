export const pdfKey = label => label.trim().toLowerCase().replace(/[ _-]+/g, '');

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

export function mapPdfEvidence(source, labels) {
  const candidates = evidence(source).map(entry => {
    const target = labels.get(pdfKey(entry.label));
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
