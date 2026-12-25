// Turns the fields of a publisher's fillable sheet into values for our own sheet.
import { mapPdfEvidence, pdfKey } from './pdfEvidence.js';

export const run=(prefix,start,n)=>Array.from({length:n},(_,i)=>prefix+(start+i));
export const marked=v=>/^(yes|on|true|1|x)$/i.test(v);
const string=v=>Array.isArray(v)&&v.length===1?String(v[0]).trim():String(v??'').trim();

// A mode for a row of boxes under a rating. A checked box counts as spent, an empty one
// within the rating as available.
export const spent=rating=>(values,key,get)=>{
  const n=run(rating,1,10).filter(name=>marked(get(name))).length;
  return marked(values[0])?'2':Number(key.split('.')[1])<n?'1':'0';
};
export const damage=([value])=>({'/':'1','\\':'1',X:'2','×':'2','*':'3'})[value.toUpperCase()]??value;

// `modes` adds readings besides text and dots. Each gets the values of its fields, the
// key it fills and a way to look up another field.
export function formMapping(template,range,modes={}) {
  const targets=new Map(), labels=new Map(), columns=[];
  const read={
    text:values=>values.join('\n').trim(),
    dots:values=>String(values.filter(marked).length),
    ...modes,
  };
  function bind(path,fields,mode='text') {
    const key=path.join('.');
    const target={path,type:typeof path.reduce((v,k)=>v[k],template)};
    targets.set(key,target);
    labels.set(pdfKey(key),target);
    columns.push({key,fields,mode});
  }
  function mapForm(source) {
    if(source.kind!=='acroform') return mapPdfEvidence(source,labels);
    const byName=new Map(), consumed=new Set(), fields=[];
    for(const field of source.fields) {
      const key=pdfKey(field.name);
      byName.set(key,byName.has(key)?null:field);
    }
    const get=k=>byName.get(pdfKey(k));
    for(const {key,fields:ids,mode} of columns) {
      const group=ids.map(get);
      if (!group.some(Boolean)) continue;
      group.filter(Boolean).forEach(f=>consumed.add(f));
      const value=read[mode](group.map(f=>string(f?.value)),key,name=>string(get(name)?.value));
      fields.push({name:key,value,pageNumber:group.find(Boolean).pageNumber});
    }
    const extra=source.fields.filter(f=>!consumed.has(f));
    const result=mapPdfEvidence({...source,fields:[...fields,...extra]},labels);
    // Keep the actual page attached to combined entries instead of indexing the
    // original widgets with the shorter logical row index.
    result.candidates.forEach((c,i)=>{ c.pageNumber=(fields[i]||extra[i-fields.length]).pageNumber; delete c.fieldIndex; });
    return result;
  }
  function validatePdfAssignments(assignments) {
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
  return {bind,mapForm,validatePdfAssignments};
}
