import { abilities, attributes, blank, choices, giftLines, health, range, renown, riteLines, tables, tracks } from './schema.js';
import { findGift, findRite } from './gifts.js';
import { damage, formMapping, marked, run, spent } from '../formMapping.js';

// The lists of the interactive sheet also hold headings, which are not values.
const heading=v=>/^-|^\d(st|nd|rd|th) Level$/i.test(v);
const listed=find=>([value])=>heading(value)?'':find(value)?.name??value;
const template=blank();
const {bind,mapForm,validatePdfAssignments}=formMapping(template,range,{
  ...Object.fromEntries(tracks.map(key=>[key,spent({rage:'ragedot',gnosis:'gnosisdot',willpower:'willdot'}[key])])),
  damage, gift:listed(findGift), rite:listed(findRite),
  rank:([value])=>/^[1-5]/.exec(value)?.[0]??value,
  tribe:([value])=>choices.tribe.find(name=>name.replace(/ /g,'').toLowerCase()===value.replace(/ /g,'').toLowerCase())??value,
  background:([value])=>value==='Past Lives'?'Past Life':value,
  // Crossed or not, a box of Renown is one point.
  count:values=>String(values.filter(marked).length),
});
export { mapForm, validatePdfAssignments };

for (const key of ['name','player','chronicle','breed','auspice','concept']) bind(['identity',key],[key]);
bind(['identity','tribe'],['tribe'],'tribe');
bind(['identity','packName'],['packname']);
bind(['identity','packTotem'],['pack totem']);
Object.values(attributes).flat().forEach((name,i)=>{
  bind(['specialities',name],['attrib'+(i+1)]);
  bind(['attributes',name],run('dot',1+8*i,5),'dots');
});
Object.values(abilities).flat().forEach((name,i)=>{
  bind(['specialities',name],['abilities'+(i+1)]);
  bind(['abilities',name],run('dot',73+8*i,5),'dots');
});
template.backgrounds.forEach((_,i)=>{
  bind(['backgrounds',String(i),'name'],['back'+(i+1)],'background');
  bind(['backgrounds',String(i),'value'],run('dot',313+8*i,5),'dots');
});
[369,377,385,393,401,424,432,440,448,456,464,473,481,489].forEach((first,i)=>{
  bind(['otherTraits',String(i),'name'],['othertraits'+(i+1)]);
  // The sheet has no dot466.
  bind(['otherTraits',String(i),'value'],first===464?['dot464','dot465',...run('dot',467,3)]:run('dot',first,5),'dots');
});
for (let i=0;i<giftLines;i++) bind(['gifts',String(i)],['gifts'+(i+1)],'gift');
for (let i=0;i<riteLines;i++) bind(['rites',String(i)],['rites'+(i+1)],'rite');
renown.forEach((name,i)=>{
  bind(['renown',name],run('renowndot',1+10*i,10),'dots');
  bind(['temporary',name],run('check',1+10*i,10),'count');
});
tracks.forEach((key,i)=>{
  bind([key],run({rage:'ragedot',gnosis:'gnosisdot',willpower:'willdot'}[key],1,10),'dots');
  for (let n=0;n<10;n++) bind([key+'Boxes',String(n)],[i===2 && !n?'check51a':'check'+(31+10*i+n)],key);
});
health.forEach((_,i)=>bind(['health',String(i)],['health'+(i+1)],'damage'));
bind(['rank'],['rank'],'rank');
bind(['experience'],['experience']);
for (let i=0;i<tables.fetishes[0];i++) tables.fetishes[1].forEach((col,j)=>bind(['fetishes',String(i),col],['fetish'+(4*i+j+1)]));
bind(['battleScars'],run('BS',1,5));
bind(['deformity'],run('MD',1,3));
const [weapons,columns]=tables.weapons;
for (let i=0;i<weapons;i++) columns.forEach((col,j)=>bind(['weapons',String(i),col],['combat'+(j*weapons+i+1)]));
bind(['armor'],['armor']);
