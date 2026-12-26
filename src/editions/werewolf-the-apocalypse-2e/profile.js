import { ID, abilities, attributes, auspices, blank, breeds, forms, tribes, validate } from './schema.js';
import { costs, points, pools } from './creation.js';
import { mapForm, validatePdfAssignments } from './pdf.js';
import { ownBackups } from '../sheetSchema.js';

export const werewolf={
  id:ID, name:'Werewolf: The Apocalypse', publishedEdition:'2nd Edition', status:'standard',
  description:'2nd Edition rules for the Garou · Interactive sheet, Gifts, rites and Renown, and guided creation.',
  schema:{currentVersion:1,defaultSheet:blank,normalizeSheet:raw=>structuredClone(raw),validateSheet:validate,migrations:{}},
  rules:{attributes,abilities,breeds,auspices,tribes,forms,pools,points,costs},
  creation:{id:'werewolf-creator',load:()=>import('./Creator.jsx')},
  renderer:{id:'werewolf-sheet',load:()=>import('./Sheet.jsx')},
  importMapping:ownBackups(ID),
  card:{unnamed:'Unnamed werewolf',line:s=>'Werewolf · '+(s?.identity?.tribe || '—'),rating:['Rank',s=>s?.rank ?? '—']},
  talismans:'Equipment (Owned)', paradox:false,
  pdfNote:'Checked Rage, Gnosis and Willpower boxes count as spent. The values under each form are worked out from the Attributes. Add the pack chart and sketch separately.',
  mapPdfDraft:mapForm,validatePdfAssignments,
};
