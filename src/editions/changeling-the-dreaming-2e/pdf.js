import { abilities, attributes, blank, identity, identityNames, page2, range, realms, tracks } from './schema.js';
import { formMapping } from '../formMapping.js';

// The publisher has no fillable sheet for this edition. Fields of a home-made one are
// recognised when they carry the names printed on the sheet.
const template=blank();
const {bind,mapForm,validatePdfAssignments}=formMapping(template,range);
export { mapForm, validatePdfAssignments };

for (const key of identity) bind(['identity',key],[identityNames[key]??key]);
for (const [section,groups] of [['attributes',attributes],['abilities',abilities]]) {
  for (const name of Object.values(groups).flat()) bind([section,name],[name]);
}
for (const name of realms) bind(['realms',name],[name]);
for (const key of [...tracks,'banality']) bind([key],[key]);
bind(['threshold'],['Ravaging/Musing Threshold']);
bind(['birthrights'],['Birthrights/Frailties']);
bind(['experience'],['Experience']);
bind(['trueAge'],['Mortal Age']);
const printed={mortalName:'Mortal Name',faerieName:'Faerie Name',profession:'Mortal Profession (if any)',
  companions:'Chimera/Companions/Treasures',quirks:'Quirks',goals:'Motivations & Goals',oathcircle:'Oathcircle',notes:'Other Notes'};
for (const key of page2) if (printed[key]) bind(['page2',key],[printed[key]]);
