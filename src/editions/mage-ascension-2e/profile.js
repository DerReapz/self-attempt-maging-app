import { ID, blank, validate, attributes, abilities, spheres, traditions } from './schema.js';
import { costs, pools } from './creation.js';
import { mapForm, validatePdfAssignments } from './pdf.js';
import { resolveSchemaVersion } from '../../utils/schemaVersion.js';

function normalizeSheet(raw) {
  const sheet=structuredClone(raw);
  for (const [field,key] of [['pdfSeekings','seekings'],['pdfQuiets','quiets']]) {
    if (sheet?.page4?.[field] && Array.isArray(sheet.page4[key])) {
      sheet.page4[key].push({ id:'original-'+key,date:'',text:sheet.page4[field] });
      delete sheet.page4[field];
    }
  }
  return sheet;
}
function backup(record) {
  if(record?.editionId!==ID || !record.sheet) return {ok:false,code:'invalid-second-edition'};
  return {ok:true,character:{...record,schemaVersion:resolveSchemaVersion(record.schemaVersion)}};
}
export const secondEdition = {
  id:ID, name:'Mage: The Ascension — 2nd Edition',publishedEdition:'2nd Edition',status:'standard',
  description:'Primary campaign rules · Four-page character sheet, Tradition Spheres and guided creation.',
  schema:{currentVersion:1,defaultSheet:blank,normalizeSheet,validateSheet:validate,migrations:{}},
  rules:{attributes,abilities,spheres,traditions,pools,costs},
  creation:{id:'second-creator',load:()=>import('./Creator.jsx')},
  renderer:{id:'second-sheet',load:()=>import('./Sheet.jsx')},
  importMapping:{'app-json-backup-record':backup,'mage-data-pdf-payload':backup},
  mapPdfDraft:mapForm,validatePdfAssignments,
};
