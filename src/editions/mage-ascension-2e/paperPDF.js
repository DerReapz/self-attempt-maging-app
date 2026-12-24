import { sheetPDF } from '../sheetPDF.js';
import { paint, paper } from './paper.js';

export const paperPDF=(sheet,backup)=>sheetPDF(sheet,backup,{
  paper,paint,width:612,height:792,title:'Mage',sketch:{x:435.5,y:671,w:247,h:162},
  extras:s=>s.conversionNotes ? [['Conversion notes',s.conversionNotes]] : [],
});
