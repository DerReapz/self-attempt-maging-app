import test from 'node:test';
import assert from 'node:assert/strict';
import { ID, abilities, allAbilities, amenti, attributes, blank, hekau, validate } from './schema.js';
import { draft, evaluate, freeSpells, worth } from './creation.js';
import { SPELLS, HEKAU_PATHS, VARIETIES, findSpell } from './hekau.js';
import { advance, award, balance, groups, quote } from './experience.js';
import { updateTrack } from './tracks.js';
import { paint } from './paper.js';
import { widgets } from './widgets.js';
import { mapImportedCharacterPayload, mapPdfDraft, prepareEditionSheet } from '../registry.js';
import { buildPDFBytes } from '../../utils/pdfExport.js';
import { importFromPDF } from '../../utils/backup.js';
import { createCharacterBackup, createCharacterRecord, parseCharacterBackup } from '../../utils/storage.js';

const give=(names,dots)=>Object.fromEntries(dots.map((v,i)=>[names[i],v]));
function mummy() {
  const d=draft(), [phys,soc,men]=Object.values(attributes), [tal,ski,kno]=Object.values(allAbilities);
  Object.assign(d.identity,{name:'Ada',concept:'Archivist',nature:'Architect',demeanor:'Director',amenti:'Kher-minu'});
  d.mortal.attributes={...give(phys,[2,2,2]),...give(soc,[2,1,1]),...give(men,[1,1,1])};
  d.mortal.abilities={...give(tal,[3,3,3,2]),...give(ski,[3,3,1]),...give(kno,[3,1])};
  d.mortal.backgrounds={Allies:2,Resources:1};
  d.reborn.attributes={Strength:1,Wits:1};
  d.reborn.abilities={Alertness:2,Occult:2,Poisons:1};
  d.reborn.backgrounds={Memory:1,Tomb:1};
  d.hekau={Amulets:1,Alchemy:1,Celestial:1};
  const paths=Object.keys(d.hekau);
  d.spells=['Spell','Ritual'].flatMap(kind=>SPELLS.filter(s=>paths.includes(s.path) && s.level===1 && s.kind===kind && !VARIETIES.test(s.name)).slice(0,2).map(s=>s.name));
  d.extras.attributes={Stamina:1};
  d.extras.balance=1;
  d.extras.willpower=5;
  d.extras.backgrounds={Tomb:1};
  return d;
}

test('the three layers of creation add up without touching each other',()=>{
  const r=evaluate(mummy()), s=r.sheet;
  assert.deepEqual(r.errors,{});
  assert.deepEqual([r.spent,r.left,r.mortalSpent],[15,0,10]);
  assert.deepEqual([s.attributes.Strength,s.attributes.Stamina,s.attributes.Wits],[4,4,3]);
  assert.deepEqual([s.abilities.Alertness,s.abilities.Poisons],[5,1]);
  assert.deepEqual([s.balance,s.willpower,s.sekhem],[2,10,2]);
  assert.deepEqual(s.backgrounds.map(b=>b.value),[2,1,1,2,0,0]);
  assert.equal(s.sekhemBoxes.filter(Boolean).length,2);
  assert.equal(s.spells.filter(row=>row.Name && row.Level==='1').length,4);
  assert.equal(validate(prepareEditionSheet(ID,s).sheet).valid,true);
});

test('creation rejects what the chart does not allow',()=>{
  for (const [step,edit] of [
    ['Identity',d=>{d.identity.amenti='';}],
    ['Attributes',d=>{d.mortal.attributes.Strength=1;}],
    ['Abilities',d=>{d.mortal.abilities.Alertness=4;d.mortal.abilities.Awareness=2;}],
    ['Backgrounds',d=>{d.mortal.backgrounds={Allies:2,Tomb:1};}],
    ['Rebirth',d=>{d.reborn.attributes={};}],
    ['Rebirth',d=>{d.identity.amenti='Sakhmu';d.reborn.backgrounds={Arcane:2};}],
    ['Hekau',d=>{d.hekau={Alchemy:1,Celestial:1,Effigy:1};}],
    ['Hekau',d=>{d.hekau={Amulets:3};}],
    ['Hekau',d=>{d.spells.pop();}],
    ['Hekau',d=>{d.spells[1]=d.spells[0];}],
    ['Merits',d=>{d.flaws=[{name:'Lifeblood',points:5},{name:'Anachronism',points:5}];}],
    ['Freebies',d=>{d.extras.willpower=6;}],
    ['Freebies',d=>{d.extras.balance=0;d.extras.willpower=5;}],
  ]) {
    const d=mummy();
    edit(d);
    const r=evaluate(d);
    assert.ok(r.errors[step],step+' '+edit);
    assert.equal(r.valid,false);
  }
});

test('five freebies belong to the Second Life, and Flaws pay for more',()=>{
  const d=mummy();
  d.extras={attributes:{},abilities:{},backgrounds:{Tomb:3,Memory:4},hekau:{},balance:2};
  assert.match(evaluate(d).errors.Freebies.join(),/Five of the points/);
  const e=mummy();
  e.flaws=[{name:'Flashbacks',points:2}];
  assert.equal(evaluate(e).left,2);
  e.merits=[{name:'Seductive',points:1},{name:'Noble Bearing',points:1}];
  assert.equal(evaluate(e).valid,true);
  assert.equal(worth('flaws','Lifeblood','Udja-sen'),2);
  assert.equal(worth('flaws','Lifeblood','Mesektet'),5);
});

test('a second level spell needs its dots and two from the level below',()=>{
  const d=mummy(), second=SPELLS.find(s=>s.path==='Amulets' && s.level===2).name;
  d.spells.push(second);
  assert.match(evaluate(d).errors.Hekau.join(),/needs Amulets 2/);
  d.hekau={Amulets:2,Alchemy:1};
  d.spells=[second];
  assert.match(evaluate(d).errors.Hekau.join(),/needs two level 1 spells or rituals of Amulets first/);
  const first=SPELLS.filter(s=>s.path==='Amulets' && s.level===1).slice(0,2).map(s=>VARIETIES.test(s.name)?s.name+': Heart':s.name);
  d.spells.push(...first);
  assert.doesNotMatch(evaluate(d).errors.Hekau?.join()??'',/ first/);
});

test('the Hekau list is complete, and a path short of rituals asks for fewer',()=>{
  const count=(path,kind)=>SPELLS.filter(s=>s.path===path && s.level===1 && s.kind===kind).length;
  for (const path of hekau) for (const kind of ['Spell','Ritual']) {
    const varied=SPELLS.some(s=>s.path===path && s.level===1 && s.kind===kind && VARIETIES.test(s.name));
    assert.equal(freeSpells([path],kind),varied?2:Math.min(2,count(path,kind)),path+' '+kind);
  }
  assert.deepEqual([...HEKAU_PATHS].sort(),[...hekau].sort());
  assert.equal(SPELLS.length,177);
  assert.equal(new Set(SPELLS.map(s=>s.name)).size,177);
  assert.ok(SPELLS.every(s=>s.kind && s.trait && s.difficulty && s.sekhem && s.page>=78 && s.page<=132));
  assert.ok(Object.values(amenti).every(a=>!a.path || hekau.includes(a.path)));
});

test('experience prices, limits and what each purchase changes',()=>{
  let s=award(evaluate(mummy()).sheet,200,'Test');
  const cost=(name,o={learned:true,judged:true})=>quote(s,name,o).cost;
  assert.deepEqual(['Strength','Alertness','Law','Balance','Willpower','Amulets','Alchemy','Effigy','Tomb','Ka'].map(n=>cost(n)),
    [16,10,3,14,10,4,6,7,6,4]);
  s.identity.amenti='Udja-sen';
  assert.equal(cost('Amulets'),5);
  s.identity.amenti='Kher-minu';
  assert.throws(()=>advance(s,'Strength'),/earned in play/);
  assert.throws(()=>advance(s,'Willpower'),/maximum/);
  const up=advance(s,'Balance',{judged:true});
  assert.deepEqual([up.balance,up.sekhem,up.sekhemBoxes[2],balance(up)],[3,3,2,186]);
  const two=advance(s,'Amulets',{learned:true});
  assert.equal(two.hekau.Amulets,2);
  assert.match(quote(two,'Amulets',{learned:true}).errors.join(),/exceed Balance/);
  const spell=groups(s)['Celestial spells and rituals'].find(n=>!VARIETIES.test(n));
  const wise=advance(s,spell,{learned:true});
  assert.deepEqual(wise.spells[4],{Name:spell,Level:'1'});
  assert.equal(wise.spellNotes[4],spell);
  const friend=advance(s,'Ka',{learned:true});
  assert.deepEqual(friend.backgrounds[4],{name:'Ka',value:1});
  assert.equal(validate(friend).valid,true);
});

test('Willpower and Sekhem boxes follow their ratings',()=>{
  let s=updateTrack(blank(),['willBoxes',4],2);
  assert.deepEqual(s.willBoxes,[1,1,1,1,2,0,0,0,0,0]);
  assert.equal(updateTrack(s,['willBoxes',7],2),s);
  s=updateTrack(s,['willpower'],3);
  assert.deepEqual(s.willBoxes.filter(Boolean).length,3);
  s=updateTrack(s,['sekhem'],0);
  assert.equal(s.sekhemBoxes.filter(Boolean).length,0);
  assert.equal(validate(s).valid,true);
});

test('damaged sheets are rejected',()=>{
  for (const edit of [s=>{s.health[0]=4;},s=>{s.balance=0;},s=>s.willBoxes.pop(),s=>{delete s.hekau.Effigy;},
    s=>s.page4.cabal.links.push({}),s=>{s.xpLog=[{date:'',description:'',note:'',change:-1}];}]) {
    const s=blank();
    edit(s);
    assert.equal(validate(s).valid,false,String(edit));
  }
});

const form=data=>mapPdfDraft(ID,{kind:'acroform',fields:Object.entries(data).map(([name,value])=>({name,value}))});
const found=result=>Object.fromEntries(result.assignments.map(a=>[a.path.join('.'),a.value]));
test('the interactive sheet maps onto the character',()=>{
  const result=form({name:'Ada',inhert:'Lamp',amenti:'Mesektet',dot3:'Yes',dot4:'Yes',attrib1:'Grip',
    dot456:'Yes',back1:'Tomb',dot337:'Yes',OT7:'Riding',otdot1:'Yes',otdot2:'Yes',
    fadot1:'Yes',fadot2:'Yes',willdot1:'Yes',willdot2:'Yes',check1:'Yes',check2:'Off',health2:'*',health3:'X',health4:' ',
    combat8:'6',splevel32:'5',EB13:'Library',possessions16:'Van',tomb4:'Dry',description11:'Tall',description12:'Thin',history2:'Later'});
  const v=found(result);
  assert.equal(result.validation.valid ?? !result.validation.issues?.length,true);
  assert.deepEqual([v['identity.inheritance'],v['identity.amenti'],v['attributes.Strength'],v['specialities.Strength'],v['hekau.Celestial']],['Lamp','Mesektet',2,'Grip',1]);
  assert.deepEqual([v['otherTraits.6.name'],v['otherTraits.6.value'],v['backgrounds.0.name'],v['backgrounds.0.value']],['Riding',2,'Tomb',1]);
  assert.deepEqual([v.balance,v.willpower,v['willBoxes.0'],v['willBoxes.1']],[2,2,2,1]);
  assert.deepEqual([v['health.1'],v['health.2']],[3,2]);
  assert.deepEqual([v['weapons.1.Difficulty'],v['spells.31.Level'],v['page3Notes.otherName'],v['page3Notes.vehicles']],['6','5','Library','Van']);
  assert.equal(v['page3Notes.tombDescription'],'Dry');
  assert.equal(v.appearance,'Tall\nThin');
  assert.equal(Object.values(widgets).flat().length,9+36+6+6+15);
});

test('every printed line reads into the trait beside it',()=>{
  const names={attributes:Object.values(attributes).flat(),abilities:Object.values(abilities).flat(),hekau};
  for (const [group,list] of Object.entries(names)) list.forEach((name,i)=>{
    const v=found(form(Object.fromEntries(widgets[group][i].slice(1,4).map(dot=>[dot,'Yes']))));
    assert.equal(v[group+'.'+name],3,name);
  });
});

test('abilities the sheet lacks travel as Other Traits and come back',()=>{
  const s=blank();
  s.otherTraits[0]={name:'riding · Camels',value:2};
  s.otherTraits[1]={name:'Luck',value:1};
  const {sheet}=prepareEditionSheet(ID,s);
  assert.deepEqual([sheet.abilities.Riding,sheet.specialities.Riding,sheet.otherTraits[0].name,sheet.otherTraits[1].name],[2,'Camels','','Luck']);
  assert.deepEqual(prepareEditionSheet(ID,sheet).sheet,sheet);
});

// Record what lands on a page without needing a browser canvas.
function drawn(sheet,page) {
  const text=[], extra=[];
  const context=new Proxy({measureText:v=>({width:v.length*4}),fillText:(v,x,y)=>text.push([v,x,y])},
    {get:(t,k)=>t[k]??(()=>{}),set:()=>true});
  paint({getContext:()=>context},sheet,page,extra);
  return {words:text.map(t=>t[0]),extra};
}
test('the printed sheet holds the extra abilities and ratings above five',()=>{
  const s=blank();
  s.abilities.Riding=2;
  s.otherTraits[0]={name:'Luck',value:1};
  s.attributes.Strength=7;
  const {words}=drawn(s,0);
  assert.ok(['Luck','Riding','7'].every(w=>words.includes(w)),words.join());
  s.otherTraits.forEach((row,i)=>{row.name='Trait '+i;});
  assert.deepEqual(drawn(s,1).extra,[['Other trait','Riding 2']]);
  s.spells.push({Name:'Thirty-third',Level:'1'});
  assert.equal(drawn(s,1).extra.length,2);
});

test('JSON and PDF backups return the same character',async()=>{
  const sheet=award(evaluate(mummy()).sheet,4,'Test award');
  sheet.gearCarried.push('2 × Scroll');
  sheet.page4.cabal={members:[{id:'a',name:'Ada',x:10,y:10}],links:[]};
  sheet.health[0]=3;
  const record=createCharacterRecord(sheet,{editionId:ID,schemaVersion:1});
  const json=parseCharacterBackup(createCharacterBackup({[record.id]:record}));
  const pdf=await importFromPDF(new Blob([buildPDFBytes(record)]));
  for (const [type,source] of [['app-json-backup-record',json[record.id]],['mage-data-pdf-payload',pdf]]) {
    assert.deepEqual(mapImportedCharacterPayload(ID,type,source).character,record);
    assert.equal(mapImportedCharacterPayload(ID,type,{...source,schemaVersion:2}).ok,false);
  }
  assert.equal(Object.values(abilities).flat().length,36);
});

test('what the database adds for a reward is a valid sheet and spendable XP',()=>{
  const s=evaluate(mummy()).sheet;
  s.xpLog=[{change:20,description:'DM award',note:'Tomb found',date:'2026-12-24T16:00:00+00:00',rewardId:'r'}];
  s.equipmentOwned[0]='2 × Lamp';
  s.equipmentOwned.push('Wand (Talisman, Level 3)');
  s.inventoryRevision='r';
  assert.equal(validate(prepareEditionSheet(ID,s).sheet).valid,true);
  assert.equal(balance(advance(s,'Law',{learned:true})),17);
});
