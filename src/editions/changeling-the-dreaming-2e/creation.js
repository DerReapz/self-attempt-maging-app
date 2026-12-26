import { attributeCap, attributes, abilities, backgrounds, blank, bonus, choices, houses, identityNames, kiths, maxBruised, realms, seemings, tracks, validate } from './schema.js';
import { arts } from './arts.js';
import { closed, conflicts, prices } from './traits.js';
import { settle } from './tracks.js';

// Creation chart p. 122, explained on pp. 118-121.
export const pools={attributes:[7,5,3], abilities:[13,9,5]};
export const points={backgrounds:5, arts:3, realms:5, freebies:15, flaws:7};
export const costs={attributes:5, abilities:2, backgrounds:1, arts:5, realms:3, glamour:3, willpower:2};

const sum=values=>values.reduce((a,b)=>a+b,0);
const lists={attributes:Object.values(attributes).flat(), abilities:Object.values(abilities).flat(), backgrounds, arts:Object.keys(arts), realms};
const sections=Object.keys(lists);

export function draft() {
  const {identity,specialities}=blank();
  const none=()=>Object.fromEntries(sections.map(key=>[key,{}]));
  // `own` holds the dots of the chart and `extras` what the freebies add.
  return {identity,specialities,threshold:'',own:none(),merits:[],flaws:[],extras:{...none(),glamour:0,willpower:0}};
}

// What the sheet says about a kith. The rulebook has the full text.
export function birthrights(identity) {
  const kith=kiths[identity.kith];
  if (!kith) return '';
  return kith.birthrights.join(', ')+' / '+kith.frailty+' (p. '+kith.page+')';
}

// The two layers stay apart, so going back a step can never create free dots.
export function evaluate(d) {
  const sheet=blank(), errors={}, warnings=[];
  const fail=(step,reason)=>(errors[step]??=[]).push(reason);
  const {kith,seeming,house}=d.identity;
  sheet.identity={...d.identity};
  sheet.specialities={...d.specialities};
  sheet.threshold=d.threshold;
  sheet.birthrights=birthrights(d.identity);

  for (const key of ['name','court','seelieLegacy','unseelieLegacy','house','seeming','kith']) {
    const value=d.identity[key], label=identityNames[key]??key;
    // Only the sidhe are born into a house.
    if (!value.trim() && key==='house' && kith!=='Sidhe') continue;
    if (!value.trim()) fail('Identity',choices[key]?'Choose '+(key==='unseelieLegacy'?'an ':'a ')+label+'.':'Enter a '+label+'.');
    else if (choices[key] && !choices[key].includes(value)) fail('Identity','Choose a listed '+label+'.');
  }
  if (house && house!=='Unaffiliated' && kith && kith!=='Sidhe') warnings.push('House · a commoner needs the Storyteller’s permission to belong to one.');
  if (houses[house] && !houses[house].page) warnings.push('House '+house+' · the rulebook only shows its arms. Agree on its boon and flaw with your Storyteller.');
  if (!d.threshold.trim()) warnings.push('No Musing or Ravaging Threshold yet. It can be added on the sheet.');

  for (const [section,groups] of [['attributes',attributes],['abilities',abilities]]) {
    const totals=Object.values(groups).map(list=>sum(list.map(n=>d.own[section][n]||0))).sort((a,b)=>b-a);
    if (totals.join()!==pools[section].join()) fail(section==='attributes'?'Attributes':'Abilities','Allocate '+pools[section].join(' / ')+' in any priority order.');
  }
  if (Object.values(d.own.abilities).some(v=>v>3)) fail('Abilities','Start with at most three dots per Ability. Freebies can go further.');
  for (const [section,step,label] of [['backgrounds','Backgrounds','Background points'],['arts','Arts & Realms','dots of Arts'],['realms','Arts & Realms','dots of Realms']]) {
    const spent=sum(Object.values(d.own[section]));
    if (spent!==points[section]) fail(step,'Spend '+points[section]+' '+label+'. '+spent+' spent.');
  }

  // The kith's own dots come last, and only they may pass five.
  const total=(section,name)=>(d.own[section][name]||0)+(d.extras[section][name]||0), gift=bonus(d.identity);
  for (const section of sections) for (const name of lists[section]) {
    if (total(section,name)+(section==='attributes'?1:0)>5) fail('Freebies',name+' cannot pass five.');
  }
  for (const name of lists.attributes) sheet.attributes[name]=Math.min(attributeCap(d.identity,name),1+total('attributes',name)+(gift[name]??0));
  for (const section of ['abilities','realms']) for (const name of lists[section]) sheet[section][name]=Math.min(5,total(section,name));
  for (const section of ['backgrounds','arts']) {
    const owned=lists[section].map(name=>({name,value:Math.min(5,total(section,name))})).filter(row=>row.value);
    sheet[section]=[...owned,...sheet[section].slice(owned.length)];
  }

  const taken={merits:new Set(),flaws:new Set()}, listed=[];
  for (const [kind,label] of [['merits','Merit'],['flaws','Flaw']]) for (const {name,points:cost} of d[kind]) {
    const known=prices(kind,name), {low,high}=known??{low:1,high:7};
    if (!name.trim()) {fail('Merits','Name each Merit and Flaw, or remove it.');continue;}
    if (!Number.isInteger(cost) || cost<low || cost>high) fail('Merits',name+' is worth '+(low===high?low:low+' to '+high)+'.');
    if (taken[kind].has(name)) fail('Merits',name+' is listed twice.');
    if (closed[kith]?.includes(name)) fail('Merits',name+' is not open to '+(kith==='Sidhe'?'the sidhe':'a sluagh')+'.');
    taken[kind].add(name);
    listed.push(name+' ('+label+' '+cost+')');
  }
  const has=name=>taken.merits.has(name) || taken.flaws.has(name);
  for (const [a,b] of conflicts) if (has(a) && has(b)) fail('Merits',a+' and '+b+' cannot go together.');
  if (taken.merits.has('Winged') && taken.flaws.has('Winged')) fail('Merits','Choose Winged as a Merit or as a Flaw.');
  if (has('Short') && kith==='Troll' && seeming!=='Childling') fail('Merits','Of the trolls, only childlings can be Short.');
  if (has('Disfigured')) sheet.attributes.Appearance=0;
  if (has('Surreal Beauty') && sheet.attributes.Appearance<5) fail('Merits','Surreal Beauty needs Appearance 5.');
  sheet.otherTraits=[...listed,...sheet.otherTraits.slice(listed.length)];
  sheet.extraBruised=Math.min(maxBruised,(kiths[kith]?.bruised?.[seeming]??0)+(has('Huge Size')?1:0));

  for (const [name,text] of [['Treasures','treasure'],['Chimera (Companion)','companion'],['Chimera (Item)','chimerical item']]) {
    if (total('backgrounds',name)) warnings.push(name+' · agree on the '+text+' with your Storyteller and write it on Sheet II.');
  }

  const start=seemings[seeming]??{glamour:0,willpower:0,banality:0};
  for (const key of tracks) {
    sheet[key]=start[key]+(d.extras[key]||0);
    if (sheet[key]>10) fail('Freebies',key[0].toUpperCase()+key.slice(1)+' cannot pass ten.');
  }
  sheet.banality=start.banality+(houses[house]?.banality??0);

  const worth=kind=>sum(d[kind].map(row=>row.points||0)), gained=Math.min(points.flaws,worth('flaws'));
  if (worth('flaws')>points.flaws) warnings.push('Flaws give at most '+points.flaws+' freebie points, however many you take.');
  const spent=sum(sections.map(section=>sum(Object.values(d.extras[section]))*costs[section]))
    +sum(tracks.map(key=>(d.extras[key]||0)*costs[key]))+worth('merits');
  const left=points.freebies+gained-spent;
  if (left) fail('Freebies',left<0?'Over budget by '+(-left)+'.':'Spend the remaining '+left+' freebie point'+(left===1?'':'s')+'.');
  const ready=settle(sheet);
  for (const error of validate(ready).errors) fail('Review',error);
  return {sheet:ready,errors,warnings,spent,gained,left,valid:!Object.keys(errors).length};
}
