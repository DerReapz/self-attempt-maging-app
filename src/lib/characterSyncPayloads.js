import { normalizeCharacterRecord } from '../utils/storage.js';
import { resolveEditionId, isValidEditionId, UNCONFIRMED_EDITION_ID } from '../utils/editionMetadata.js';
import { resolveSchemaVersion, isValidSchemaVersion } from '../utils/schemaVersion.js';

const isRecordObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const SHEET_KEYS = [
  'identity', 'physical', 'social', 'mental', 'physSkills', 'socSkills',
  'mentSkills', 'spheres', 'arete', 'quint', 'health', 'willpower',
  'chronicleTenets', 'touchstones', 'tradTenets', 'powerBonus', 'areteReroll',
  'paradox', 'backgrounds', 'merits', 'flaws', 'noHaven', 'havenRating',
  'havenName', 'havenRows', 'havenMerits', 'havenFlaws', 'havenLocation',
  'havenDescription', 'gearCarried', 'equipmentOwned', 'vehicles', 'xpTotal',
  'xpSpent', 'weapons', 'trueAge', 'apparentAge', 'dob', 'awakening',
  'appearance', 'distFeatures', 'history', 'possessions', 'notes',
];

const hasSheetWrapper = (source) =>
  isRecordObject(source) && Object.prototype.hasOwnProperty.call(source, 'sheet');

// Wrapped records can carry an edition-specific sheet schema. Legacy
// unwrapped records must match the current known sheet shape.
const isValidSourceSheet = (source, sheet) =>
  hasSheetWrapper(source)
    ? isRecordObject(sheet)
    : isRecordObject(sheet) && SHEET_KEYS.some((key) => Object.prototype.hasOwnProperty.call(sheet, key));

// Keep metadata separate from the edition-specific sheet JSON.
export function buildPlayerVaultRow(playerId, characterId, source) {
  const character = normalizeCharacterRecord(source, characterId);
  if (!character?.sheet || !isValidSourceSheet(source, character.sheet)) return null;

  return {
    player_id: playerId,
    char_id: characterId,
    name: character.sheet.identity?.name || 'Unnamed Mage',
    sheet: character.sheet,
    edition_id: character.editionId,
    schema_version: character.schemaVersion,
    created_at: new Date(character.createdAt > 0 ? character.createdAt : Date.now()).toISOString(),
    client_updated_at: new Date(character.updatedAt || Date.now()).toISOString(),
    deleted_at: null,
  };
}

// Preserve metadata already present on this device. The existing created_at
// column carries the local creation timestamp for new writes. Older cloud rows
// without a meaningful client creation timestamp fall back to client_updated_at.
export function mapPlayerVaultRowToLocal(row, existingRecord = null) {
  if (!row?.char_id || !isRecordObject(row.sheet)) return null;

  const existing = normalizeCharacterRecord(existingRecord, row.char_id);
  const hasEdition = isValidEditionId(row.edition_id);
  const editionId = hasEdition ? row.edition_id : resolveEditionId(existing?.editionId);
  const schemaVersion = isValidSchemaVersion(row.schema_version) ? row.schema_version
    : resolveSchemaVersion(existing?.editionId === editionId ? existing.schemaVersion : null);
  const remoteUpdatedAt = row.client_updated_at
    ? new Date(row.client_updated_at).getTime()
    : Date.now();
  const updatedAt = Number.isFinite(remoteUpdatedAt) ? remoteUpdatedAt : Date.now();
  const remoteCreatedAt = row.created_at ? new Date(row.created_at).getTime() : NaN;
  const createdAt = existing && existing.createdAt > 0
    ? existing.createdAt
    : Number.isFinite(remoteCreatedAt) ? remoteCreatedAt : updatedAt;

  return {
    ...(existing || {}),
    id: row.char_id,
    createdAt,
    updatedAt,
    editionId, schemaVersion,
    sheet: row.sheet,
  };
}

// DM session rows deliberately contain the raw sheet because the DM renderer
// consumes characters.sheet directly. Keep this payload contract separate
// from the private player-vault row.
export function buildSessionCharacterRow(sessionId, playerId, source, localId) {
  const character = normalizeCharacterRecord(source, localId);
  if (!character?.sheet || !isValidSourceSheet(source, character.sheet)) return null;

  return {
    session_id: sessionId,
    source_char_id: localId,
    player_id: playerId,
    name: character.sheet.identity?.name || 'Unnamed Mage',
    sheet: character.sheet,
    edition_id: character.editionId,
    schema_version: character.schemaVersion,
  };
}


// A legacy table can represent only the original unconfirmed v1 profile.
// Never retry permission, network, or data failures as metadata-free writes.
export async function upsertCharacter(table, payload, onConflict) {
  const write = row => table.upsert(row, { onConflict });
  const result = await write(payload);
  const { error } = result;
  if (!['PGRST204', '42703'].includes(error?.code) ||
      !/\b(edition_id|schema_version|source_char_id)\b/.test(error.message) ||
      payload.edition_id !== UNCONFIRMED_EDITION_ID || payload.schema_version !== 1) return result;
  const { edition_id, schema_version, source_char_id, ...legacy } = payload;
  return write(legacy);
}
