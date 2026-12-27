// The Rulebook button at phone size on every edition's sheet: download from a stand-in for
// Supabase, an interruption, reading without a connection, and a PDF from the phone.
// BOOK=<file.pdf> uses a real book, SHOTS=<folder> keeps pictures.
import { createServer } from 'vite';
import http from 'node:http';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
const { chromium }=createRequire(import.meta.url)('playwright-core');

async function sample(title,pages) {
  const pdf=await PDFDocument.create();
  for (let i=1;i<=pages;i++) pdf.addPage([612,792]).drawText(title+' page '+i,{x:60,y:600,size:40});
  return Buffer.from(await pdf.save());
}
const shared=process.env.BOOK ? await readFile(process.env.BOOK) : await sample('Shared',40);
const own=await sample('Own',3);
const PIECE=process.env.BOOK ? 8*1024*1024 : Math.ceil(shared.length/5);
const row=id=>({id,dm_id:'dm',name:'Core rulebook.pdf',bytes:shared.length,parts:Math.ceil(shared.length/PIECE)});
let rows=[], asked=[], failFrom=Infinity;
const server=http.createServer((request,reply)=>{
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
  if (request.method==='OPTIONS') return reply.writeHead(200,headers).end();
  const {pathname,searchParams}=new URL(request.url,'http://x');
  if (pathname==='/rest/v1/rulebooks') {
    asked.push(searchParams.get('edition_id'));
    return reply.writeHead(200,{...headers,'content-type':'application/json'}).end(JSON.stringify(rows));
  }
  const number=Number(pathname.match(/^\/storage\/v1\/object\/rulebooks\/dm\/b\d\/(\d+)$/)?.[1] ?? NaN);
  asked.push(number);
  if (!(number<failFrom)) return reply.writeHead(500,{...headers,'content-type':'application/json'}).end('{"message":"broken"}');
  reply.writeHead(200,{...headers,'content-type':'application/octet-stream'}).end(shared.subarray(number*PIECE,(number+1)*PIECE));
});
await new Promise(done=>{server.listen(0,'127.0.0.1',done);});
process.env.VITE_SUPABASE_URL='http://127.0.0.1:'+server.address().port;
process.env.VITE_SUPABASE_ANON_KEY='test';

const dir=await mkdtemp('rulebook-fixture-');
let vite, browser;
try {
  await writeFile(dir+'/index.html',`<meta name="viewport" content="width=device-width,initial-scale=1">
    <style>*{box-sizing:border-box;margin:0;padding:0}html,body,#root{height:100%}</style>
    <div id="root"></div><script type="module" src="./entry.jsx"></script>`);
  await writeFile(dir+'/entry.jsx',`
    import {createRoot} from 'react-dom/client';
    import {ThemeProvider} from '/src/context/ThemeContext.jsx';
    import EditionScreen from '/src/editions/EditionScreen.jsx';
    import {createEditionDefaultSheet,getEdition,listEditions} from '/src/editions/registry.js';
    import {createCharacterRecord,saveAll} from '/src/utils/storage.js';
    import {selectAccount} from '/src/utils/accountScope.js';
    const id=location.search.slice(1);
    window.editions=listEditions().map(e=>e.id);
    if (location.hash!=='#out') selectAccount('player');
    if (id) {
      saveAll({demo:createCharacterRecord(createEditionDefaultSheet(id),{id:'demo',editionId:id,schemaVersion:getEdition(id).schema.currentVersion})});
      createRoot(document.querySelector('#root')).render(<ThemeProvider><div style={{height:'100%',position:'relative',display:'flex',flexDirection:'column'}}>
        <EditionScreen area="renderer" charId="demo" onBack={()=>{}}/></div></ThemeProvider>);
    }
  `);
  vite=await createServer({server:{host:'127.0.0.1',port:0},optimizeDeps:{include:['pdfjs-dist/legacy/build/pdf.mjs']}});
  await vite.listen();
  browser=await chromium.launch(process.env.CHROME ? {} : {channel:'chrome'});
  const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:763},deviceScaleFactor:2});
  const page=await context.newPage();
  page.setDefaultTimeout(process.env.BOOK ? 60000 : 20000);
  page.on('pageerror',error=>{ console.error(error); process.exitCode=1; });
  const home=vite.resolvedUrls.local[0]+dir+'/index.html';
  const button=name=>page.getByRole('button',{name,exact:true});
  const shot=name=>process.env.SHOTS ? page.screenshot({path:`${process.env.SHOTS}/${name}.png`}) : null;
  const drawn=number=>page.locator(`[aria-label="Page ${number}"] canvas`).waitFor();
  // A page that failed to draw stays one color.
  const inked=number=>page.locator(`[aria-label="Page ${number}"] canvas`).evaluate(canvas=>{
    const {data}=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
    const seen=new Set();
    for (let i=0;i<data.length;i+=4) seen.add(data[i]>>5);
    return seen.size>1;
  });

  // Every sheet ends with the button, clear of the dice.
  await page.goto(home);
  await page.waitForFunction(()=>window.editions);
  const editions=await page.evaluate(()=>window.editions);
  assert.ok(editions.length>=6);
  for (const id of editions) {
    await page.goto(home+'?'+id);
    const open=button('Rulebook');
    await open.scrollIntoViewIfNeeded();
    const [box,dice]=await Promise.all([open.boundingBox(),page.locator('.dice-open').boundingBox()]);
    assert.ok(box.height>=40 && box.y+box.height<=763,id);
    assert.ok(box.x+box.width<=dice.x || box.y+box.height<=dice.y,id+': the dice cover the button');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
    await shot('button-'+id);
  }

  // Signed out, and before the DM has shared anything.
  const mummy=home+'?mummy-the-resurrection';
  await page.goto('about:blank');
  await page.goto(mummy+'#out');
  await button('Rulebook').tap();
  await page.getByText('sign in under').waitFor();
  await page.goto('about:blank');
  await page.goto(mummy);
  await button('Rulebook').tap();
  await page.getByText('has not shared this rulebook yet').waitFor();
  assert.equal(asked.at(-1),'eq.mummy-the-resurrection');
  await button('‹ Sheet').tap();

  // The download stops half-way, then goes on without fetching anything twice.
  rows=[row('b1')]; asked=[]; failFrom=2;
  await button('Rulebook').tap();
  const download=page.getByRole('button',{name:/^Download/});
  await download.waitFor();
  await shot('offer');
  await download.tap();
  await page.getByText('The download stopped').waitFor({timeout:40000});
  failFrom=Infinity; asked=[];
  await download.tap();
  await drawn(1);
  assert.deepEqual(asked,Array.from({length:row('b1').parts-2},(_,i)=>i+2));

  // Reading: jump, turn, zoom, and only a few pages in memory.
  const field=page.getByLabel('Go to page');
  await field.fill('30');
  await field.press('Enter');
  await drawn(30);
  assert.ok(await inked(30));
  assert.equal(await field.inputValue(),'30');
  await shot('reading');
  // With the largest text everything is still on the screen, also on a small phone.
  const textSize=id=>page.evaluate(size=>import('/src/screens/SettingsScreen.jsx').then(m=>m.applyTextSize(size)),id);
  await textSize('xl');
  for (const [width,height] of [[320,568],[390,763]]) {
    await page.setViewportSize({width,height});
    for (const name of ['‹ Sheet','Change','Previous page','Next page','Zoom out','Zoom in']) {
      const box=await button(name).boundingBox();
      assert.ok(box.x>=0 && box.x+box.width<=width && box.y+box.height<=height,`At ${width} px, ${name} is outside the screen`);
    }
  }
  await shot('reading-xl');
  await textSize('normal');
  await button('Next page').tap();
  await drawn(31);
  await button('Zoom in').tap();
  await page.waitForFunction(()=>document.querySelector('.rulebook-pages').clientWidth>500);
  assert.equal(await field.inputValue(),'31');
  assert.ok(await page.locator('.rulebook-page').count()<=5);
  // A closing book is hidden for a moment before it is gone, and hidden boxes scroll to their start.
  await page.evaluate(async ()=>{
    const dialog=document.querySelector('dialog');
    dialog.style.display='none';
    await new Promise(done=>setTimeout(done,200));
    document.querySelector('.rulebook-view').dispatchEvent(new Event('scroll'));
    dialog.style.display='';
  });
  await page.keyboard.press('Escape');
  await page.locator('dialog').waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>localStorage.getItem('mage_rulebook_page:mummy-the-resurrection')),'31','Closing the book lost the page');

  // Later, without a connection to Supabase: at once, at the same page.
  server.closeAllConnections(); server.close();
  await page.goto(home+'?mummy-the-resurrection');
  await button('Rulebook').tap();
  await drawn(31);
  assert.ok(await inked(31));

  // A file that is no PDF leaves the book alone. A PDF from the phone replaces it.
  await button('Change').tap();
  const file=page.getByLabel('Rulebook PDF');
  await file.setInputFiles({name:'notes.pdf',mimeType:'application/pdf',buffer:Buffer.from('hello')});
  await page.getByText('This file is not a PDF.').waitFor();
  await shot('change');
  await button('Read').tap();
  await drawn(31);
  await button('Change').tap();
  await file.setInputFiles({name:'Own.pdf',mimeType:'application/pdf',buffer:own});
  await page.getByText('of 3',{exact:true}).waitFor();
  await drawn(1);
  const left=await page.evaluate(()=>new Promise(done=>{
    const request=indexedDB.open('mage_rulebooks');
    request.onsuccess=()=>{ const all=request.result.transaction('pieces').objectStore('pieces').count(); all.onsuccess=()=>done(all.result); };
  }));
  assert.equal(left,0,'The replaced book still takes up space');
  page.once('dialog',question=>question.accept());
  await button('Change').tap();
  await button('Remove from this device').tap();
  await page.getByText('Could not look for the book').waitFor();
  console.log('Rulebook: '+editions.length+' sheets, download, interruption, reading, offline and own file passed');
} finally {
  await browser?.close();
  await vite?.close();
  server.close();
  await rm(dir,{recursive:true,force:true});
}
