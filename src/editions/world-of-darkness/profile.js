import { ID, blank, gameName, normalize, validate, willpower } from './schema.js';
import { formMapping } from '../formMapping.js';
import { ownBackups } from '../sheetSchema.js';

// A fillable sheet of a game that the app does not know can only give the name by itself.
const {bind,mapForm,validatePdfAssignments}=formMapping(blank(),()=>[0,0]);
bind(['identity','name'],['Name']);

export const worldOfDarkness={
  id:ID, name:'Other World of Darkness game', publishedEdition:null, status:'standard',
  description:'Any other game. Your own Claude, ChatGPT or Grok reads its sheet or rulebook, without a key.',
  schema:{currentVersion:1,defaultSheet:blank,normalizeSheet:normalize,validateSheet:validate,migrations:{}},
  rules:{},
  creation:{id:'world-of-darkness-reader',load:()=>import('./Reader.jsx')},
  renderer:{id:'world-of-darkness-sheet',load:()=>import('./Sheet.jsx')},
  importMapping:ownBackups(ID),
  card:{unnamed:'Unnamed character',line:gameName,rating:['Willpower',willpower]},
  talismans:'Equipment (Owned)', paradox:false,
  pdfNote:'The app cannot read this sheet by itself. Let your own Claude, ChatGPT or Grok read it.',
  mapPdfDraft:mapForm,validatePdfAssignments,
};
