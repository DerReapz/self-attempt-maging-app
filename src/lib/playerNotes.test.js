import test from 'node:test';
import assert from 'node:assert/strict';
import { createNotebook } from './notebook.js';
import { disk, server, wait } from './notebookFake.js';
import { openCopies, playerNotes } from './playerNotes.js';

const row = (subject, content, revision = 1) => ({ subject, content, revision, shared_with: null });
// Storage in the browser that fails in one way or another. scripts/check-notes.mjs uses the real one.
const refuses = { open() { const request = {}; queueMicrotask(() => request.onerror()); return request; } };
const silent = { open: () => ({}) };

for (const [what, indexedDB] of [['no', undefined], ['a broken', refuses], ['a silent', silent]]) {
  test(`with ${what} database on the device, the copies last as long as the app is open`, async () => {
    const copies = await openCopies('ana', { indexedDB, patience: 5 });
    assert.deepEqual([copies.rows.size, copies.complete], [0, false]);
    copies.save([row('', 'General'), row('pc', 'Old')]);
    copies.save([row('pc', 'New', 2)]);
    copies.drop(['']);
    copies.finish();
    await wait();
    assert.deepEqual([[...copies.rows.values()], copies.complete], [[row('pc', 'New', 2)], true]);
  });
}

test('each account has its own notebook, online and on the device', async () => {
  const names = (uid) => { const { own, book, draft } = playerNotes(uid); return [own.user_id, book, draft]; };
  assert.deepEqual(names('ana'), ['ana', 'mage_notebook:ana', 'mage_note:ana:']);
  assert.equal(new Set([...names('ana'), ...names('viktor')]).size, 6);
});

test('a player writes notes that are saved in their own tables', async () => {
  const of = playerNotes('ana'), db = server(of), storage = disk();
  const book = createNotebook(db, of, () => {}, { storage, copies: await openCopies('ana'), pause: 1, note: { pause: 1 } });
  await wait();
  book.show('').edit('Met a stranger.');
  await wait(40);
  assert.deepEqual(db.notes.map((r) => [r.user_id, r.subject, r.content]), [['ana', '', 'Met a stranger.']]);
  book.stop();
});
