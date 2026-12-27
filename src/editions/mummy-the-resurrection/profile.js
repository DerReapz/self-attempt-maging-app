import { ID, blank, validate, attributes, allAbilities, amenti, extraAbilities, hekau } from './schema.js';
import { costs, points, pools } from './creation.js';
import { mapForm, validatePdfAssignments } from './pdf.js';
import { ownBackups } from '../sheetSchema.js';

const extras=Object.values(extraAbilities).flat();
// The sheet has no line for nine of the Abilities, so a printed copy carries them as Other
// Traits, with any speciality after a dot. They go back where they belong.
function normalizeSheet(raw) {
  const sheet=structuredClone(raw);
  if (!Array.isArray(sheet?.otherTraits) || !sheet.abilities || !sheet.specialities) return sheet;
  sheet.otherTraits.forEach((row,i)=>{
    if (typeof row?.name!=='string' || !row.value) return;
    const [head,...rest]=row.name.split(' · ');
    const name=extras.find(n=>n.toLowerCase()===head.trim().toLowerCase());
    if (!name || sheet.abilities[name]) return;
    sheet.abilities[name]=row.value;
    if (rest.length && !sheet.specialities[name]) sheet.specialities[name]=rest.join(' · ').trim();
    sheet.otherTraits[i]={name:'',value:0};
  });
  return sheet;
}
export const mummy={
  id:ID, name:'Mummy: The Resurrection', publishedEdition:'Core rulebook', status:'standard',
  description:'Rules for the Amenti · Four-page interactive sheet, Hekau spells and rituals, and guided creation.',
  schema:{currentVersion:1,defaultSheet:blank,normalizeSheet,validateSheet:validate,migrations:{}},
  rules:{attributes,abilities:allAbilities,hekau,amenti,pools,points,costs},
  creation:{id:'mummy-creator',load:()=>import('./Creator.jsx')},
  renderer:{id:'mummy-sheet',load:()=>import('./Sheet.jsx')},
  importMapping:ownBackups(ID),
  card:{unnamed:'Unnamed mummy',line:s=>'Mummy · '+(s?.identity?.amenti || '—'),rating:['Balance',s=>s?.balance ?? '—']},
  talismans:'Equipment (Owned)', paradox:false,
  pdfNote:'Checked Willpower and Sekhem boxes count as spent. Add the group chart and sketch separately.',
  mapPdfDraft:mapForm,validatePdfAssignments,
};
