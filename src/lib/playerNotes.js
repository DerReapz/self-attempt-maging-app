import { web } from './webApp.js';

// The test and full web apps share one address, and so one place for databases.
const NAME = web?.channel === 'staging' ? 'mage_notebook_test' : 'mage_notebook';

// Where a player's notebook is kept, for notebook.js. There is one for the whole account.
export const playerNotes = (uid) => ({
  own: { user_id: uid }, tree: 'player_note_tree', notes: 'player_notes',
  book: `mage_notebook:${uid}`, draft: `mage_note:${uid}:`,
});

function open(indexedDB) {
  return new Promise((done, fail) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('notes'); // by account and subject
      request.result.createObjectStore('complete'); // by account, once every note has been listed
    };
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error);
  });
}
// Opened for each step, because an iPhone can end the connection while the app is in the background.
async function run(indexedDB, mode, action) {
  const db = await open(indexedDB);
  try {
    return await new Promise((done, fail) => {
      const change = db.transaction(['notes', 'complete'], mode);
      const requests = action(change.objectStore('notes'), change.objectStore('complete'));
      change.oncomplete = () => done(requests.map((request) => request.result));
      change.onabort = () => fail(change.error);
    });
  } finally { db.close(); }
}

// A copy of every note, so that they can be read and written without a connection. `rows` is
// complete before the notebook opens. Changes to it are written to the device in the background,
// and if the device refuses, the copies last as long as the app is open.
export async function openCopies(uid, { indexedDB = globalThis.indexedDB, patience = 3000 } = {}) {
  const rows = new Map();
  let ready = false, stored = true, last = Promise.resolve();
  const write = (action) => { last = last.then(() => run(indexedDB, 'readwrite', action)).catch(() => { stored = false; }); };
  const copies = {
    rows, complete: false,
    save(list) {
      if (!list.length) return;
      for (const row of list) rows.set(row.subject, row);
      write((notes) => list.map((row) => notes.put(row, [uid, row.subject])));
    },
    drop(list) {
      if (!list.length) return;
      for (const subject of list) rows.delete(subject);
      write((notes) => list.map((subject) => notes.delete([uid, subject])));
    },
    finish() {
      copies.complete = true;
      write((_, complete) => [stored ? complete.put(true, uid) : complete.delete(uid)]);
    },
  };
  const load = run(indexedDB, 'readonly', (notes, complete) => [notes.getAll(IDBKeyRange.bound([uid], [uid, []])), complete.get(uid)]).then(([found, complete]) => {
    if (ready) return; // too late: the notebook has opened without them
    for (const row of found) rows.set(row.subject, row);
    copies.complete = !!complete;
  }).catch(() => {});
  let timer;
  await Promise.race([load, new Promise((done) => { timer = setTimeout(done, patience); })]);
  clearTimeout(timer);
  ready = true;
  return copies;
}
