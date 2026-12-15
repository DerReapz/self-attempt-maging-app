import { getEdition, getEditionSchemaStatus, listEditions } from './registry.js';

// Phase 3 exposes settings and eligibility only. Phase 5 supplies explicit
// converters and review/confirmation. Never relabel a sheet as a conversion.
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
