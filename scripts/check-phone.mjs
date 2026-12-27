// Run against a synthetic local roster, never a real vault or campaign.
import { createServer } from 'vite';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright-core');
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import assert from 'node:assert/strict';

const dir = await mkdtemp('phone-fixture-');
let vite, browser;
try {
  await writeFile(dir+'/index.html', `<meta name="viewport" content="width=device-width,initial-scale=1">
    <style>*{box-sizing:border-box;margin:0;padding:0}html,body,#root{height:100%}</style>
    <div id="root"></div><script type="module" src="./entry.jsx"></script>`);
  await writeFile(dir+'/entry.jsx', `
    import {createRoot} from 'react-dom/client';
    import {ThemeProvider} from '/src/context/ThemeContext.jsx';
    import Sheet from '/src/editions/mage-ascension-2e/Sheet.jsx';
    import {blank, ID} from '/src/editions/mage-ascension-2e/schema.js';
    import {createCharacterRecord, loadAll, saveAll} from '/src/utils/storage.js';
    import {startPinch} from '/src/lib/pinch.js';
    const sheet=blank();
    sheet.identity.name='Long Character Name For Mobile Layout Testing';
    sheet.weapons[0].Weapon='Test blade';
    sheet.gearCarried[0]='Brass lantern';
    sheet.page4.hair='Auburn';
    window.startPinch=startPinch;
    if(!loadAll().demo) saveAll({demo:createCharacterRecord(sheet,{id:'demo',editionId:ID,schemaVersion:1})});
    createRoot(document.querySelector('#root')).render(<ThemeProvider><Sheet charId="demo"/></ThemeProvider>);
  `);
  vite=await createServer({server:{host:'127.0.0.1',port:5173}});
  await vite.listen();
  browser=await chromium.launch({channel:'chrome'});
  const page=await browser.newPage({isMobile:true,hasTouch:true});
  page.setDefaultTimeout(8000);
  await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  page.on('pageerror',error=>console.error(error.message));
  await page.setViewportSize({width:360,height:760});
  await page.goto(vite.resolvedUrls.local[0]+dir+'/index.html');
  const menu=page.getByLabel('Sheet section');
  for (const width of [320,360,390,430]) {
    await page.setViewportSize({width,height:760});
    await menu.selectOption('map:0');
    // Not the copy that moves during a zoom.
    const map=page.locator('.sheet-map:not(.zoom-layer *)');
    await map.waitFor();
    assert.equal(await map.locator('.map-section').count(),15);
    assert.equal(await map.getByRole('textbox').count(),0);
    const view=page.locator('.player-sheet');
    assert.ok(await view.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    const target=map.getByRole('button',{name:'Zoom into Willpower'});
    await target.evaluate(el=>el.scrollIntoView({block:'center'}));
    const offset=await view.evaluate(el=>el.scrollTop);
    await target.tap();
    await page.getByRole('button',{name:'Willpower 3',exact:true}).waitFor();
    assert.ok((await page.locator('.willpower .dots button').first().boundingBox()).width>=44);
    await page.getByRole('button',{name:'Back to sheet'}).tap();
    await map.waitFor();
    const restored=await view.evaluate(el=>el.scrollTop);
    assert.ok(Math.abs(restored-offset)<3,'Restore overview position at '+width+'px from '+offset+' to '+restored);
    for (const [table,first,last] of [['Physical','Strength','Stamina'],['Social','Charisma','Appearance'],['Mental','Perception','Wits'],
      ['Talents','Alertness','Subterfuge'],['Skills','Do','Technology'],['Knowledges','Computer','Science']]) {
      await map.getByRole('button',{name:'Zoom into '+table}).tap();
      // The zoom covers the section while it plays, then must be gone.
      await page.waitForFunction(()=>!document.querySelector('.zoom-layer'));
      const names=await page.locator('.trait-name').evaluateAll(b=>b.map(x=>x.firstChild.data.trim()));
      assert.deepEqual([names[0],names.at(-1)],[first,last]);
      assert.equal(await menu.inputValue(),'0:'+table.toLowerCase());
      await page.getByRole('button',{name:'Back to sheet'}).tap();
      await map.waitFor();
    }
    const areas=await map.locator('.map-section').evaluateAll(all=>all.map(b=>[b.dataset.section,b.getBoundingClientRect().toJSON()]));
    for (const [a,p] of areas) for (const [b,q] of areas) if (a<b)
      assert.ok(Math.min(p.right,q.right)-Math.max(p.left,q.left)<1 || Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)<1,a+' overlaps '+b);
    // Each advantage opens on its own, without the others.
    for (const [name,inside] of [['Arete','Arete 1'],['Willpower','Willpower 1'],['Quintessence','Quintessence 1'],['Paradox','Paradox 1'],['Health','Bruised 0 unmarked'],['Experience','']]) {
      await map.getByRole('button',{name:'Zoom into '+name}).tap();
      await page.waitForFunction(()=>!document.querySelector('.zoom-layer'));
      assert.equal(await menu.inputValue(),'0:'+name.toLowerCase());
      const headings=await page.locator('main section h2').allInnerTexts();
      assert.equal(headings.length,1);
      assert.ok(headings[0].startsWith(name),headings[0]);
      for (const other of ['Arete 1','Willpower 1','Quintessence 1','Paradox 1','Bruised 0 unmarked'])
        assert.equal(await page.getByRole('button',{name:other,exact:true}).count(),other===inside?1:0,name+' shows '+other);
      assert.equal(await page.getByLabel('Experience',{exact:true}).count(),name==='Experience'?1:0);
      await page.getByRole('button',{name:'Back to sheet'}).tap();
      await map.waitFor();
    }
    await page.getByRole('button',{name:'Sheet II',exact:true}).tap();
    await map.getByRole('button',{name:'Zoom into Weapons & armour'}).tap();
    await page.getByLabel('Weapons 1 Damage').waitFor();
    await page.keyboard.press('Escape');
    await map.getByRole('button',{name:'Zoom into Weapons & armour'}).waitFor();
    assert.ok(await view.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    for (const [leaf,zone,section] of [['III','Talismans','2:talismans'],['III','Possessions','2:possessions'],['III','Chantry','2:chantry'],['IV','Description','3:description']]) {
      await page.getByRole('button',{name:'Sheet '+leaf,exact:true}).tap();
      await map.getByRole('button',{name:'Zoom into '+zone}).tap();
      await page.waitForFunction(v=>document.querySelector('.phone-nav select')?.value===v,section);
      await page.getByRole('button',{name:'Back to sheet'}).tap();
      await map.getByRole('button',{name:'Zoom into '+zone}).waitFor();
    }
    for (const value of ['0:identity','0:physical','0:social','0:mental','0:talents','0:skills','0:knowledges','0:spheres','0:backgrounds','1:merits','1:effects','1:weapons','1:talismans','2','2:talismans','3','4','5','0:arete','0:quintessence','0:paradox','0:health','0:experience','0:willpower']) {
      await menu.selectOption(value);
      await page.waitForFunction(v=>document.querySelector('.phone-nav select')?.value===v,value);
      const overflow=await page.locator('.player-sheet').evaluate(el=>el.scrollWidth-el.clientWidth);
      assert.ok(overflow<=1, width+'px '+value+' overflows by '+overflow);
      if (value==='1:weapons') assert.ok(await page.getByLabel('Weapons 1 Damage').isVisible());
    }
    console.log('Phone layout passed at '+width+'px');
  }
  const button=name=>page.getByRole('button',{name,exact:true});
  const active=()=>page.locator('.will:not(:disabled)').count();
  await button('Willpower 3').tap();
  assert.equal(await active(),3);
  await button('Willpower box 2 available').tap();
  await button('Willpower 7').tap();
  assert.equal(await active(),7);
  assert.ok(await button('Willpower box 2 spent').isVisible());
  await menu.selectOption('0:quintessence');
  await button('Quintessence 6').tap();
  await page.getByText('Quintessence · 6',{exact:true}).waitFor();
  await page.getByText('2nd Edition · Saved',{exact:true}).waitFor();
  await page.reload();
  await menu.selectOption('0:willpower');
  await button('Willpower box 2 spent').waitFor();
  assert.equal(await active(),7);
  await button('Willpower box 2 spent').tap();
  await button('Willpower box 2 available').waitFor();
  await menu.selectOption('0:paradox');
  assert.equal(await button('Paradox 1').getAttribute('aria-pressed'),'false');
  await menu.selectOption('0:quintessence');
  assert.equal(await button('Quintessence 6').getAttribute('aria-pressed'),'true');
  await button('Quintessence 6').tap();
  await page.getByText('Quintessence · 5',{exact:true}).waitFor();
  // Pinch zoom, as in the Android app. A new section starts at the normal size
  // and can be pinched again.
  await page.setViewportSize({width:320,height:640});
  const cdp=await page.context().newCDPSession(page);
  const scale=()=>page.evaluate(()=>visualViewport.scale);
  async function pinch() {
    for (let i=0;i<=12;i++) {
      // Chrome reads these positions in page units, which grow with the zoom.
      const now=await scale(), r=50+i*8;
      await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',
        touchPoints:[-r,r].map((d,id)=>({x:(160+d)/now,y:(400+d)/now,id}))});
      await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForTimeout(150);
    return scale();
  }
  await page.evaluate(()=>{window.stopPinch=startPinch();});
  for (const value of ['map:0','0:skills','2:possessions','0:skills','map:0','map:1','2:possessions','map:0']) {
    await menu.selectOption(value);
    await page.waitForTimeout(400);
    assert.ok(await scale()<1.01,value+' opens at the normal size');
    assert.ok(await pinch()>1.3,value+' can be pinched');
  }
  await page.evaluate(()=>stopPinch());
  await page.waitForTimeout(400);
  assert.equal(await scale(),1);
  assert.equal(await pinch(),1,'No zoom outside the sheet');
  console.log('Pinch zoom passed');
  const [download]=await Promise.all([page.waitForEvent('download'),button('PDF').tap()]);
  assert.match(download.suggestedFilename(),/\.pdf$/);
  assert.equal(await download.failure(),null);
  const {PDFDocument,PDFName}=await import('pdf-lib');
  const {readFile}=await import('node:fs/promises');
  const pdf=await PDFDocument.load(await readFile(await download.path()));
  assert.ok(pdf.getPageCount()>=4);
  for (const leaf of pdf.getPages().slice(0,4)) {
    assert.deepEqual(leaf.getSize(),{width:612,height:792});
    assert.ok(leaf.node.Resources().lookup(PDFName.of('XObject')).keys().length>=2);
  }
  console.log('Verified original four-page PDF with field overlays');
  console.log('Willpower, Quintessence, persistence and PDF download passed');
  // Exercise the real banner and Settings against a fake native bridge.
  await writeFile(dir+'/updates.html', `<meta name="viewport" content="width=device-width,initial-scale=1">
    <style>*{box-sizing:border-box;margin:0;padding:0}</style>
    <div id="root"></div><script type="module" src="./updates.jsx"></script>`);
  await writeFile(dir+'/updates.jsx', `
    import {createRoot} from 'react-dom/client';
    import {useState} from 'react';
    import {ThemeProvider} from '/src/context/ThemeContext.jsx';
    import Settings,{useAppUpdates,UpdateNotice} from '/src/components/AppUpdates.jsx';
    window.installs=[];
    window.release='101';
    const api={
      ready:async()=>({channel:'mage-player-'+location.search.slice(1)+'-v1',version:100,bundled:100}),
      check:async ({install})=>{
        if (!install || install!==window.release) return {available:window.release,name:window.release.startsWith('apk-')?'9.0.0':undefined};
        window.installs.push(install);
        if (window.installs.length===1) throw Error('Verification failed');
        if (install.startsWith('apk-')) return {available:install,opened:true};
        return {installed:true};
      }
    };
    function Fixture(){
      const u=useAppUpdates(api);
      const [home,setHome]=useState(false);
      return <>
        <button onClick={()=>setHome(true)}>Open roster</button>
        <UpdateNotice updates={u} home={home}/>
        <Settings updates={u}/>
      </>;
    }
    createRoot(document.querySelector('#root')).render(<ThemeProvider><Fixture/></ThemeProvider>);
  `);
  // The short messages at the bottom can be read to the end, also a long file name without spaces.
  await writeFile(dir+'/messages.html', `<meta name="viewport" content="width=device-width,initial-scale=1">
    <style>*{box-sizing:border-box;margin:0;padding:0}html,body,#root{height:100%}</style>
    <div id="root"></div><script type="module" src="./messages.jsx"></script>`);
  await writeFile(dir+'/messages.jsx', `
    import {createRoot} from 'react-dom/client';
    import {useState} from 'react';
    import {ThemeProvider} from '/src/context/ThemeContext.jsx';
    import {Toast} from '/src/components/SharedUI.jsx';
    import Settings,{applyTextSize} from '/src/screens/SettingsScreen.jsx';
    import {useAppUpdates} from '/src/components/AppUpdates.jsx';
    window.applyTextSize=applyTextSize;
    const Screen=()=><Settings updates={useAppUpdates()}/>;
    function Message(){ const [text,say]=useState(''); window.say=say; return <Toast msg={text}/>; }
    createRoot(document.querySelector('#root')).render(<ThemeProvider>{location.search?<Screen/>:<Message/>}</ThemeProvider>);
  `);
  const messages=['Cloud pull failed \u2014 open Settings \u2192 DM Sync for details','Saved to file:///storage/emulated/0/Documents/mage_characters.json'];
  const complete=async (text,size,where) => {
    await page.evaluate(size=>applyTextSize(size),size);
    const wrong=await page.getByText(text).last().evaluate(el=>{
      const box=el.getBoundingClientRect(), range=document.createRange();
      range.selectNodeContents(el);
      return [box.left<0||box.right>innerWidth?'the box is outside the screen':'',
        [...range.getClientRects()].some(l=>l.left<box.left||l.right>box.right)?'the text is outside the box':'',
        box.width<innerWidth*.6?'the box is narrow':''].filter(Boolean);
    });
    assert.deepEqual(wrong,[],where+', '+size+': '+text);
  };
  await page.goto(vite.resolvedUrls.local[0]+dir+'/messages.html');
  for (const width of [320,360,390]) {
    await page.setViewportSize({width,height:680});
    for (const size of ['normal','large','xl']) for (const text of messages) {
      await page.waitForFunction(text=>window.say&&(say(text),true),text);
      await page.getByText(text).waitFor();
      await complete(text,size,width+'px');
    }
  }
  // Settings shows its own in the same way: here, why the export has failed.
  for (const text of messages) {
    await page.goto(vite.resolvedUrls.local[0]+dir+'/messages.html?settings');
    await button('\u2193 Export .mage (JSON)').waitFor();
    await page.evaluate(text=>{URL.createObjectURL=()=>{throw Error(text);};},text);
    await button('\u2193 Export .mage (JSON)').tap();
    await page.getByText(text).waitFor();
    await complete(text,'xl','Settings');
  }
  await page.evaluate(()=>applyTextSize('normal'));
  console.log('Long messages passed');
  for (const track of ['public','staging']) {
    await page.setViewportSize({width:320,height:680});
    await page.goto(vite.resolvedUrls.local[0]+dir+'/updates.html?'+track);
    await button('Install and restart').waitFor();
    assert.equal(await button('Update now').count(),0);
    await button('Open roster').tap();
    const notice=page.getByRole('complementary',{name:'App update'});
    await notice.waitFor();
    assert.match(await notice.innerText(),track==='public'?/Mage Player ·/:/Mage Player \[test\]/);
    assert.ok(await notice.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await button('Later').tap();
    await button('Check for updates').tap();
    assert.equal(await button('Update now').count(),0);
    assert.deepEqual(await page.evaluate(()=>window.installs),[]);
    // A new APK: Android takes over, and closing its prompt leaves the button usable.
    await page.evaluate(()=>{window.release='apk-103';window.installs=['earlier'];});
    await button('Check for updates').tap();
    assert.match(await notice.innerText(),/9\.0\.0 · Android will ask you to confirm/);
    for (let tries=1; tries<=2; tries++) {
      await notice.getByRole('button',{name:'Update now'}).tap();
      await notice.getByText('Tap Install when Android asks').waitFor();
      assert.equal(await page.evaluate(()=>window.installs.length),tries+1);
    }
    assert.ok(await notice.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.screenshot({path:process.env.SHOT||'/dev/null',type:'png'});
    await page.evaluate(()=>{window.installs=[];});
    await page.evaluate(()=>{window.release='102';});
    await button('Check for updates').tap();
    await button('Update now').tap();
    await button('Retry update').tap();
    await page.getByText('Restarting Mage…').first().waitFor();
    assert.deepEqual(await page.evaluate(()=>window.installs),['102','102']);
    console.log(track+' notification, defer, newer version, one-tap install, APK handover and retry passed');
  }
} finally {
  await browser?.close();
  await vite?.close();
  await rm(dir,{recursive:true,force:true});
}
