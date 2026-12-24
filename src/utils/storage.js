import { accountKey } from './accountScope.js';

export const loadAll = () => {
  try { return JSON.parse(localStorage.getItem(accountKey('mage_chars')) || '{}'); }
  catch { return {}; }
};

// A failed read must never look like an empty roster on a write path.
export function readRosterForUpdate() {
  const raw = localStorage.getItem(accountKey('mage_chars'));
  if (raw === null) return {};
  const roster = JSON.parse(raw);
  if (!isRecordObject(roster)) throw new Error('The saved roster is unreadable.');
  return roster;
}

// Subscribers are notified every time saveAll runs. Used by dmSync to push
// linked characters to Supabase without coupling the editor to network code.
const subscribers = new Set();
export const subscribe = (fn) => {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
};

export const saveAll = (data, edit = null) => {
  localStorage.setItem(accountKey('mage_chars'), JSON.stringify(data));
  for (const fn of subscribers) {
    try { fn(data, edit); } catch { /* swallow — sync must not break saves */ }
  }
};

export const newId = () =>
  Math.random().toString(36).slice(2) + Date.now().toString(36);

import { resolveEditionId } from './editionMetadata.js';
import { resolveSchemaVersion } from './schemaVersion.js';
export { UNCONFIRMED_EDITION_ID, isValidEditionId, resolveEditionId } from './editionMetadata.js';
export { DEFAULT_SCHEMA_VERSION, isValidSchemaVersion, resolveSchemaVersion } from './schemaVersion.js';

// Character records use one wrapper shape throughout the app:
// { id, createdAt, updatedAt, editionId, schemaVersion, sheet }.
// schemaVersion describes the serialized sheet payload within editionId.
const isRecordObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export const createCharacterRecord = (sheet, metadata = {}) => {
  const now = Date.now();
  const {
    id,
    createdAt,
    updatedAt,
    editionId,
    schemaVersion,
    ...rest
  } = metadata;

  return {
    ...rest,
    id: id || newId(),
    createdAt: Number.isFinite(createdAt) ? createdAt : now,
    updatedAt: Number.isFinite(updatedAt) ? updatedAt : now,
    editionId: resolveEditionId(editionId),
    schemaVersion: resolveSchemaVersion(schemaVersion),
    sheet: isRecordObject(sheet) ? sheet : null,
  };
};

// Older guided-creation builds stored the sheet object directly in mage_chars.
// Read those legacy records as wrapped characters without mutating the source.
// The storage-map key is authoritative for the local character id.
export const normalizeCharacterRecord = (record, fallbackId) => {
  if (!isRecordObject(record)) return null;

  const hasWrapper = Object.prototype.hasOwnProperty.call(record, 'sheet');
  // Older blank-sheet creation stored an explicit null payload. Preserve the
  // character as an empty sheet so callers can merge the current defaults.
  const sheet = hasWrapper ? (record.sheet === null ? {} : record.sheet) : record;
  const createdAt = Number.isFinite(record.createdAt)
    ? record.createdAt
    : Number.isFinite(record.updatedAt) ? record.updatedAt : 0;
  const updatedAt = Number.isFinite(record.updatedAt) ? record.updatedAt : createdAt;

  return {
    ...(hasWrapper ? record : {}),
    id: fallbackId || record.id || newId(),
    createdAt,
    updatedAt,
    // Never infer an edition from sheet fields. Only an explicit wrapper
    // metadata value is accepted; raw legacy sheets receive the sentinel.
    editionId: resolveEditionId(hasWrapper ? record.editionId : null),
    // Raw legacy sheet fields are payload data, not wrapper metadata.
    schemaVersion: resolveSchemaVersion(hasWrapper ? record.schemaVersion : null),
    sheet: isRecordObject(sheet) ? sheet : null,
  };
};

// JSON backups use a versioned envelope. The importer below also accepts the
// original unversioned library map and historical single-character JSON files.
export const CHARACTER_BACKUP_FORMAT = 'mage-character-backup';
export const CHARACTER_BACKUP_VERSION = 1;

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

const isCharacterSheet = (value) =>
  isRecordObject(value) && SHEET_KEYS.some((key) =>
    Object.prototype.hasOwnProperty.call(value, key),
  );

const isCharacterRecord = (value) => {
  if (!isRecordObject(value)) return false;
  if (Object.prototype.hasOwnProperty.call(value, 'sheet')) {
    return value.sheet === null || isRecordObject(value.sheet);
  }
  return isCharacterSheet(value);
};

// Produce a portable backup without changing the objects held in localStorage.
// Pass a one-entry map to create a single-character JSON backup.
export const createCharacterBackup = (characters) => {
  if (!isRecordObject(characters)) {
    throw new Error('No character records were supplied for backup.');
  }

  const entries = Object.entries(characters)
    .filter(([, record]) => isCharacterRecord(record))
    .map(([id, record]) => [id, normalizeCharacterRecord(record, id)])
    .filter(([, record]) => record && isRecordObject(record.sheet));

  if (!entries.length) throw new Error('No valid characters to export.');

  return {
    format: CHARACTER_BACKUP_FORMAT,
    version: CHARACTER_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    characters: Object.fromEntries(entries),
  };
};

// Accept current versioned backups, older whole-library maps, and direct
// single-character records/sheets. IDs in a collection map remain authoritative.
export const parseCharacterBackup = (data) => {
  if (!isRecordObject(data)) {
    throw new Error('The selected JSON file is not a character backup.');
  }

  let entries;
  if (Object.prototype.hasOwnProperty.call(data, 'format')) {
    if (data.format !== CHARACTER_BACKUP_FORMAT) {
      throw new Error('This JSON file uses an unsupported backup format.');
    }
    if (data.version !== CHARACTER_BACKUP_VERSION) {
      throw new Error(`Unsupported character backup version: ${String(data.version)}.`);
    }
    if (!isRecordObject(data.characters)) {
      throw new Error('The character backup does not contain a valid character collection.');
    }
    entries = Object.entries(data.characters);
  } else if (isCharacterRecord(data)) {
    entries = [[data.id || newId(), data]];
  } else {
    entries = Object.entries(data);
    if (!entries.length || !entries.every(([, record]) => isCharacterRecord(record))) {
      throw new Error('No recognised character records were found in this JSON file.');
    }
  }

  const imported = {};
  for (const [key, record] of entries) {
    if (!isCharacterRecord(record)) {
      throw new Error(`Invalid character record in backup: ${key}.`);
    }
    const character = normalizeCharacterRecord(record, key || record.id || newId());
    if (!character || !isRecordObject(character.sheet)) {
      throw new Error(`Character record has no valid sheet data: ${key}.`);
    }
    imported[character.id] = character;
  }

  if (!Object.keys(imported).length) {
    throw new Error('The JSON backup contains no restorable characters.');
  }
  return imported;
};

export const exportCharsToJson = async (characters = loadAll(), filename = 'mage_characters.json') => {
  const backup = createCharacterBackup(characters);
  const json = JSON.stringify(backup, null, 2);
  const safeFilename = String(filename || 'mage_characters.json').replace(/[^a-z0-9_. -]/gi, '_');

  // Capacitor's web filesystem writes to IndexedDB, not the user's Downloads.
  const { Capacitor } = await import('@capacitor/core');
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    const result = await Filesystem.writeFile({
      path: safeFilename,
      data: json,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
    });
    return result.uri || 'Documents/' + safeFilename;
  }

  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), {
    href: url, download: safeFilename,
  });
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return null;
};
