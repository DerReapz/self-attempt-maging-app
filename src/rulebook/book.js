import * as pdf from 'pdfjs-dist/legacy/build/pdf.mjs';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
// Scanned books often hold their pages in these two picture formats.
import jbig2 from 'pdfjs-dist/wasm/jbig2.wasm?url';
import openjpeg from 'pdfjs-dist/wasm/openjpeg.wasm?url';
import colors from 'pdfjs-dist/wasm/qcms_bg.wasm?url';
import { sharpness } from './layout.js';
import { readAcroForm } from '../utils/pdfFields.js';

const decoders={'jbig2.wasm':jbig2,'openjpeg.wasm':openjpeg,'qcms_bg.wasm':colors};
class Decoders {
  async fetch({filename}) {
    if (!decoders[filename]) throw new Error(filename+' is not included');
    return new Uint8Array(await (await fetch(decoders[filename])).arrayBuffer());
  }
}
// Reads only the parts of the file that the open pages need. A rulebook can be over 100 MB.
class FileParts extends pdf.PDFDataRangeTransport {
  constructor(file,failed) { super(file.size,null); this.file=file; this.failed=failed; }
  requestDataRange(begin,end) {
    this.file.slice(begin,end).arrayBuffer().then(part=>{ if (!this.closed) this.onDataRange(begin,new Uint8Array(part)); },this.failed);
  }
  abort() { this.closed=true; }
}

export async function openBook(file) {
  // Android can take a file away again, for example when it was deleted from the cloud.
  const start=await file.slice(0,1024).text().catch(()=>{ throw new Error('The file could not be read. Choose it again.'); });
  if (!start.includes('%PDF-')) throw new Error('This file is not a PDF.');
  pdf.GlobalWorkerOptions.workerSrc=worker;
  let task;
  const unreadable=new Promise((_,fail)=>{
    task=pdf.getDocument({
      range:new FileParts(file,()=>fail(new Error('The file could not be read. Choose it again.'))),
      disableAutoFetch:true, disableStream:true, rangeChunkSize:262144,
      useWorkerFetch:false, BinaryDataFactory:Decoders, enableXfa:false, verbosity:pdf.VerbosityLevel.ERRORS,
    });
  });
  unreadable.catch(()=>{});
  const close=()=>task.destroy();
  try {
    const doc=await Promise.race([task.promise,unreadable]);
    // The cover can have a shape of its own.
    const sample=(await Promise.race([doc.getPage(Math.min(2,doc.numPages)),unreadable])).getViewport({scale:1});
    return {
      count:doc.numPages, ratio:sample.width/sample.height, close,
      // Returns the finished picture of a page. `signal` stops the work.
      async draw(number,{width,height},signal) {
        const page=await Promise.race([doc.getPage(number),unreadable]);
        if (signal.aborted) return null;
        const size=page.getViewport({scale:1});
        const fit=Math.min(width/size.width,height/size.height);
        const viewport=page.getViewport({scale:fit*sharpness(width,height,window.devicePixelRatio || 1)});
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.floor(viewport.width));
        canvas.height=Math.max(1,Math.floor(viewport.height));
        const work=page.render({canvas,viewport});
        const stop=()=>work.cancel();
        signal.addEventListener('abort',stop);
        try { await Promise.race([work.promise,unreadable]); }
        catch (error) {
          discard(canvas);
          if (signal.aborted) return null;
          throw error;
        } finally {
          signal.removeEventListener('abort',stop);
          page.cleanup();
        }
        return canvas;
      },
      // The words of a page, line by line. A scanned page has none.
      async text(number) {
        const page=await Promise.race([doc.getPage(number),unreadable]);
        try {
          const {items}=await Promise.race([page.getTextContent(),unreadable]);
          return items.map(item=>(item.str ?? '')+(item.hasEOL?'\n':' ')).join('').replace(/[ \t]+/g,' ').replace(/ ?\n ?/g,'\n').trim();
        } finally { page.cleanup(); }
      },
      fields:async()=>(await doc.getFieldObjects()) ? (await readAcroForm(doc)).fields : [],
    };
  } catch (error) {
    await close();
    if (error.name==='PasswordException') throw new Error('This PDF needs a password. Save a copy without one and choose that.');
    if (error.name==='InvalidPDFException') throw new Error('This PDF is damaged and cannot be opened.');
    throw error;
  }
}
// iPhones keep the memory of a removed canvas for a while unless it is emptied.
export function discard(canvas) { canvas.width=canvas.height=0; }
