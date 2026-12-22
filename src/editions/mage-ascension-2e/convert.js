import { blank, backgrounds, traditions } from './schema.js';
import { state } from './combat.js';
import { DEFAULT_SHEET } from '../mage-ascension-unconfirmed/defaultSheet.js';
import { defaultM20 } from '../mage-ascension-m20/schema.js';
import { attributes, primaryAbilities } from '../mage-ascension-m20/creation.js';

const text = value => typeof value === 'string';
const rating = (value,min=0,max=5) => Number.isInteger(value) && value>=min && value<=max;
const key = name => name.trim().toLowerCase();

// Consume only fields actually accounted for. Unknown extensions and overflow
// stay on the original. Array indices are one-based in the player-facing report.
function report(value,defaults,path,losses) {
  if (value===defaults) return;
  if (value && typeof value==='object' && defaults && typeof defaults==='object'
      && Array.isArray(value)===Array.isArray(defaults)) {
    for (const [k,v] of Object.entries(value)) {
      const next=Array.isArray(value)?path+'['+(Number(k)+1)+']':path?path+'.'+k:k;
      report(v,Object.hasOwn(defaults,k)?defaults[k]:undefined,next,losses);
    }
  } else losses.push(path+' = '+JSON.stringify(value));
}

function convert(source,m20) {
  const sheet=blank(), left=structuredClone(source), notes=[];
  const losses=['Review the new sheet with your Storyteller. Foci need assignment by Sphere. XP totals are reference text only and grant no spendable XP.'];
  function copy(from,k,to,name=k,valid=text) {
    if (Object.hasOwn(from,k) && valid(from[k])) {
      to[name]=from[k];
      delete from[k];
    }
  }
  function note(from,k,label) {
    if (!text(from[k]) || !from[k].trim()) return;
    notes.push(label+'\n'+from[k]);
    delete from[k];
  }
  for (const name of ['name','concept','chronicle']) copy(left.identity,name,sheet.identity);
  copy(left,'appearance',sheet);
  note(left,'history','History');
  note(left,'notes','Notes');
  let nextBackground=0;
  function background(name,value) {
    if (!text(name)||!name.trim()||!rating(value)||nextBackground>=sheet.backgrounds.length) return false;
    sheet.backgrounds[nextBackground++]={name,value};
    return true;
  }

  if (m20) {
    for (const name of ['player','nature','demeanor','essence']) copy(left.identity,name,sheet.identity);
    const aliases={Euthanatoi:'Euthanatos','Society of Ether':'Sons of Ether',Orphans:'Orphan'};
    const affiliation=left.identity.affiliation;
    if (Object.hasOwn(aliases,affiliation)) {
      sheet.identity.tradition=aliases[affiliation];
      losses.push('Review Tradition mapping from '+affiliation+' to '+sheet.identity.tradition+'.');
      delete left.identity.affiliation;
    } else copy(left.identity,'affiliation',sheet.identity,'tradition',v=>Object.hasOwn(traditions,v));
    copy(left,'avatarDescription',sheet.page4);
    for (const [group,names] of Object.entries(attributes)) {
      for (const name of names) copy(left.attributes[group],name,sheet.attributes,name,v=>rating(v,1));
    }
    for (const [group,names] of Object.entries(primaryAbilities)) {
      for (const name of names) {
        if (Object.hasOwn(sheet.abilities,name)) copy(left.abilities[group],name,sheet.abilities,name,v=>rating(v));
      }
    }
    for (const name of Object.keys(sheet.spheres)) copy(left.spheres,name,sheet.spheres,name,v=>rating(v));
    for (const name of backgrounds) {
      const value=left.backgrounds[name];
      if (value && background(name,value)) delete left.backgrounds[name];
    }
    copy(left,'arete',sheet,'arete',v=>rating(v,1,10));
    for (const k of ['quintessence','paradox']) copy(left,k,sheet,k,v=>rating(v,0,10));
    const {permanent,current}=left.willpower;
    if (rating(permanent,1,10)) {
      sheet.willpower=permanent;
      sheet.willBoxes=sheet.willBoxes.map((_,i)=>i<current?1:i<permanent?2:0);
      delete left.willpower.current;
      delete left.willpower.permanent;
    } else losses.push('Zero permanent Willpower is unavailable. The copy starts at 5/5.');
    if (left.health.some(Boolean)) {
      losses.push('Review wounds. Bashing and Lethal become temporary normal injuries. Aggravated stays aggravated. Only seven levels fit.');
      notes.push('M20 wounds by level\n'+left.health.map(v=>v||'–').join(' · '));
      sheet.health=sheet.health.map((_,i)=>left.health[i]?1:0);
      sheet.combat=state(sheet);
      sheet.health.forEach((_,i)=>{
        if (left.health[i]==='Aggravated') sheet.combat.wounds[i]='Aggravated';
        delete left.health[i];
      });
    }
    const {earned,spent}=left.experience;
    if (earned||spent) sheet.experience='M20 earned '+earned+' · spent '+spent;
    delete left.experience.earned;
    delete left.experience.spent;
    note(left.focus,'paradigm','Paradigm');
    note(left.focus,'practice','Practice');
    left.focus.instruments.forEach((_,i)=>note(left.focus.instruments,i.toString(),'Instrument '+(i+1)));
    for (const name of ['specialties','secondaryAbilities','otherTraits','merits','flaws','equipment']) {
      note(left,name,'M20 '+name);
    }
  } else {
    losses.push('Appearance and Perception start at 1. Composure and Resolve are different traits. Legacy health, Willpower and Paradox marks require manual review. The copy starts healthy with 5/5 Willpower and zero Paradox.');
    copy(left.identity,'tradition',sheet.identity);
    copy(left.identity,'tutor',sheet.identity,'mentor');
    note(left.identity,'paradigm','Paradigm');
    note(left.identity,'avatar','Avatar');
    for (const name of ['trueAge','apparentAge','dob','awakening']) copy(left,name,sheet);
    for (const [group,names] of Object.entries({physical:['Strength','Dexterity','Stamina'],
      social:['Charisma','Manipulation'],mental:['Intelligence','Wits']})) {
      for (const name of names) copy(left[group],name,sheet.attributes,name,v=>rating(v,1));
    }
    function matchRows(rows,label,target) {
      const names=new Map(Object.keys(target).map(n=>[key(n),n]));
      const counts=new Map();
      for (const row of rows) if (text(row?.[label])) {
        const id=key(row[label]);
        counts.set(id,(counts.get(id)||0)+1);
      }
      for (const row of rows) {
        if (!text(row?.[label])) continue;
        const id=key(row[label]), name=names.get(id);
        if (!name || counts.get(id)!==1 || !rating(row.value)) {
          if (row.value || row.spec) losses.push('Unmapped or ambiguous '+label+' · '+(row[label]||'unnamed')+' · review the source row below.');
          continue;
        }
        target[name]=row.value;
        if (label==='label') copy(row,'spec',sheet.specialities,name);
        delete row[label];
        delete row.value;
      }
    }
    matchRows([...left.physSkills,...left.socSkills,...left.mentSkills],'label',sheet.abilities);
    matchRows(left.spheres,'name',sheet.spheres);
    for (const row of left.backgrounds) {
      if (background(row?.name,row?.value)) { delete row.name;delete row.value; }
    }
    for (const [k,to] of [['arete','arete'],['quint','quintessence']]) {
      const marks=left[k], dots=marks.filter(Boolean).length;
      if (marks.every(v=>typeof v==='boolean')&&rating(dots,k==='arete'?1:0,10)) {
        sheet[to]=dots;
        delete left[k];
      } else losses.push('Check '+k+' marks. The copy starts at '+sheet[to]+'.');
    }
    for (const k of ['gearCarried','equipmentOwned']) {
      if (left[k].every(text)) {
        sheet[k]=left[k].concat(Array(Math.max(0,sheet[k].length-left[k].length)).fill(''));
        delete left[k];
      }
    }
    left.weapons.forEach((row,i)=>{
      if (!row||!sheet.weapons[i]) return;
      copy(row,'name',sheet.weapons[i],'Weapon');
      copy(row,'dmg',sheet.weapons[i],'Damage');
    });
    for (const [k,title,points] of [['merits','Merit','Cost'],['flaws','Flaw','Bonus']]) {
      left[k].forEach((row,i)=>{
        if (!sheet[k][i]||!text(row?.name)||!row.name.trim()) return;
        copy(row,'name',sheet[k][i],title);
        if (rating(row.value,0,10)) {
          sheet[k][i][points]=String(row.value);
          delete row.value;
        }
      });
    }
    for (const [k,label] of [['xpTotal','Total'],['xpSpent','Spent']]) {
      if (text(left[k])||Number.isSafeInteger(left[k])) {
        if (left[k]!=='') sheet.experience+=(sheet.experience?' · ':'')+label+' '+left[k];
        delete left[k];
      }
    }
  }
  if (notes.length) {
    sheet.conversionNotes=notes.join('\n\n');
    losses.push('Sheet I retains source text in Conversion notes. Review it before sharing the copy. These notes do not grant traits or equipment.');
  }
  const cap=Math.min(sheet.arete,sheet.willpower);
  const above=Object.keys(sheet.spheres).filter(name=>sheet.spheres[name]>cap);
  if (above.length) losses.push('Ratings retained above usable Arete ('+cap+'). Check '+above.join(', ')+'.');
  report(left,m20?defaultM20():DEFAULT_SHEET,'',losses);
  return {sheet,losses};
}

export const fromLegacy={sourceVersion:1,targetVersion:1,convert:source=>convert(source,false)};
export const fromM20={sourceVersion:1,targetVersion:1,convert:source=>convert(source,true)};
