import { attributes, abilities, auspices, backgrounds, blank, breeds, choices, giftLines, identityNames, renown, riteLines, strange, tracks, tribes, validate } from './schema.js';
import { findGift, findRite, listsOf, riteLevels } from './gifts.js';
import { settle } from './tracks.js';

// Creation chart p. 77, explained on pp. 78-84.
export const pools={attributes:[7,5,3], abilities:[13,9,5]};
export const points={backgrounds:5, freebies:15};
export const costs={attributes:5, abilities:2, backgrounds:1, gifts:7, rage:1, gnosis:2, willpower:1};

const sum=values=>values.reduce((a,b)=>a+b,0);
const flat={attributes:Object.values(attributes).flat(), abilities:Object.values(abilities).flat()};

export function draft() {
  const {identity,specialities}=blank();
  const none=()=>({attributes:{},abilities:{},backgrounds:{}});
  // `own` holds the dots of the chart and `extras` what the freebies add.
  return {identity,specialities,deformity:'',own:none(),gifts:{breed:'',auspice:'',tribe:''},renown:{},rites:[],
    extras:{...none(),gifts:[],rage:0,gnosis:0,willpower:0}};
}
// Backgrounds this character may not take.
export const barred=d=>[...tribes[d.identity.tribe]?.without??[],...d.identity.breed==='Metis' && d.deformity.trim()==='Hairless'?['Pure Breed']:[]];

// The two layers stay apart, so going back a step can never create free dots.
export function evaluate(d) {
  const sheet=blank(), errors={}, warnings=[];
  const fail=(step,reason)=>(errors[step]??=[]).push(reason);
  const {breed,auspice,tribe}=d.identity;
  sheet.identity={...d.identity};
  sheet.specialities={...d.specialities};

  for (const key of ['name','concept','breed','auspice','tribe']) {
    const label=(identityNames[key]??key).toLowerCase();
    if (!d.identity[key].trim()) fail('Identity',choices[key]?'Choose '+(key==='auspice'?'an ':'a ')+label+'.':'Enter a '+label+'.');
    else if (choices[key] && !choices[key].includes(d.identity[key])) fail('Identity','Choose a listed '+label+'.');
  }
  if (tribes[tribe]?.breed && breed && breed!==tribes[tribe].breed) fail('Identity','Every one of the '+tribe+' is '+tribes[tribe].breed+'.');
  if (breed==='Metis') {
    sheet.deformity=d.deformity;
    if (!d.deformity.trim()) fail('Identity','A metis has a deformity. Choose or describe one.');
  }

  for (const [section,groups] of [['attributes',attributes],['abilities',abilities]]) {
    const title=section==='attributes'?'Attributes':'Abilities';
    const totals=Object.values(groups).map(list=>sum(list.map(n=>d.own[section][n]||0))).sort((a,b)=>b-a);
    if (totals.join()!==pools[section].join()) fail(title,'Allocate '+pools[section].join(' / ')+' in any priority order.');
  }
  if (Object.values(d.own.abilities).some(v=>v>3)) fail('Abilities','Start with at most three dots per Ability. Freebies can go further.');
  const odd=breed==='Lupus'?strange.filter(name=>d.own.abilities[name]):[];
  if (odd.length) fail('Abilities','A lupus can only learn '+odd.join(', ')+' with freebies.');

  const total=(section,name)=>(d.own[section][name]||0)+(d.extras[section][name]||0);
  const spentHere=sum(Object.values(d.own.backgrounds));
  if (spentHere!==points.backgrounds) fail('Backgrounds','Spend five points. '+spentHere+' spent.');
  for (const name of barred(d)) if (total('backgrounds',name)) fail('Backgrounds',(tribes[tribe]?.without?.includes(name)?'The '+tribe:'A hairless metis')+' cannot take '+name+'.');
  const least=tribes[tribe]?.least;
  if (least && (d.own.backgrounds[least[0]]||0)<least[1]) fail('Backgrounds','The '+tribe+' put at least three of the five points in '+least[0]+'.');

  for (const name of flat.attributes) sheet.attributes[name]=1+total('attributes',name);
  for (const name of flat.abilities) sheet.abilities[name]=total('abilities',name);
  const owned=backgrounds.map(name=>({name,value:total('backgrounds',name)})).filter(r=>r.value);
  owned.slice(0,sheet.backgrounds.length).forEach((row,i)=>{sheet.backgrounds[i]=row;});
  if (owned.length>sheet.backgrounds.length) fail('Freebies','The sheet has room for five Backgrounds.');
  for (const [name,value] of [...Object.entries(sheet.attributes),...Object.entries(sheet.abilities),...owned.map(r=>[r.name,r.value])]) {
    if (value>5) fail('Freebies',name+' cannot pass five.');
  }

  // One Level One Gift from each list, then any the freebies buy.
  const first=Object.entries(d.gifts), lists=listsOf(d.identity);
  for (const [key,name] of first) {
    const gift=name && findGift(name,{[key]:d.identity[key]});
    if (!name) fail('Gifts','Choose a Gift for the '+key+'.');
    else if (gift?.group!==d.identity[key] || gift.level!==1) fail('Gifts',name+' is not a Level One Gift of the '+(d.identity[key]||key)+'.');
  }
  for (const name of d.extras.gifts) {
    const gift=findGift(name,d.identity);
    if (!lists.includes(gift?.group) || gift.level!==1) fail('Gifts',name+' is not a Level One Gift of this breed, auspice or tribe.');
  }
  const known=[...first.map(([,name])=>name).filter(Boolean),...d.extras.gifts];
  if (new Set(known).size!==known.length) fail('Gifts','Choose a different Gift. One of them is listed twice.');
  if (known.length>giftLines) fail('Gifts','The sheet has room for ten Gifts.');
  known.slice(0,giftLines).forEach((name,i)=>{sheet.gifts[i]=name;});

  // Rites come from the Background (p. 113).
  const dots=total('backgrounds','Rites'), learned=riteLevels(d.rites);
  if (learned>dots) fail('Gifts','Rites '+dots+' covers '+dots+(dots===1?' level':' levels')+' of rites. '+learned+' chosen.');
  else if (learned<dots) warnings.push('Rites '+dots+' still has room for '+(dots-learned)+(dots-learned===1?' level':' levels')+' of rites. Two minor rites count as one level.');
  for (const name of d.rites) {
    const level=findRite(name)?.level;
    if (level===undefined) fail('Gifts',name+' is not in the rulebook. Add your own rites on the finished sheet.');
    else if (level>sheet.abilities.Rituals) fail('Gifts',name+' needs Rituals '+level+'.');
  }
  if (new Set(d.rites).size!==d.rites.length || d.rites.length>riteLines) fail('Gifts','Remove the rite that is listed twice.');
  d.rites.slice(0,riteLines).forEach((name,i)=>{sheet.rites[i]=name;});
  if (total('backgrounds','Fetish')) warnings.push('Fetish · agree on the fetish with your Storyteller and write it on Sheet II.');

  const moon=auspices[auspice];
  if (moon) renown.forEach((name,i)=>{sheet.renown[name]=moon.any?d.renown[name]||0:moon.ranks[0][i];});
  if (moon?.any && sum(Object.values(sheet.renown))!==moon.any[0]) fail('Identity','Divide three Renown between Glory, Honor and Wisdom.');

  const start={rage:moon?.rage??0, gnosis:breeds[breed]?.gnosis??0, willpower:tribes[tribe]?.willpower??0};
  for (const key of tracks) {
    sheet[key]=start[key]+(d.extras[key]||0);
    if (sheet[key]>10) fail('Freebies',key[0].toUpperCase()+key.slice(1)+' cannot pass ten.');
  }
  const spent=sum(['attributes','abilities','backgrounds'].map(section=>sum(Object.values(d.extras[section]))*costs[section]))
    +d.extras.gifts.length*costs.gifts+sum(tracks.map(key=>(d.extras[key]||0)*costs[key]));
  const left=points.freebies-spent;
  if (left) fail('Freebies',left<0?'Over budget by '+(-left)+'.':'Spend the remaining '+left+' freebie point'+(left===1?'':'s')+'.');
  const ready=settle(sheet);
  for (const error of validate(ready).errors) fail('Review',error);
  return {sheet:ready,errors,warnings,spent,left,start,valid:!Object.keys(errors).length};
}
