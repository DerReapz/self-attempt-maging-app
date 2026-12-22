import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, ID, spheres } from '../editions/mage-ascension-2e/schema.js';
import { candidates, compare, parseAdvice, requestFor } from './advisors.js';
import { SPHERE_DATA } from './spheres.js';
import { casting } from './secondEditionSpells.js';

function record(){
  const sheet=blank();
  sheet.identity.name='Local name';
  sheet.identity.tradition='Verbena';
  sheet.identity.player='Private player';
  sheet.arete=4;
  sheet.willpower=2;
  sheet.spheres.Life=4;
  sheet.spheres.extra='Private metadata';
  sheet.foci.Life='Chalice';
  sheet.foci.Time='Private unused focus';
  sheet.page4.seekings.push({id:'a',date:'1995',text:'Private journal'});
  return {editionId:ID,schemaVersion:1,sheet};
}
const life={name:'Life',level:3,reason:'Heal someone else'};
const result={spheres:[life],ruling:'Consult the Storyteller'};
const parse=data=>parseAdvice('oracle',JSON.stringify(data));

test('only current valid 2E sheets yield a minimal, independent snapshot',()=>{
  const r=record();
  const list=candidates({a:r,b:null,c:{...r,schemaVersion:2},d:{...r,editionId:'other'},e:{...r,sheet:{}}});
  assert.equal(list.length,1);
  const {context}=list[0];
  assert.deepEqual(Object.keys(context.spheres),spheres);
  assert.deepEqual(context.foci,{Life:'Chalice'});
  assert.doesNotMatch(JSON.stringify(context),/Private|Local name/);
  r.sheet.spheres.Life=1;
  assert.equal(context.spheres.Life,4);
  assert.equal(context.usableArete,2);
});
test('both modes and roles use all audited ranks, the same casting data and opt-in context',()=>{
  for(const role of ['oracle','cassandra']){
    const question={effect:'Healing',paradigm:'Herbs'};
    const {context}=candidates({a:record()})[0];
    const {system,prompt,userMessage}=requestFor(role,question,context);
    assert.equal(JSON.parse(requestFor(role,question).userMessage).character,null);
    assert.ok(prompt.endsWith(userMessage));
    assert.equal(JSON.parse(userMessage).character.foci.Life,'Chalice');
    for(const guide of [system,prompt]){
      assert.match(guide,/WW4300/);
      assert.doesNotMatch(guide,/Private|Ascension Tier|Bashing/);
      for(const sphere of SPHERE_DATA) for(const level of sphere.levels) assert.ok(guide.includes(level.title));
      assert.ok(guide.includes('Vulgar with Sleeper witnesses 10/1/12'));
    }
  }
});
test('checks permanent Willpower, Arete, owned ranks and highest required rank locally',()=>{
  const {context}=candidates({a:record()})[0];
  const requirements=[life,{name:'Time',level:1,reason:'Sense time'}];
  const {rows,rolls}=compare(requirements,context);
  assert.deepEqual(rows.map(r=>r.available),[2,0]);
  assert.ok(rows.every(r=>r.missing&&r.pages));
  assert.deepEqual(rolls,casting(3));
  assert.equal(compare([life],{...context,usableArete:4}).rows[0].missing,false);
  assert.equal(compare([life]).rows[0].available,null);
  assert.deepEqual(compare([],context).rolls,[]);
});
test('rejects unknown, duplicate, invented or fractional requirements and non-2E damage',()=>{
  for(const bad of [{name:'Fate'},{level:0},{level:6},{level:1.5},{level:'3'},{reason:{}}])
    assert.throws(()=>parse({...result,spheres:[{...life,...bad}]}));
  assert.throws(()=>parse({...result,spheres:[life,life]}));
  const attack={is_attack:true,damage:'2 levels',damage_type:'Normal',soak_allowed:false};
  assert.throws(()=>parse({...result,attack:{...attack,damage_type:'Lethal'}}));
  assert.equal(parse({...result,attack}).attack.soak_allowed,false);
  assert.equal(parse({...result,spheres:[{...life,level:5}],higher_level:'Tier 6'}).higher_level,undefined);
});
test('fenced replies parse, broken JSON and nested content fail safely',()=>{
  assert.deepEqual(parseAdvice('oracle','```json\n'+JSON.stringify(result)+'\n```'),result);
  assert.throws(()=>parseAdvice('oracle','{"spheres":['));
  assert.throws(()=>parse({...result,ruling:{}}));
  const cass={spheres:[],alignment:'Fits',working:'I breathe',focus_options:['Vial']};
  assert.deepEqual(parseAdvice('cassandra',JSON.stringify(cass)),cass);
  assert.throws(()=>parseAdvice('cassandra',JSON.stringify({...cass,focus_options:[{}]})));
});
