import { newId, readRosterForUpdate, saveAll } from './storage.js';

// Plan the whole import before writing anything. A duplicate in an archive
// must not replace another row from that same archive either.
export function restoreRecords(records, confirmCopies = message => window.confirm(message), cloudIds = []) {
  const original = readRosterForUpdate();
  const used = new Set([...Object.keys(original), ...cloudIds]);
  const reserved = new Set(records.map(r => r.id));
  const conflicts = [];
  const additions = records.map(record => {
    let id = record.id;
    if (!id || typeof id !== 'string' || !record.sheet) throw new Error('Invalid character record.');
    if (used.has(id)) {
      const name = record.sheet.identity?.name || 'Unnamed Mage';
      const date = ms => ms ? new Date(ms).toLocaleString() : 'unknown';
      conflicts.push(name + ' • backup ' + date(record.updatedAt) + ' • local ' + date(original[id]?.updatedAt));
      do { id = newId(); } while (used.has(id) || reserved.has(id));
    }
    used.add(id);
    return [id, { ...record, id, updatedAt: Date.now() }];
  });
  if (conflicts.length) {
    const message = [
      'This backup contains ' + conflicts.length + ' character(s) with an ID already in use.',
      ...conflicts.slice(0, 3),
      'Restore these as separate copies? Originals will stay unchanged. New copies can sync to your vault. Cancel to skip the entire import.',
    ].join('\n\n');
    if (!confirmCopies(message)) return false;
  }
  if (JSON.stringify(original) !== JSON.stringify(readRosterForUpdate())) {
    throw new Error('Roster changed during import. Review the changes and try again.');
  }
  saveAll({ ...original, ...Object.fromEntries(additions) });
  return true;
}
