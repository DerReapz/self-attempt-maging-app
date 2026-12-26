import { sheetPDF } from '../sheetPDF.js';
import { paint, paper, width, height, sketch } from './paper.js';

const [x,y,w,h]=sketch;
export const paperPDF=(sheet,backup)=>sheetPDF(sheet,backup,{
  paper,paint,width,height,title:'Changeling',sketch:{x:x+w/2,y:y+h/2,w,h},
});
