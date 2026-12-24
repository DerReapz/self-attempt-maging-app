import { abilities, attributes, blank, hekau, health, range, tables } from './schema.js';
import { widgets } from './widgets.js';
import { formMapping, marked, run } from '../formMapping.js';

const template=blank();
const spent=(rating)=>(values,key,get)=>{
  const n=run(rating,1,10).filter(name=>marked(get(name))).length;
  return marked(values[0])?'2':Number(key.split('.')[1])<n?'1':'0';
};
const {bind,mapForm,validatePdfAssignments}=formMapping(template,range,{
  // A checked box counts as spent, an empty one within the rating as available.
  will:spent('willdot'), sekhem:spent('secdot'),
  damage:([value])=>({'/':'1','\\':'1',X:'2','×':'2','*':'3'})[value.toUpperCase()]??value,
});
export { mapForm, validatePdfAssignments };

for (const key of Object.keys(template.identity)) bind(['identity',key],[key==='inheritance'?'inhert':key]);
const names={attributes:Object.values(attributes).flat(),abilities:Object.values(abilities).flat(),hekau};
for (const [group,rows] of Object.entries(widgets)) rows.forEach(([field,...dots],i)=>{
  if (Array.isArray(template[group])) {
    bind([group,String(i),'name'],[field]);
    bind([group,String(i),'value'],dots,'dots');
  } else {
    const name=names[group][i];
    if (field) bind(['specialities',name],[field]);
    bind([group,name],dots,'dots');
  }
});
bind(['balance'],run('fadot',1,10),'dots');
bind(['willpower'],run('willdot',1,10),'dots');
bind(['sekhem'],run('secdot',1,10),'dots');
for (let i=0;i<10;i++) {
  bind(['willBoxes',String(i)],['check'+(i+1)],'will');
  bind(['sekhemBoxes',String(i)],['check'+(i+11)],'sekhem');
}
health.forEach((_,i)=>bind(['health',String(i)],['health'+(i+1)],'damage'));
bind(['experience'],['experience']);
for (let i=0;i<6;i++) bind(['spellNotes',String(i)],['SR'+(i+1)]);
for (let i=0;i<tables.merits[0];i++) {
  bind(['merits',String(i),'Merit'],['merits'+(i+1)]);
  bind(['flaws',String(i),'Flaw'],['flaws'+(i+1)]);
  for (const [kind,at,points] of [['merits',1,'Cost'],['flaws',8,'Bonus']]) {
    bind([kind,String(i),'Type'],['MFType'+(i+at)]);
    bind([kind,String(i),points],['MFCost'+(i+at)]);
  }
}
for (let i=0;i<tables.spells[0];i++) {
  bind(['spells',String(i),'Name'],['spells'+(i+1)]);
  bind(['spells',String(i),'Level'],['splevel'+(i+1)]);
}
const [weapons,columns]=tables.weapons;
for (let i=0;i<weapons;i++) columns.forEach((col,j)=>bind(['weapons',String(i),col],['combat'+(j*weapons+i+1)]));
['class','rating','penalty'].forEach((key,i)=>bind(['armor',key],['armor'+(i+1)]));
bind(['armor','description'],run('armor',4,3));
for (const [key,first,n] of [['allies',1,4],['contacts',5,4],['fame',9,4],['otherName',13,1],['other',14,4],
  ['influence',18,4],['resources',22,4],['status',26,4],['otherName2',30,1],['other2',31,4]]) {
  bind(['page3Notes',key],run('EB',first,n));
}
for (let i=0;i<5;i++) {
  bind(['gearCarried',String(i)],['possessions'+(i+1)]);
  bind(['equipmentOwned',String(i)],['possessions'+(i+11)]);
}
bind(['page3Notes','vessels'],run('possessions',6,5));
bind(['page3Notes','vehicles'],run('possessions',16,5));
bind(['page3Notes','tombLocation'],run('tomb',1,3));
bind(['page3Notes','tombDescription'],run('tomb',4,3));
bind(['page4','history'],run('history',1,18));
['trueAge','apparentAge','dob','hair','eyes','race','nationality','height','weight','sex'].forEach((key,i)=>
  bind(Object.hasOwn(template,key)?[key]:['page4',key],['description'+(i+1)]));
bind(['appearance'],run('description',11,10));
