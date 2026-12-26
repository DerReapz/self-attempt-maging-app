import test from 'node:test';
import assert from 'node:assert/strict';
import { ID, abilities, attributes, backgrounds, blank, kiths, legacies, page2, realms, validate } from './schema.js';
import { draft, evaluate } from './creation.js';
import { arts, cantrips, findArt, realmLevels } from './arts.js';
import { flaws, merits, prices } from './traits.js';
import { advance, award, balance, groups, quote } from './experience.js';
import { updateTrack } from './tracks.js';
import { paint } from './paper.js';
import { mapImportedCharacterPayload, mapPdfDraft, prepareEditionSheet } from '../registry.js';
import { buildPDFBytes } from '../../utils/pdfExport.js';
import { importFromPDF } from '../../utils/backup.js';
import { createCharacterBackup, createCharacterRecord, parseCharacterBackup } from '../../utils/storage.js';

const give=(names,dots)=>Object.fromEntries(dots.map((v,i)=>[names[i],v]));
function kithain() {
  const d=draft(), [phys,soc,men]=Object.values(attributes), [tal,ski,kno]=Object.values(abilities);
  Object.assign(d.identity,{name:'Maren',court:'Seelie',seelieLegacy:'Troubadour',unseelieLegacy:'Riddler',seeming:'Wilder',kith:'Satyr'});
  d.threshold='Create Hope';
  d.own.attributes={...give(soc,[3,2,2]),...give(phys,[1,2,2]),...give(men,[1,1,1])};
  d.own.abilities={...give(tal,[3,3,3,3,1]),...give(ski,[3,3,3]),...give(kno,[2,2,1])};
  d.own.backgrounds={Dreamers:3,Resources:2};
  d.own.arts={Chicanery:2,Wayfare:1};
  d.own.realms={Actor:3,Fae:2};
  d.merits=[{name:'Iron Will',points:3}];
  d.flaws=[{name:'Curiosity',points:2},{name:'Echoes',points:3}];
  Object.assign(d.extras,{arts:{Primal:1},glamour:3,willpower:0,realms:{Scene:1}});
  return d;
}

test('creation follows the chart, then freebies, Merits, Flaws and the kith',()=>{
  const r=evaluate(kithain()), s=r.sheet;
  assert.deepEqual(r.errors,{});
  assert.deepEqual([r.gained,r.spent,r.left,r.warnings],[5,20,0,[]]);
  assert.deepEqual([s.glamour,s.willpower,s.banality,s.temporaryBanality],[7,2,3,0]);
  assert.deepEqual([s.attributes.Charisma,s.attributes.Stamina],[4,4]);
  assert.deepEqual(s.arts.filter(a=>a.name).map(a=>a.name+a.value),['Chicanery2','Primal1','Wayfare1']);
  assert.deepEqual([s.realms.Actor,s.realms.Scene,s.realms.Time],[3,1,0]);
  assert.deepEqual(s.otherTraits.filter(Boolean),['Iron Will (Merit 3)','Curiosity (Flaw 2)','Echoes (Flaw 3)']);
  assert.equal(s.birthrights,"Gift of Pan, Physical Prowess / Passion's Curse (p. 98)");
  assert.deepEqual([s.arts.length,s.otherTraits.length,s.glamourBoxes.filter(Boolean).length],[5,8,7]);
  assert.equal(validate(prepareEditionSheet(ID,s).sheet).valid,true);
});

test('creation rejects what the book does not allow',()=>{
  for (const [step,edit] of [
    ['Identity',d=>{d.identity.kith='';}],
    ['Identity',d=>{d.identity.unseelieLegacy='Troubadour';}],
    ['Identity',d=>{d.identity.kith='Sidhe';}],
    ['Attributes',d=>{d.own.attributes.Wits=2;}],
    ['Abilities',d=>{d.own.abilities.Alertness=4;d.own.abilities.Empathy=0;}],
    ['Backgrounds',d=>{d.own.backgrounds.Title=1;}],
    ['Arts & Realms',d=>{d.own.arts.Wayfare=0;}],
    ['Arts & Realms',d=>{d.own.realms.Time=1;}],
    ['Merits',d=>{d.merits[0].points=2;}],
    ['Merits',d=>{d.flaws[1].points=6;}],
    ['Merits',d=>{d.flaws.push({name:'Curiosity',points:2});}],
    ['Merits',d=>{d.flaws.push({name:' ',points:1});}],
    ['Merits',d=>{d.merits.push({name:'Concentration',points:1});d.flaws.push({name:'Absent-Minded',points:3});}],
    ['Merits',d=>{d.merits.push({name:'Winged',points:4});d.flaws.push({name:'Winged',points:2});}],
    ['Merits',d=>{d.merits.push({name:'Surreal Beauty',points:1});}],
    ['Merits',d=>{d.identity.kith='Sluagh';d.flaws.push({name:'Speech Impediment',points:1});}],
    ['Merits',d=>{d.identity.kith='Troll';d.flaws.push({name:'Short',points:1});}],
    ['Freebies',d=>{d.extras.glamour=2;}],
    ['Freebies',d=>{d.extras.willpower=1;}],
    ['Freebies',d=>{d.own.arts={Primal:3};d.extras.arts={Primal:3};}],
  ]) {
    const d=kithain();
    edit(d);
    const r=evaluate(d);
    assert.ok(r.errors[step],step+' '+edit);
    assert.equal(r.valid,false);
  }
});

test('a kith can pass five, and only what the book names changes at the start',()=>{
  const d=kithain();
  Object.assign(d.identity,{kith:'Sidhe',house:'Liam'});
  d.own.attributes={...d.own.attributes,Charisma:2,Manipulation:1,Appearance:4};
  d.merits=[{name:'Surreal Beauty',points:1},{name:'Reputation',points:2}];
  const noble=evaluate(d);
  assert.deepEqual([noble.errors,noble.sheet.attributes.Appearance,noble.sheet.banality],[{},7,4]);
  for (const [seeming,strength,bruised] of [['Childling',2,0],['Wilder',3,1],['Grump',4,2]]) {
    const troll=kithain();
    Object.assign(troll.identity,{kith:'Troll',seeming});
    const {sheet}=evaluate(troll);
    assert.deepEqual([sheet.attributes.Strength,sheet.extraBruised],[strength,bruised]);
    troll.merits=[{name:'Huge Size',points:4}];
    assert.equal(evaluate(troll).sheet.extraBruised,bruised+1);
  }
  const plain=kithain();
  plain.flaws=[{name:'Disfigured',points:2},{name:'Mute',points:4},{name:'Lame',points:3}];
  const scarred=evaluate(plain);
  assert.deepEqual([scarred.sheet.attributes.Appearance,scarred.gained,scarred.left],[0,7,2]);
  assert.match(scarred.warnings.join(),/at most 7/);
  plain.identity.house='Ailil';
  assert.equal(evaluate(plain).warnings.filter(w=>w.startsWith('House')).length,2);
});

test('the rulebook tables are complete',()=>{
  assert.deepEqual([Object.keys(merits).length,Object.keys(flaws).length],[54,64]);
  for (const book of [merits,flaws]) for (const [name,[page,low,high=low]] of Object.entries(book)) {
    assert.ok(page>=153 && page<=169 && low>=1 && high>=low && high<=7,name);
  }
  assert.deepEqual([legacies.Seelie.length,legacies.Unseelie.length,Object.keys(kiths).length,backgrounds.length],[14,14,9,11]);
  const traits=Object.values(attributes).flat(), skills=Object.values(abilities).flat();
  assert.deepEqual([traits.length,skills.length],[9,30]);
  for (const [name,art] of Object.entries(arts)) assert.ok(art.cantrips.length===5 && traits.includes(art.attribute),name);
  for (const name of realms) assert.equal(realmLevels[name].length,5);
  for (const [name,kith] of Object.entries(kiths)) {
    assert.ok((kith.never??[]).every(skill=>skills.includes(skill)),name);
    assert.ok(name==='Sidhe' || realms.includes(kith.affinity),name);
  }
  assert.deepEqual(cantrips('wayfare ',2),['Hopscotch','Quicksilver']);
  assert.equal(findArt('My own'),undefined);
  assert.equal(prices('merits','constructor'),undefined);
});

test('experience prices, limits and what each purchase changes',()=>{
  const s=award(evaluate(kithain()).sheet,100,'Test'), ok={learned:true};
  assert.deepEqual(['Charisma','Alertness','Medicine','Glamour','Willpower','Chicanery','Sovereign','Actor','Time'].map(n=>quote(s,n).cost),
    [16,6,3,14,4,8,7,9,5]);
  assert.deepEqual([quote(s,'Sovereign',{affinity:true}).cost,quote(s,'Sovereign',{affinity:true,mentor:2}).cost,quote(s,'Time',{mentor:9}).cost,quote(s,'Charisma',{mentor:3}).cost],[6,4,1,16]);
  assert.throws(()=>advance(s,'Charisma'),/earned in play/);
  assert.throws(()=>quote(s,'Banality'),/can be raised/);
  const learned=advance(s,'Sovereign',ok);
  assert.deepEqual([learned.arts[3],balance(learned)],[{name:'Sovereign',value:1},93]);
  assert.equal(advance(s,'Time',ok).realms.Time,1);
  const bright=advance(s,'Glamour',ok);
  assert.deepEqual([bright.glamour,bright.glamourBoxes.filter(Boolean).length],[8,8]);
  const six={...s,arts:Object.keys(arts).slice(1).map(name=>({name,value:1}))};
  assert.equal(advance(six,'Chicanery',ok).arts.length,6);
  const own={...s,arts:[{name:'Pyretics',value:2},...s.arts.slice(1)]};
  assert.ok(groups(own).Arts.includes('Pyretics'));
  assert.equal(advance(own,'Pyretics',ok).arts[0].value,3);
  const strong={...s,attributes:{...s.attributes,Stamina:5,Wits:5}};
  assert.deepEqual([quote(strong,'Stamina',ok).errors,quote(strong,'Wits',ok).errors],[[],['Already at maximum.']]);
  assert.equal(advance(strong,'Stamina',ok).attributes.Stamina,6);
});

test('boxes follow their ratings and damaged sheets are rejected',()=>{
  const s=updateTrack(blank(),['glamourBoxes',1],2);
  assert.deepEqual(s.glamourBoxes.slice(0,5),[1,2,1,1,0]);
  assert.equal(validate(updateTrack(s,['willpower'],10)).valid,true);
  for (const edit of [s=>{s.health[0]=3;},s=>{s.chimerical.pop();},s=>{s.extraBruised=4;},s=>{s.attributes.Strength=8;},s=>{delete s.realms.Fae;},
    s=>{s.temporaryBanality=11;},s=>{s.arts[0].value=6;},s=>{delete s.page2.quirks;},s=>s.page4.cabal.links.push({})]) {
    const bad=blank();
    edit(bad);
    assert.equal(validate(bad).valid,false,String(edit));
  }
});

// Record what lands on a page without needing a browser canvas.
function drawn(sheet,page) {
  const text=[], extra=[], strokes=[];
  const context=new Proxy({measureText:v=>({width:v.length*4}),fillText:v=>text.push(v),moveTo:(x,y)=>strokes.push([x,y])},{get:(t,k)=>t[k]??(()=>{}),set:()=>true});
  paint({getContext:()=>context},sheet,page,extra);
  return {words:text,extra,strokes};
}
test('the printed pages show the character and pass on what does not fit',()=>{
  const s=evaluate(kithain()).sheet;
  s.attributes.Stamina=6;
  s.arts=[...Object.keys(arts),'Pyretics'].map(name=>({name,value:1}));
  s.otherTraits=Array.from({length:9},(_,i)=>'Trait '+i);
  const first=drawn(s,0);
  for (const word of ['Maren','Troubadour / Riddler','Create Hope','Wayfare','Scene','+1']) assert.ok(first.words.includes(word),word);
  assert.deepEqual(first.extra,[['Art 7','Pyretics 1'],['Other trait 9','Trait 8']]);
  // An extra Bruised level is only drawn when the character has it.
  s.health[7]=1;
  const without=drawn(s,0).strokes.length;
  s.extraBruised=1;
  assert.equal(drawn(s,0).strokes.length,without+1);

  for (const key of page2) s.page2[key]='Answer '+key;
  s.trueAge='17';
  s.gearCarried=Array(60).fill('Torch and tinderbox');
  s.page2.quirks='word '.repeat(200).trim();
  const second=drawn(s,1);
  for (const key of page2) if (key!=='quirks') assert.ok(second.words.includes('Answer '+key),key);
  assert.ok(second.words.includes('17'));
  assert.deepEqual(second.extra,[['Quirks',s.page2.quirks]]);
  s.page3Notes.dreamers='Three painters';
  const third=drawn(s,2);
  assert.ok(['Three painters','Freehold'].every(w=>third.words.includes(w)));
  assert.equal(third.extra.length,55);
  assert.ok(drawn(s,3).words.includes('Chrysalis'));
});

test('a home-made fillable sheet is read by the printed names',()=>{
  const fields=Object.entries({Name:'Ada',Kith:'Pooka',Strength:'3',Gremayre:'2',Fae:'4',Glamour:'6',Banality:'12','Mortal Age':'19','Faerie Name':'Fern'});
  const {assignments}=mapPdfDraft(ID,{kind:'acroform',fields:fields.map(([name,value])=>({name,value}))});
  const v=Object.fromEntries(assignments.map(a=>[a.path.join('.'),a.value]));
  assert.deepEqual([v['identity.name'],v['identity.kith'],v['attributes.Strength'],v['abilities.Gremayre'],v['realms.Fae'],v.glamour,v.trueAge,v['page2.faerieName']],
    ['Ada','Pooka',3,2,4,6,'19','Fern']);
});

test('JSON and PDF backups return the same character',async()=>{
  const sheet=award(evaluate(kithain()).sheet,4,'Test award');
  sheet.gearCarried.push('2 × Torch');
  sheet.arts.push({name:'Pyretics',value:1});
  sheet.page4.cabal={members:[{id:'a',name:'Ada',x:10,y:10}],links:[]};
  sheet.chimerical[0]=2;
  const record=createCharacterRecord(sheet,{editionId:ID,schemaVersion:1});
  const json=parseCharacterBackup(createCharacterBackup({[record.id]:record}));
  const pdf=await importFromPDF(new Blob([buildPDFBytes(record)]));
  for (const [type,source] of [['app-json-backup-record',json[record.id]],['mage-data-pdf-payload',pdf]]) {
    assert.deepEqual(mapImportedCharacterPayload(ID,type,source).character,record);
    assert.equal(mapImportedCharacterPayload(ID,type,{...source,schemaVersion:2}).ok,false);
  }
});

test('what the database adds for a reward is a valid sheet and spendable XP',()=>{
  const s=evaluate(kithain()).sheet;
  s.xpLog=[{change:20,description:'DM award',note:'Revel',date:'2026-12-26T16:00:00+00:00',rewardId:'r'}];
  s.equipmentOwned.push('Silver flute (Talisman, Level 3)');
  s.inventoryRevision='r';
  assert.equal(validate(prepareEditionSheet(ID,s).sheet).valid,true);
  assert.equal(balance(advance(s,'Law',{learned:true})),17);
});
