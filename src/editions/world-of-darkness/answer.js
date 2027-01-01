// What the chat is asked, and how its answer becomes a sheet. ChatGPT turns a longer message
// into a file and may then treat it as reading matter, so the request stays below 5,000 letters.
import { kinds, sheetOf, validate } from './schema.js';

const about={
  both:'The attachment holds two things: a character sheet, and pages of the rulebook. Take the character and the layout from the sheet, and the guide and the ranges from the rulebook.',
  sheet:'The attachment is a character sheet, filled in or blank.',
  book:'The attachment holds pages of a rulebook. Design the blank character sheet that this game needs, with every trait at its lowest value.',
};
export const request=(what='sheet')=>`Please turn a World of Darkness character sheet into data for my own character app. ${about[what]}

Answer with one JSON object in a code block and nothing else. Do not shorten it, and never write "..." for something left out.

{
 "game": "Vampire: The Masquerade",
 "edition": "2nd Edition",
 "name": "character name, or empty",
 "sections": [
  {"title":"Identity","kind":"fields","rows":[["Clan","Brujah"],["Generation",""]]},
  {"title":"Physical Attributes","kind":"ratings","low":1,"high":5,"rows":[["Strength",3,"speciality or empty"]]},
  {"title":"Backgrounds","kind":"named","low":0,"high":5,"rows":[["Allies",2,""],["",0,""]]},
  {"title":"Advantages","kind":"pool","high":10,"rows":[["Willpower",6,1]]},
  {"title":"Health","kind":"health","rows":[["Bruised","",0],["Hurt","-1",0]]},
  {"title":"Rituals","kind":"list","rows":["name of a ritual"]},
  {"title":"Story","kind":"notes","rows":[["Goals","longer text"]]},
  {"title":"Weapons","kind":"table","columns":["Weapon","Difficulty","Damage"],"rows":[["Knife","4","Strength + 1"]]}
 ],
 "guide": [{"title":"Attributes","text":"7, 5 and 3 dots","page":"104"}],
 "unsure": ["Stamina could be 2 or 3"]
}

Rules:
1. Use only these kinds. "ratings" have names printed on the sheet: [name, dots, speciality]. "named" have names the player writes: [name, dots, note]; keep a few empty rows. "pool" is for points that are spent and regained, such as Willpower, Blood or Rage: [name, full rating, points spent]. "health" is [level, penalty, damage] with damage 0 none, 1 bashing, 2 lethal, 3 aggravated.
2. Keep every trait printed on the sheet, also those at zero, in the printed order and with the printed names. Make one section for each printed group.
3. Count filled dots carefully, row by row. "low" and "high" are the lowest and highest rating a character can have.
4. Leave empty what is empty. Invent nothing. List every value you had to guess under "unsure".
5. "guide" is how to create and improve a character: points for each step, freebie costs, experience costs, limits. Use short words of your own, numbers and page numbers. Do not copy sentences from the book. Leave it empty without rulebook pages.
6. Use straight double quotes, and no comments inside the JSON.`;

export const again='Your answer stopped before the end. Please send the complete JSON object again in one code block, with the shortest texts you can and nothing left out.';

const cut=()=>Object.assign(new Error('The answer stops before its end. Ask the chat to send all of it again.'),{cut:true});
// The end of the object that starts at `from`, without tripping over braces inside of texts.
function closing(text,from) {
  let depth=0, inside=false;
  for (let i=from;i<text.length;i++) {
    const c=text[i];
    if (inside) {if (c==='\\') i++; else if (c==='"') inside=false;}
    else if (c==='"') inside=true;
    else if (c==='{' || c==='[') depth++;
    else if ((c==='}' || c===']') && !--depth) return i+1;
  }
  return 0;
}
// Phones and chats like to change quotes and spaces, and to leave a comma before a bracket.
const repairs=[
  t=>t,
  t=>t.replace(/,(\s*[}\]])/g,'$1'),
  t=>t.replace(/[“”„]/g,'"').replace(/\u00a0/g,' ').replace(/,(\s*[}\]])/g,'$1'),
];
export function readJson(answer) {
  const text=String(answer ?? '').replace(/^\ufeff/,'');
  if (!text.trim()) throw new Error('Paste the answer of the chat first.');
  let open=false;
  for (const repair of repairs) {
    const tidy=repair(text);
    for (let at=tidy.indexOf('{');at>=0;at=tidy.indexOf('{',at+1)) {
      const end=closing(tidy,at);
      if (!end) {open ||= /"sections"|"game"/.test(tidy.slice(at)); break;}
      try {
        const value=JSON.parse(tidy.slice(at,end));
        if (Array.isArray(value?.sections)) return value;
      } catch { /* the next repair may help */ }
    }
  }
  if (open) throw cut();
  throw new Error(/sections/.test(text) ? 'The answer has a mistake in its form. Ask the chat to send it again as valid JSON in one code block.' :
    'This is not the answer the app asked for. Copy the whole code block that the chat wrote.');
}

const known={text:'notes',note:'notes',lines:'list',attributes:'ratings',dots:'ratings',rating:'ratings',field:'fields',pools:'pool',track:'pool'};
function readRow(raw,kind,columns) {
  if (kind==='table') return {cells:Array.isArray(raw)?raw:columns.map(c=>raw?.[c] ?? raw?.cells?.[columns.indexOf(c)])};
  if (raw!==null && typeof raw==='object' && !Array.isArray(raw)) return raw;
  const [name,a,b]=Array.isArray(raw)?raw:[raw];
  if (kind==='fields' || kind==='notes') return {name,text:a};
  if (kind==='list') return {text:name};
  if (kind==='health') return {name,text:a,used:b};
  if (kind==='pool') return {name,value:a,used:b};
  return {name,value:a,text:b};
}
// Returns the sheet and what the reader should look at again.
export function readAnswer(answer) {
  const data=readJson(answer);
  const sections=data.sections.filter(s=>s && Array.isArray(s.rows)).map(s=>{
    const said=String(s.kind).toLowerCase(), kind=Object.hasOwn(kinds,said)?said:Object.hasOwn(known,said)?known[said]:s.columns?'table':'fields';
    const columns=Array.isArray(s.columns)?s.columns:[];
    return {...s,kind,columns,rows:s.rows.map(r=>readRow(r,kind,columns))};
  });
  if (!sections.some(s=>s.rows.length)) throw new Error('The answer has no traits in it. Check that the file was attached in the chat, and ask again.');
  const sheet=sheetOf({game:data.game,edition:data.edition,name:data.name,sections,guide:Array.isArray(data.guide)?data.guide:[]});
  const check=validate(sheet);
  if (!check.valid) throw new Error(check.errors[0]);
  const unsure=(Array.isArray(data.unsure)?data.unsure:[]).filter(v=>typeof v==='string' && v.trim()).slice(0,60).map(v=>v.slice(0,500));
  if (sections.length>sheet.sections.length || sections.reduce((n,s)=>n+s.rows.length,0)>sheet.sections.reduce((n,s)=>n+s.rows.length,0))
    unsure.unshift('The answer was longer than a sheet can be, so its last rows are missing.');
  return {sheet,unsure};
}
