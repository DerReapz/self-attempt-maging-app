import { ID, abilities, attributes, auspices, blank, breeds, forms, tribes, validate } from './schema.js';
import { costs, points, pools } from './creation.js';
import { mapForm, validatePdfAssignments } from './pdf.js';
import { resolveSchemaVersion } from '../../utils/schemaVersion.js';

function backup(record) {
  if (record?.editionId!==ID || !record.sheet) return {ok:false,code:'invalid-werewolf'};
  return {ok:true,character:{...record,schemaVersion:resolveSchemaVersion(record.schemaVersion)}};
}
export const werewolf={
  id:ID, name:'Werewolf: The Apocalypse', publishedEdition:'2nd Edition', status:'standard',
  description:'2nd Edition rules for the Garou · Interactive sheet, Gifts, rites and Renown, and guided creation.',
  schema:{currentVersion:1,defaultSheet:blank,normalizeSheet:raw=>structuredClone(raw),validateSheet:validate,migrations:{}},
  rules:{attributes,abilities,breeds,auspices,tribes,forms,pools,points,costs},
  creation:{id:'werewolf-creator',load:()=>import('./Creator.jsx')},
  renderer:{id:'werewolf-sheet',load:()=>import('./Sheet.jsx')},
  importMapping:{'app-json-backup-record':backup,'mage-data-pdf-payload':backup},
  mapPdfDraft:mapForm,validatePdfAssignments,
};
