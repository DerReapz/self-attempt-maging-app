import { ID, abilities, attributes, blank, houses, kiths, realms, seemings, validate } from './schema.js';
import { arts } from './arts.js';
import { costs, points, pools } from './creation.js';
import { mapForm, validatePdfAssignments } from './pdf.js';
import { ownBackups } from '../sheetSchema.js';

export const changeling={
  id:ID, name:'Changeling: The Dreaming', publishedEdition:'2nd Edition', status:'standard',
  description:'2nd Edition rules for the Kithain · The rulebook’s color sheet, Arts, Realms and chimerical health, and guided creation.',
  schema:{currentVersion:1,defaultSheet:blank,normalizeSheet:raw=>structuredClone(raw),validateSheet:validate,migrations:{}},
  rules:{attributes,abilities,arts,realms,seemings,kiths,houses,pools,points,costs},
  creation:{id:'changeling-creator',load:()=>import('./Creator.jsx')},
  renderer:{id:'changeling-sheet',load:()=>import('./Sheet.jsx')},
  importMapping:ownBackups(ID),
  card:{unnamed:'Unnamed changeling',line:s=>'Changeling · '+([s?.identity?.kith,s?.identity?.seeming].filter(Boolean).join(' ') || '—'),
    rating:['Glamour',s=>s?.glamour ?? '—']},
  talismans:'Equipment (Owned)', paradox:false,
  pdfNote:'The rulebook’s sheet has no form fields, so a fillable copy is read by the names of its fields. Check each value. Add the motley chart and sketch separately.',
  mapPdfDraft:mapForm,validatePdfAssignments,
};
