import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, validate } from './schema.js';
import { advance, award, balance, quote } from './experience.js';
import { backgroundSpend, freebieCost, quintessenceLimit } from './creation.js';

test('Talisman prices apply to named items, base points and freebies', () => {
  const s = blank();
  s.backgrounds[0] = { name:' Talisman (mirror)', value:2 };
  s.backgrounds[1] = { name:'Avatar', value:3 };
  assert.equal(backgroundSpend(s.backgrounds), 7);
  assert.equal(freebieCost(s, 'backgrounds.0'), 2);
  assert.equal(freebieCost(s, 'backgrounds.1'), 1);
  s.backgrounds[0].name='Allies';
  assert.equal(backgroundSpend(s.backgrounds), 5);
});

test('Prime changes the storage limit without clipping old values', () => {
  const s = blank();
  s.quintessence=8;
  assert.equal(quintessenceLimit(s), 0);
  s.backgrounds[0]={name:' avatar ',value:2};
  assert.equal(quintessenceLimit(s), 2);
  assert.ok(validate(s).valid);
  assert.equal(s.quintessence, 8);
  s.spheres.Prime=1;
  assert.equal(quintessenceLimit(s), 10);
});

test('costs use current ratings, including new dots and Tradition specialties', () => {
  const s=blank();
  s.identity.tradition='Order of Hermes';
  assert.equal(quote(s,'Forces').cost,10);
  assert.equal(quote(s,'Do').cost,3);
  assert.equal(quote(s,'Occult').cost,3);
  Object.assign(s.spheres,{Forces:2,Time:2});
  Object.assign(s.abilities,{Occult:2,Do:2,Alertness:2});
  for(const [name,expected] of Object.entries({Arete:8,Willpower:5,Strength:4,Occult:2,Alertness:4,Do:4,Forces:14,Time:16})){
    assert.equal(quote(s,name).cost,expected,name);
  }
  assert.throws(()=>quote(s,'Avatar'));
  assert.throws(()=>quote(s,'Quintessence'));
});

test('awards do not convert notes and invalid spending never mutates the original', () => {
  const s=blank();
  s.experience='19 XP? Check with storyteller';
  assert.equal(balance(s),0);
  for(const amount of [-1,0,1.25,NaN,Infinity,'7']) assert.throws(()=>award(s,amount));
  assert.throws(()=>advance(s,'Strength'),/Not enough/);
  const a=award(s,4,'Chapter 1');
  const next=advance(a,'Strength');
  assert.equal(a.attributes.Strength,1);
  assert.equal(next.attributes.Strength,2);
  assert.equal(next.experience,s.experience);
  assert.equal(balance(next),0);
  assert.equal(balance(a),4);
  assert.equal(next.xpLog[0].note,'Chapter 1');
  assert.throws(()=>advance(next,'Strength'));
  assert.equal(validate({...s,xpLog:next.xpLog.slice(1)}).valid,false);
  assert.equal(validate({...s,xpLog:[{}]}).valid,false);
});

test('Arete, study and natural maxima gate purchases', () => {
  const s=award(blank(),100);
  assert.throws(()=>advance(s,'Arete'),/Seeking/);
  assert.throws(()=>advance(s,'Mind'),/study/);
  const a=advance(s,'Mind',{trained:true});
  assert.throws(()=>advance(a,'Mind',{trained:true}),/Arete/);
  const b=advance(a,'Arete',{seeking:'Seeking and Epiphany'});
  assert.equal(advance(b,'Mind',{trained:true}).spheres.Mind,2);
  assert.equal(advance(s,'Arete',{seeking:'Storyteller waiver'}).arete,2);
  s.attributes.Strength=5;
  assert.throws(()=>advance(s,'Strength'),/maximum/);
  s.abilities.Do=2;
  assert.equal(advance(s,'Do',{trained:true}).abilities.Do,3);
});

test('study uses one eligible source, bounded successes and at least one XP', () => {
  const s=award(blank(),20);
  const opt={trained:true,source:'Library',successes:3,studyConfirmed:true};
  assert.throws(()=>advance(s,'Law',opt));
  s.backgrounds[0]={name:'Library',value:3};
  assert.equal(balance(advance(s,'Law',opt)),19);
  assert.equal(balance(advance(s,'Mind',opt)),13);
  assert.throws(()=>advance(s,'Willpower',opt));
  for(const patch of [{successes:4},{successes:-1},{successes:1.5},{source:'Mentor'},{source:'Library+Instruction'},{studyConfirmed:false}]){
    assert.throws(()=>advance(s,'Law',{...opt,...patch}));
  }
});

test('Willpower advancement retains spent marks and locks boxes above the new rating', () => {
  const s=award(blank(),5);
  s.willBoxes[1]=2;
  s.willBoxes[7]=1;
  const next=advance(s,'Willpower');
  assert.deepEqual(next.willBoxes,[1,2,1,1,1,1,0,0,0,0]);
  assert.equal(next.willpower,6);
  assert.equal(balance(next),0);
});
