// Opens the built web app at iPhone size: the Home Screen notice, use without a
// connection, saving files, an update, a rollback, and the test app beside the full app.
// Chrome stands in for Safari, so try a release on a real iPhone as well.
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import assert from 'node:assert/strict';
import { place } from './web-app.mjs';
const { chromium } = createRequire(import.meta.url)('playwright-core');

const dir = await mkdtemp(join(tmpdir(), 'web-'));
const site = join(dir, 'site'), BASE = '/self-attempt-maging-app/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const release = (channel, build, options) => {
  const out = join(dir, `${channel}-${build}`);
  execFileSync('npx', ['vite', 'build', '--outDir', out, '--logLevel', 'error'], { stdio: 'inherit', env: { ...process.env,
    VITE_WEB_APP: channel, VITE_WEB_BUILD: String(build), VITE_SUPABASE_URL: 'https://mage.invalid', VITE_SUPABASE_ANON_KEY: 'none', GITHUB_RUN_ID: String(build) } });
  place(out, site, options);
};
const server = createServer(async (request, reply) => {
  let path = new URL(request.url, 'http://x').pathname;
  if (path.endsWith('/')) path += 'index.html';
  try {
    const body = await readFile(join(site, path.replace(BASE, '/')));
    reply.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }).end(body);
  } catch { reply.writeHead(404).end(); }
});
let browser;
try {
  release('public', 1);
  release('staging', 1);
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  const full = `http://127.0.0.1:${server.address().port}${BASE}`;
  browser = await chromium.launch(process.env.CHROME ? {} : { channel: 'chrome' });
  const phone = async (prepare = async () => {}) => {
    const context = await browser.newContext({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 763 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
    await prepare(context);
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (error) => { console.error(error); process.exitCode = 1; });
    return page;
  };
  const iphone = (standalone) => phone((context) => context.addInitScript((value) => {
      Object.defineProperty(navigator, 'standalone', { value });
      window.shared = [];
      navigator.canShare = () => true;
      navigator.share = async ({ files }) => {
        if (window.refuse) { window.refuse = false; throw new DOMException('late', 'NotAllowedError'); }
        window.shared.push([files[0].name, files[0].size]);
      };
    }, standalone));
  const shot = (page, name) => process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) : null;
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const kept = (page) => page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const title = (page) => page.getByRole('navigation', { name: 'Main' });

  // In Safari: says how to install, and never in the way of the Home Screen app.
  const safari = await iphone(false);
  await safari.goto(full);
  await safari.getByText('Add Mage to your Home Screen').waitFor();
  await shot(safari, 'safari');
  assert.ok(await safari.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

  // The two apps share an address but not their characters.
  await safari.evaluate(() => { localStorage.setItem('only_full', '1'); });
  await safari.goto(full + 'test/');
  await title(safari).waitFor();
  assert.equal(await safari.evaluate(() => localStorage.getItem('only_full')), null);
  await kept(safari);
  assert.match(await safari.evaluate(async () => (await navigator.serviceWorker.ready).scope), /\/test\/$/);
  assert.equal((await safari.evaluate(() => caches.keys())).filter((k) => k.startsWith('mage-player-web-')).length, 2);

  // From the Home Screen.
  const page = await iphone(true);
  await page.goto(full);
  await title(page).waitFor();
  assert.equal(await page.getByText('Add Mage to your Home Screen').count(), 0);
  await kept(page);
  await page.evaluate(() => {
    const now = Date.now();
    localStorage.mage_chars = JSON.stringify({ demo: { id: 'demo', createdAt: now, updatedAt: now, editionId: 'mage-ascension-m20', schemaVersion: 1, sheet: { identity: { name: 'Offline Mage' } } } });
  });
  await page.context().setOffline(true);
  await page.reload();
  await page.getByText('Offline Mage').first().waitFor();
  await shot(page, 'home-screen');

  // Saving a file, also when the share sheet refuses at first.
  await title(page).getByText('Settings').tap();
  const json = page.getByRole('button', { name: /JSON/ }).first();
  await json.tap();
  await page.waitForFunction(() => window.shared.length === 1);
  await page.evaluate(() => { window.refuse = true; });
  await json.tap();
  await button(page, 'Save file').waitFor();
  await shot(page, 'save-file');
  await button(page, 'Save file').tap();
  await page.waitForFunction(() => window.shared.length === 2 && !document.querySelector('dialog'));
  assert.ok((await page.evaluate(() => window.shared)).every(([name, size]) => name === 'mage_characters.json' && size > 100));
  await page.context().setOffline(false);

  // Every edition is in view. A list that ends at the edge of the screen looks complete.
  await title(page).getByText('Characters').tap();
  await page.getByText('CREATE OR IMPORT CHARACTER').tap();
  await page.getByText('GUIDED CREATION').tap();
  const editions = page.getByRole('button', { name: /SELECT →|PRIMARY →/ });
  assert.ok(await editions.count() >= 4);
  for (const edition of await editions.all()) {
    const box = await edition.boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= 660, 'An edition is hidden below the screen');
  }
  await shot(page, 'editions');

  // Back goes one step back in Mage, and leaves it only from the first screen.
  const web = await iphone(true);
  await web.goto('data:text/html,<title>Before Mage</title>');
  await web.goto(full);
  await title(web).waitFor();
  const place = (n) => web.waitForFunction((want) => (history.state?.mageBack || 0) === want, n);
  const press = () => web.evaluate(() => { history.back(); });
  await title(web).getByText('Chronicle').tap();
  await title(web).getByText('Settings').tap();
  await title(web).getByText('Characters').tap(); // the first tab again: nothing to go back to
  await place(0);
  await title(web).getByText('Settings').tap();
  await place(3);
  await press();
  await web.locator('#mage-nav [aria-current]', { hasText: 'Characters' }).waitFor();
  await place(0);
  await button(web, 'Notebook').tap();
  await place(3);
  await press();
  await web.getByRole('dialog', { name: 'Notebook' }).waitFor({ state: 'hidden' });
  await place(0);
  await web.getByText('CREATE OR IMPORT CHARACTER').tap();
  await place(3);
  await web.getByText('GUIDED CREATION').tap();
  await place(4);
  await press();
  await web.getByText('GUIDED CREATION').waitFor();
  await press();
  await web.getByText('GUIDED CREATION').waitFor({ state: 'detached' });
  await place(0);
  await press();
  await web.waitForURL(/^data:/);
  await web.context().close();

  // Android keeps the page above its own buttons, yet reports the space they take.
  // The tabs are at the very bottom there, and above the Home indicator of an iPhone.
  const spaceBelowTabs = async (page) => {
    const devtools = await page.context().newCDPSession(page);
    await devtools.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 48 } });
    await page.goto(full);
    await title(page).waitFor();
    return page.evaluate(() => innerHeight - document.querySelector('#mage-nav button').getBoundingClientRect().bottom);
  };
  const fit = (page) => page.evaluate(() => document.querySelector('meta[name=viewport]').content.includes('viewport-fit=cover'));
  const notched = await iphone(true);
  assert.equal(await spaceBelowTabs(notched), 48);
  assert.equal(await fit(notched), true);
  await notched.context().close();
  const android = await phone();
  assert.equal(await spaceBelowTabs(android), 0, 'There is an empty strip below the tabs on Android');
  assert.equal(await fit(android), false);
  await shot(android, 'android');
  await android.context().close();

  // While a second window is open, an update is only offered. It keeps the characters.
  const second = await page.context().newPage();
  await second.goto(full);
  await title(second).waitFor();
  release('public', 2);
  await page.reload();
  await page.getByText('Mage will restart after installation.').waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.innerHTML.includes('Version sync required')), false);
  await shot(page, 'update');
  await Promise.all([page.waitForEvent('load'), button(page, 'Update now').tap()]);
  await title(page).getByText('Settings').tap();
  await page.getByText('Build 2', { exact: false }).waitFor();
  await page.getByText('Safety copies (1)').waitFor();
  assert.equal(await page.evaluate(() => caches.keys().then((k) => k.filter((n) => n.startsWith('mage-player-web-')).join())), 'mage-player-web-public-2');
  await second.close();

  // Opening an older copy moves it to the newest version without a tap.
  release('public', 3);
  await page.reload();
  await page.waitForEvent('load'); // it restarts by itself
  assert.equal(await page.evaluate(() => caches.keys().then((k) => k.filter((n) => n.startsWith('mage-player-web-')).join())), 'mage-player-web-public-3');
  await title(page).getByText('Settings').tap();
  await page.getByText('Build 3', { exact: false }).waitFor();

  // After a rollback an app being opened stays locked until it has moved.
  release('public', 4, { rollback: true });
  await page.evaluate(() => { localStorage.mage_sync_required = '1'; });
  await page.reload();
  await page.getByRole('heading', { name: 'Version sync required' }).waitFor();
  await Promise.all([page.waitForEvent('load'), button(page, 'Update now').tap()]);
  await page.getByText('Offline Mage').first().waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('mage_sync_required')), null);
  console.log('Web app: install notice, offline, files, Back, update, rollback and separate test app passed');
} finally {
  await browser?.close();
  server.close();
  await rm(dir, { recursive: true, force: true });
}
