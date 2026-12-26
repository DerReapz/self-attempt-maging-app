import test from 'node:test';
import assert from 'node:assert/strict';
import { ID, abilities, attributes, backgrounds, blank, kiths, legacies, page2, realms, validate } from './schema.js';
import { draft, evaluate, fill } from './creation.js';
import { arts, cantrips, findArt, realmLevels } from './arts.js';
import { flaws, listed, merits, prices, readTrait } from './traits.js';
import { advance, award, balance, groups, quote } from './experience.js';
import { updateTrack } from './tracks.js';
import { paint } from './paper.js';
import { mapImportedCharacterPayload, mapPdfDraft, prepareEditionSheet } from '../registry.js';
import { buildPDFBytes } from '../../utils/pdfExport.js';
import { importFromPDF } from '../../utils/backup.js';
import { createCharacterBackup, createCharacterRecord, parseCharacterBackup } from '../../utils/storage.js';

const write=(sheet,changes)=>changes.reduce((s,[path,v])=>fill(s,path.split('.'),v),sheet);
const give=(section,names,dots)=>dots.map((v,i)=>[section+'.'+names[i],v]);
const rows=(section,list)=>[[section,Object.entries(list).map(([name,value])=>({name,value}))]];
const traits=(...list)=>[['otherTraits',Array.from({length:8},(_,i)=>list[i]??'')]];
// Fills in the sheet the way a player does. The dots are those that the sheet shows.
function kithain(...changes) {
  const [phys,soc,men]=Object.values(attributes), [tal,ski,kno]=Object.values(abilities);
  return write(draft(),[
    ...Object.entries({name:'Maren',court:'Seelie',seelieLegacy:'Troubadour',unseelieLegacy:'Riddler',seeming:'Wilder',kith:'Satyr'}).map(([k,v])=>['identity.'+k,v]),
    ['threshold','Create Hope'],
    ...give('attributes',soc,[4,3,3]),...give('attributes',phys,[2,3,4]),...give('attributes',men,[2,2,2]),
    ...give('abilities',tal,[3,3,3,3,1]),...give('abilities',ski,[3,3,3]),...give('abilities',kno,[2,2,1]),
    ...rows('backgrounds',{Dreamers:3,Resources:2}),...rows('arts',{Chicanery:2,Primal:1,Wayfare:1}),
    ['realms.Actor',3],['realms.Fae',2],['realms.Scene',1],['glamour',7],
    ...traits('Iron Will (Merit 3)','Curiosity (Flaw 2)','Echoes (Flaw 3)'),...changes,
  ]);
}

test('creation follows the chart, then freebies, Merits, Flaws and the kith',()=>{
  const r=evaluate(kithain()), s=r.sheet;
  assert.deepEqual(r.errors,{});
  assert.deepEqual([r.gained,r.spent,r.left,r.warnings],[5,20,0,[]]);
  assert.deepEqual(r.dots,{attributes:{used:15,of:15,extra:0},abilities:{used:27,of:27,extra:0},backgrounds:{used:5,of:5,extra:0},
    arts:{used:3,of:3,extra:1},realms:{used:5,of:5,extra:1}});
  assert.deepEqual([s.glamour,s.willpower,s.banality,s.temporaryBanality],[7,2,3,0]);
  assert.deepEqual([s.attributes.Charisma,s.attributes.Stamina],[4,4]);
  assert.equal(s.birthrights,"Gift of Pan, Physical Prowess / Passion's Curse (p. 98)");
  assert.deepEqual([s.otherTraits.length,s.glamourBoxes.filter(Boolean).length],[8,7]);
  assert.equal(validate(prepareEditionSheet(ID,s).sheet).valid,true);
});

test('creation rejects what the book does not allow',()=>{
  const trio=['Iron Will (Merit 3)','Curiosity (Flaw 2)','Echoes (Flaw 3)'];
  for (const [part,...changes] of [
    ['Identity',['identity.kith','']],
    ['Identity',['identity.unseelieLegacy','Troubadour']],
    ['Identity',['identity.kith','Sidhe']],
    ['Freebies',['attributes.Wits',3]],
    ['Attributes',['attributes.Wits',1]],
    ['Abilities',['abilities.Alertness',4],['abilities.Empathy',0]],
    ['Freebies',...rows('backgrounds',{Dreamers:3,Resources:2,Title:1})],
    ['Backgrounds',...rows('backgrounds',{Dreamers:3,'':2})],
    ['Backgrounds',...rows('backgrounds',{Dreamers:5,Resources:0})],
    ['Arts',['arts',[{name:'Primal',value:2},{name:'Primal',value:2}]]],
    ['Arts',...rows('arts',{Primal:2})],
    ['Realms',['realms.Actor',1]],
    ['Merits',...traits('Iron Will (Merit 2)',...trio.slice(1))],
    ['Merits',...traits(...trio.slice(0,2),'Echoes (Flaw 6)')],
    ['Merits',...traits(...trio,'Curiosity')],
    ['Merits',...traits(...trio,'(Flaw 1)')],
    ['Merits',...traits('Concentration (Merit 1)','Absent-Minded (Flaw 3)')],
    ['Merits',...traits('Winged (Merit 4)','Winged (Flaw 2)')],
    ['Merits',...traits('Surreal Beauty (Merit 1)')],
    ['Merits',['identity.kith','Sluagh'],...traits('Speech Impediment (Flaw 1)')],
    ['Merits',['identity.kith','Troll'],...traits('Short (Flaw 1)')],
    ['Freebies',['glamour',6]],
    ['Freebies',['willpower',3]],
  ]) {
    const r=evaluate(kithain(...changes));
    assert.ok(r.errors[part],part+' '+JSON.stringify(changes));
    assert.equal(r.valid,false);
  }
});

test('a kith can pass five, and only what the book names changes at the start',()=>{
  const noble=evaluate(kithain(['identity.kith','Sidhe'],['identity.house','Liam'],['attributes.Charisma',3],['attributes.Manipulation',2],['attributes.Appearance',7],
    ...traits('Surreal Beauty (Merit 1)','Reputation (Merit 2)','Curiosity (Flaw 2)','Echoes (Flaw 3)')));
  assert.deepEqual([noble.errors,noble.sheet.attributes.Appearance,noble.sheet.attributes.Stamina,noble.sheet.banality],[{},7,3,4]);
  for (const [seeming,strength,bruised] of [['Childling',2,0],['Wilder',3,1],['Grump',4,2]]) {
    const troll=[['identity.kith','Troll'],['identity.seeming',seeming]];
    const {sheet}=evaluate(kithain(...troll));
    assert.deepEqual([sheet.attributes.Strength,sheet.extraBruised],[strength,bruised]);
    assert.equal(evaluate(kithain(...troll,...traits('Huge Size (Merit 4)'))).sheet.extraBruised,bruised+1);
  }
  const flawed=traits('Disfigured (Flaw 2)','Mute (Flaw 4)','Lame (Flaw 3)');
  const scarred=evaluate(kithain(...flawed));
  assert.deepEqual([scarred.sheet.attributes.Appearance,scarred.gained,scarred.left],[0,7,5]);
  assert.match(scarred.warnings.join(),/at most 7/);
  assert.equal(evaluate(kithain(...flawed,['identity.house','Ailil'])).warnings.filter(w=>w.startsWith('House')).length,2);
});

test('the sheet of a new character follows the kith and seeming, whatever comes first',()=>{
  // Dots first, identity after: what was bought stays bought.
  const early=write(draft(),[['attributes.Strength',5],['willpower',2],['identity.seeming','Grump'],['identity.kith','Troll']]);
  assert.deepEqual([early.attributes.Strength,early.willpower,early.glamour,early.banality,early.extraBruised],[7,7,3,5,2]);
  assert.equal(write(early,[['attributes.Strength',1]]).attributes.Strength,3);
  const back=write(early,[['identity.kith','Pooka'],['identity.seeming','Childling']]);
  assert.deepEqual([back.attributes.Strength,back.willpower,back.glamour,back.banality,back.extraBruised],[5,3,5,1,0]);
  assert.match(back.birthrights,/Shapechanging/);
  // Nothing goes below what the seeming gives, and play has not begun.
  assert.equal(write(back,[['glamour',2]]).glamour,5);
  assert.deepEqual(write(back,[['banality',9],['temporaryBanality',3],['health.0',1],['glamourBoxes.0',2]]),back);
  // The player's own words about Birthrights are kept.
  assert.equal(write(back,[['birthrights','Mine'],['identity.kith','Eshu']]).birthrights,'Mine');
});

test('Merits and Flaws are read from the lines of the sheet',()=>{
  assert.equal(listed.length,new Set(listed.map(t=>t.name)).size);
  for (const {name} of listed) {
    const t=readTrait(name), {low,high}=prices(t.kind,t.name);
    assert.ok(t.points>=low && t.points<=high,name);
  }
  assert.deepEqual(readTrait('iron will'),{kind:'merits',name:'Iron Will',points:3});
  assert.deepEqual(readTrait('Phobia (Mild)'),{kind:'flaws',name:'Phobia (Mild)',points:1});
  assert.deepEqual(readTrait('Lucky coin (Merit 2)'),{kind:'merits',name:'Lucky coin',points:2});
  assert.deepEqual([readTrait('A note'),readTrait(''),readTrait('Winged')],[null,null,null]);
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
