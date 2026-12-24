import { accountKey, currentScope } from './accountScope.js';
import { normalizeCharacterRecord, parseCharacterBackup, readRosterForUpdate } from './storage.js';
import { restoreRecords } from './restore.js';
import { web } from '../lib/webApp.js';

// Before each update the app keeps a copy of every roster on this phone,
// including other accounts' and characters that belong to no account. The
// newest five stay. Uninstalling the app deletes them.
const KEEP = 5;
const BASE = 'mage_chars';
// The test and full web apps share one address, and so one place for files.
const FOLDER = web?.channel === 'staging' ? 'safety-copies-test' : 'safety-copies';

export function allRosters(storage = localStorage) {
  const rosters = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key === BASE || key.startsWith(BASE + ':user:')) rosters[key] = storage.getItem(key);
  }
  return rosters;
}

// Everything on the phone in one map, for the backup on the version sync screen.
export function everyCharacter(storage) {
  const all = {};
  for (const [key, raw] of Object.entries(allRosters(storage))) {
    for (const [id, saved] of Object.entries(JSON.parse(raw))) {
      const record = normalizeCharacterRecord(saved, id);
      if (record) all[all[id] ? key + ':' + id : id] = record;
    }
  }
  return all;
}

async function files() {
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
  const at = { directory: Directory.Data, encoding: Encoding.UTF8 };
  return {
    async list() {
      try { return (await Filesystem.readdir({ path: FOLDER, directory: at.directory })).files.map(f => f.name); }
      catch { return []; }
    },
    write: (name, data) => Filesystem.writeFile({ ...at, path: `${FOLDER}/${name}`, data, recursive: true }),
    read: async (name) => (await Filesystem.readFile({ ...at, path: `${FOLDER}/${name}` })).data,
    remove: (name) => Filesystem.deleteFile({ path: `${FOLDER}/${name}`, directory: at.directory }),
  };
}

const newestFirst = (names) => names.filter(n => /^\d+\.json$/.test(n)).sort((a, b) => parseInt(b, 10) - parseInt(a, 10));

export async function saveSafetyCopy(version, store = files(), storage = localStorage) {
  const rosters = allRosters(storage);
  if (!Object.values(rosters).some(raw => raw && raw !== '{}')) return false;
  const disk = await store;
  const names = newestFirst(await disk.list());
  // Retrying an update must not push out older, different copies.
  const last = names[0] && await disk.read(names[0]).then(JSON.parse).catch(() => null);
  if (last && JSON.stringify(last.rosters) === JSON.stringify(rosters)) return false;
  await disk.write(Date.now() + '.json', JSON.stringify({ version, rosters }));
  for (const name of names.slice(KEEP - 1)) await disk.remove(name);
  return true;
}

export async function listSafetyCopies(store = files()) {
  const disk = await store, copies = [];
  for (const name of newestFirst(await disk.list())) {
    try { copies.push({ name, at: parseInt(name, 10), version: JSON.parse(await disk.read(name)).version }); }
    catch { /* an unreadable copy cannot be offered */ }
  }
  return copies;
}

// Only this account's characters, and only those that differ from the roster.
// A character that changed since comes back as a separate copy.
export async function restoreSafetyCopy(name, confirmCopies, store = files()) {
  const owner = currentScope();
  const { rosters } = JSON.parse(await (await store).read(name));
  const saved = JSON.parse(rosters[accountKey(BASE, owner)] || '{}');
  const current = readRosterForUpdate();
  const changed = Object.fromEntries(Object.entries(saved)
    .filter(([id, record]) => JSON.stringify(record) !== JSON.stringify(current[id])));
  const count = Object.keys(changed).length;
  if (!count) return 'Your roster already matches this copy.';
  if (owner !== currentScope()) throw new Error('Account changed. Try again.');
  return restoreRecords(Object.values(parseCharacterBackup(changed)), confirmCopies)
    ? `Restored ${count} character${count === 1 ? '' : 's'}.` : 'Nothing was changed.';
}
