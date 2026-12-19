import { attributes, abilities, spheres, traditions, validate } from './schema.js';
export const costs = { attributes:5, abilities:2, backgrounds:1, spheres:7, arete:4, willpower:1, quintessence:1 };
export const pools = {attributes:[7,5,3], abilities:[13,9,5]};
const sum = values => values.reduce((a,b)=>a+b,0);
export function used(sheet, section, names) {
  return sum(names.map(name=>sheet[section][name]-(section==='attributes'?1:0)));
}

// Base allocations remain independent of freebie purchases. Re-evaluate after
// every edit so revisiting an earlier step cannot create free ranks.
export function evaluate(base, extras) {
  const sheet = structuredClone(base);
  const errors = {};
  const fail = (step,reason) => (errors[step] ??= []).push(reason);
  const id = base.identity;
  for (const key of ['name','concept','nature','demeanor','essence','tradition']) {
    if (!id[key].trim()) fail('Identity','Enter '+key+'.');
  }
  if (!Object.hasOwn(traditions,id.tradition)) fail('Identity','Choose a listed Tradition or Orphan.');
  for (const [section,groups] of Object.entries({attributes,abilities})) {
    const totals = Object.values(groups).map(names=>used(base,section,names)).sort((a,b)=>b-a);
    const title = section==='attributes'?'Attributes':'Abilities';
    if (totals.join()!==pools[section].join()) fail(title,'Allocate '+pools[section].join(' / ')+' in any priority order.');
  }
  if (Object.values(base.abilities).some(v=>v>3)) fail('Abilities','Start with at most three dots per Ability.');
  if (sum(base.backgrounds.map(r=>r.value))!==7) fail('Backgrounds','Spend seven Background dots.');
  if (base.backgrounds.some(r=>r.value && !r.name.trim())) fail('Backgrounds','Name each rated Background.');
  const affinity = traditions[id.tradition];
  if (affinity && !base.spheres[affinity]) fail('Spheres','Include your Tradition dot in '+affinity+'.');
  if (sum(Object.values(base.spheres))!==6) fail('Spheres','Allocate five dots plus your Tradition dot.');
  let spent=0;
  for (const [key,amount] of Object.entries(extras)) {
    if (!amount) continue;
    const [section,name] = key.split('.');
    if (!Number.isInteger(amount) || amount<0 || !Object.hasOwn(costs,section)) {
      fail('Freebies','Check your freebie purchases.'); continue;
    }
    spent += amount*costs[section];
    if (['attributes','abilities','spheres'].includes(section)) {
      if (!base[section][name]) fail('Freebies','Remove the extra dots for '+name+' or purchase it first.');
      else sheet[section][name]+=amount;
    } else if (section==='backgrounds') {
      if (!base.backgrounds[name]?.value) fail('Freebies','Buy the Background before raising it.');
      else sheet.backgrounds[name].value+=amount;
    }
  }
  sheet.arete=1+(extras.arete||0);
  sheet.willpower=5+(extras.willpower||0);
  sheet.willBoxes=Array.from({length:10},(_,i)=>i<sheet.willpower?1:0);
  const avatar = sum(sheet.backgrounds.filter(r=>r.name.trim().toLowerCase()==='avatar').map(r=>r.value));
  sheet.quintessence=avatar+4*(extras.quintessence||0);
  if (sheet.quintessence>10) fail('Freebies','Quintessence exceeds the campaign limit of ten.');
  const known=spheres.filter(name=>sheet.spheres[name]>0);
  if (known.some(name=>sheet.spheres[name]>Math.min(3,sheet.arete))) fail('Spheres','No starting Sphere may exceed Arete or three.');
  const missing=known.filter(name=>!sheet.foci[name].trim());
  if (missing.length>sheet.arete-1) fail('Spheres','Choose foci for your Spheres. You may omit one per Arete above one.');
  if (spent!==15) fail('Freebies',spent>15?'Over budget by '+(spent-15)+'.':'Spend the remaining '+(15-spent)+' freebie points.');
  for(const error of [...validate(base).errors,...validate(sheet).errors]) fail('Review',error);
  return {sheet,spent,errors,valid:!Object.keys(errors).length};
}
