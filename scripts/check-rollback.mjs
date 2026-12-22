// Proves that an older version can open, keep and back up characters saved by a
// newer one. Used by the Build APK workflow before anything is published.
//   node scripts/check-rollback.mjs <newer checkout> <older checkout>
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [newer, older] = process.argv.slice(2).map((dir) => resolve(dir));
const load = (dir, file) => import(pathToFileURL(`${dir}/${file}`));
const isObject = (v) => v !== null && typeof v === 'object';
const kind = (v) => (v === null ? 'null' : typeof v);

// Changes every value the newer version accepts, so nothing is left at a
// default that the older version would put back by itself.
function fill(sheet, valid) {
  let count = 0;
  const visit = (at) => {
    for (const key of Object.keys(at)) {
      const before = at[key];
      if (isObject(before)) { visit(before); continue; }
      const after = { string: `Kept ${count}`, number: before + 1, boolean: !before }[kind(before)];
      if (after === undefined) continue;
      at[key] = after;
      if (valid(sheet)) count++; else at[key] = before;
    }
  };
  visit(sheet);
  return count;
}

export function lost(before, after, path = '') {
  if (!isObject(before)) return Object.is(before, after) ? [] : [path];
  if (!isObject(after) || Array.isArray(before) !== Array.isArray(after)) return [path];
  return Object.keys(before).flatMap((key) => lost(before[key], after[key], path ? `${path}.${key}` : key));
}

const now = await load(newer, 'src/editions/registry.js');
const then = await load(older, 'src/editions/registry.js');
const storage = await load(older, 'src/utils/storage.js');
const characters = [];
for (const { id, currentSchemaVersion: schemaVersion } of now.listEditions()) {
  const valid = (sheet) => now.validateEditionSheet(id, sheet).valid;
  const sheet = now.createEditionDefaultSheet(id);
  const filled = fill(sheet, valid);
  if (filled < 20) throw Error(`Only ${filled} values were filled in for ${id}`);
  characters.push({ id: 'filled', createdAt: 1, updatedAt: 2, editionId: id, schemaVersion, sheet });
}
// Fields that a new sheet does not have yet, added by the version that saves them.
if (existsSync(`${newer}/scripts/rollback-characters.mjs`)) {
  characters.push(...(await load(newer, 'scripts/rollback-characters.mjs')).default);
}

const problems = [];
for (const record of characters) {
  const name = `${record.editionId} (${record.id})`;
  try {
    if (!now.validateEditionSheet(record.editionId, record.sheet).valid) throw Error('the newer version rejects this test character');
    const opened = storage.normalizeCharacterRecord(structuredClone(record), record.id);
    const status = then.getEditionSchemaStatus(opened.editionId, opened.schemaVersion);
    if (status.status !== 'current') throw Error(`cannot open it: ${status.status}`);
    const saved = then.prepareEditionSheet(opened.editionId, opened.sheet).sheet;
    const backup = storage.parseCharacterBackup(JSON.parse(JSON.stringify(
      storage.createCharacterBackup({ [record.id]: { ...opened, sheet: saved } }))))[record.id];
    const gone = [...new Set([...lost(record.sheet, saved), ...lost({ ...record, sheet: saved }, backup)])];
    if (gone.length) throw Error(`loses or changes ${gone.slice(0, 10).join(', ')}`);
    console.log(`ok  ${name}`);
  } catch (error) { problems.push(`${name}: ${error.message}`); }
}
if (problems.length) {
  console.error(`::error::Going back would damage characters. ${problems.join('; ')}`);
  process.exit(1);
}
