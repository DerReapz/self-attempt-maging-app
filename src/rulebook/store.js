// Rulebooks are private files. They stay in this app's storage on this phone and are never
// put into a backup. A book is one chosen file, or the pieces that a DM's upload arrives in,
// which are kept one by one so that a download can go on after an interruption.
const PAGE='mage_rulebook_page:';

function open() {
  return new Promise((done,fail)=>{
    const request=indexedDB.open('mage_rulebooks',1);
    request.onupgradeneeded=()=>{
      request.result.createObjectStore('books');
      request.result.createObjectStore('pieces');
    };
    request.onsuccess=()=>done(request.result);
    request.onerror=()=>fail(request.error);
  });
}
async function run(mode,action) {
  const db=await open();
  try {
    return await new Promise((done,fail)=>{
      const change=db.transaction(['books','pieces'],mode);
      const request=action(change.objectStore('books'),change.objectStore('pieces'));
      // Only a finished transaction is on the phone. A full disk can still abort it.
      change.oncomplete=()=>done(request.result);
      change.onabort=change.onerror=()=>fail(change.error || request.error);
    });
  } catch (error) {
    throw mode==='readonly' ? error : new Error(error?.name==='QuotaExceededError' ?
      'There is not enough free space on this device for the book.' : 'The book could not be saved on this device.');
  } finally { db.close(); }
}
const piecesOf=id=>IDBKeyRange.bound([id,0],[id,Infinity]);

// { id, name, file }. A chosen file has no id.
export async function loadBook(edition) {
  const book=await run('readonly',books=>books.get(edition));
  if (!book || book.file) return book;
  const pieces=await run('readonly',(_,all)=>all.getAll(piecesOf(book.id)));
  return {id:book.id,name:book.name,file:new Blob(pieces,{type:'application/pdf'})};
}
// Asks the browser not to clear books when space runs low.
export const keepBooks=()=>navigator.storage?.persist?.().catch(()=>{});
export const havePieces=id=>run('readonly',(_,pieces)=>pieces.getAllKeys(piecesOf(id))).then(keys=>new Set(keys.map(key=>key[1])));
export const savePiece=(id,number,piece)=>run('readwrite',(_,pieces)=>pieces.put(piece,[id,number]));

// Replaces the edition's book, and clears what belonged to the old one.
export async function saveBook(edition,book) {
  const old=await run('readonly',books=>books.get(edition));
  await run('readwrite',(books,pieces)=>{
    if (old?.id && old.id!==book.id) pieces.delete(piecesOf(old.id));
    return books.put(book,edition);
  });
  savePage(edition,1);
}
export async function removeBook(edition) {
  const old=await run('readonly',books=>books.get(edition));
  await run('readwrite',(books,pieces)=>{
    if (old?.id) pieces.delete(piecesOf(old.id));
    return books.delete(edition);
  });
  localStorage.removeItem(PAGE+edition);
}
export const lastPage=edition=>Number(localStorage.getItem(PAGE+edition)) || 1;
export function savePage(edition,page) {
  try { localStorage.setItem(PAGE+edition,page); } catch { /* reading goes on without the bookmark */ }
}
