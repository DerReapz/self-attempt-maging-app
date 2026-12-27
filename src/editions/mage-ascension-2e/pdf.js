import { blank, range, tables } from './schema.js';
import { widgets } from './widgets.js';
import { formMapping, marked, run as names } from '../formMapping.js';

const template=blank();
// Virtual import fields become undated journal entries during normalization.
Object.assign(template.page4,{pdfSeekings:"",pdfQuiets:""});
const {bind,mapForm,validatePdfAssignments}=formMapping(template,range,{
  // A checked box counts as spent, an empty one within the rating as available.
  will(values,key,get) {
    const rating=names('willdot',1,10).filter(n=>marked(get(n))).length;
    return marked(values[0])?'2':Number(key.split('.')[1])<rating?'1':'0';
  },
  damage:([value])=>({'/':'1','\\':'1','X':'2','×':'2','//':'2'})[value.toUpperCase()]??value,
  tradition:([value])=>value==='Cult of Ecstacy'?'Cult of Ecstasy':value,
});
export { mapForm, validatePdfAssignments };
for (const k of Object.keys(template.identity)) bind(['identity',k],[k],k==='tradition'?k:'text');
for(const [group,rows] of Object.entries(widgets)) {
  rows.forEach(([field,...dots],i)=>{
    if (Array.isArray(template[group])) {
      bind([group,String(i),'name'],[field]);
      bind([group,String(i),'value'],dots,'dots');
    } else {
      const name=Object.keys(template[group])[i];
      bind([group==='spheres'?'foci':'specialities',name],[field]);
      bind([group,name],dots,'dots');
    }
  });
}
bind(['arete'],names('bpdot',1,10),'dots');
bind(['willpower'],names('willdot',1,10),'dots');
for(let i=0;i<10;i++) bind(['willBoxes',String(i)],['check'+(i+1)+'b'],'will');
bind(['quintessence'],names('qpcheck',1,10),'dots');
bind(['paradox'],names('qpcheck',11,10).reverse(),'dots');
[1,3,4,5,6,7,8].forEach((n,i)=>bind(['health',String(i)],['health'+n],'damage'));
bind(['experience'],['exp']);
for(const [k,[size,cols]] of Object.entries(tables)) {
  for(let i=0;i<size;i++) cols.forEach((col,j)=>{
    const field=['merits','flaws'].includes(k)
      ? (j===0?k+(i+1):['','MFType','MFCost'][j]+(i+1+(k==='flaws'?7:0)))
      : (k==='weapons'?'combat':'talisman')+(j*size+i+1);
    bind([k,String(i),col],[field]);
  });
}
bind(['armor'],['armor']);
for(const [key,prefix,start,n] of [['effects','magick',1,15],['rotes','magick',16,15],
  ['gearCarried','possessions',1,6],['equipmentOwned','possessions',11,6]]) {
  names(prefix,start,n).forEach((field,i)=>bind([key,String(i)],[field]));
}
Object.keys(template.page3Notes).slice(0,10).forEach((k,i)=>bind(['page3Notes',k],names('EB',1+i*4,4)));
for(const [key,prefix,start,n] of [['foci','possessions',7,4],['style','possessions',17,4],
  ['chantryLocation','chantry',1,4],['chantryDescription','chantry',5,4]]) {
  bind(['page3Notes',key],names(prefix,start,n));
}
for(const [key,start,n] of [['awakeningStory',1,8],['goals',9,5],['pdfSeekings',14,4],['pdfQuiets',18,4]]) {
  bind(['page4',key],names('history',start,n));
}
for(const [i,key] of ['trueAge','apparentAge','dob','awakening','hair','eyes','race','nationality','height','weight','sex'].entries()) {
  bind(Object.hasOwn(template,key)?[key]:['page4',key],['description'+(i+1)]);
}
bind(['appearance'],names('description',12,7));
bind(['page4','avatarDescription'],names('description',19,4));
