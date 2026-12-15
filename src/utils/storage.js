const LS_KEY = 'mage_chars';

export const loadAll = () => {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); }
  catch { return {}; }
};

// Subscribers are notified every time saveAll runs. Used by dmSync to push
// linked characters to Supabase without coupling the editor to network code.
const subscribers = new Set();
export const subscribe = (fn) => {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
};

export const saveAll = (data) => {
  localStorage.setItem(LS_KEY, JSON.stringify(data));
  for (const fn of subscribers) {
    try { fn(data); } catch { /* swallow — sync must not break saves */ }
  }
};

export const newId = () =>
  Math.random().toString(36).slice(2) + Date.now().toString(36);

// Character records use one wrapper shape throughout the app:
// { id, createdAt, updatedAt, sheet }.
// Keep this helper here so creation, display and sync paths share one contract.
const isRecordObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export const createCharacterRecord = (sheet, metadata = {}) => {
  const now = Date.now();
  const {
    id,
    createdAt,
    updatedAt,
    ...rest
  } = metadata;

  return {
    ...rest,
    id: id || newId(),
    createdAt: Number.isFinite(createdAt) ? createdAt : now,
    updatedAt: Number.isFinite(updatedAt) ? updatedAt : now,
    sheet: isRecordObject(sheet) ? sheet : null,
  };
};

// Older guided-creation builds stored the sheet object directly in mage_chars.
// Read those legacy records as wrapped characters without mutating the source.
// The storage-map key is authoritative for the local character id.
export const normalizeCharacterRecord = (record, fallbackId) => {
  if (!isRecordObject(record)) return null;

  const hasWrapper = Object.prototype.hasOwnProperty.call(record, 'sheet');
  const sheet = hasWrapper ? record.sheet : record;
  const createdAt = Number.isFinite(record.createdAt)
    ? record.createdAt
    : Number.isFinite(record.updatedAt) ? record.updatedAt : 0;
  const updatedAt = Number.isFinite(record.updatedAt) ? record.updatedAt : createdAt;

  return {
    ...(hasWrapper ? record : {}),
    id: fallbackId || record.id || newId(),
    createdAt,
    updatedAt,
    sheet: isRecordObject(sheet) ? sheet : null,
  };
};

export const exportCharsToJson = async () => {
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem').catch(() => null) || {};
  const data = loadAll();
  const json = JSON.stringify(data, null, 2);

  if (Filesystem) {
    try {
      const result = await Filesystem.writeFile({
        path: 'mage_characters.json',
        data: json,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
      });
      return result.uri || 'Documents/mage_characters.json';
    } catch (e) {
      // Fall through to blob download
    }
  }

  // Fallback for browser
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), {
    href: url, download: 'mage_characters.json',
  });
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return null;
};
