import { jsPDF } from 'jspdf';
import { paint, paper, wrap } from './paper.js';

export function paperPDF(sheet,backup) {
  const pdf=new jsPDF({unit:'pt',format:'letter',compress:true});
  pdf.setProperties({title:sheet.identity.name || 'Mage Character Sheet',creator:'Mage Companion',
    keywords:'MAGE_DATA:'+backup});
  pdf.setFont('helvetica','normal');
  pdf.setTextColor(16,29,53);
  const canvas=typeof document!=='undefined' ? document.createElement('canvas') : null;
  // The headless backup path uses jsPDF's vector drawing API.
  const surface=canvas || {width:612,height:792,getContext:()=>pdf.context2d};
  if (canvas) canvas.width=1530;
  if (canvas) canvas.height=1980;
  const extra=[];
  const overlay=()=>canvas && pdf.addImage(canvas.toDataURL('image/png'),'PNG',0,0,612,792,undefined,'FAST');
  for (let i=0;i<4;i++) {
    if (i) pdf.addPage();
    pdf.addImage(paper[i],'PNG',0,0,612,792,'leaf'+i);
    paint(surface,sheet,i,extra,pdf);
    overlay();
  }
  const jpeg=sheet.page4?.sketch;
  if (jpeg?.startsWith('data:image/jpeg;base64,')) {
    const {width,height}=pdf.getImageProperties(jpeg);
    const scale=Math.min(247/width,162/height);
    pdf.addImage(jpeg,'JPEG',435.5-width*scale/2,671-height*scale/2,width*scale,height*scale);
  }
  if (sheet.conversionNotes) extra.push(['Conversion notes',sheet.conversionNotes]);
  for (const item of sheet.xpLog||[]) extra.push(['Experience',item.description+' ('+item.change+' XP)']);
  // Keep long entries legible, including non-Latin names and journal text.
  if (extra.length) {
    const c=surface.getContext('2d');
    let y=800;
    for (const [key,value] of extra) {
      c.font='11px Arial, sans-serif';
      for (const line of wrap(c,key+' — '+value,512)) {
        if (y>742) {
          if (y!==800) overlay();
          pdf.addPage();
          if (canvas) c.clearRect(0,0,612,792);
          pdf.setFontSize(16);
          pdf.text('Mage  /  Continuation',50,52);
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
