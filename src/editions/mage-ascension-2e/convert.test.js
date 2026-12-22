import test from 'node:test';
import assert from 'node:assert/strict';
import { ID, validate } from './schema.js';
import { M20_ID, defaultM20 } from '../mage-ascension-m20/schema.js';
import { DEFAULT_SHEET } from '../mage-ascension-unconfirmed/defaultSheet.js';
import { getEditionChangeStatus, previewConversion, saveConvertedCopy } from '../editionSettings.js';
import { listEditions, mapImportedCharacterPayload } from '../registry.js';
import { UNCONFIRMED_EDITION_ID as LEGACY, normalizeCharacterRecord,
  createCharacterBackup, parseCharacterBackup } from '../../utils/storage.js';
import { buildPlayerVaultRow, mapPlayerVaultRowToLocal, buildSessionCharacterRow } from '../../lib/characterSyncPayloads.js';
import { buildPDFBytes } from '../../utils/pdfExport.js';
import { importFromPDF } from '../../utils/backup.js';

const preview=(sheet,editionId=LEGACY)=>previewConversion({id:'source',sheet,editionId,schemaVersion:1},ID);

test('preferred 2E target, exact v1 pairs, no reverse or speculative conversion',()=>{
  assert.equal(listEditions()[0].id,ID);
  for (const editionId of [LEGACY,M20_ID]) {
    const r={editionId,schemaVersion:1,sheet:{}};
    assert.ok(getEditionChangeStatus(r,ID).allowed);
    assert.equal(getEditionChangeStatus({...r,schemaVersion:2},ID).allowed,false);
    assert.equal(getEditionChangeStatus({...r,editionId:ID},editionId).allowed,false);
  }
  assert.throws(()=>preview({physical:'broken'}));
  assert.throws(()=>preview({health:['unknown']},M20_ID));
});

test('legacy conversion uses unique trait names, preserves inventory positions and keeps XP separate',()=>{
  const s=structuredClone(DEFAULT_SHEET);
  s.physSkills[1]={label:' BRAWL ',value:3,spec:'Pins'};
  s.spheres[0]={name:' Life ',value:3,descs:['text']};
  s.arete.fill(true,0,3);s.quint[4]=true;
  s.gearCarried[7]='2 × Lamp';s.equipmentOwned.push('Case');
  s.weapons[1]={name:'Blade',dmg:'Str+1'};
  s.merits[2]={name:'Example',value:2};
  s.xpTotal='14';s.xpSpent='8';s.social.Composure=4;
  s.health[0]=2;s.willpower[0]=-1;s.extra={nested:'original only'};
  const before=structuredClone(s);
  const {sheet:t,losses}=preview(s);
  assert.deepEqual(s,before);
  assert.deepEqual([t.abilities.Brawl,t.specialities.Brawl,t.spheres.Life,t.arete,t.quintessence],[3,'Pins',3,3,1]);
  assert.deepEqual(t.gearCarried,s.gearCarried);
  assert.deepEqual(t.equipmentOwned,s.equipmentOwned);
  assert.equal(t.weapons[1].Damage,'Str+1');
  assert.equal(t.merits[2].Cost,'2');
  assert.equal(t.attributes.Appearance,1);
  assert.equal(t.health[0],0);
  assert.equal(t.xpLog,undefined);
  assert.match(t.experience,/14.*8/);
  for(const token of ['original only','health[1]','willpower[1]','Composure','descs']) assert.ok(losses.join(' ').includes(token));
});

test('duplicate, over-cap and ambiguous values are reported without clamping or picking winners',()=>{
  const s=structuredClone(DEFAULT_SHEET);
  s.spheres=[{name:'Life',value:2},{name:'life',value:4},{name:'Forces',value:6}];
  s.physSkills[0].value=3;s.mentSkills[0]={label:'athletics',value:4};
  s.physical.Strength=8;
  s.backgrounds=Array.from({length:8},(_,i)=>({name:'Source '+i,value:2}));
  const {sheet,losses}=preview(s);
  assert.deepEqual([sheet.spheres.Life,sheet.spheres.Forces,sheet.abilities.Athletics,sheet.attributes.Strength],[0,0,0,1]);
  assert.equal(sheet.backgrounds[5].name,'Source 5');
  for(const token of ['Life','Forces','Athletics','Strength','Source 6','Source 7']) assert.ok(losses.join(' ').includes(token));
});

test('M20 conversion separates damage type from permanence and preserves willpower expenditure',()=>{
  const s=defaultM20();
  s.identity.affiliation='Society of Ether';
  s.attributes.social.Appearance=3;s.appearance='Tall';
  s.abilities.skills['Martial Arts']=4;s.abilities.talents.Leadership=2;
  s.backgrounds.Avatar=3;s.backgrounds.Wonder=2;
  s.quintessence=15;s.paradox=6;s.permanentParadox=2;
  s.health.splice(0,3,'Bashing','Lethal','Aggravated');
  s.willpower={current:1,permanent:3};s.focus.instruments[3]='Chalk';
  s.experience={earned:20,spent:12};
  const {sheet:t,losses}=preview(s,M20_ID);
  assert.ok(validate(t).valid);
  assert.equal(t.identity.tradition,'Sons of Ether');
  assert.equal(t.attributes.Appearance,3);assert.equal(t.appearance,'Tall');
  assert.equal(t.abilities.Do,0);assert.equal(t.abilities.Leadership,2);
  assert.equal(t.backgrounds[0].name,'Avatar');
  assert.deepEqual(t.health.slice(0,3),[1,1,1]);
  assert.deepEqual(t.combat.wounds.slice(0,3),['Normal','Normal','Aggravated']);
  assert.deepEqual(t.willBoxes,[1,2,2,0,0,0,0,0,0,0]);
  assert.match(t.conversionNotes,/Chalk/);
  assert.equal(t.quintessence,0);assert.equal(t.paradox,6);
  for(const token of ['15','permanentParadox','Wonder','Martial Arts','Bashing']) assert.ok(losses.join(' ').includes(token));
});

for(const raw of [true,false]) test((raw?'Unwrapped legacy':'M20')+' copy protects originals, consent, backups and session identity',async t=>{
  const s=raw?structuredClone(DEFAULT_SHEET):defaultM20();
  s.identity.name='Ada';s.notes='Keep these';
  const original=raw?s:{id:'source',editionId:M20_ID,schemaVersion:1,sheet:s,customMetadata:'retain'};
  const before=JSON.stringify({source:original});
  let store=before, writes=0;
  const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>k==='mage_chars'?store:null,setItem(k,v){assert.equal(k,'mage_chars');writes++;store=v;},
  }});
  t.after(()=>prior?Object.defineProperty(globalThis,'localStorage',prior):delete globalThis.localStorage);
  const draft=previewConversion(normalizeCharacterRecord(original,'source'),ID);
  const consent={confirmed:true,acceptLosses:true};
  assert.throws(()=>saveConvertedCopy(draft,{confirmed:true}),/losses/);
  assert.throws(()=>saveConvertedCopy(draft,{acceptLosses:true}),/confirm/);
  assert.throws(()=>saveConvertedCopy({...draft,losses:[]},consent),/changed/);
  store=before.replace('Keep these','Newer notes');
  assert.throws(()=>saveConvertedCopy(draft,consent),/changed/);
  store=before;assert.equal(writes,0);
  const id=saveConvertedCopy(draft,consent);
  assert.equal(writes,1);
  const roster=JSON.parse(store), copy=roster[id];
  assert.deepEqual(roster.source,original);
  assert.notEqual(id,'source');assert.equal(copy.editionId,ID);
  assert.equal(copy.customMetadata,undefined);
  assert.deepEqual(copy.sheet,draft.sheet);
  assert.deepEqual(parseCharacterBackup(createCharacterBackup(roster))[id],copy);
  const pdf=await importFromPDF(new Blob([buildPDFBytes(copy)]));
  assert.deepEqual(mapImportedCharacterPayload(ID,'mage-data-pdf-payload',pdf).character,copy);
  assert.deepEqual(mapPlayerVaultRowToLocal(buildPlayerVaultRow('user',id,copy)),copy);
  assert.equal(buildSessionCharacterRow('game','user',copy,id).source_char_id,id);
});
