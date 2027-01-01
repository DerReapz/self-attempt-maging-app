// A game the app does not know, from a scan to a saved character: the pages go to a stand-in
// for the share sheet, and the answer of the chat comes back by pasting. No AI is contacted.
// SHOTS=<folder> keeps pictures, SHEET=<file.pdf> uses a real sheet, WIDTH=<n> another screen.
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { request } from '../src/editions/world-of-darkness/answer.js';
import { inspectPdf } from '../src/utils/pdfInspection.js';
const { chromium }=createRequire(import.meta.url)('playwright-core');

// Without an account, as on a new phone.
process.env.VITE_SUPABASE_URL=process.env.VITE_SUPABASE_ANON_KEY='';
const width=Number(process.env.WIDTH || 390), phone=width<=720;
const dir=await mkdtemp(tmpdir()+'/reader-');
let vite, browser;
try {
  vite=await createServer({server:{host:'127.0.0.1',port:0},optimizeDeps:{include:['pdfjs-dist/legacy/build/pdf.mjs','jspdf']}});
  await vite.listen();
  browser=await chromium.launch(process.env.CHROME ? {} : {channel:'chrome'});
  const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width,height:phone?763:1180},deviceScaleFactor:2});

  // A scan: a picture of a sheet, without any text.
  const drawing=await context.newPage();
  await drawing.setContent('<h1>Vampire</h1><p>Clan Brujah</p><p>Strength ●●●○○</p>');
  const scan=await PDFDocument.create(), picture=await scan.embedPng(await drawing.screenshot());
  scan.addPage([612,792]).drawImage(picture,{x:0,y:0,width:612,height:792});
  await writeFile(dir+'/scan.pdf',await scan.save());
  const book=await PDFDocument.create();
  for (let i=1;i<=60;i++) book.addPage([612,792]).drawText(i===41||i===42?'Character Creation. Step One. Attributes 7/5/3. Abilities 13/9/5. Freebie points.':'The night is long on page '+i+'.',{x:40,y:600,size:12});
  await writeFile(dir+'/book.pdf',await book.save());
  await drawing.close();

  await context.addInitScript(()=>{
    window.shared=[]; window.copied=''; window.opened=[];
    navigator.canShare=()=>true;
    navigator.share=async({files,text})=>{ window.shared.push({text,files:await Promise.all(files.map(async f=>[f.name,f.type,Array.from(new Uint8Array(await f.arrayBuffer()))]))}); };
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{ window.copied=text; },readText:async()=>{ throw new Error('refused'); }}});
    window.open=url=>{ window.opened.push(url); return null; };
    window.confirm=()=>true;
  });
  const page=await context.newPage();
  page.setDefaultTimeout(process.env.SHEET ? 60000 : 12000);
  page.on('pageerror',error=>{ console.error(error); process.exitCode=1; });
  const button=name=>page.getByRole('button',{name,exact:true});
  const shot=name=>process.env.SHOTS ? page.screenshot({path:`${process.env.SHOTS}/${width}-${name}.png`}) : null;
  const fits=async name=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' is wider than the screen');
  await page.goto(vite.resolvedUrls.local[0]);

  // A scan used to be refused. Now it opens the reader.
  await page.getByText('CREATE OR IMPORT CHARACTER').tap();
  const chooser=page.waitForEvent('filechooser');
  await page.getByText('IMPORT / RESTORE').tap();
  await (await chooser).setFiles(process.env.SHEET || dir+'/scan.pdf');
  if (process.env.SHEET) await page.getByRole('button',{name:/^Other World of Darkness game/}).tap();
  await page.getByText('Any World of Darkness game').waitFor();
  await page.getByLabel('Rulebook PDF').setInputFiles(dir+'/book.pdf');
  await button('Find the pages on creating a character').tap();
  await page.waitForFunction(()=>[...document.querySelectorAll('input')].some(i=>i.value==='41-42'));
  await fits('files'); await shot('1-files');
  await button('Next').tap();

  const ready=()=>page.getByText(/^Ready ·/).waitFor();
  await ready();
  await fits('ask'); await shot('2-ask');
  const sendTo=async name=>{ await button('2 · Send the pages to '+name).tap(); await page.getByText('Handed over.').waitFor(); return page.evaluate(()=>window.shared.at(-1)); };
  const claude=await sendTo('Claude');
  assert.equal(claude.text,undefined);
  assert.deepEqual(claude.files.map(([name,type])=>[name,type]),[['pages-for-the-chat.pdf','application/pdf']]);
  assert.equal(await page.evaluate(()=>window.copied),request('both'));
  if (process.env.SHOTS) await writeFile(process.env.SHOTS+'/pages-for-the-chat.pdf',Buffer.from(claude.files[0][2]));
  const sent=await inspectPdf(Uint8Array.from(claude.files[0][2]),{extractText:true});
  if (!process.env.SHEET) assert.equal(sent.textPages.length,3);
  await button('ChatGPT').tap();
  await ready();
  const gpt=await sendTo('ChatGPT');
  assert.ok(gpt.files.some(([,type])=>type==='image/jpeg'));
  await button('Open ChatGPT').tap();
  assert.deepEqual(await page.evaluate(()=>window.opened),['https://chatgpt.com/']);

  // The answer: refused by the clipboard, cut off, then complete.
  await button('Next').tap();
  await button('Paste from the clipboard').tap();
  await page.getByText('only allows pasting by hand').waitFor();
  const text=request('both'), answer='Here it is:\n```json\n'+text.slice(text.indexOf('{'),text.lastIndexOf('}')+1).replace('character name, or empty','Ada')+'\n```';
  const field=page.getByLabel('Answer',{exact:true});
  await field.fill(answer.slice(0,700));
  await button('Read the answer').tap();
  await page.getByText('stops before its end').waitFor();
  await fits('answer'); await shot('3-answer');
  await field.fill(answer);
  await button('Read the answer').tap();
  await page.getByText('Stamina could be 2 or 3').waitFor();
  await fits('check'); await shot('4-check');
  // A misread name and a missing trait.
  await button('Change Physical Attributes').tap();
  await button('+ Add trait').tap();
  await page.getByLabel('Name 2',{exact:true}).fill('Dexterity');
  await button('Change Physical Attributes').count();
  await shot('5-change');
  await button('Finish changing Physical Attributes').tap();
  await page.getByRole('button',{name:'Dexterity 4',exact:true}).tap();
  await button('Create character').tap();

  // The sheet, a change on it, and the way back from the list.
  await page.getByText('Vampire: The Masquerade · 2nd Edition').first().waitFor();
  await fits('sheet'); await shot('6-sheet');
  if (phone) await page.getByRole('button',{name:/^Physical Attributes/}).tap();
  await page.getByRole('button',{name:'Strength 5',exact:true}).tap();
  await fits('section'); await shot('7-section');
  if (phone) { await page.getByLabel('Sheet section').selectOption('0:3'); await button('Lower Willpower left').tap(); await fits('pool'); await shot('8-pool'); await page.getByLabel('Sheet section').selectOption('0:all'); await shot('9-all'); }
  else await button('Lower Willpower left').tap();
  const saved=()=>page.evaluate(()=>{ const all=Object.values(JSON.parse(localStorage.mage_chars)); return all.find(c=>c.editionId==='world-of-darkness'); });
  await page.waitForFunction(()=>/"used":2/.test(localStorage.mage_chars));
  const {sheet}=await saved();
  assert.deepEqual(sheet.sections[1].rows.map(r=>[r.name,r.value]),[['Strength',5],['Dexterity',4]]);
  assert.equal(sheet.identity.name,'Ada');
  assert.equal(sheet.guide[0].page,'104');
  await page.reload();
  await page.getByText('Ada').first().waitFor();
  await shot('10-list');

  // The game is known now: another character needs no AI.
  await page.getByText('CREATE OR IMPORT CHARACTER').tap();
  await page.getByText('GUIDED CREATION').tap();
  await page.getByRole('button',{name:/^Other World of Darkness game/}).tap();
  await page.getByRole('button',{name:/^Vampire: The Masquerade/}).tap();
  await page.getByText('Check before saving').waitFor();
  assert.equal(await page.getByText('Strength').first().count(),1);
  await button('Create character').tap();
  await page.getByText('Unnamed character').first().waitFor();
  console.log('Reader: scan, rulebook, hand-over, answer, correction, sheet and a second character passed at '+width+' pixels');
} finally {
  await browser?.close();
  await vite?.close();
  await rm(dir,{recursive:true,force:true});
}
