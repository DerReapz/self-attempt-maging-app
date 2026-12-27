import test from 'node:test';
import assert from 'node:assert/strict';
import { ID, abilities, attributes, auspices, blank, breeds, forms, inForm, reaches, renownFor, tribes, validate } from './schema.js';
import { draft, evaluate } from './creation.js';
import { GIFTS, RITES, findGift, findRite, riteLevels } from './gifts.js';
import { advance, award, balance, groups, quote } from './experience.js';
import { updateTrack } from './tracks.js';
import { paint } from './paper.js';
import { mapImportedCharacterPayload, mapPdfDraft, prepareEditionSheet } from '../registry.js';
import { buildPDFBytes } from '../../utils/pdfExport.js';
import { importFromPDF } from '../../utils/backup.js';
import { createCharacterBackup, createCharacterRecord, parseCharacterBackup } from '../../utils/storage.js';

const give=(names,dots)=>Object.fromEntries(dots.map((v,i)=>[names[i],v]));
function garou() {
  const d=draft(), [phys,soc,men]=Object.values(attributes), [tal,ski,kno]=Object.values(abilities);
  Object.assign(d.identity,{name:'Runs-Ahead',concept:'Courier',breed:'Homid',auspice:'Ahroun',tribe:'Fianna'});
  d.own.attributes={...give(phys,[3,2,2]),...give(soc,[2,2,1]),...give(men,[1,1,1])};
  d.own.abilities={...give(tal,[3,3,3,3,1]),...give(ski,[3,3,3]),...give(kno,[2,2]),Rituals:1};
  d.own.backgrounds={Kinfolk:2,Rites:2,Totem:1};
  d.gifts={breed:'Persuasion',auspice:'Razor Claws',tribe:'Resist Toxin'};
  d.rites=['Rite of Cleansing','Greet the Sun','Greet the Moon'];
  Object.assign(d.extras,{gifts:['Inspiration'],gnosis:2,willpower:4});
  return d;
}

test('creation follows the chart and the freebies add to it',()=>{
  const r=evaluate(garou()), s=r.sheet;
  assert.deepEqual(r.errors,{});
  assert.deepEqual([r.spent,r.left,r.warnings],[15,0,[]]);
  assert.deepEqual([s.rage,s.gnosis,s.willpower,s.rank],[5,3,7,1]);
  assert.deepEqual(s.renown,{Glory:2,Honor:1,Wisdom:0});
  assert.equal(s.attributes.Strength,4);
  assert.deepEqual(s.gifts.filter(Boolean),['Persuasion','Razor Claws','Resist Toxin','Inspiration']);
  assert.equal(s.willpowerBoxes.filter(Boolean).length,7);
  assert.equal(validate(prepareEditionSheet(ID,s).sheet).valid,true);
});

test('creation rejects what the book does not allow',()=>{
  for (const [step,edit] of [
    ['Identity',d=>{d.identity.tribe='';}],
    ['Identity',d=>{d.identity.breed='Metis';}],
    ['Identity',d=>{d.identity.tribe='Red Talons';}],
    ['Identity',d=>{d.identity.auspice='Ragabash';}],
    ['Attributes',d=>{d.own.attributes.Strength=2;}],
    ['Abilities',d=>{d.own.abilities.Alertness=4;d.own.abilities.Empathy=0;}],
    ['Abilities',d=>{d.identity.breed='Lupus';}],
    ['Backgrounds',d=>{d.own.backgrounds.Totem=2;}],
    ['Backgrounds',d=>{d.identity.tribe='Silver Fangs';}],
    ['Backgrounds',d=>{d.identity.tribe='Bone Gnawers';d.extras.backgrounds={Resources:1};}],
    ['Backgrounds',d=>{d.identity.breed='Metis';d.deformity='Hairless';d.extras.backgrounds={'Pure Breed':1};}],
    ['Gifts',d=>{d.gifts.breed='';}],
    ['Gifts',d=>{d.gifts.tribe='Glib Tongue';}],
    ['Gifts',d=>{d.gifts.tribe='Persuasion';}],
    ['Gifts',d=>{d.extras.gifts=['Lambent Flame'];}],
    ['Gifts',d=>{d.rites.push('Bone Rhythms');}],
    ['Gifts',d=>{d.rites=['Rite of Passage'];}],
    ['Freebies',d=>{d.extras.rage=1;}],
    ['Freebies',d=>{d.extras.willpower=3;}],
  ]) {
    const d=garou();
    edit(d);
    const r=evaluate(d);
    assert.ok(r.errors[step],step+' '+edit);
    assert.equal(r.valid,false);
  }
});

test('a Ragabash divides Renown, and freebies open human Abilities to a lupus',()=>{
  const d=garou();
  Object.assign(d.identity,{auspice:'Ragabash',breed:'Lupus'});
  d.renown={Wisdom:3};
  d.gifts={breed:'Heightened Senses',auspice:'Open Seal',tribe:'Persuasion'};
  d.own.abilities={...d.own.abilities,Drive:0,Etiquette:0,Survival:3,Stealth:3,Computer:0,Rituals:3};
  d.extras={...d.extras,gifts:[],gnosis:0,willpower:10,abilities:{Drive:2},rage:1};
  const r=evaluate(d);
  assert.deepEqual(r.errors.Freebies,['Willpower cannot pass ten.']);
  d.extras.willpower=5;
  d.extras.attributes={Wits:1};
  assert.deepEqual([evaluate(d).errors,evaluate(d).sheet.renown.Wisdom,evaluate(d).sheet.abilities.Drive],[{},3,2]);
});

test('the Gift and rite tables are complete',()=>{
  assert.deepEqual([GIFTS.length,RITES.length],[221,40]);
  const count=group=>GIFTS.filter(g=>g.group===group).length;
  for (const name of [...Object.keys(breeds),...Object.keys(tribes)]) assert.equal(count(name),10,name);
  for (const name of Object.keys(auspices)) assert.ok([12,13].includes(count(name)),name);
  for (const g of GIFTS) {
    assert.ok(g.level>=1 && g.level<=5 && g.page>=114 && g.page<=137 && !g.cost.includes('='),g.name);
    assert.equal(findGift(g.name,{tribe:g.group}).group,g.group);
  }
  assert.ok(RITES.every(r=>r.level<=5 && r.page>=139 && r.page<=153));
  assert.equal(findGift('Attunement',{tribe:'Wendigo'}).roll,'Perception + Survival');
  assert.equal(findGift('Attunement',{tribe:'Glass Walkers'}).roll,'Perception + Streetwise');
  assert.equal(findGift('Name the Spirit',{breed:'Lupus'}).level,3);
  assert.equal(findGift("theurge's nothing"),undefined);
  assert.equal(findGift(''),undefined);
  assert.equal(riteLevels(['The Hunt','Bone Rhythms','Greet the Sun','My own']),4);
  assert.equal(findRite('Baptisim of Fire').name,'Baptism of Fire');
});

test('Renown for each Rank follows the auspice',()=>{
  const s=blank();
  assert.equal(reaches(s,2),false);
  s.identity.auspice='Galliard';
  assert.equal(renownFor('Galliard',2),'Glory 4, Wisdom 3');
  Object.assign(s.renown,{Glory:4,Wisdom:3});
  assert.deepEqual([reaches(s,2),reaches(s,3),reaches(s,6)],[true,false,false]);
  s.identity.auspice='Ragabash';
  assert.deepEqual([reaches(s,2),reaches(s,3)],[true,false]);
});

test('forms change the Attributes without going below zero',()=>{
  const s=blank();
  s.attributes.Strength=3;
  assert.deepEqual(Object.fromEntries(inForm(s,'Crinos')),{Strength:7,Dexterity:2,Stamina:4,Manipulation:0});
  assert.deepEqual(inForm(s,'Homid'),[]);
  assert.equal(Object.keys(forms).length,5);
});

test('experience prices, limits and what each purchase changes',()=>{
  const s=award(evaluate(garou()).sheet,100,'Test'), ok={learned:true};
  assert.deepEqual(['Strength','Alertness','Law','Rage','Gnosis','Willpower','Totem','Smell of Man','Aura of Confidence'].map(n=>quote(s,n).cost),
    [16,6,3,5,6,7,1,3,5]);
  assert.equal(quote(s,'Smell of Man',{taught:true}).cost,4);
  assert.throws(()=>advance(s,'Strength'),/earned in play/);
  assert.throws(()=>advance(s,'Glib Tongue',ok),/Needs Rank 2/);
  assert.throws(()=>advance(s,'Razor Claws',ok),/Already known/);
  assert.throws(()=>quote(s,'Kinfolk'),/can be raised/);
  const wise=advance(s,'Smell of Man',ok);
  assert.deepEqual([wise.gifts[4],balance(wise)],['Smell of Man',97]);
  assert.ok(!groups(wise)['Homid Gifts'].includes('Smell of Man'));
  assert.ok(!groups(s)['Gifts of others'].includes('Persuasion'));
  const calm=advance(s,'Gnosis',ok);
  assert.deepEqual([calm.gnosis,calm.gnosisBoxes.filter(Boolean).length],[4,4]);
  const pack=advance(s,'Totem',ok);
  assert.deepEqual(pack.backgrounds.find(b=>b.name==='Totem').value,2);
  const full={...s,gifts:Array(10).fill('My own Gift')};
  assert.equal(advance(full,'Smell of Man',ok).gifts.length,11);
});

test('boxes follow their ratings and damaged sheets are rejected',()=>{
  let s=updateTrack(blank(),['willpowerBoxes',2],2);
  assert.deepEqual(s.willpowerBoxes.slice(0,4),[1,1,2,0]);
  assert.equal(updateTrack(s,['rageBoxes',1],2),s);
  s=updateTrack(s,['willpower'],0);
  assert.equal(s.willpowerBoxes.filter(Boolean).length,0);
  assert.equal(validate(s).valid,true);
  for (const edit of [s=>{s.health[0]=4;},s=>{s.rank=0;},s=>s.rageBoxes.pop(),s=>{delete s.renown.Honor;},s=>{s.attributes.Wits=6;},
    s=>s.page4.cabal.links.push({}),s=>{s.xpLog=[{date:'',description:'',note:'',change:-1}];}]) {
    const bad=blank();
    edit(bad);
    assert.equal(validate(bad).valid,false,String(edit));
  }
});

const form=data=>mapPdfDraft(ID,{kind:'acroform',fields:Object.entries(data).map(([name,value])=>({name,value}))});
const found=result=>Object.fromEntries(result.assignments.map(a=>[a.path.join('.'),a.value]));
test('the interactive sheet maps onto the character',()=>{
  const result=form({Name:'Ada',tribe:'Glasswalkers',packname:'Night Bus','pack totem':'Rat',rank:'2 - Fostern',
    dot1:'Yes',dot2:'Yes',attrib1:'Grip',dot153:'Yes',back1:'Past Lives',dot313:'Yes',
    gifts1:'   1st Level',gifts2:'Hare’s Leap',gifts3:'Friend in Need',rites1:'-Caern Rites',rites2:'Rite of Open Caern',
    othertraits11:'Pilot',dot464:'Yes',dot465:'Yes',dot467:'Yes',renowndot11:'Yes',renowndot12:'Yes',check11:'Yes',check30:'Yes',
    ragedot1:'Yes',ragedot2:'Yes',check31:'Yes',check32:'Off',willdot1:'Yes',check51a:'Yes',health2:'*',health3:'X',
    fetish4:'Glows',fetish5:'Klaive',BS1:'Left ear',BS2:'Tail',MD1:'Musk',combat8:'6',armor:'Vest',forms1:'5'});
  const v=found(result);
  assert.deepEqual([v['identity.name'],v['identity.tribe'],v['identity.packName'],v['identity.packTotem'],v.rank],['Ada','Glass Walkers','Night Bus','Rat',2]);
  assert.deepEqual([v['attributes.Strength'],v['specialities.Strength'],v['abilities.Animal Ken'],v['backgrounds.0.name']],[2,'Grip',1,'Past Life']);
  assert.deepEqual([v['gifts.0'],v['gifts.1'],v['gifts.2'],v['rites.0'],v['rites.1']],[undefined,'Leap of the Kangaroo','Friend in Need',undefined,'Rite of the Opened Caern']);
  assert.deepEqual([v['otherTraits.10.name'],v['otherTraits.10.value']],['Pilot',3]);
  assert.deepEqual([v['renown.Honor'],v['temporary.Honor'],v['temporary.Wisdom']],[2,1,1]);
  assert.deepEqual([v.rage,v['rageBoxes.0'],v['rageBoxes.1'],v['willpowerBoxes.0'],v['health.1'],v['health.2']],[2,2,1,2,3,2]);
  assert.deepEqual([v['fetishes.0.Power'],v['fetishes.1.Item'],v['weapons.1.Difficulty'],v.armor],['Glows','Klaive','6','Vest']);
  assert.deepEqual([v.battleScars,v.deformity],['Left ear\nTail','Musk']);
});

// Record what lands on a page without needing a browser canvas.
function drawn(sheet,page) {
  const text=[], extra=[];
  const context=new Proxy({measureText:v=>({width:v.length*4}),fillText:v=>text.push(v)},{get:(t,k)=>t[k]??(()=>{}),set:()=>true});
  paint({getContext:()=>context},sheet,page,extra);
  return {words:text,extra};
}
test('the printed pages show the character and pass on what does not fit',()=>{
  const s=evaluate(garou()).sheet;
  s.gifts.push('Eleventh');
  s.rites.push('Nineteenth');
  s.battleScars='A long scar that runs across the muzzle';
  const [first,second]=[drawn(s,0),drawn(s,1)];
  for (const word of ['Runs-Ahead','Razor Claws','1 · Cliath']) assert.ok(first.words.includes(word),word);
  assert.deepEqual(first.extra,[['Gift 11','Eleventh']]);
  assert.deepEqual(second.extra,[['Rite 19','Nineteenth']]);
  assert.ok(second.words.includes('8') && second.words.includes('Rite of Cleansing'));
  s.page3Notes.kinfolk='Aunt Rose';
  s.equipmentOwned.push('Spare tyre');
  const third=drawn(s,2);
  assert.ok(['Aunt Rose','Kinfolk','Caern'].every(w=>third.words.includes(w)));
  assert.deepEqual(third.extra,[['Equipment (owned) 6','Spare tyre']]);
  assert.ok(drawn(s,3).words.includes('First Change'));
});

test('JSON and PDF backups return the same character',async()=>{
  const sheet=award(evaluate(garou()).sheet,4,'Test award');
  sheet.gearCarried.push('2 × Torch');
  sheet.page4.cabal={members:[{id:'a',name:'Ada',x:10,y:10}],links:[]};
  sheet.health[0]=3;
  const record=createCharacterRecord(sheet,{editionId:ID,schemaVersion:1});
  const json=parseCharacterBackup(createCharacterBackup({[record.id]:record}));
  const pdf=await importFromPDF(new Blob([buildPDFBytes(record)]));
  for (const [type,source] of [['app-json-backup-record',json[record.id]],['mage-data-pdf-payload',pdf]]) {
    assert.deepEqual(mapImportedCharacterPayload(ID,type,source).character,record);
    assert.equal(mapImportedCharacterPayload(ID,type,{...source,schemaVersion:2}).ok,false);
  }
});

test('what the database adds for a reward is a valid sheet and spendable XP',()=>{
  const s=evaluate(garou()).sheet;
  s.xpLog=[{change:20,description:'DM award',note:'Moot',date:'2026-12-25T16:00:00+00:00',rewardId:'r'}];
  s.equipmentOwned.push('Klaive (Talisman, Level 3)');
  s.inventoryRevision='r';
  assert.equal(validate(prepareEditionSheet(ID,s).sheet).valid,true);
  assert.equal(balance(advance(s,'Law',{learned:true})),17);
});
