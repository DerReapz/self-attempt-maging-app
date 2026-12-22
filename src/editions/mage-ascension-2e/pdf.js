import { blank, range, tables } from './schema.js';
import { widgets } from './widgets.js';
import { mapPdfEvidence, pdfKey } from '../pdfEvidence.js';

const template=blank();
// Virtual import fields become undated journal entries during normalization.
Object.assign(template.page4,{pdfSeekings:"",pdfQuiets:""});
const targets=new Map(), labels=new Map(), columns=[];
const names=(prefix,start,n)=>Array.from({length:n},(_,i)=>prefix+(start+i));
function bind(path, fields, mode='text') {
  const key=path.join('.');
  const target={path,type:typeof path.reduce((v,k)=>v[k],template)};
  targets.set(key,target);
  labels.set(pdfKey(key),target);
  columns.push({key,fields,mode});
}
for (const k of Object.keys(template.identity)) bind(['identity',k],[k]);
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
const marked=v=>/^(yes|on|true|1|x)$/i.test(v);
const string=v=>Array.isArray(v)&&v.length===1?String(v[0]).trim():String(v??'').trim();
export function mapForm(source) {
  if(source.kind!=='acroform') return mapPdfEvidence(source,labels);
  const byName=new Map(), consumed=new Set(), fields=[];
  for(const field of source.fields) {
    const key=pdfKey(field.name);
    byName.set(key,byName.has(key)?null:field);
  }
  const get=k=>byName.get(pdfKey(k));
  const will=names('willdot',1,10).filter(n=>marked(get(n)?.value)).length;
  for(const {key,fields:ids,mode} of columns) {
    const group=ids.map(get);
    if (!group.some(Boolean)) continue;
    group.filter(Boolean).forEach(f=>consumed.add(f));
    const values=group.map(f=>string(f?.value));
    let value=values.join('\n').trim();
    if(mode==='dots') value=String(values.filter(marked).length);
    if(mode==='will') value=marked(value)?'2':Number(key.split('.')[1])<will?'1':'0';
    if(mode==='damage') value=({'/':'1','\\':'1','X':'2','×':'2','//':'2'})[value.toUpperCase()]??value;
    if(key==='identity.tradition' && value==='Cult of Ecstacy') value='Cult of Ecstasy';
    fields.push({name:key,value,pageNumber:group.find(Boolean).pageNumber});
  }
  const extra=source.fields.filter(f=>!consumed.has(f));
  const result=mapPdfEvidence({...source,fields:[...fields,...extra]},labels);
  // Keep the actual page attached to combined entries instead of indexing the
  // original 705 widgets with the shorter logical row index.
  result.candidates.forEach((c,i)=>{ c.pageNumber=(fields[i]||extra[i-fields.length]).pageNumber; delete c.fieldIndex; });
  return result;
}
export function validatePdfAssignments(assignments) {
  const seen=new Set(), errors=[];
  if (!assignments.length) errors.push({code:'no-mapped-values'});
  for(const {path,value} of assignments) {
    const key=path.join('.'), target=targets.get(key);
    if (!target || target.path.length!==path.length || path.some((v,i)=>v!==target.path[i]) || seen.has(key)) {
      errors.push({code:'unknown-or-duplicate',path}); continue;
    }
    seen.add(key);
    if (typeof value!==target.type) errors.push({code:'wrong-type',path});
    else if(target.type==='number') {
      const [min,max]=range(path);
      if(!Number.isInteger(value)||value<min||value>max) errors.push({code:'range',path,min,max});
    }
  }
  return {valid:!errors.length, errors};
}
