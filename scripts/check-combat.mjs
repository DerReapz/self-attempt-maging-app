// The player's Combat page in the whole app, with a stand-in for Supabase: on every sheet that has
// one, on a phone and on a wide screen, with the turn order that the DM shows. SHOTS=<folder> keeps pictures.
import { createServer } from 'vite';
import http from 'node:http';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright-core');

const me = 'a0000000-0000-4000-8000-000000000001', chronicle = 'c0000000-0000-4000-8000-000000000001';
const token = `x.${Buffer.from(JSON.stringify({ sub: me, exp: 4e9 })).toString('base64url')}.x`;
const user = { id: me, aud: 'authenticated', role: 'authenticated', email: 'player@example.test', app_metadata: {}, user_metadata: {} };
const line = [['e1', 'Spiral Dancer'], ['c1', 'Ana', me], ['e2', 'Black Suit'], ['c2', 'Elias Reed', 'somebody'], ['e3', 'Black Suit 2']].map(([id, name, player]) => ({ id, name, ...(player && { player }) }));
const sent = { offers: [], rolls: [] };
let turns = null; // the row of fight_turns, null for none, or 'missing' before database update 037
const server = http.createServer(async (request, reply) => {
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json' };
  const { pathname } = new URL(request.url, 'http://x'), send = (status, data) => reply.writeHead(status, headers).end(JSON.stringify(data));
  if (request.method === 'OPTIONS') return send(200);
  if (pathname === '/auth/v1/token') return send(200, { access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 1e6, expires_at: 4e9, user });
  if (pathname === '/auth/v1/user') return send(200, user);
  if (pathname.startsWith('/rest/v1/rpc/')) {
    let body = '';
    for await (const part of request) body += part;
    const args = JSON.parse(body || '{}');
    if (pathname.endsWith('/inventory_peers')) return send(200, [{ peer: 'p1', character_name: 'Elias Reed', player_handle: 'Bo', campaign: 'Night city' }]);
    if (pathname.endsWith('/offer_inventory')) { sent.offers.push(args); return send(200, 'o1'); }
    if (pathname.endsWith('/log_roll')) { sent.rolls.push(args); return send(200, null); }
  }
  if (pathname === '/rest/v1/inventory_offers') return send(200, sent.offers.map((offer, i) => ({ id: `o${i}`, sender: me, recipient: 'somebody', from_char: offer.p_char, from_name: 'Ana', to_name: 'Elias Reed', item: 'Brass lantern', quantity: offer.p_quantity, campaign: 'Night city' })));
  if (pathname === '/rest/v1/fight_turns') return turns === 'missing' ? send(404, { code: 'PGRST205' }) : send(200, turns ? [turns] : []);
  return send(200, []);
});
await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
process.env.VITE_SUPABASE_URL = `http://127.0.0.1:${server.address().port}`;
process.env.VITE_SUPABASE_ANON_KEY = 'test';

let vite, browser;
try {
  vite = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  await vite.listen();
  browser = await chromium.launch(process.env.CHROME ? {} : { channel: 'chrome' });
  async function open(size, options) {
    const page = await (await browser.newContext({ viewport: size, deviceScaleFactor: process.env.SHOTS ? 2 : 1, ...options })).newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (error) => { console.error(error); process.exitCode = 1; });
    await page.route('**/*', (route) => (new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort()));
    await page.goto(vite.resolvedUrls.local[0], { timeout: 60000 });
    await page.evaluate(async (session) => {
      const { supabase } = await import('/src/lib/supabase.js');
      await supabase.auth.signInWithPassword({ email: 'player@example.test', password: 'x' });
      const { currentScope } = await import('/src/utils/accountScope.js');
      while (!currentScope().uid) await new Promise((done) => { setTimeout(done, 50); });
      const { createEditionDefaultSheet, getEdition, listEditions } = await import('/src/editions/registry.js');
      const { createCharacterRecord, saveAll } = await import('/src/utils/storage.js');
      saveAll(Object.fromEntries(listEditions().map(({ id }) => {
        const sheet = createEditionDefaultSheet(id);
        sheet.identity.name = `Ana (${id})`;
        if (sheet.attributes?.Dexterity) Object.assign(sheet.attributes, { Strength: 2, Dexterity: 3, Stamina: 3, Wits: 4 });
        if (sheet.abilities && 'Firearms' in sheet.abilities) Object.assign(sheet.abilities, { Alertness: 2, Dodge: 2, Brawl: 1, Firearms: 3 });
        if (sheet.weapons) Object.assign(sheet.weapons[0], { Weapon: 'Heavy pistol', Difficulty: '4', Damage: '5' });
        if (sheet.gearCarried) Object.assign(sheet.gearCarried, ['', 'Brass lantern', '3 × Bandages']);
        return [id, createCharacterRecord(sheet, { id, editionId: id, schemaVersion: getEdition(id).schema.currentVersion })];
      })));
      window.link = async (id) => (await import('/src/lib/dmSync.js')).setLink(session, id);
      window.stored = async (id) => (await import('/src/utils/storage.js')).loadAll()[id].sheet;
    }, chronicle);
    return page;
  }
  const shot = (page, name, more) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, ...more });
  const back = (page) => page.evaluate(() => import('/src/lib/backButton.js').then((m) => m.goBack()));
  const leave = async (page) => { while (await page.locator('.dice-open').count()) { await back(page); await page.waitForTimeout(50); } };
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const fits = async (page, what) => assert.ok(await page.locator('.second').evaluate((el) => el.scrollWidth <= el.clientWidth + 1), `${what} is too wide`);
  const WITH = ['mage-ascension-2e', 'mummy-the-resurrection', 'werewolf-the-apocalypse-2e', 'changeling-the-dreaming-2e'];

  const phone = await open({ width: 390, height: 800 }, { isMobile: true, hasTouch: true }), wide = await open({ width: 1200, height: 850 });
  for (const [page, size] of [[phone, 'phone'], [wide, 'wide']]) for (const id of WITH) {
    const what = `${size} ${id}`;
    turns = null;
    await page.evaluate((one) => window.link(one), id);
    await page.getByText(`Ana (${id})`).first().click();
    await button(page, 'Combat').click();
    await page.getByRole('heading', { name: 'Your actions' }).waitFor();
    assert.equal(await page.locator('.ft-turn').count(), 0, 'No turn order outside a fight');
    for (const width of size === 'phone' ? [320, 430, 390] : [760, 1200]) { await page.setViewportSize({ width, height: 800 }); await fits(page, `${what} at ${width}px`); }
    await shot(page, `${size}-${id}`);
    // Health goes onto the sheet and comes off again.
    assert.ok(!await page.locator('.ft-hit').first().isVisible(), 'Health is folded away');
    const more = page.locator('.ft-more > summary'), hit = page.locator('.ft-hit').first();
    await more.click(); await fits(page, `${what} opened`);
    await hit.click(); await hit.click(); await hit.click();
    await page.locator('.ft-levels [data-marked]').nth(2).waitFor();
    await page.waitForTimeout(700);
    assert.equal((await page.evaluate((one) => window.stored(one), id)).health.filter(Boolean).length, 3, `${what}: health is not on the sheet`);
    await button(page, 'Heal').first().click();
    assert.equal(await page.locator('.ft-levels').first().locator('[data-marked]').count(), 2);
    // An item goes to another player as an offer. The empty row above it counts for its place.
    if (id !== WITH[3] || await page.locator('.ft-items li').count()) {
      await page.getByRole('button', { name: 'Send Bandages' }).waitFor();
      assert.ok((await page.getByRole('button', { name: 'Send Bandages' }).boundingBox()).height >= 44, 'Send is too small');
      await shot(page, `${size}-${id}-items`);
      await button(page, 'Send Brass lantern').click();
      const offer = page.getByRole('dialog', { name: 'Offer an item' });
      await offer.getByLabel('Receiving character').selectOption('p1');
      await shot(page, `${size}-${id}-send`);
      await offer.getByRole('button', { name: 'Send offer' }).click();
      await page.getByText('Offer sent. Waiting for the recipient.').waitFor();
      await page.getByText('Pending · 1 × Brass lantern for Elias Reed').first().waitFor();
      const { p_char, p_peer, p_bag, p_slot, p_expected, p_quantity } = sent.offers.pop();
      assert.deepEqual([p_char, p_peer, p_bag, p_slot, p_expected, p_quantity], [id, 'p1', 'gearCarried', 1, 'Brass lantern', 1]);
      await fits(page, `${what} after an offer`);
    }
    // A roll opens the dice filled in.
    await page.getByRole('button', { name: 'Roll Initiative' }).click();
    const dice = page.getByRole('dialog', { name: 'Initiative' });
    await dice.getByText(/Wits 4 \+ Alertness 2|Dexterity 3 \+ Wits 4/).waitFor();
    await shot(page, `${size}-${id}-roll`);
    await dice.getByRole('button', { name: 'Close', exact: true }).click();
    // An action of the player's own.
    await page.getByLabel('What happens').fill('Swing from the chandelier');
    await page.getByLabel('Attribute', { exact: true }).selectOption('Wits');
    await page.getByLabel('Ability', { exact: true }).selectOption('Alertness');
    await page.locator('.ft-custom').getByRole('button', { name: 'Roll' }).click();
    const own = page.getByRole('dialog', { name: 'Swing from the chandelier' });
    await own.getByText(/^Wits 4 \+ Alertness 2/).waitFor();
    await own.getByRole('button', { name: 'Roll', exact: true }).click();
    await own.getByText('Your DM sees these rolls in the Dice Log.').waitFor();
    for (let i = 0; i < 40 && !sent.rolls.length; i++) await page.waitForTimeout(50);
    assert.deepEqual(sent.rolls.splice(0).map((roll) => [roll.p_session, roll.p_action]), [[chronicle, 'Swing from the chandelier']]);
    await own.getByRole('button', { name: 'Close', exact: true }).click();
    await button(page, id === WITH[3] ? 'Open inventory' : 'Edit weapons and armour').click();
    await page.getByRole('heading', { name: 'Your actions' }).waitFor({ state: 'detached' });
    await button(page, 'Combat').click();
    if (id === WITH[0]) { await more.click(); await page.getByRole('button', { name: /^Rules helper/ }).click(); await fits(page, `${what} rules`); await shot(page, `${size}-rules`, { fullPage: true }); }
    await leave(page);
    console.log(`Combat passed: ${what}`);
  }

  // The DM's turn order, first on another page of the sheet.
  await phone.evaluate((one) => window.link(one), WITH[0]);
  turns = { round: 2, turn: 'c1', line, removed: false };
  await phone.getByText(`Ana (${WITH[0]})`).first().click();
  await phone.locator('header .ft-now').waitFor();
  await shot(phone, 'turn-elsewhere');
  await button(phone, 'Combat').click();
  await phone.getByRole('heading', { name: 'Your turn' }).waitFor();
  assert.deepEqual(await phone.locator('.ft-line strong').allTextContents(), ['Spiral Dancer', 'You', 'Black Suit', 'Elias Reed', 'Black Suit 2']);
  await phone.waitForTimeout(400);
  await shot(phone, 'turn-yours');
  await shot(phone, 'turn-yours-full', { fullPage: true });
  for (const [turn, title] of [['e1', 'You are next'], ['e2', 'Black Suit acts']]) {
    turns.turn = turn;
    await leave(phone);
    await phone.getByText(`Ana (${WITH[0]})`).first().click();
    await button(phone, 'Combat').click();
    await phone.getByRole('heading', { name: title }).waitFor();
  }
  await shot(phone, 'turn-other');
  turns = 'missing';
  await leave(phone);
  await phone.getByText(`Ana (${WITH[0]})`).first().click();
  await button(phone, 'Combat').click();
  await phone.getByRole('heading', { name: 'Your actions' }).waitFor();
  assert.equal(await phone.locator('.ft-turn').count(), 0);
  console.log('Combat passed: turn order');
} finally { await browser?.close(); await vite?.close(); server.close(); server.closeAllConnections(); }
