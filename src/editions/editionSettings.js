import { createCharacterRecord, normalizeCharacterRecord, readRosterForUpdate, saveAll } from '../utils/storage.js';
import { getEdition, getEditionSchemaStatus, listEditions, prepareEditionSheet } from './registry.js';

// Converters are directional and pinned to both sheet versions.
function converterFor(record, target) {
  const conversion = getEdition(record.editionId)?.conversions?.[target.id];
  if (conversion?.sourceVersion !== record.schemaVersion ||
      conversion.targetVersion !== target.schema.currentVersion ||
      typeof conversion.convert !== 'function') return null;
  return conversion;
}
export function getEditionChangeStatus(record, targetEditionId) {
  if (!record || !record.sheet || typeof record.sheet !== 'object' || Array.isArray(record.sheet)) {
    return { allowed: false, code: 'invalid-record', message: 'The character sheet is unavailable.' };
  }
  const source = getEditionSchemaStatus(record.editionId, record.schemaVersion);
  if (source.status !== 'current') {
    return { allowed: false, code: source.status, message: 'The source edition or schema is not ready for conversion.' };
  }
  if (!getEdition(targetEditionId)) {
    return { allowed: false, code: 'unknown-target', message: 'The target edition is not supported.' };
  }
  if (record.editionId === targetEditionId) {
    return { allowed: false, code: 'same-edition', message: 'This character already uses this edition.' };
  }
  if (converterFor(record, getEdition(targetEditionId))) {
    return { allowed: true, code: 'review', message: 'Review the converted sheet before deciding.' };
  }
  return { allowed: false, code: 'conversion-unavailable', message: 'No reviewed conversion is available yet. The original character will remain unchanged.' };
}

export function getCharacterEditionSettings(record) {
  const edition = getEdition(record?.editionId);
  return {
    editionId: record?.editionId,
    name: edition?.name || record?.editionId || 'Unknown edition',
    publishedEdition: edition?.publishedEdition ?? null,
    schemaVersion: record?.schemaVersion,
    schemaStatus: getEditionSchemaStatus(record?.editionId, record?.schemaVersion),
    choices: listEditions().filter(item => item.id !== record?.editionId).map(item => ({
      ...item,
      change: getEditionChangeStatus(record, item.id),
    })),
  };
}


function sameData(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && sameData(a[k], b[k]));
}

export function previewConversion(record, targetEditionId) {
  const status = getEditionChangeStatus(record, targetEditionId);
  if (!status.allowed) throw new Error(status.message);
  const target = getEdition(targetEditionId);
  const converter = converterFor(record, target);
  const source = prepareEditionSheet(record.editionId, structuredClone(record.sheet));
  const result = converter.convert(structuredClone(source.sheet));
  if (!result?.sheet || typeof result.sheet !== 'object' || Array.isArray(result.sheet)
    || !Array.isArray(result.losses) || result.losses.some(item => typeof item !== 'string' || !item.trim())) {
    throw new Error('The converter must provide a sheet and an explicit loss report.');
  }
  const prepared = prepareEditionSheet(target.id, result.sheet);
  if (sameData(prepared.sheet, source.sheet) || sameData(prepared.sheet, record.sheet)) {
    throw new Error('An unchanged sheet cannot be relabelled as another edition.');
  }
  return {
    source: structuredClone(record), targetEditionId, schemaVersion: prepared.schemaVersion,
    sheet: prepared.sheet, losses: [...result.losses], warnings: prepared.validation.warnings ?? [],
  };
}


export function saveConvertedCopy(preview, { confirmed, acceptLosses } = {}) {
  if (confirmed !== true) throw new Error('Review and confirm the conversion first.');
  const roster = readRosterForUpdate();
  const id = preview.source.id;
  const current = Object.hasOwn(roster, id) && normalizeCharacterRecord(roster[id], id);
  if (!current || !sameData(current, preview.source)) {
    throw new Error('The original changed. Reopen the character and review it again.');
  }
  const fresh = previewConversion(current, preview.targetEditionId);
  if (!sameData(fresh, preview)) throw new Error('Conversion changed. Review it again.');
  if (fresh.losses.length && acceptLosses !== true) throw new Error('Acknowledge the reported losses first.');
  const copy = createCharacterRecord(fresh.sheet, {
    editionId: fresh.targetEditionId, schemaVersion: fresh.schemaVersion,
  });
  if (Object.hasOwn(roster, copy.id)) throw new Error('Character ID already exists. Please retry.');
  saveAll({ ...roster, [copy.id]: copy });
  return copy.id;
}
