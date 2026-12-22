// Checks the version sync screen and "Restore previous version" at phone width.
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright-core');

const dir = await mkdtemp('sync-fixture-');
let vite, browser;
try {
  await writeFile(dir + '/index.html', `<meta name="viewport" content="width=device-width,initial-scale=1">
    <style>*{box-sizing:border-box;margin:0;padding:0}</style><div id="root"></div><script type="module" src="./entry.jsx"></script>`);
  await writeFile(dir + '/entry.jsx', `
    import {createRoot} from 'react-dom/client';
    import {ThemeProvider} from '/src/context/ThemeContext.jsx';
    import VersionSync from '/src/components/VersionSync.jsx';
    import AppUpdates, {useAppUpdates} from '/src/components/AppUpdates.jsx';
    import {joinUpdates} from '/src/lib/appUpdates.js';
    import Sheet from '/src/editions/mage-ascension-m20/Sheet.jsx';
    import {createEditionDefaultSheet} from '/src/editions/registry.js';
    import {createCharacterRecord, loadAll, saveAll} from '/src/utils/storage.js';
    import {everyCharacter} from '/src/utils/safetyCopy.js';
    const id='mage-ascension-m20';
    if(!loadAll().demo) saveAll({demo:createCharacterRecord(createEditionDefaultSheet(id),{id:'demo',editionId:id,schemaVersion:1})});
    window.log=[];
    const apk={
      ready:async()=>({version:9,bundled:9,channel:'mage-player-staging-apk'}),
      check:async()=>JSON.parse(localStorage.reply||'{}'),
      install:async(o)=>{window.log.push(o);},
    };
    const updates=joinUpdates(null,apk,async()=>{window.log.push('safety copy');});
    function App(){ const u=useAppUpdates(updates); return <><AppUpdates updates={u}/><Sheet charId="demo" onBack={()=>{}}/></>; }
    createRoot(document.querySelector('#root')).render(<ThemeProvider>
      <VersionSync apk={apk} keep={async()=>{window.log.push('safety copy');}}
        backup={async()=>'Saved '+Object.keys(everyCharacter()).length+' character'}><App/></VersionSync></ThemeProvider>);
  `);
  vite = await createServer({ server: { host: '127.0.0.1', port: 5174 } });
  await vite.listen();
  browser = await chromium.launch(process.env.CHROME ? {} : { channel: 'chrome' });
  const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 680 } });
  page.setDefaultTimeout(8000);
  await page.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  const button = (name) => page.getByRole('button', { name, exact: true });
  const reply = (value) => page.evaluate((v) => { localStorage.reply = JSON.stringify(v); }, value);
  const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  const shot = (name) => process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) : null;
  await page.clock.install();
  await page.goto(vite.resolvedUrls.local[0] + dir + '/index.html');

  await button('Check for updates').waitFor();
  assert.equal(await page.getByText('Restore previous version').count(), 0);
  await reply({ previous: '2.2.2' });
  await button('Check for updates').tap();
  page.once('dialog', (d) => { assert.match(d.message(), /characters and chronicles are kept/); d.accept(); });
  await button('Restore previous version (2.2.2)').tap();
  await page.getByText('tap Restore previous version again').waitFor();
  assert.deepEqual(await page.evaluate(() => window.log), ['safety copy', { previous: true }]);
  await fits(); await shot('previous');

  // A rollback arrives during an edit on the sheet that has no automatic saving.
  await page.getByRole('textbox').first().fill('Edited before the lock');
  await reply({ available: '10', name: '2.2.2', required: true });
  await page.clock.fastForward(11 * 60 * 1000);
  await page.getByText('Version sync required.').waitFor();
  assert.ok(await page.getByRole('textbox').first().isEditable());
  await fits(); await shot('warning');
  await button('Hide').tap();
  assert.equal(await page.getByText('Version sync required.').count(), 0, 'the warning must not cover Save');
  await page.clock.fastForward(5 * 60 * 1000 + 1000);
  await page.getByText('Saving your work…').waitFor();
  await page.clock.fastForward(2000);
  await page.getByRole('heading', { name: 'Version sync required' }).waitFor();
  assert.equal(await page.getByRole('textbox').count(), 0, 'nothing runs behind the lock');
  assert.match(await page.evaluate(() => localStorage.mage_chars), /Edited before the lock/);
  await button('Back up my characters').tap();
  await page.getByText('Saved 1 character').waitFor();
  await button('Update now').tap();
  await page.getByText('Tap Install when Android asks').waitFor();
  assert.deepEqual(await page.evaluate(() => window.log), ['safety copy', { previous: false }]);
  await fits(); await shot('locked');

  await reply({});
  await page.reload();
  await button('Check for updates').waitFor();
  assert.equal(await page.getByRole('textbox').first().inputValue(), 'Edited before the lock');
  console.log('Version sync: warning, saved edits, lock, backup, update and unlock passed');
} finally {
  await browser?.close();
  await vite?.close();
  await rm(dir, { recursive: true, force: true });
}
