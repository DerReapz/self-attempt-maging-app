import { jsPDF } from 'jspdf';
import { font } from '../font.js';
import { gameName } from './schema.js';

const W=612, H=792, left=44, right=568, gap=24, column=(right-left-gap)/2;
// These games have no printed page here, so the sheet is set in two plain columns.
export function paperPDF(sheet,backup) {
  const pdf=new jsPDF({unit:'pt',format:[W,H],compress:true});
  const name=sheet.identity.name || 'Unnamed character';
  pdf.setProperties({title:name,creator:'Mage Companion',keywords:'MAGE_DATA:'+backup});
  // Names can hold letters that the built-in fonts lack.
  pdf.addFileToVFS('LiberationSans-Regular.ttf',font);
  pdf.addFont('LiberationSans-Regular.ttf','sans','normal');
  pdf.setFont('sans','normal');
  pdf.setTextColor(16,29,53); pdf.setDrawColor(16,29,53); pdf.setFillColor(16,29,53);
  let side=0, y=0, top=0;
  const x=()=>left+side*(column+gap);
  function header() {
    pdf.setFontSize(18); pdf.text(pdf.splitTextToSize(name,right-left)[0],left,56);
    pdf.setFontSize(10); pdf.text(pdf.splitTextToSize(gameName(sheet),right-left)[0],left,72);
    pdf.line(left,79,right,79);
    side=0; y=top=98;
  }
  function room(height) {
    if (y+height<=H-40) return;
    if (side===0) {side=1;y=top;} else {pdf.addPage();header();}
  }
  function lines(text,size=9,indent=0) {
    pdf.setFontSize(size);
    for (const line of pdf.splitTextToSize(String(text),column-indent)) {room(size+3);pdf.setFontSize(size);pdf.text(line,x()+indent,y);y+=size+3;}
  }
  function heading(text) {
    room(44); y+=6;
    pdf.setFontSize(12); pdf.text(pdf.splitTextToSize(text || ' ',column)[0],x(),y);
    pdf.line(x(),y+4,x()+column,y+4); y+=18;
  }
  function rating(label,value,high,extra='') {
    const dots=high<=10, space=dots?high*9+4:40;
    const words=pdf.setFontSize(9).splitTextToSize(label+(extra?' · '+extra:''),column-space);
    room(words.length*12);
    pdf.setFontSize(9);
    if (dots) for (let i=0;i<high;i++) pdf.circle(x()+column-space+8+i*9,y-3,3.1,i<value?'FD':'S');
    else pdf.text(value+' / '+high,x()+column,y,{align:'right'});
    for (const word of words) {pdf.text(word,x(),y);y+=12;}
  }
  const pair=(label,value)=>String(value ?? '').trim() && lines(label+': '+value);
  header();
  for (const s of sheet.sections) {
    const {kind,high,rows}=s;
    const shown=rows.filter(r=>kind==='table'?r.cells.some(c=>c.trim()):kind==='named'?r.name.trim() || r.value || r.text.trim():kind==='list'?r.text.trim():true);
    if (!shown.length) continue;
    heading(s.title);
    for (const r of shown) {
      if (kind==='table') lines(s.columns.map((c,i)=>r.cells[i].trim() && c+': '+r.cells[i]).filter(Boolean).join(' · '));
      else if (kind==='list') lines(r.text);
      else if (kind==='fields' || kind==='notes') lines(r.name+': '+r.text);
      else if (kind==='health') lines('['+[' ','/','X','*'][r.used]+'] '+r.name+(r.text && ' · '+r.text));
      else if (kind==='pool') rating(r.name,r.value,high,(r.value-r.used)+' left');
      else rating(r.name || '—',r.value,high,r.text);
    }
  }
  const items=[['Gear (carried)',sheet.gearCarried],['Equipment (owned)',sheet.equipmentOwned]].filter(([,list])=>list.some(v=>v.trim()));
  if (items.length || sheet.page3Notes.other.trim()) {
    heading('Possessions');
    for (const [label,list] of items) pair(label,list.filter(v=>v.trim()).join(', '));
    pair('Other',sheet.page3Notes.other);
  }
  const p=sheet.page4;
  const life=[['Age',sheet.trueAge],['Apparent age',sheet.apparentAge],['Date of birth',sheet.dob],...['hair','eyes','race','nationality','height','weight','sex'].map(k=>[k[0].toUpperCase()+k.slice(1),p[k]]),
    ['Description',sheet.appearance],['History',p.history]].filter(([,v])=>v.trim());
  if (life.length) {heading('History');life.forEach(([k,v])=>pair(k,v));}
  if (p.cabal.members.length) {
    const who=id=>p.cabal.members.find(m=>m.id===id)?.name ?? '';
    heading('Group chart');
    lines(p.cabal.members.map(m=>m.name).join(', '));
    p.cabal.links.forEach(l=>lines(who(l.from)+' / '+who(l.to)+': '+l.label));
  }
  if (typeof p.sketch==='string' && p.sketch.startsWith('data:image/jpeg;base64,')) {
    const image=pdf.getImageProperties(p.sketch), scale=Math.min(column/image.width,240/image.height);
    heading('Character sketch'); room(image.height*scale);
    pdf.addImage(p.sketch,'JPEG',x(),y,image.width*scale,image.height*scale); y+=image.height*scale+8;
  }
  if (sheet.guide.length) {heading('Creating a character');sheet.guide.forEach(g=>lines((g.title && g.title+': ')+g.text+(g.page && ' (p. '+g.page+')')));}
  if (sheet.xpLog?.length) {heading('Experience');sheet.xpLog.forEach(e=>lines(e.date.slice(0,10)+' · '+e.description+' ('+e.change+' XP)'));}
  return new Uint8Array(pdf.output('arraybuffer'));
}
