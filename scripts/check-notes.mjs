// The Notebook button and the notebook it opens, in the whole app with a stand-in for Supabase:
// on every sheet and tab, at several sizes, on both sides and at every text size.
// SHOTS=<folder> keeps pictures.
import { createServer } from 'vite';
import http from 'node:http';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright-core');

const DM = 'd0000000-0000-4000-8000-000000000001';
const db = {
  player_notes: [], player_note_tree: [], characters: [],
  game_sessions: [{ id: 'c1', name: 'The Salt Road', dm_id: DM }, { id: 'c2', name: 'My own table', dm_id: 'me' }],
  battlemaps: [{ id: 'm1', session_id: 'c1', width: 1200, height: 800, satellite: { lat: 52.09, lng: 5.12, zoom: 16 } }],
};
// Every page of this check signs in as a player of its own, so that they don't disturb each other.
const players = new Map();
function player() {
  const id = `a0000000-0000-4000-8000-${String(players.size + 1).padStart(12, '0')}`;
  const token = `x.${Buffer.from(JSON.stringify({ sub: id, exp: 4e9 })).toString('base64url')}.x`;
  const me = { id, token, email: `player${players.size + 1}@example.test`, written: [] }; // written: whatever the app writes that is not a note
  me.user = { id, aud: 'authenticated', role: 'authenticated', email: me.email, app_metadata: {}, user_metadata: {} };
  players.set(token, me);
  return me;
}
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
function answer(me, path, method, params, sent) {
  if (path === '/auth/v1/token') {
    const { token, user } = [...players.values()].find((p) => p.email === sent.email);
    return [200, { access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 1e6, expires_at: 4e9, user }];
  }
  if (path === '/auth/v1/user') return [200, me.user];
  if (path === '/rest/v1/rpc/satellite_map') return [200, { key: 'k', people: [] }];
  if (path === '/rest/v1/rpc/share_note') {
    if (sent.p_session && me.left) return [400, { code: 'P0001', message: 'You are not in this chronicle.' }];
    const mine = (row) => row.user_id === me.id && row.subject === sent.p_subject;
    if (!db.player_notes.some(mine)) rows('player_notes', 'POST', params, { user_id: me.id, subject: sent.p_subject, content: '' });
    db.player_notes.find(mine).shared_with = sent.p_session;
    return [204];
  }
  if (path === '/rest/v1/session_members' && method === 'DELETE') {
    me.left = true;
    for (const row of db.player_notes) if (row.user_id === me.id) row.shared_with = null;
    return [204];
  }
  const name = path.match(/^\/rest\/v1\/(\w+)$/)?.[1];
  if (method !== 'GET' && !/^player_note/.test(name) && !/\/rpc\//.test(path)) me?.written.push(`${method} ${path}`);
  const found = name in db ? rows(name, method, params, sent) : [200, []];
  return name !== 'game_sessions' ? found : [200, found[1].filter((c) => c.dm_id === 'me' || !me.left).map((c) => ({ ...c, dm_id: c.dm_id === 'me' ? me.id : c.dm_id }))];
}
// Before database update 035.
const missing = (path) => /\/player_note/.test(path) ? [404, { code: 'PGRST205' }] : /share_note/.test(path) ? [404, { code: 'PGRST202' }] : null;
const server = http.createServer(async (request, reply) => {
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json' };
  if (request.method === 'OPTIONS') return reply.writeHead(200, headers).end();
  let body = ''; for await (const part of request) body += part;
  const { pathname, searchParams } = new URL(request.url, 'http://x');
  const me = players.get(request.headers.authorization?.slice(7));
  const [status, data] = me?.old && missing(pathname) || answer(me, pathname, request.method, searchParams, body && JSON.parse(body));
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
  const chrome = process.env.CHROME ? {} : { channel: 'chrome' };
  browser = await chromium.launch(chrome);
  async function until(test, what) {
    for (let i = 0; i < 100; i++) { if (await test()) return; await new Promise((done) => { setTimeout(done, 50); }); }
    assert.fail(typeof what === 'function' ? await what() : what);
  }
  async function open(size, options, me = player(), from = browser) {
    const page = await (await from.newContext({ viewport: size, ...options })).newPage();
    page.me = me;
    page.setDefaultTimeout(15000);
    page.on('pageerror', (error) => { console.error(error); process.exitCode = 1; });
    await page.route('**/*', (route) => (new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort()));
    // All parts start together, so on a busy machine the first load takes longer than any later step.
    await page.goto(home, { timeout: 60000 });
    if (!me) return page;
    await page.evaluate(async (email) => {
      const { supabase } = await import('/src/lib/supabase.js');
      await supabase.auth.signInWithPassword({ email, password: 'x' });
    }, me.email);
    await until(() => page.evaluate(() => import('/src/utils/accountScope.js').then((m) => m.currentScope().uid)), 'Not signed in');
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
  // The three ways to a screen: a character's sheet, a tab and the start of a new character.
  const TABS = ['Characters', 'Spells', 'Spheres', 'Oracle', 'Cassandra', 'Chronicle', 'Map', 'Settings'];
  async function everywhere(page, act) {
    for (const id of await page.evaluate(() => window.editions)) {
      await page.getByText(`Ana (${id})`).first().click();
      await page.locator('.dice-open').waitFor();
      await act(id);
      await leave(page);
    }
    await page.getByRole('button', { name: 'Create or import character' }).click();
    await act('New character');
    await back(page);
    for (const tab of TABS) {
      await page.locator('#mage-nav').getByRole('button', { name: tab }).click();
      if (tab === 'Map') await page.locator('.leaflet-control-zoom').waitFor();
      await act(tab);
    }
  }
  const SCREENS = { 'a small phone': [320, 568], 'a phone': [390, 763], 'a phone on its side': [844, 390], 'a tablet': [820, 1180], 'a computer': [1486, 756], 'a large screen': [1850, 940] };

  // In the page: what is wrong with this screen, at every text size and with the button on either side.
  async function faults() {
    const { applyTextSize } = await import('/src/screens/SettingsScreen.jsx');
    const { setSide } = await import('/src/notes/windowSize.js');
    const found = [], box = (e) => e.getBoundingClientRect(), about = (a, b) => Math.abs(a - b) <= 1;
    for (const [size, zoom] of [['normal', 1], ['large', 1.12], ['xl', 1.25]]) {
      applyTextSize(size);
      for (const side of ['left', 'right']) {
        setSide(side);
        await new Promise((done) => { setTimeout(done); });
        const say = (what) => found.push(`${size}, ${side}: ${what}`);
        const shown = (...names) => [...document.querySelectorAll(names)].filter((e) => box(e).width);
        for (const e of shown('.dice-open', '#mage-nav')) if (box(e).right > innerWidth + 1 || box(e).bottom > innerHeight + 1) say(`${e.className || e.id} is outside the screen`);
        const { scrollWidth, scrollHeight } = document.scrollingElement;
        if (scrollWidth > innerWidth + 1 || scrollHeight > innerHeight + 1) say('the whole page can be scrolled');

        const [button] = shown('.notebook-tab');
        if (!button) { say('no Notebook button'); continue; }
        const b = box(button), [width, height] = innerWidth <= 720 ? [28, 130] : [32, 148];
        if (!about(b.width, width * zoom) || !about(b.height, height * zoom)) say(`the button is ${b.width} by ${b.height}`);
        if (!about(side === 'left' ? b.left : innerWidth - b.right, 0)) say('the button is not at the edge');
        // Its middle is where the player marked it, or higher if there would be too little room below.
        const wanted = 0.61 * innerHeight - b.height / 2, lowest = innerHeight - 134 * zoom - b.height;
        if (!about(b.top, Math.max(8 * zoom, Math.min(wanted, lowest)))) say(`the button is at ${b.top}`);
        for (const e of shown('.dice-open', '#mage-nav', '.leaflet-control-zoom')) {
          const o = box(e);
          if (b.left < o.right && o.left < b.right && b.top < o.bottom && o.top < b.bottom) say(`the button covers ${e.className || e.id}`);
        }
        const middle = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
        if (!button.contains(middle)) say('something covers the button');
      }
    }
    applyTextSize('normal');
    return found;
  }
  async function button() {
    const page = await open(COMPUTER), found = [];
    await everywhere(page, async (where) => {
      for (const [what, [width, height]] of Object.entries(SCREENS)) {
        await page.setViewportSize({ width, height });
        found.push(...(await page.evaluate(faults)).map((fault) => `${where}, ${what}, ${fault}`));
        if (what === 'a computer' || what === 'a phone') await shot(page, `button-${where}-${what}`);
      }
      await page.setViewportSize(COMPUTER);
    });
    assert.equal(found.length, 0, `${found.length} faults, such as\n${found.slice(0, 12).join('\n')}`);
  }

  const COMPUTER = { width: 1486, height: 756 }, PHONE = { viewport: { width: 390, height: 763 }, hasTouch: true, isMobile: true };
  const devices = (check) => Promise.all([['a computer', COMPUTER], ['a phone', null, PHONE]].map(async ([what, ...size]) => {
    const page = await open(...size);
    page.touch = what === 'a phone';
    await check(page, what);
  }));
  const tab = (page) => page.getByRole('button', { name: 'Notebook', exact: true });
  const book = (page) => page.getByRole('dialog', { name: 'Notebook' });
  const title = (page) => book(page).getByRole('textbox', { name: 'Title' });
  const text = (page) => book(page).getByRole('textbox', { name: /^Text of/ });
  // Once the note is read, a computer has the cursor in the text.
  async function type(page, words) {
    await until(() => text(page).evaluate((e) => !e.readOnly && e === document.activeElement), 'The cursor is not in the text');
    await page.keyboard.type(words);
  }
  const textOf = (page) => text(page).inputValue();
  const says = (page, words) => book(page).getByText(words, { exact: true }).waitFor();
  const sheet = async (page, id) => { await page.getByText(`Ana (${id})`).first().click(); await page.locator('.dice-open').waitFor(); };
  // Where something is, once it has arrived there.
  async function rect(locator) {
    await locator.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect.getComputedTiming().endTime < Infinity).map((a) => a.finished)));
    const { x, y, width, height } = await locator.boundingBox();
    return [x, y, x + width, y + height].map(Math.round);
  }
  const note = (page, subject) => db.player_notes.find((row) => row.user_id === page.me.id && row.subject === subject);

  // The page of the character whose sheet is open, and typing in it.
  async function writing() {
    const page = await open(COMPUTER);
    await sheet(page, 'mage-ascension-2e');
    await tab(page).click();
    assert.deepEqual(await rect(book(page)), [1066, 227, 1486, 756], 'It opens at the lower right, 420 by 529');
    assert.equal(await title(page).inputValue(), 'Ana (mage-ascension-2e)');
    assert(await tab(page).isHidden(), 'The button is still there');
    await type(page, 'Met a stranger at the docks.');
    await says(page, 'Saved');
    assert.equal(note(page, 'mage-ascension-2e').content, 'Met a stranger at the docks.');
    await shot(page, 'open-a computer');
  }

  // Everything that a press on the page could have changed.
  const state = (page) => page.evaluate(() => {
    const pages = document.querySelector('.notebook-pages');
    const values = [...pages.querySelectorAll('input,select,textarea')].map((e) => [e.value, e.checked]);
    const kept = Object.entries(localStorage).filter(([key]) => !/^mage_note/.test(key)).sort();
    return JSON.stringify([pages.innerHTML, values, kept, !!document.querySelector('dialog[open]')]);
  });
  // One control of each kind that can be pressed beside the notebook, and a place without any. The
  // edge of the notebook reaches 10 pixels further than it looks.
  const controls = (page) => page.evaluate(() => {
    const kinds = new Map(), edge = document.querySelector('[role=dialog]').getBoundingClientRect();
    for (const e of document.querySelectorAll('.notebook-pages *')) {
      if (!e.matches('button,input,select,textarea,a,label,summary,canvas,.leaflet-container') && !(e.onclick || e.style.cursor === 'pointer')) continue;
      const b = e.getBoundingClientRect(), x = b.left + Math.min(b.width / 2, 200), y = b.top + b.height / 2;
      if (b.width && x > 0 && y > 0 && y < innerHeight && x < innerWidth && !(x > edge.left - 12 && x < edge.right + 12 && y > edge.top - 12)) kinds.set(`${e.localName} ${e.type || ''} ${e.className || e.getAttribute('style')}`.trim(), [x, y]);
    }
    return [...kinds, ['the page itself', [6, edge.top / 2]]];
  });
  function same(now, before, what) {
    let at = 0;
    while (at < now.length && now[at] === before[at]) at++;
    assert(now === before, `${what}: ${before.slice(at - 60, at + 100)} -> ${now.slice(at - 60, at + 100)}`);
  }
  // The state once nothing changes any more. The app's own backup of the characters changes a button,
  // and a message at the bottom disappears after a while.
  async function settled(page, where) {
    await until(() => page.evaluate(() => import('/src/lib/vault.js').then((m) => ['idle', 'error'].includes(m.getVaultStatus()))), 'The backup takes too long');
    await page.locator('.notebook-pages [style*="bottom: 80px"]').waitFor({ state: 'detached' });
    let now;
    await until(async () => { const last = now; now = await state(page); await page.waitForTimeout(300); return now === last; }, `${where} keeps changing by itself`);
    return now;
  }
  async function beside(page, where, press, twice) {
    const before = await settled(page, where);
    await tab(page).click();
    const found = await controls(page);
    assert(found.length > 3, `${where}: only ${found.map(([what]) => what)}`);
    for (const [what, [x, y]] of found) for (const act of [press, twice]) {
      if (await tab(page).isVisible()) await tab(page).click();
      await act(x, y);
      await until(() => tab(page).isVisible(), `${where}: a press on ${what} beside the notebook does not close it`);
      same(await state(page), before, `${where}: a press on ${what} beside the notebook changes the page`);
      assert(!await page.evaluate(() => document.querySelector('.notebook-pages').contains(document.activeElement)), `${where}: a press on ${what} beside the notebook selects it`);
    }
    await page.waitForTimeout(500);
    assert(await book(page).isHidden(), `${where}: still open`);
    return found;
  }
  async function pressing() {
    await devices(async (page, what) => {
      const { touch } = page;
      const press = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
      const twice = async (x, y) => { if (!touch) return page.mouse.dblclick(x, y); await press(x, y); await press(x, y); };
      const place = `${what}, `;
      await beside(page, `${place}Characters`, press, twice);
      await sheet(page, 'mage-ascension-2e');
      const [, [x, y]] = (await beside(page, `${place}a sheet`, press, twice)).find(([kind]) => /^button/.test(kind));
      const before = await state(page);
      await tab(page).click();
      await press(6, 100);
      await press(x, y);
      await until(async () => await state(page) !== before, `${place}right after it has closed, a press elsewhere is lost`);
      await leave(page);
      for (const name of ['Map', 'Settings']) {
        await page.locator('#mage-nav').getByRole('button', { name }).click();
        if (name === 'Map') { await page.locator('.leaflet-control-zoom').waitFor(); await page.getByRole('button', { name: 'DRAW', exact: true }).click(); }
        page.me.written.length = 0;
        await beside(page, place + name, press, twice);
        assert.deepEqual(page.me.written, [], `${place}${name}: something was saved`);
      }
      // The keyboard reaches the page again as soon as the notebook has closed.
      await tab(page).click();
      await press(6, 100);
      await page.getByRole('button', { name: 'Left', exact: true }).press('Enter');
      await until(async () => (await rect(tab(page)))[0] === 0, `${place}after a press beside the notebook, the keyboard does not reach the page`);
    });
  }

  // Drags with the mouse or a finger. `held` is asked before letting go.
  async function drag(page, from, to, held, hold = 0) {
    const frame = () => page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
    const points = [1, 2, 3, 4, 5].map((i) => from.map((start, n) => start + (to[n] - start) * i / 5));
    if (!page.touch) {
      await page.mouse.move(...from);
      await page.mouse.down();
      for (const point of points) await page.mouse.move(...point);
      await frame(); await held?.();
      return page.mouse.up();
    }
    page.cdp ||= await page.context().newCDPSession(page);
    const send = (type, ...at) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y]) => ({ x, y })) });
    await send('touchStart', from);
    await page.waitForTimeout(hold);
    for (const point of points) await send('touchMove', point);
    await frame(); await held?.();
    await send('touchEnd');
    await frame();
  }
  const look = (page, text, side) => page.evaluate(async ([text, side]) => {
    (await import('/src/screens/SettingsScreen.jsx')).applyTextSize(text);
    (await import('/src/notes/windowSize.js')).setSide(side);
  }, [text, side]);
  const TEXT = { normal: 1, large: 1.12, xl: 1.25 };
  // The notebook in the screen's pixels, and the places to drag it by.
  async function shape(page, side) {
    const [left, top, right, bottom] = await rect(book(page)), x = side === 'right' ? left + 3 : right - 3;
    return { left, top, right, bottom, topEdge: [(left + right) / 2, top + 3], sideEdge: [x, (top + bottom) / 2], corner: [x, top + 3] };
  }
  const by = ([x, y], dx, dy) => [x + dx, y + dy];
  const lines = (page) => text(page).evaluate((e) => (e.clientHeight - 9) / 30);

  async function resizing() {
    await devices(async (page, what) => {
      const { width, height } = page.viewportSize();
      await tab(page).click();
      for (const [text, zoom] of Object.entries(TEXT)) for (const side of ['right', 'left']) {
        await look(page, text, side);
        const where = `${what}, ${text}, ${side}`, out = side === 'right' ? -1 : 1;
        const start = await shape(page, side);
        const is = async (wider, higher, how) => {
          const wanted = [start.left - (side === 'right' ? wider : 0), start.top - higher, start.right + (side === 'left' ? wider : 0), start.bottom];
          const now = await rect(book(page));
          assert(now.every((edge, i) => Math.abs(edge - wanted[i]) <= 1), `${where}, ${how}: ${now} instead of ${wanted}`);
        };
        const pull = async (edge, wider, higher, result = [wider, higher]) => {
          const from = (await shape(page, side))[edge];
          await drag(page, from, by(from, out * wider, -higher), () => is(...result, `${edge} by ${wider} and ${higher}, held`));
          await is(...result, `${edge} by ${wider} and ${higher}`);
        };
        await pull('topEdge', 0, 0);
        // A finger at the side of a phone scrolls the text, or nothing.
        if (page.touch) await pull('sideEdge', 40, 0, [0, 0]);
        await pull('topEdge', 50, 40, [0, 40]);
        const from = (await shape(page, side)).topEdge;
        await drag(page, from, by(from, 0, 40));
        await is(0, 0, 'back');
        if (!page.touch) {
          await pull('sideEdge', 60, 30, [60, 0]);
          const { corner } = await shape(page, side);
          await drag(page, corner, by(corner, -60 * out, 30));
          await is(0, -30, 'the corner');
          const again = (await shape(page, side)).corner;
          await drag(page, again, by(again, 0, -30));
          await is(0, 0, 'back');
        }

        // As small as it can be, and as large.
        const one = page.touch ? 'topEdge' : 'corner', small = (await shape(page, side))[one];
        await drag(page, small, [width / 2, height + 300].map((v, n) => (n || page.touch ? v : side === 'right' ? width + 300 : -300)));
        const least = await shape(page, side);
        assert.deepEqual([least.right - least.left, least.bottom - least.top].map(Math.round), [page.touch ? width : Math.round(280 * zoom), Math.round(200 * zoom)], `${where}: the smallest size`);
        assert(await lines(page) >= 4, `${where}: the smallest size only shows ${await lines(page)} lines`);
        await drag(page, least[one], [side === 'right' || page.touch ? 9 : width - 9, 9]);
        assert.deepEqual(await rect(book(page)), [0, 0, width, height], `${where}: let go in the corner of the screen, it fills it`);
        await book(page).getByRole('button', { name: 'Smaller' }).click();
        const before = await shape(page, side);
        assert.deepEqual([before.right - before.left, before.bottom - before.top].map(Math.round), [page.touch ? width : Math.round(280 * zoom), Math.round(200 * zoom)], `${where}: the size before the whole screen`);
        await drag(page, before[one], start[one]);
        await is(0, 0, 'at the start again');
      }
    });
  }

  // The page beside it can be scrolled. Only a press that begins and ends there closes the notebook.
  async function around() {
    const scrolled = (page) => page.evaluate(() => Math.max(...[...document.querySelectorAll('.notebook-pages *')].map((e) => e.scrollTop)));
    const bars = await chromium.launch({ ...chrome, ignoreDefaultArgs: ['--hide-scrollbars'] });
    async function computer() {
      const page = await open(COMPUTER, {}, player(), bars);
      const still = async (what) => { await page.waitForTimeout(100); assert(await tab(page).isHidden(), `${what} closes it`); };
      await look(page, 'normal', 'left');
      await tab(page).click();
      await type(page, 'One two three');
      await page.mouse.move(900, 400);
      await page.mouse.wheel(0, 60);
      await until(async () => await scrolled(page) === 60, 'The wheel does not scroll the page');
      await still('The wheel');
      await page.mouse.wheel(0, -60);
      await until(async () => await scrolled(page) === 0, 'The wheel does not scroll back');
      await drag(page, [1484, 60], [1484, 120]); // it is 4 pixels wide
      await until(async () => await scrolled(page) > 20, 'The scroll bar does not scroll the page');
      await still('The scroll bar');
      const [left, top] = await rect(text(page));
      await drag(page, [left + 25, top + 25], [900, 400]);
      await still('Selecting text and letting go outside');
      assert.notEqual(await page.evaluate(() => getSelection().toString()), '', 'No text is selected');
      await drag(page, [900, 400], [left + 25, top + 25]);
      await still('A press that ends in the notebook');
      // Escape closes a question that lies over the notebook, and not the notebook too.
      await page.evaluate(() => { const ask = document.body.appendChild(document.createElement('dialog')); ask.append('Is that right?'); ask.showModal(); });
      await page.keyboard.press('Escape');
      await page.locator('dialog[open]').waitFor({ state: 'detached' });
      await still('Escape on a question');
      await text(page).focus();
      // The cursor stays where it is while an edge is dragged.
      for (const key of ['End', 'ArrowLeft', 'ArrowLeft']) await page.keyboard.press(key);
      const { corner } = await shape(page, 'left');
      await drag(page, corner, by(corner, 100, -60), () => type(page, '.'));
      assert.equal(await textOf(page), 'One two thr.ee');
      // The recording light appears above the pages, and leaves less room.
      const tall = (await shape(page, 'left')).topEdge;
      await drag(page, tall, by(tall, 0, -900));
      await page.evaluate(() => { const light = document.createElement('div'); light.style.flex = '0 0 60px'; document.querySelector('.notebook-room').before(light); return new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }); });
      const lower = (await shape(page, 'left')).topEdge;
      await drag(page, lower, by(lower, 0, 100));
      assert.equal((await rect(book(page)))[1], 160, 'Below the recording light, the edge does not follow the mouse');
      // A smaller window has less room. The chosen size comes back with the room.
      const chosen = await rect(book(page));
      for (const [width, height] of [[700, 400], [480, 380], [350, 250]]) {
        await page.setViewportSize({ width, height });
        await until(async () => { const [l, t, r, b] = await rect(book(page)); return l === 0 && t >= 0 && r <= width && b === height; }, async () => `In a window of ${width} by ${height} it is at ${await rect(book(page))}`);
      }
      await page.setViewportSize(COMPUTER);
      await until(async () => `${await rect(book(page))}` === `${chosen}`, async () => `With enough room again it is at ${await rect(book(page))} instead of ${chosen}`);
    }
    async function phone() {
      const page = await open(null, PHONE);
      page.touch = true;
      await tab(page).tap();
      // The cursor in the text would bring up the on-screen keyboard.
      await until(() => book(page).evaluate((e) => e === document.activeElement), 'The notebook itself is not selected');
      await drag(page, [200, 270], [200, 120]);
      await until(async () => await scrolled(page) > 50, 'A swipe does not scroll the page');
      await page.waitForTimeout(400);
      assert(await book(page).isVisible(), 'A swipe closes it');
      const before = await settled(page, 'The list of characters');
      await page.touchscreen.tap(200, 200);
      await until(() => book(page).isHidden(), 'After a swipe, a press does not close it');
      same(await state(page), before, 'The press after a swipe');
    }
    try { await Promise.all([computer(), phone()]); } finally { await bars.close(); }
  }

  // The page that it opens on: that of the character whose sheet is open, and otherwise the last one.
  async function opening() {
    const page = await open(COMPUTER), first = 'Ana (mage-ascension-2e)', other = 'Ana (mummy-the-resurrection)';
    const opens = async (wanted, where) => {
      await tab(page).click();
      await until(async () => await title(page).inputValue() === wanted, async () => `${where}: it opens on ${await title(page).inputValue()} instead of ${wanted}`);
    };
    const choose = async (name) => { await press(page, 'Show the list of notes'); await item(page, name).click(); };
    const close = async () => { await press(page, 'Close'); await book(page).waitFor({ state: 'hidden' }); };
    await opens('General notes', 'The first time');
    await close();
    await sheet(page, 'mage-ascension-2e');
    await opens(first, 'On a sheet');
    await choose('General notes');
    await close();
    await opens('General notes', 'Again on the same sheet');
    await close();
    await leave(page);
    await sheet(page, 'mummy-the-resurrection');
    await opens(other, 'On another sheet');
    await close();
    await leave(page);
    await page.locator('#mage-nav').getByRole('button', { name: 'Spells' }).click();
    await opens(other, 'On a tab, where it was left');
    await choose('General notes');
    await close();
    await page.locator('#mage-nav').getByRole('button', { name: 'Characters' }).click();
    await sheet(page, 'mummy-the-resurrection');
    await opens(other, 'On that sheet again');
  }

  // The ways to close it, after which it opens again as it was: the same note, size and cursor.
  async function closing() {
    const page = await open(COMPUTER);
    await sheet(page, 'mage-ascension-2e');
    await tab(page).click();
    await type(page, 'One two');
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
    const { corner } = await shape(page, 'right');
    await drag(page, corner, by(corner, -100, 200)); // now the cross is right above the button
    const size = await rect(book(page)), before = await settled(page, 'The sheet');
    const x = book(page).getByRole('button', { name: 'Close' });
    const ways = {
      Escape: () => page.keyboard.press('Escape'),
      'The cross': () => x.click(),
      'A double click on the cross': () => x.dblclick(),
      Back: () => back(page),
      'A press beside it': () => page.mouse.click(400, 400),
      'The cross, with the keyboard': () => x.press('Enter'),
    };
    let text = 'One ';
    for (const [way, act] of Object.entries(ways)) {
      await act();
      await until(async () => await book(page).isHidden() && await tab(page).isVisible(), `${way} does not close it`);
      await page.waitForTimeout(way === 'Back' ? 600 : 100);
      assert(await book(page).isHidden(), `${way} opens it again`);
      same(await state(page), before, `${way} changes the page`);
      // With the keyboard, the next press of Enter opens it. A mouse must not leave a key that does so.
      const focused = await tab(page).evaluate((e) => e === document.activeElement);
      assert.equal(focused, /Escape|Back|keyboard/.test(way), `${way}: the button is ${focused ? '' : 'not '}selected`);
      if (focused) await page.keyboard.press('Enter'); else await tab(page).click();
      assert.deepEqual(await rect(book(page)), size, `${way}: another size`);
      await type(page, '.');
      text += '.';
      assert.equal(await textOf(page), `${text}two`, `${way}: another place for the cursor`);
    }
    await says(page, 'Saved');
    await page.reload();
    await page.locator('#mage-nav').getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Left', exact: true }).click();
    await tab(page).click();
    const [left, top, right, bottom] = await rect(book(page));
    assert.deepEqual([left, 1486 - right, top, bottom], [0, size[0], size[1], size[3]], 'After a restart: the same size, on the other side');
    await until(async () => await textOf(page) === `${text}two`, 'After a restart: another note than the one that was open');
  }

  // On a phone, a section of the sheet can be open under the notebook.
  async function section() {
    const page = await open(null, PHONE);
    await sheet(page, 'mage-ascension-2e');
    await page.waitForTimeout(300);
    await page.touchscreen.tap(120, 330);
    await page.getByRole('button', { name: 'Back to sheet' }).waitFor();
    await page.locator('.zoom-layer').waitFor({ state: 'detached' });
    const before = await settled(page, 'The section');
    for (const [way, act] of [['Escape', () => page.keyboard.press('Escape')], ['Back', () => back(page)]]) {
      await tab(page).tap();
      await act();
      await until(() => book(page).isHidden(), `${way} does not close the notebook`);
      same(await state(page), before, `${way} also closes the section`);
      await shot(page, `section-${way}`);
      await page.waitForTimeout(300); // two quick taps on the button would be a double tap
    }
  }

  // The list of notes and folders: where it is, how it closes, and what can be done in it.
  const aside = (page) => book(page).getByRole('complementary', { name: 'Notes and folders' });
  const item = (page, name) => aside(page).getByRole('button', { name, exact: true });
  const press = (page, name) => book(page).getByRole('button', { name, exact: true }).click();
  // The row that this page's player has stored under a title, and the title of what it is in.
  function stored(page, wanted) {
    const mine = db.player_note_tree.filter((r) => r.user_id === page.me.id), row = mine.find((r) => r.title === wanted);
    const up = mine.find((r) => r.subject === row?.parent);
    return row && { kind: row.kind, in: row.parent && (up?.title || row.parent), position: row.position, removed: !!row.removed };
  }
  const isStored = (page, wanted, values) => until(() => {
    const row = stored(page, wanted);
    return row && Object.entries(values).every(([key, value]) => row[key] === value);
  }, () => `${wanted} should be ${JSON.stringify(values)}, but is ${JSON.stringify(stored(page, wanted))}`);

  async function list() {
    const page = await open(COMPUTER);
    await tab(page).click();
    assert.equal(await title(page).inputValue(), 'General notes', 'The first page to open where there is no character');
    const ways = {
      'Its cross': () => press(page, 'Close the list'),
      Escape: () => page.keyboard.press('Escape'),
      'Escape in the list': () => item(page, 'General notes').press('Escape'),
      Back: () => back(page),
      'A press on the note beside it': () => page.mouse.click(1440, 500),
    };
    for (const [way, act] of Object.entries(ways)) {
      await press(page, 'Show the list of notes');
      assert.deepEqual(await rect(aside(page)), [1067, 228, 1387, 756], 'The list lies over the note');
      await shot(page, 'list-over');
      await act();
      await until(async () => !await aside(page).count(), `${way} does not close the list`);
      assert(await tab(page).isHidden(), `${way} closes the notebook too`);
    }
    await press(page, 'Show the list of notes');
    await page.mouse.click(400, 400);
    await book(page).waitFor({ state: 'hidden' });
    await tab(page).click();
    assert.equal(await aside(page).count(), 0, 'It opens on the list instead of the note');

    // On the whole screen it is always there, and the lines stay short enough to read.
    await press(page, 'Whole screen');
    assert.deepEqual(await rect(aside(page)), [0, 0, 270, 756]);
    assert.deepEqual(await rect(text(page)).then(([left, , right]) => [left, right]), [478, 1278]);
    assert.equal(await book(page).getByRole('button', { name: 'Show the list of notes' }).count(), 0);
    await shot(page, 'list-whole');

    // A new folder and a note in it. After its name, the text follows.
    await press(page, '＋ Folder');
    await page.keyboard.type('Sessions');
    await page.keyboard.press('Enter');
    await isStored(page, 'Sessions', { kind: 'folder', in: null });
    await press(page, '＋ Note');
    await page.keyboard.type('Session 12');
    await page.keyboard.press('Enter');
    await type(page, 'The chantry has a cellar.');
    await isStored(page, 'Session 12', { kind: 'note', in: 'Sessions' });
    await says(page, 'Saved');
    await item(page, 'General notes').click();
    assert.equal(await textOf(page), '');
    await item(page, 'Session 12').click();
    await until(async () => await textOf(page) === 'The chantry has a cellar.', 'The note is empty');

    // Elsewhere: chosen below the note, or dragged.
    await press(page, 'Move or delete');
    await book(page).getByLabel('Under').selectOption({ label: 'Characters' });
    await isStored(page, 'Session 12', { in: 'folder:characters' });
    const middle = async (name, part = 0.5) => { const [left, top, , bottom] = await rect(item(page, name)); return [left + 60, top + (bottom - top) * part]; };
    await drag(page, await middle('Session 12'), await middle('Sessions'));
    await isStored(page, 'Session 12', { in: 'Sessions' });
    await drag(page, await middle('Session 12'), await middle('General notes', 0.1));
    await isStored(page, 'Session 12', { in: null, position: -3 }); // above General notes, which is at -2

    // Renamed, deleted and restored.
    await title(page).fill('The cellar');
    await isStored(page, 'The cellar', { in: null, removed: false });
    await press(page, 'Delete note');
    await isStored(page, 'The cellar', { removed: true });
    assert.equal(await item(page, 'The cellar').count(), 0);
    await aside(page).getByText('Deleted (1)').click();
    await press(page, 'Restore');
    await isStored(page, 'The cellar', { removed: false });
    await until(async () => await textOf(page) === 'The chantry has a cellar.', 'The restored note is empty');

    // A character's page stays as long as the character.
    await item(page, 'Characters').click();
    await item(page, 'Ana (mummy-the-resurrection)').click();
    assert.equal(await title(page).inputValue(), 'Ana (mummy-the-resurrection)');
    assert.equal(await book(page).getByRole('button', { name: /delete/i }).count(), 0, 'A character has to be deleted in the app, not here');
    const names = await aside(page).getByText('Ana (', { exact: false }).evaluateAll((all) => all.map((e) => [getComputedStyle(e).textOverflow, e.getBoundingClientRect().right < 270]));
    assert(names.length >= 6 && names.every(([end, inside]) => end === 'ellipsis' && inside), `Long names do not end in …: ${JSON.stringify(names)}`);
    await shot(page, 'list-tree');

    // Without the character, a page with text keeps the character's name. The others go.
    await type(page, 'Buried at Abydos.');
    await says(page, 'Saved');
    await page.evaluate(async () => {
      const { loadAll, saveAll } = await import('/src/utils/storage.js');
      const { 'mummy-the-resurrection': mummy, 'mage-ascension-m20': mage, ...others } = loadAll();
      saveAll(others);
    });
    await isStored(page, 'Ana (mummy-the-resurrection)', { kind: 'note', in: 'folder:characters', removed: false });
    assert.equal(await item(page, 'Ana (mage-ascension-m20)').count(), 0);
    await until(async () => await textOf(page) === 'Buried at Abydos.', 'The note on a character who is gone is empty');
    await press(page, 'Move or delete');
    await press(page, 'Delete note');
    await isStored(page, 'Ana (mummy-the-resurrection)', { removed: true });
  }

  // A row follows the mouse or finger and lands where that is, at every text size.
  async function dragging() {
    await devices(async (page, what) => {
      const name = 'Ana (mage-ascension-2e)', next = 'Ana (mage-ascension-unconfirmed)';
      const first = () => aside(page).locator('[data-row]').evaluateAll((all) => all.findIndex((r) => r.dataset.row === 'mage-ascension-2e'));
      for (const older of [false, true]) {
        // Browsers from before 2024 tell where something is as if the text had its normal size.
        if (older) await page.evaluate(() => {
          const real = Element.prototype.getBoundingClientRect;
          Element.prototype.getBoundingClientRect = function () {
            const b = real.call(this), zoom = document.body.contains(this) && parseFloat(document.body.style.zoom) || 1;
            return new DOMRect(b.x / zoom, b.y / zoom, b.width / zoom, b.height / zoom);
          };
        });
        for (const [size, zoom] of Object.entries(TEXT)) {
          await look(page, size, 'right');
          await tab(page).click();
          const where = `${what}, ${size}${older ? ', an older browser' : ''}`, { topEdge, top } = await shape(page, 'right');
          await drag(page, topEdge, by(topEdge, 0, -30));
          assert.equal((await rect(book(page)))[1], top - 30, `${where}: the notebook does not follow`);
          await drag(page, by(topEdge, 0, -30), topEdge);
          await press(page, 'Show the list of notes');
          if (await item(page, 'Characters').locator('..').getAttribute('data-fold') === 'closed') await item(page, 'Characters').click().then(() => press(page, 'Show the list of notes'));
          for (const [place, index] of [['General notes', 0], [next, 2]]) {
            const at = async (name, part) => { const [left, top, , bottom] = await rect(item(page, name)); return [left + 60, top + (bottom - top) * part]; };
            const to = await at(place, 0.1);
            await drag(page, await at(name, 0.5), to, async () => {
              const [left, top, , bottom] = await rect(book(page).locator('.notes-ghost'));
              const off = [left - 12 * zoom - to[0], (top + bottom) / 2 - to[1]];
              assert(off.every((v) => Math.abs(v) <= 2), `${where}: its name is ${off} away`);
              assert.equal(await item(page, place).locator('..').getAttribute('data-drop'), 'before', `${where}: it would land elsewhere`);
            }, 400);
            await until(async () => await first() === index, async () => `${where}: it landed at ${await first()} instead of ${index}`);
            await page.waitForTimeout(60); // right after it was let go, a press does not count
          }
          await press(page, 'Close the list');
          await press(page, 'Close');
          await book(page).waitFor({ state: 'hidden' });
        }
      }
    });
  }

  // The player decides for each note whether the DM can read it. Only what the server has
  // confirmed is shown.
  async function sharing() {
    const page = await open(COMPUTER), ana = 'Ana (mage-ascension-2e)', dm = 'You and the DM of The Salt Road';
    await sheet(page, 'mage-ascension-2e');
    await tab(page).click();
    const who = book(page).getByLabel('Who can read it');
    const shows = (words) => until(() => who.evaluate((e, words) => !e.disabled && e.selectedOptions[0].text === words, words), () => `It should say ${words}`);
    const reads = () => note(page, 'mage-ascension-2e')?.shared_with ?? null;
    await shows('Only you');
    await until(async () => await who.locator('option').count() > 1, 'No DM to share it with');
    // Not with the chronicle that the player runs as its DM.
    assert.deepEqual(await who.locator('option').allTextContents(), ['Only you', dm]);
    // The DM finds shared notes next to the player's character in that chronicle.
    const hint = book(page).getByText("Your DM can't find it yet. First push a character to this chronicle in Settings.");
    assert.equal(await hint.count(), 0, 'A hint about the DM at a note that is not shared');

    // Shared before there is any text. What is written later goes to the same note.
    await who.selectOption({ label: dm });
    await shows(dm);
    assert.equal(reads(), 'c1');
    await text(page).click();
    await type(page, 'Ana suspects Viktor.');
    await says(page, 'Saved');
    assert.deepEqual([note(page, 'mage-ascension-2e').content, reads()], ['Ana suspects Viktor.', 'c1']);
    await hint.waitFor();
    await shot(page, 'sharing-hint');
    await press(page, 'Whole screen');
    await shot(page, 'sharing-hint-whole');
    await press(page, 'Smaller');
    await press(page, 'Close');
    db.characters.push({ id: 'x1', session_id: 'c1', player_id: page.me.id });
    await tab(page).click();
    await shows(dm);
    await hint.waitFor({ state: 'detached' });
    await shot(page, 'sharing');

    // In the list, an eye marks it.
    await press(page, 'Whole screen');
    await shot(page, 'sharing-whole');
    await item(page, `${ana} Shared with the DM`).waitFor();
    await item(page, 'Characters').click();
    assert.equal(await who.count(), 0, 'A folder cannot be shared');
    await item(page, `${ana} Shared with the DM`).click();
    await shows(dm);
    await who.selectOption('');
    await shows('Only you');
    assert.equal(reads(), null);
    await item(page, ana).waitFor();

    // After the player has left the chronicle, nobody else can read it, and the app says so at once.
    await who.selectOption({ label: dm });
    await item(page, `${ana} Shared with the DM`).waitFor();
    await page.evaluate(() => import('/src/lib/dmSync.js').then((m) => m.leaveSession('c1')));
    await shows('Only you');
    await item(page, ana).waitFor();
    // The list of chronicles is from before, and the server refuses.
    await who.selectOption({ label: dm });
    await book(page).getByText('You are no longer in that chronicle.').waitFor();
    await shows('Only you');
    await press(page, 'Close');
    await tab(page).click();
    await until(async () => await who.locator('option').count() === 1, 'The chronicle that the player has left can still be chosen');
  }

  // Without a connection, and with a second device of the same player.
  const online = (url) => url.port === String(server.address().port);
  const cut = (page) => page.route(online, (route) => route.abort());
  const connect = async (page) => { await page.unroute(online); await page.evaluate(() => window.dispatchEvent(new Event('online'))); };
  const KEPT = 'Not saved online yet. Kept on this device, trying again.';
  async function offline() {
    const page = await open(COMPUTER);
    await tab(page).click();
    await type(page, 'One.');
    await says(page, 'Saved');
    await press(page, 'Whole screen');
    await item(page, 'Characters').click();
    await press(page, 'Close Characters');
    await item(page, 'General notes').click();
    await until(async () => await textOf(page) === 'One.', 'General notes are empty');

    await cut(page);
    await type(page, ' Two.');
    await says(page, KEPT);
    await press(page, '＋ Note');
    await page.keyboard.type('Session 12');
    await page.keyboard.press('Enter');
    await type(page, 'Written on the train.');
    // The app is closed and opened again, still without a connection.
    await page.reload();
    await tab(page).click();
    await until(async () => await textOf(page) === 'Written on the train.', 'After a restart: the new note is empty');
    await type(page, ' And at home.');
    await item(page, 'General notes').click();
    await until(async () => await textOf(page) === 'One. Two.', 'After a restart: the changed note is not there');

    // Meanwhile the player's phone changes the same note.
    const phone = await open(null, PHONE, page.me);
    phone.touch = true;
    await tab(phone).tap();
    await until(async () => await textOf(phone) === 'One.', 'The other device does not show the note');
    await text(phone).fill('One. Changed on the phone.');
    await says(phone, 'Saved');
    await connect(page);
    await until(() => stored(page, 'Session 12'), 'The new note does not go online');
    const here = 'One. Two.', there = 'One. Changed on the phone.', kept = () => note(page, '').content;
    await until(() => kept().includes(here) && kept().includes(there), () => `Both texts should stay: ${JSON.stringify(kept())}`);
    await until(() => db.player_notes.some((r) => r.user_id === page.me.id && r.content === 'Written on the train. And at home.'), 'The text of the new note does not go online');
    await until(async () => (await textOf(page)).includes(there), 'The page does not show what the phone wrote');

    // A device that has none of the notes yet: it can be written on all the same, but it doesn't
    // claim to know who can read a note.
    const fresh = await open(COMPUTER, {}, page.me);
    await cut(fresh);
    await fresh.route('**/empty', (route) => route.fulfill({ contentType: 'text/html', body: '' })); // where the app doesn't run
    await fresh.goto(`${home}empty`);
    await fresh.evaluate(() => new Promise((done, failed) => {
      for (const key of Object.keys(localStorage)) if (/^mage_note/.test(key)) localStorage.removeItem(key);
      Object.assign(indexedDB.deleteDatabase('mage_notebook'), { onsuccess: done, onerror: failed });
    }));
    await fresh.goto(home);
    await tab(fresh).click();
    await until(() => book(fresh).getByLabel('Who can read it').evaluate((e) => e.disabled && e.selectedOptions[0].text === 'Checking…'), 'It says who can read the note without knowing it');
    await says(fresh, 'Not online. Your changes are kept on this device, trying again.');
    await type(fresh, 'Three.');
    await says(fresh, KEPT);
    await connect(fresh);
    await until(() => [here, there, 'Three.'].every((words) => kept().includes(words)), () => `All texts should stay: ${JSON.stringify(kept())}`);
    await until(() => book(fresh).getByLabel('Who can read it').evaluate((e) => !e.disabled && e.selectedOptions[0].text === 'Only you'), 'It does not say who can read the note');
  }

  // Signed out, there is no notebook, but a hint. The account's notes come with signing in.
  async function signedOut() {
    const page = await open(null, PHONE, null);
    await tab(page).tap();
    await book(page).getByText('Sign in from Settings → DM Sync to keep notes about your characters and sessions.').waitFor();
    await shot(page, 'signed-out');
    await back(page);
    await until(() => book(page).isHidden(), 'Back does not close the hint');
  }

  // Before database update 035, notes stay on the device and cannot be shared.
  async function before035() {
    const me = player();
    me.old = true;
    const page = await open(COMPUTER, {}, me), hint = 'Notes need database update 035. Until then they stay on this device.';
    await tab(page).click();
    await until(async () => await book(page).getByText(hint).count(), 'It does not say what is missing');
    assert.equal(await book(page).getByLabel('Who can read it').count(), 0);
    await type(page, 'Before the update.');
    await shot(page, 'before-035');
    await page.reload();
    await tab(page).click();
    await until(async () => await textOf(page) === 'Before the update.', 'After a restart: the text is gone');
    me.old = false;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await until(() => db.player_notes.some((r) => r.user_id === me.id && r.content === 'Before the update.'), 'After the update, the text does not go online');
    await until(async () => await book(page).getByLabel('Who can read it').count(), 'After the update, notes cannot be shared');
  }

  // The notebook stays in the part of the screen that can be seen: above the on-screen keyboard, on
  // a turned phone, in a smaller window and on a sheet that was magnified.
  async function keyboard() {
    const page = await open(null, PHONE), chosen = [0, 290, 390, 763];
    const is = (wanted, how) => until(async () => (await rect(book(page))).every((edge, i) => Math.abs(edge - wanted[i]) <= 1), async () => `${how}: ${await rect(book(page))} instead of ${wanted}`);
    // The app on Android lets a sheet be magnified. The notebook would open outside of what can be seen.
    await sheet(page, 'mage-ascension-2e');
    await page.evaluate(() => import('/src/lib/pinch.js').then((m) => {
      m.startPinch();
      // Here Chrome only looks at the largest size again if the first one changes too.
      const meta = document.querySelector('meta[name=viewport]');
      meta.content = meta.content.replace('initial-scale=1,', 'initial-scale=1.0002,');
    }));
    await page.waitForTimeout(300);
    const cdp = page.cdp = await page.context().newCDPSession(page), scale = () => page.evaluate(() => visualViewport.scale);
    for (let i = 0; i <= 10; i++) {
      const now = await scale();
      await cdp.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [-1, 1].map((to, id) => ({ x: (160 + to * (50 + i * 8)) / now, y: 300 / now, id })) });
      await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await until(async () => await scale() > 1.3, 'The sheet is not magnified');
    await tab(page).evaluate((e) => e.click());
    await until(async () => await scale() < 1.01, 'The page stays magnified');
    await is(chosen, 'After magnifying');
    await press(page, 'Close');
    await leave(page);

    // This browser has no on-screen keyboard, so the page is told that there is one. Chrome and
    // Safari only say how much of the page can still be seen, and Safari may move the page up.
    await page.evaluate(() => {
      const view = Object.assign(new EventTarget(), { offsetTop: 0, height: innerHeight, scale: 1 });
      Object.defineProperty(window, 'visualViewport', { value: view, configurable: true });
      window.view = (offsetTop, height, scale = 1) => { Object.assign(view, { offsetTop, height, scale }); view.dispatchEvent(new Event('resize')); view.dispatchEvent(new Event('scroll')); };
    });
    const view = (...values) => page.evaluate((values) => window.view(...values), values);
    await tab(page).tap();
    for (const text of Object.keys(TEXT)) {
      await look(page, text, 'right');
      const before = await rect(book(page));
      await view(0, 463);
      await is([0, 0, 390, 463], `${text}: with the keyboard`);
      await view(120, 463);
      await is([0, 120, 390, 583], `${text}: with the page moved up`);
      await press(page, 'Whole screen');
      await is([0, 120, 390, 583], `${text}: the whole screen with the keyboard`);
      await press(page, 'Smaller');
      await view(0, 763);
      await is(before, `${text}: without the keyboard again`);
      await view(100, 381.5, 2);
      await is(before, `${text}: magnified by the player`);
      await view(0, 763);
    }
    await look(page, 'normal', 'right');
    // The line that was tapped stays in sight.
    await text(page).fill(Array.from({ length: 60 }, (_, i) => `Line ${i + 1}`).join('\n'));
    await press(page, 'Whole screen');
    await page.touchscreen.tap(200, 640);
    const lower = () => text(page).evaluate((e) => e.clientHeight - (e.value.slice(0, e.selectionStart).split('\n').length * 30 + 9 - e.scrollTop));
    const first = await lower();
    await view(0, 463);
    await until(async () => await lower() >= 0, async () => `The line that was tapped is ${-await lower()} pixels too low, and was ${first} above the end`);
    await view(0, 763);
    await press(page, 'Smaller');
    const { topEdge } = await shape(page, 'right');
    await drag(page, topEdge, by(topEdge, 0, 200));
    await view(0, 463);
    await is([0, 190, 390, 463], 'A small notebook above the keyboard');
    assert(await lines(page) >= 4, `A small notebook above the keyboard only shows ${await lines(page)} lines`);
    await shot(page, 'keyboard');
    await view(0, 763);

    // On its side, there is only room for the text itself.
    await page.setViewportSize({ width: 763, height: 390 });
    await view(0, 190);
    await is([343, 0, 763, 190], 'On its side');
    assert(await lines(page) > 3.5, `On its side it only shows ${await lines(page)} lines`);
    await shot(page, 'keyboard-side');
    await view(0, 390);

    // The app on Android makes the whole page smaller instead, like someone who resizes the window.
    await page.evaluate(() => { delete window.visualViewport; Object.defineProperty(window, 'visualViewport', { value: undefined }); });
    await page.setViewportSize({ width: 390, height: 230 });
    await is([0, 0, 390, 230], 'A smaller page');
    await page.setViewportSize(PHONE.viewport);
    await is([0, 490, 390, 763], 'The larger page again');
  }

  // It grows out of the button and shrinks back into it. In the page: what can be seen at the start
  // and at the end of the movement that `act` begins, and where the button is.
  const moves = (page, act) => page.evaluate(async (act) => {
    document.querySelector({ open: '.notebook-tab', close: '.notebook [aria-label=Close]', list: '.notebook [aria-label="Show the list of notes"]' }[act]).click();
    await null; // React draws after the press
    const frame = document.querySelector(act === 'list' ? '.notebook .notes-list' : '.notebook'), [move] = frame.getAnimations();
    const box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
    const zoom = parseFloat(getComputedStyle(document.body).zoom) || 1, seen = () => {
      const { clipPath, visibility } = getComputedStyle(frame), [left, top, right, bottom] = box(frame);
      const [t, r = t, b = t, l = r] = (clipPath.match(/^inset\((.*)\)$/)?.[1].split(' ') || ['0']).map((v) => parseFloat(v) * zoom);
      return visibility === 'hidden' ? null : [left + l, top + t, right - r, bottom - b].map(Math.round);
    };
    const found = { button: box(document.querySelector('.notebook-tab')).map(Math.round), box: null, lasts: move?.effect.getComputedTiming().duration ?? 0 };
    if (move) { move.pause(); move.currentTime = 0; }
    found.start = seen();
    if (move) move.currentTime = found.lasts - 0.001;
    found.end = seen();
    move?.finish();
    await new Promise((done) => { requestAnimationFrame(done); });
    return { ...found, box: box(frame).map(Math.round), after: seen() };
  }, act);
  const near = (a, b, off = 2) => a?.every((v, i) => Math.abs(v - b[i]) <= off);
  const holds = (outer, inner) => outer && outer[0] <= inner[0] && outer[1] <= inner[1] && outer[2] >= inner[2] && outer[3] >= inner[3];
  async function growing() {
    await devices(async (page, what) => {
      for (const text of ['normal', 'xl']) for (const side of ['right', 'left']) {
        await look(page, text, side);
        const where = `${what}, ${text}, ${side}`;
        const opened = await moves(page, 'open'), told = (m) => `${where}: ${JSON.stringify(m)}`;
        assert(opened.lasts >= 100 && opened.lasts <= 300, `It takes ${opened.lasts} ms to open`);
        assert(near(opened.start, opened.button), `It does not start as the button. ${told(opened)}`);
        assert(holds(opened.end, opened.box) && holds(opened.after, opened.box), `Something is cut off when it is open. ${told(opened)}`);
        const listed = await moves(page, 'list');
        assert(listed.lasts >= 100 && listed.lasts <= 300 && listed.start[2] <= opened.box[0] + 2 && near(listed.after, listed.box), `The list does not slide in. ${told(listed)}`);
        await press(page, 'Close the list');
        const closed = await moves(page, 'close');
        assert(closed.lasts >= 100 && closed.lasts <= 300, `It takes ${closed.lasts} ms to close`);
        assert(holds(closed.start, closed.box) && near(closed.end, closed.button), `It does not shrink into the button. ${told(closed)}`);
        assert.equal(closed.after, null, `${where}: it can still be seen when it has closed`);
        await book(page).waitFor({ state: 'hidden' });
      }
      // Without movement, for those who have asked their device for that.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      for (const act of ['open', 'list']) assert((await moves(page, act)).lasts <= 1, `${what}: ${act} moves all the same`);
      await press(page, 'Close the list');
      assert((await moves(page, 'close')).lasts <= 1, `${what}: closing moves all the same`);
    });
  }

  const PARTS = { button, writing, pressing, resizing, around, opening, closing, section, list, dragging, sharing, offline, signedOut, before035, keyboard, growing };
  await Promise.all(Object.entries(PARTS).map(async ([name, part]) => {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) return;
    const from = Date.now();
    await part();
    console.log(name, `${((Date.now() - from) / 1000).toFixed(1)} s`);
  }));
} finally {
  await browser?.close();
  await vite?.close();
  server.close();
}
