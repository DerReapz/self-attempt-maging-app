// Prepares what goes into the chat. A rulebook of 100 MB is too large for a phone to hand
// over, and Claude looks at the pictures of a PDF only up to 100 pages, so just the wanted
// pages go along, drawn on this device. ChatGPT reads no pictures inside of a PDF except on
// its Enterprise plan, so it gets the pages as pictures. Checked on 2026-12-31:
// support.claude.com 8241126, help.openai.com 8555545, docs.grok.com/grok/faq.
export const chats=[
  {id:'claude',label:'Claude',url:'https://claude.ai/new',pages:60,pictures:false},
  {id:'chatgpt',label:'ChatGPT',url:'https://chatgpt.com/',pages:10,pictures:true},
  {id:'grok',label:'Grok',url:'https://grok.com/',pages:60,pictures:false},
];
export const LARGEST_ORIGINAL=30*1024*1024;

// "98-104, 110" as page numbers of the file.
export function readPages(text,count) {
  const pages=new Set();
  for (const part of String(text).replace(/\s*[-–]\s*/g,'-').split(/[,;\s]+/).filter(Boolean)) {
    const [,from,to=from]=/^(\d+)(?:-(\d+))?$/.exec(part) ?? [];
    if (!from || +from<1 || +to<+from || +from>count) return null;
    for (let n=+from;n<=Math.min(+to,count);n++) pages.add(n);
  }
  return [...pages].sort((a,b)=>a-b);
}
export const writePages=pages=>pages.reduce((runs,n)=>{
  const last=runs.at(-1);
  if (last && last[1]===n-1) last[1]=n; else runs.push([n,n]);
  return runs;
},[]).map(([a,b])=>a===b?String(a):a+'-'+b).join(', ');

const signs=[[/character creation/gi,3],[/creating (?:a|your) character/gi,3],[/freebie/gi,2],[/\bstep (?:one|two|three|four|five|six)\b/gi,3],
  [/\b7\s*\/\s*5\s*\/\s*3\b/g,6],[/\b13\s*\/\s*9\s*\/\s*5\b/g,6],[/experience (?:cost|point)/gi,2],[/\bbackgrounds?\b/gi,1],[/\battributes\b/gi,1],[/\babilities\b/gi,1]];
export const creationScore=text=>signs.reduce((sum,[sign,weight])=>sum+weight*Math.min(4,(text.match(sign) ?? []).length),0);
// The pages that say most about making a character, from the words of every page.
export function creationPages(scores,most=16) {
  return scores.map((score,i)=>({score,page:i+1})).filter(p=>p.score>=8).sort((a,b)=>b.score-a.score || a.page-b.page).slice(0,most)
    .map(p=>p.page).sort((a,b)=>a-b);
}

// Something a person filled in. Empty fields and buttons only make the text longer.
const filled=fields=>fields.filter(f=>f.name && !['button','signature'].includes(f.type) && f.value!=null && !/^(off|no)?$/i.test(String(f.value).trim()))
  .map(f=>f.name+' = '+[f.value].flat().join(', ')).join('\n').slice(0,60000);

const jpeg=canvas=>new Promise((done,fail)=>canvas.toBlob(blob=>blob?done(blob):fail(new Error('This device could not draw the pages. Close other apps and try again.')),'image/jpeg',.82));
export const megabytes=bytes=>(bytes/1048576).toFixed(bytes<10485760?1:0)+' MB';

// `parts` lists {file, book, pages, label}. Returns the files for the chat.
export async function prepare({chat,parts,readable,discard,signal,onProgress=()=>{}}) {
  const total=parts.reduce((n,p)=>n+p.pages.length,0), shown=[], words=[];
  let done=0;
  for (const {book,pages,label} of parts) {
    const list=label==='sheet'?filled(await book.fields().catch(()=>[])):'';
    if (list) words.push('Filled in form fields of the character sheet\n'+list);
    for (const number of pages) {
      if (signal.aborted) return null;
      onProgress(++done,total);
      const text=await book.text(number).catch(()=>'');
      const name=label+' page '+number;
      if (text) words.push(name+'\n'+text);
      // Words alone are enough for the pages of a book, and ChatGPT counts every picture.
      if (!readable || (chat.pictures && label==='rulebook' && text.length>400)) continue;
      const canvas=await book.draw(number,{width:1400,height:1850},signal);
      if (!canvas) return null;
      try { shown.push({name,text,width:canvas.width,height:canvas.height,blob:await jpeg(canvas)}); }
      finally { discard(canvas); }
    }
  }
  const enough=words.join('').length>400;
  if (!readable) {
    // The browser hides what it draws, so the file goes along as it is, if it can.
    const originals=parts.map(p=>p.file).filter(f=>f.size<=LARGEST_ORIGINAL);
    if (!chat.pictures && originals.length===parts.length) return originals;
    if (!enough) throw new Error('This browser hides pictures from web pages to prevent tracking, so the pages cannot be drawn. Allow canvas access for this page, use the Android app, or attach the PDF in the chat yourself.');
  }
  if (chat.pictures || !shown.length) return [
    ...shown.map(p=>new File([p.blob],p.name.replace(/ /g,'-')+'.jpg',{type:'image/jpeg'})),
    ...enough ? [new File([words.join('\n\n')],'words-of-the-pages.txt',{type:'text/plain'})] : [],
  ];
  return [await onePdf(shown,words)];
}

// One file is easier to hand over than twenty. The words lie unseen below the pictures.
async function onePdf(shown,words) {
  const { jsPDF }=await import('jspdf');
  const pdf=new jsPDF({unit:'pt',format:[612,792],compress:true});
  pdf.deletePage(1);
  const plain=text=>text.replace(/[^\x20-\x7e\n\xa0-\xff]/g,c=>({'’':"'",'‘':"'",'“':'"','”':'"','–':'-','—':'-','●':'*'}[c] ?? ' '));
  for (const {name,text,width,height,blob} of shown) {
    const high=Math.round(612*height/width);
    pdf.addPage([612,high],high<612?'landscape':'portrait');
    pdf.setFontSize(4);
    pdf.text(plain(name+'\n'+text).split('\n').slice(0,180),12,12,{renderingMode:'invisible'});
    pdf.addImage(new Uint8Array(await blob.arrayBuffer()),'JPEG',0,0,612,high);
  }
  const list=words.find(w=>w.startsWith('Filled in form fields'));
  if (list) {
    pdf.setFontSize(9);
    const lines=pdf.splitTextToSize(plain(list),540);
    for (let i=0;i<lines.length;i+=64) {
      pdf.addPage([612,792],'portrait');
      pdf.text(lines.slice(i,i+64),36,40);
    }
  }
  return new File([pdf.output('arraybuffer')],'pages-for-the-chat.pdf',{type:'application/pdf'});
}

const native=async()=>(await import('@capacitor/core')).Capacitor.isNativePlatform();
const base64=async blob=>{
  const bytes=new Uint8Array(await blob.arrayBuffer());
  let text='';
  for (let i=0;i<bytes.length;i+=32768) text+=String.fromCharCode(...bytes.subarray(i,i+32768));
  return btoa(text);
};
const closed=error=>error?.name==='AbortError' || /cancel/i.test(error?.message ?? '');
// Whether this device can hand files to another app. Desktop browsers often cannot.
export const canSend=async files=>await native() || !!navigator.canShare?.({files});
// Only the files: iPhones leave them out when a text goes along, so the request is pasted.
export async function send(files,chat) {
  try {
    if (!await native()) { await navigator.share({files}); return true; }
    const { Filesystem, Directory }=await import('@capacitor/filesystem');
    const { Share }=await import('@capacitor/share');
    const place={path:'exports/for-a-chat',directory:Directory.Cache};
    await Filesystem.rmdir({...place,recursive:true}).catch(()=>{});
    const uris=[];
    for (const file of files) uris.push((await Filesystem.writeFile({...place,path:place.path+'/'+file.name,data:await base64(file),recursive:true})).uri);
    await Share.share({files:uris,dialogTitle:'Send to '+chat.label});
    return true;
  } catch (error) {
    if (closed(error)) return false;
    throw new Error('The files could not be handed over. Save them and attach them in the chat instead.');
  }
}
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch { return false; }
}
