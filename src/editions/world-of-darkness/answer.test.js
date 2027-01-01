import test from 'node:test';
import assert from 'node:assert/strict';
import { readAnswer, readJson, request } from './answer.js';
import { MOST, blank, emptied, normalize, validate, willpower } from './schema.js';

const example=what=>request(what).slice(request(what).indexOf('{'),request(what).lastIndexOf('}')+1);

test('the request stays a message, and its own example is a valid answer',()=>{
  for (const what of ['sheet','book','both']) assert.ok(request(what).length<4800,String(request(what).length));
  const {sheet,unsure}=readAnswer(example('sheet'));
  assert.equal(validate(sheet).valid,true);
  assert.deepEqual(sheet.game,{name:'Vampire: The Masquerade',edition:'2nd Edition'});
  assert.deepEqual(sheet.sections.map(s=>s.kind),['fields','ratings','named','pool','health','list','notes','table']);
  assert.deepEqual(sheet.sections[1].rows[0],{name:'Strength',value:3,used:0,text:'speciality or empty'});
  assert.deepEqual(sheet.sections[3].rows[0],{name:'Willpower',value:6,used:1,text:''});
  assert.equal(willpower(sheet),6);
  assert.deepEqual(sheet.sections[7].rows[0].cells,['Knife','4','Strength + 1']);
  assert.equal(sheet.guide[0].page,'104');
  assert.equal(unsure.length,1);
});

test('answers are read as chats and phones deliver them',()=>{
  const good='{"game":"Wraith","sections":[{"title":"A","kind":"ratings","rows":[["Wits {x}",2]]}]}';
  for (const answer of [good,'Here you go {smile}:\n```json\n'+good+'\n```\nShall I go on?',good.replace(']]}]}',']],}],}'),
    good.replace(/"/g,(q,i)=>i%2?'“':'”'),'\ufeff'+good]) assert.equal(readAnswer(answer).sheet.sections[0].rows[0].value,2,answer);
  assert.throws(()=>readJson(good.slice(0,-9)),e=>e.cut===true);
  assert.throws(()=>readJson(''),/Paste/);
  assert.throws(()=>readJson('I cannot see a file.'),/not the answer/);
  assert.throws(()=>readJson('{"sections":[1 2]}'),/mistake/);
  assert.throws(()=>readAnswer('{"sections":[]}'),/no traits/);
  assert.throws(()=>readAnswer('{"sections":[null,{"title":"x"}]}'),/no traits/);
});

test('whatever an answer holds, the sheet is valid and within bounds',()=>{
  const rows=Array.from({length:500},(_,i)=>['Trait '+i,i%7]);
  const wild={game:{a:1},edition:null,name:['x'],guide:[null,'x',{title:5,text:'y'.repeat(9999)}],unsure:[1,'  ','a'],sections:[
    {title:'x'.repeat(500),kind:'__proto__',rows:[['a','b'],null,7,{name:'c',text:{}}]},
    {title:'Path',kind:'Ratings',low:'1',high:'zebra',rows:[['Humanity','7'],['Low',-4],['Far',1e9],['None','many']]},
    {kind:'pool',high:10,rows:[['Blood',20,99],['Rage','','']]},
    {kind:'health',rows:[['Hurt',-1,9]]},{kind:'table',rows:[['a'],{Name:'b'}]},{kind:'table',columns:Array(30).fill('c'),rows:[[]]},
    ...Array.from({length:60},()=>({kind:'ratings',rows})),
  ]};
  const {sheet,unsure}=readAnswer(JSON.stringify(wild));
  assert.equal(validate(sheet).valid,true);
  assert.match(unsure[0],/longer/);
  const [odd,path,pool,health]=sheet.sections;
  assert.equal(odd.kind,'fields');
  assert.deepEqual(path.rows.map(r=>r.value),[7,1,MOST.rating,1]);
  assert.deepEqual([pool.high,pool.rows[0].used],[20,20]);
  assert.equal(health.rows[0].used,3);
  assert.equal(health.rows[0].text,'-1');
  assert.ok(sheet.sections.length<=MOST.sections && sheet.sections.reduce((n,s)=>n+s.rows.length,0)<=MOST.items);
});

test('normalising twice changes nothing, and damaged sheets are refused',()=>{
  const sheet=blank();
  assert.deepEqual(normalize(sheet),sheet);
  assert.deepEqual(normalize({...sheet,later:{keep:1}}).later,{keep:1});
  for (const edit of [s=>{s.sections=null;},s=>{s.sections[1].rows[0].value=9;},s=>{s.sections[1].rows[0].name=null;},s=>{s.sections[0].kind='toString';},
    s=>{s.sections.at(-2).rows[0].cells.pop();},s=>{s.game=null;},s=>{s.guide=[{}];},s=>{s.page4={};},s=>{s.page4.cabal.members=[{id:'a'}];},s=>{s.xpLog=[{}];}]) {
    const broken=structuredClone(sheet);
    edit(broken);
    assert.equal(validate(broken).valid,false,String(edit));
  }
});

test('a known game gives a blank sheet without the old character',()=>{
  const {sheet}=readAnswer(example('sheet').replace('character name, or empty','Ada'));
  const next=emptied(sheet), text=JSON.stringify(next);
  assert.equal(validate(next).valid,true);
  assert.ok(!/Ada|Brujah|Allies|Knife|name of a ritual/.test(text),text);
  assert.equal(next.sections[1].rows[0].value,1);
  assert.equal(next.sections[4].rows[1].text,'-1');
  assert.deepEqual([next.game,next.guide],[sheet.game,sheet.guide]);
});
