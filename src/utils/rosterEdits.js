import { normalizeCharacterRecord, readRosterForUpdate, saveAll } from './storage.js';

export function insertCharacter(character) {
  const roster = readRosterForUpdate();
  if (Object.hasOwn(roster, character.id)) throw new Error('That character ID is already in use. Retry creation.');
  saveAll({ ...roster, [character.id]: character });
}

// Compare the raw source, not the merged editor defaults. The vault may have
// updated this character while the editor was open; other saves may be benign.
export function saveCharacterEdits(id, original, sheet) {
  const roster = readRosterForUpdate();
  const record = normalizeCharacterRecord(original, id);
  if (!record?.sheet || JSON.stringify(roster[id]) !== JSON.stringify(original)) {
    throw new Error('The character changed or was removed elsewhere. Copy your edits before leaving.');
  }
  const updated = { ...record, sheet, updatedAt: Date.now() };
  saveAll({ ...roster, [id]: updated }, { id, previous: record });
  return updated;
}
