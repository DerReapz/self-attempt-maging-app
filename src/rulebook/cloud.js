// Books that a DM has uploaded for the players of their chronicles. The database only
// shows and sends them to those players: supabase/RULEBOOKS.md in the DM repository.
const TRIES=4;
export const megabytes=bytes=>Math.max(1,Math.round(bytes/1048576))+' MB';

export function createCloud(client,store,{pause=ms=>new Promise(done=>{setTimeout(done,ms);})}={}) {
  // The newest finished book for an edition, or null. Without database update 031 there are none.
  async function find(edition) {
    const {data,error}=await client.from('rulebooks').select('id,dm_id,name,bytes,parts')
      .eq('edition_id',edition).eq('ready',true).order('created_at',{ascending:false}).limit(1);
    if (['42P01','PGRST205'].includes(error?.code)) return null;
    if (error) throw new Error('Could not look for the book. Check your connection.');
    return data[0] || null;
  }
  async function piece(book,number,signal) {
    for (let tries=1;;tries++) {
      const {data,error}=await client.storage.from('rulebooks').download(`${book.dm_id}/${book.id}/${number}`);
      if (signal?.aborted) return null;
      if (!error) return data;
      if (tries===TRIES) throw new Error('The download stopped. Check your connection and tap again to go on.');
      await pause(1000*2**tries);
      if (signal?.aborted) return null;
    }
  }
  // Pieces that are on the phone already are not downloaded again. True once the book is complete.
  async function download(edition,book,{signal,onProgress=()=>{}}={}) {
    const have=await store.havePieces(book.id);
    for (let i=0;i<book.parts;i++) {
      if (signal?.aborted) return false;
      onProgress(i/book.parts);
      if (have.has(i)) continue;
      const data=await piece(book,i,signal);
      if (!data) return false;
      await store.savePiece(book.id,i,data);
    }
    await store.saveBook(edition,{id:book.id,name:book.name});
    return true;
  }
  return {find,download};
}
