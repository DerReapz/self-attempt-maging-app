import { jsPDF } from 'jspdf';
import { wrap } from './pen.js';
import { font } from './font.js';
import { canvasReadable } from '../lib/canvasReadable.js';

// The four printed pages with the character on them, then whatever did not fit.
// `book` holds the edition's page pictures, its paint function and the sketch's place.
export function sheetPDF(sheet,backup,{paper,paint,width,height,title,sketch,extras}) {
  const pdf=new jsPDF({unit:'pt',format:[width,height],compress:true});
  pdf.setProperties({title:sheet.identity.name || title+' Character Sheet',creator:'Mage Companion',
    keywords:'MAGE_DATA:'+backup});
  pdf.setFont('helvetica','normal');
  pdf.setTextColor(16,29,53);
  const canvas=typeof document!=='undefined' && canvasReadable() ? document.createElement('canvas') : null;
  // Without a canvas, or where the browser hides what is drawn on it, everything is drawn
  // straight into the PDF. The font goes along, for letters that the built-in one lacks.
  const surface=canvas || {width,height,getContext:()=>pdf.context2d};
  if (!canvas) {
    const c=pdf.context2d;
    pdf.addFileToVFS('LiberationSans-Regular.ttf',font);
    pdf.addFont('LiberationSans-Regular.ttf','arial','normal');
    pdf.setFont('arial','normal');
    c.ignoreClearRect=false;
    // jsPDF answers in CSS pixels, a third too wide for these points.
    c.measureText=text=>({width:pdf.getStringUnitWidth(text)*pdf.getFontSize()});
  }
  if (canvas) canvas.width=width*2.5;
  if (canvas) canvas.height=height*2.5;
  const extra=[];
  const overlay=()=>canvas && pdf.addImage(canvas.toDataURL('image/png'),'PNG',0,0,width,height,undefined,'FAST');
  for (let i=0;i<4;i++) {
    if (i) pdf.addPage();
    if (paper[i]) pdf.addImage(paper[i],'PNG',0,0,width,height,'leaf'+paper.indexOf(paper[i]));
    paint(surface,sheet,i,extra,pdf);
    overlay();
  }
  const jpeg=sheet.page4?.sketch;
  if (jpeg?.startsWith('data:image/jpeg;base64,')) {
    const image=pdf.getImageProperties(jpeg);
    const scale=Math.min(sketch.w/image.width,sketch.h/image.height);
    const w=image.width*scale, h=image.height*scale;
    pdf.addImage(jpeg,'JPEG',sketch.x-w/2,sketch.y-h/2,w,h);
  }
  extra.push(...extras?.(sheet)??[]);
  for (const item of sheet.xpLog||[]) extra.push(['Experience',item.description+' ('+item.change+' XP)']);
  // Keep long entries legible, including non-Latin names and journal text.
  if (extra.length) {
    const c=surface.getContext('2d');
    let y=height+8;
    for (const [key,value] of extra) {
      c.font='11px Arial, sans-serif';
      for (const line of wrap(c,key+' — '+value,width-100)) {
        if (y>height-50) {
          if (y!==height+8) overlay();
          pdf.addPage();
          if (canvas) c.clearRect(0,0,width,height);
          pdf.setFontSize(16);
          pdf.text(title+'  /  Continuation',50,52);
          y=82;
        }
        c.fillText(line,50,y);
        y+=15;
      }
      y+=6;
    }
    overlay();
  }
  if (canvas) canvas.width=0;
  return new Uint8Array(pdf.output('arraybuffer'));
}
