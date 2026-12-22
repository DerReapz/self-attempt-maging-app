import { injury, turn } from './combat.js';
import { award, advance } from './experience.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, ID, validate, attributes, abilities } from './schema.js';
import { evaluate } from './creation.js';
import { mapPdfDraft, mapImportedCharacterPayload } from '../registry.js';
import { createFromPdf } from '../pdfReview.js';
import { buildPDFBytes } from '../../utils/pdfExport.js';
import { importFromPDF } from '../../utils/backup.js';
import { createCharacterRecord, createCharacterBackup, parseCharacterBackup } from '../../utils/storage.js';

function mage() {
  const s=blank();
  Object.assign(s.identity,{name:'Ada',concept:'Archivist',nature:'Architect',demeanor:'Director',
    essence:'Dynamic',tradition:'Order of Hermes'});
  Object.values(attributes).flat().forEach((name,i)=>s.attributes[name]=[4,3,3,3,3,2,2,2,2][i]);
  Object.values(abilities).forEach((names,i)=>{
    [ [3,3,3,3,1],[2,3,3,1],[3,2] ][i].forEach((v,j)=>s.abilities[names[j]]=v);
  });
  s.backgrounds[0]={name:'Avatar',value:3};
  s.backgrounds[1]={name:'Allies',value:4};
  Object.assign(s.spheres,{Forces:3,Prime:2,Life:1});
  s.foci.Forces='Wand';
  return s;
}
const extras={arete:2,willpower:2,'attributes.Strength':1};

test('2E uses the chart pools, Avatar and freebie costs without changing the base',()=>{
  const base=mage();
  const {sheet,valid,spent}=evaluate(base,extras);
  assert.ok(valid);
  assert.equal(spent,15);
  assert.equal(Object.keys(sheet.abilities).length,33);
  assert.deepEqual([base.attributes.Strength,sheet.attributes.Strength,sheet.quintessence,sheet.arete,sheet.willpower],[4,5,3,3,7]);
  assert.equal(sheet.willBoxes.filter(Boolean).length,7);
  assert.equal(evaluate(base,{...extras,willpower:1,quintessence:1}).sheet.quintessence,7);
});

test('2E rejects invalid allocations, missing focus, specialty, excess and unbought ranks',()=>{
  for(const [step,edit] of [
    ['Attributes',s=>s.attributes.Strength--],['Abilities',s=>s.abilities.Alertness++],
    ['Backgrounds',s=>s.backgrounds[0].value--],['Spheres',s=>s.identity.tradition='Akashic Brotherhood'],
    ['Spheres',s=>s.foci.Forces=''],['Spheres',(s,e)=>e.arete--],
    ['Freebies',(s,e)=>e.willpower++],['Freebies',(s,e)=>{delete e.willpower;e['abilities.Science']=1;}],
  ]){
    const s=mage(), e={...extras};
    edit(s,e);
    assert.ok(evaluate(s,e).errors[step],step);
  }
});
test('2E rejects damaged tracks and malformed history',()=>{
  for(const edit of [s=>s.health[0]=3,s=>s.willBoxes.pop(),s=>s.quintessence=11,
    s=>s.page4.seekings.push(null),s=>s.page4.cabal.links.push({})]){
    const s=blank();edit(s);assert.equal(validate(s).valid,false);
  }
});

test('2E form imports column values, boxes and journal text on all four pages',t=>{
  const data={dot1:'Yes',dot2:'Yes',name:'Ada',check1b:'Yes',qpcheck20:'Yes',health1:'/',
    combat8:'6',possessions11:'Bag',history14:'First',history16:'Last',history18:'Quiet'};
  const draft=mapPdfDraft(ID,{kind:'acroform',fields:Object.entries(data).map(([name,value])=>({name,value}))});
  const store=new Map();
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}});
  t.after(()=>{if(original) Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage;});
  const id=createFromPdf(draft,new Map(),true);
  const s=JSON.parse(store.get('mage_chars'))[id].sheet;
  assert.deepEqual([s.attributes.Strength,s.willBoxes[0],s.paradox,s.health[0]],[2,2,1,1]);
  assert.equal(s.weapons[0].Difficulty,'6');
  assert.equal(s.equipmentOwned[0],'Bag');
  assert.equal(s.page4.seekings[0].text,'First\n\nLast');
  assert.equal(s.page4.quiets[0].text,'Quiet');
});

test('2E backup round trip includes the four pages, profile and character ID',async()=>{
  const {sheet}=evaluate(mage(),extras);
  sheet.gearCarried[0]='2 × Scroll';
  sheet.page4.seekings.push({id:'a',date:'1995-01-01',text:'Awake'});
  sheet.weapons[0].Weapon='Staff';
  const record=createCharacterRecord(advance(award(injury(turn(sheet),2,'Aggravated'),4,'Test award'),'Do',{trained:true}),{editionId:ID,schemaVersion:1});
  const json=parseCharacterBackup(createCharacterBackup({[record.id]:record}));
  const pdf=await importFromPDF(new Blob([buildPDFBytes(record)]));
  for(const [type,source] of [['app-json-backup-record',json[record.id]],['mage-data-pdf-payload',pdf]]){
    assert.deepEqual(mapImportedCharacterPayload(ID,type,source).character,record);
    assert.equal(mapImportedCharacterPayload(ID,type,{...source,schemaVersion:2}).ok,false);
  }
});

test('creation enforces Do caps, weighted Backgrounds and Prime after revisiting steps',()=>{
  const s=mage();
  s.abilities.Do=3;
  s.abilities.Firearms=0;
  assert.ok(evaluate(s,extras).errors.Abilities);
  const base=mage();
  assert.ok(evaluate(base,{...extras,willpower:0,'abilities.Do':1}).errors.Freebies);
  base.backgrounds[1]={name:'Talisman',value:2};
  const purchase={...extras,willpower:0,'backgrounds.1':1};
  const r=evaluate(base,purchase);
  assert.equal(r.valid,true);
  assert.equal(r.spent,15);
  assert.equal(r.sheet.backgrounds[1].value,3);
  base.backgrounds[1].name='Allies';
  assert.ok(evaluate(base,purchase).errors.Backgrounds);
  const q=mage();
  const buys={...extras,willpower:1,quintessence:1};
  assert.equal(evaluate(q,buys).valid,true);
  q.spheres.Prime=0;
  q.spheres.Mind=2;
  assert.ok(evaluate(q,buys).errors.Freebies);
  assert.equal(evaluate(q,extras).valid,true);
});
