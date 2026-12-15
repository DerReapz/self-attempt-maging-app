import { normalizeCharacterRecord } from '../utils/storage.js';
import { resolveEditionId } from '../utils/editionMetadata.js';
import { resolveSchemaVersion } from '../utils/schemaVersion.js';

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

// The current player_characters table stores sheet JSON, created_at and
// client_updated_at. Other outer character metadata is not part of this DB
// contract yet; the original local ID is the stable cloud key.
export function buildPlayerVaultRow(playerId, characterId, source) {
  const character = normalizeCharacterRecord(source, characterId);
  if (!character?.sheet || !isValidSourceSheet(source, character.sheet)) return null;

  return {
    player_id: playerId,
    char_id: characterId,
    name: character.sheet.identity?.name || 'Unnamed Mage',
    sheet: character.sheet,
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
    editionId: resolveEditionId(existing?.editionId),
    schemaVersion: resolveSchemaVersion(existing?.schemaVersion),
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
    player_id: playerId,
    name: character.sheet.identity?.name || 'Unnamed Mage',
    sheet: character.sheet,
  };
}
