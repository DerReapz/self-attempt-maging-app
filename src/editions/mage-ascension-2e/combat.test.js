import test from 'node:test';
import assert from 'node:assert/strict';
import { blank,validate } from './schema.js';
import { state,classify,act,actionInfo,blocked,roll,baseDamage,weapon,turn,natural,injury,soak,heal,
  penalty,gaps,manualMark,moves,equip,spendMagic,times } from './combat.js';

const nine=()=>0.85, one=()=>0;
const move=name=>moves.find(m=>m[0]===name);
const start=()=>turn(blank());
const life={self:true,successes:2,count:2,vulgar:true};
const mage=()=>({...start(),arete:2,spheres:{...blank().spheres,Life:2},quintessence:3});

test('ones cancel successes, excess botches except for soak/damage, specialty tens repeat',()=>{
  const rng=(...values)=>()=>values.shift();
  assert.deepEqual(roll(2,6,{rng:rng(0,.5)}),{hits:0,botch:false,text:'2d10 vs 6 [1 6] → 0'});
  assert.equal(roll(1,6,{rng:one}).botch,true);
  assert.equal(roll(1,6,{safe:true,rng:one}).botch,false);
  assert.equal(roll(1,6,{specialty:true,rng:rng(.95,.95,.6)}).hits,3);
});
test('initiative is once per turn, botch loses actions and magick refreshes next turn',()=>{
  const init=['Initiative','Alertness',4];
  const s=act(start(),init,{},one);
  assert.equal(s.combat.initiative,-1);
  assert.throws(()=>act(s,move('Punch')));
  assert.throws(()=>spendMagic(s));
  const next=act(turn(s),init,{},nine);
  assert.equal(next.combat.initiative,1);
  assert.throws(()=>act(next,init));
  assert.throws(()=>spendMagic(spendMagic(next)));
  assert.equal(turn(spendMagic(next)).combat.magic,false);
});
test('armour class five grants six dice and raises only Dex difficulty by four',()=>{
  const s=equip(start(),5);
  assert.equal(actionInfo(s,['Dodge','Dodge',6]).difficulty,10);
  assert.equal(actionInfo(s,['Initiative','Alertness',4]).difficulty,4);
  assert.equal(soak(s,7,'Normal',false,nine).health[0],0);
  assert.equal(soak(s,2,'Normal',false,one).health[1],1);
});
test('post-dodge firearm and Do hits add damage, crossbows and ordinary strikes do not',()=>{
  const s=start();s.attributes.Dexterity=3;s.abilities.Do=1;
  for(const [name,dice] of [['Punch',1],['Knife',2],['Crossbow',5],['Light revolver',6],['Do punch',6],['Body slam',1]]){
    const r=act(s,move(name),{opposed:name==='Body slam'?0:1},nine);
    assert.ok(r.combat.log[0].includes('damage '+dice+'d10'),name);
    assert.deepEqual(r.health,blank().health);
  }
  assert.match(act(s,move('Punch'),{opposed:3},nine).combat.log[0],/miss/);
  assert.match(act(s,move('Grapple'),{},nine).combat.log[0],/Pin/);
  assert.match(act(start(),move('Body slam'),{},nine).combat.log[0],/2 self-damage/);
  assert.throws(()=>act(start(),move('Do punch')));
});
test('custom weapons require recognisable values and never execute free text',()=>{
  const s=start();
  assert.equal(baseDamage(s,'Strength + 2'),3);
  assert.equal(baseDamage(s,'special'),null);
  assert.throws(()=>act(s,weapon({Weapon:'Staff',Difficulty:'',Damage:'2'},'Melee')));
  assert.throws(()=>act(s,weapon({Weapon:'Staff',Difficulty:'6',Damage:'?'},'Melee')));
});
test('legacy holes and permanent marks require manual review, clearing removes metadata',()=>{
  const old=blank();old.health[1]=2;
  assert.equal(validate(old).valid,true);
  assert.equal(gaps(old),true);
  assert.throws(()=>injury(old,1,'Normal'));
  const s=manualMark(turn(old),0);
  assert.equal(state(s).wounds[1],'Normal');
  assert.throws(()=>natural(s));
  assert.equal(manualMark(s,1).combat.wounds[1],'');
  assert.equal(old.combat,undefined);
});
test('stunning is optional, lasts one turn, and compares net loss with Stamina',()=>{
  assert.equal(injury(start(),1,'Normal',true).combat.stunNext,false);
  assert.equal(injury(start(),2,'Normal').combat.stunNext,false);
  const s=turn(injury(start(),2,'Normal',true));
  assert.equal(blocked(s),'Stunned');
  assert.equal(blocked(turn(s)),'');
});
test('injury through death and cumulative rest use the last marked box',()=>{
  let s=injury(start(),7,'Aggravated');
  assert.equal(blocked(s),'Incapacitated');
  const dead=injury(s,1,'Normal');
  assert.equal(blocked(dead),'Dead');
  assert.throws(()=>natural(dead));
  assert.throws(()=>heal(dead,{...life,self:false}));
  assert.deepEqual(times,['1 day','3 days','1 week','1 month','3 months','3 months','3 months']);
  for(const n of [5,2,2,1,1,0,0]){
    s=natural(s);assert.equal(penalty(s),n);assert.equal(validate(s).valid,true);
  }
  assert.throws(()=>natural(s));
});
test('Life charges only aggravated levels, checks vulgarity, available resources and treatment history',()=>{
  const s=injury(injury(mage(),2,'Normal'),1,'Aggravated');
  assert.throws(()=>heal(s,{...life,vulgar:false}));
  assert.throws(()=>heal(s,{...life,successes:1}));
  assert.throws(()=>heal({...s,quintessence:0},life));
  assert.throws(()=>heal(spendMagic(s),life));
  const result=heal(s,life);
  assert.equal(result.quintessence,2);
  assert.equal(result.combat.magic,true);
  assert.equal(result.health[0],1);
  assert.equal(s.quintessence,3);
  assert.throws(()=>heal(turn(result),{...life,count:1}));
  assert.equal(heal(turn(result),{...life,count:1,permission:true}).health[0],0);
  assert.throws(()=>heal(injury(mage(),2,'Natural only'),life));
  assert.equal(heal(s,{...life,self:false}).quintessence,3);
});
test('bounded history and invalid imported combat state',()=>{
  let s=start();
  for(let i=0;i<25;i++) s=turn(s);
  assert.equal(s.combat.log.length,20);
  assert.ok(validate(s).valid);
  for(const change of [{dead:true},{turn:-1},{log:[{}]},{armour:6},{wounds:[]},{initiative:'5'}])
    assert.equal(validate({...s,combat:{...s.combat,...change}}).valid,false);
});
test('correcting an imported wound preserves its mark and enforces the selected restriction',()=>{
  const original=mage();original.health=[1,2,1,0,0,0,0];delete original.combat;
  const corrected=classify(original,2,'Natural only');
  assert.deepEqual(corrected.health,original.health);
  assert.equal(validate(corrected).valid,true);
  assert.throws(()=>heal(corrected,{...life,count:1}));
  assert.throws(()=>classify(original,3,'Normal'));
  assert.equal(natural(corrected).health[1],2);
});
