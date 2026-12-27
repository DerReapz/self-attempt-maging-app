// The Notebook button and the notebook it opens, in the whole app with a stand-in for Supabase:
// on every sheet and tab, at several sizes, on both sides and at every text size.
// SHOTS=<folder> keeps pictures.
import { createServer } from 'vite';
import http from 'node:http';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright-core');

const ME = 'a0000000-0000-4000-8000-000000000001', DM = 'd0000000-0000-4000-8000-000000000001';
const db = {
  player_notes: [], player_note_tree: [],
  game_sessions: [{ id: 'c1', name: 'The Salt Road', dm_id: DM }, { id: 'c2', name: 'My own table', dm_id: ME }],
};
const user = { id: ME, aud: 'authenticated', role: 'authenticated', email: 'alex@example.test', app_metadata: {}, user_metadata: {} };
const token = `x.${Buffer.from(JSON.stringify({ sub: ME, exp: 4e9 })).toString('base64url')}.x`;
let made = 0;

// The few kinds of questions that the notebook asks PostgREST.
function rows(name, method, params, sent) {
  const table = db[name], fields = ['select', 'order', 'limit', 'on_conflict', 'columns'];
  const tests = [...params].filter(([key]) => !fields.includes(key)).map(([key, value]) => {
    const [, how, wanted] = value.match(/^(\w+)\.(.*)$/s);
    return (row) => (how === 'eq' ? String(row[key]) === wanted : how === 'gt' ? row[key] > wanted : wanted.slice(1, -1).split(',').includes(row[key]));
  });
  const found = table.filter((row) => tests.every((test) => test(row)));
  if (method === 'PATCH') return [200, found.map((row) => Object.assign(row, sent))];
  if (method !== 'POST') return [200, found.sort((a, b) => (a.id < b.id ? -1 : 1))];
  for (const values of [sent].flat()) {
    const row = table.find((r) => r.user_id === values.user_id && r.subject === values.subject);
    if (row && !params.has('on_conflict')) return [409, { code: '23505' }];
    if (row) Object.assign(row, values);
    else table.push({ id: String(++made).padStart(4, '0'), ...name === 'player_notes' && { revision: 1, shared_with: null }, ...values });
  }
  return [201, table.slice(-1)];
}
function answer(path, method, params, sent) {
  if (path === '/auth/v1/token') return [200, { access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 1e6, expires_at: 4e9, user }];
  if (path === '/auth/v1/user') return [200, user];
  const name = path.match(/^\/rest\/v1\/(\w+)$/)?.[1];
  return name in db ? rows(name, method, params, sent) : [200, []];
}
const server = http.createServer(async (request, reply) => {
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json' };
  if (request.method === 'OPTIONS') return reply.writeHead(200, headers).end();
  let body = ''; for await (const part of request) body += part;
  const { pathname, searchParams } = new URL(request.url, 'http://x');
  const [status, data] = answer(pathname, request.method, searchParams, body && JSON.parse(body));
  reply.writeHead(status, headers).end(JSON.stringify(data));
});
await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
process.env.VITE_SUPABASE_URL = `http://127.0.0.1:${server.address().port}`;
process.env.VITE_SUPABASE_ANON_KEY = 'test';

let vite, browser;
try {
  vite = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  await vite.listen();
  const home = vite.resolvedUrls.local[0];
  browser = await chromium.launch(process.env.CHROME ? {} : { channel: 'chrome' });
  async function open(size, options) {
    const page = await (await browser.newContext({ viewport: size, ...options })).newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (error) => { console.error(error); process.exitCode = 1; });
    await page.route('**/*', (route) => (new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort()));
    await page.goto(home);
    await page.evaluate(async () => {
      const { supabase } = await import('/src/lib/supabase.js');
      await supabase.auth.signInWithPassword({ email: 'alex@example.test', password: 'x' });
    });
    await page.waitForFunction(() => import('/src/utils/accountScope.js').then((m) => m.currentScope().uid));
    await page.evaluate(async () => {
      const { createEditionDefaultSheet, getEdition, listEditions } = await import('/src/editions/registry.js');
      const { createCharacterRecord, saveAll } = await import('/src/utils/storage.js');
      window.editions = listEditions().map((e) => e.id);
      saveAll(Object.fromEntries(window.editions.map((id) => {
        const sheet = createEditionDefaultSheet(id);
        sheet.identity.name = `Ana (${id})`;
        return [id, createCharacterRecord(sheet, { id, editionId: id, schemaVersion: getEdition(id).schema.currentVersion })];
      })));
    });
    return page;
  }
  const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
  // As with Android's Back button, until the list of characters is there.
  const back = (page) => page.evaluate(() => import('/src/lib/backButton.js').then((m) => m.goBack()));
  const leave = async (page) => { while (await page.locator('.dice-open').count()) { await back(page); await page.waitForTimeout(50); } };
  const textSize = (page, id) => page.evaluate((size) => import('/src/screens/SettingsScreen.jsx').then((m) => m.applyTextSize(size)), id);

  // Every sheet, and every tab. `act` is done on each of them.
  const TABS = ['Characters', 'Spells', 'Spheres', 'Oracle', 'Cassandra', 'Chronicle', 'Map', 'Settings'];
  async function everywhere(page, act) {
    for (const id of await page.evaluate(() => window.editions)) {
      await page.getByText(`Ana (${id})`).first().click();
      await page.locator('.dice-open').waitFor();
      await act(id);
      await leave(page);
    }
    for (const tab of TABS) {
      await page.locator('#mage-nav').getByRole('button', { name: tab }).click();
      await page.waitForTimeout(100);
      await act(tab);
    }
  }
  const SCREENS = { 'a small phone': [320, 568], 'a phone': [390, 763], 'a phone on its side': [844, 390], 'a tablet': [820, 1180], 'a computer': [1486, 756], 'a large screen': [1850, 940] };

  // Larger text must not make the page larger than the screen.
  const problems = [];
  const page = await open({ width: 1486, height: 756 });
  await everywhere(page, async (where) => {
    for (const [what, [width, height]] of Object.entries(SCREENS)) {
      await page.setViewportSize({ width, height });
      for (const size of ['normal', 'large', 'xl']) {
        await textSize(page, size);
        problems.push(...(await page.evaluate(() => {
          const out = [...document.querySelectorAll('.dice-open, #mage-nav')].filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1);
          }).map((e) => `${e.id || e.className} is outside the screen`);
          const root = document.scrollingElement;
          if (root.scrollHeight > innerHeight + 1 || root.scrollWidth > innerWidth + 1) out.push('the whole page can be scrolled');
          return out;
        })).map((problem) => `${where}, ${what}, ${size}: ${problem}`));
      }
    }
    await textSize(page, 'normal');
    await page.setViewportSize({ width: 1486, height: 756 });
  });
  assert.equal(problems.length, 0, `${problems.length} problems, such as\n${problems.slice(0, 12).join('\n')}`);
} finally {
  await browser?.close();
  await vite?.close();
  server.close();
}
