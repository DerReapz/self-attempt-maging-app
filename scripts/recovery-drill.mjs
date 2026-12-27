// Runs on the emulator started by .github/workflows/recovery-drill.yml.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { _android } = createRequire(import.meta.url)('playwright-core');

const pkg = 'com.magesheet.drill';
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1e8, timeout: 120000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const install = (name) => adb('install', '-r', `drill/${name}.apk`);
const stop = () => adb('shell', 'am', 'force-stop', pkg);
const open = () => adb('shell', 'monkey', '-p', pkg, '-c', 'android.intent.category.LAUNCHER', '1');
const front = () => adb('shell', 'dumpsys', 'activity', 'activities').match(/ResumedActivity.*/)?.[0] || '';
const shot = (name) => writeFileSync(`drill/${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8, timeout: 60000 }));
async function until(what, test, seconds = 60) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(1000)) if (await test()) return;
  shot('failed');
  throw Error(`Timed out: ${what}. In front: ${front()}`);
}
// By its process number: asked for by name, Playwright 1.56 takes any process for the app
// whose line in the phone's list contains these digits, even if they are its memory use.
async function appPage(device) {
  let pid;
  await until('the app to run', () => (pid = adb('shell', `pidof ${pkg} || true`).trim()));
  return (await device.webView({ socketName: `webview_devtools_remote_${pid}` })).page();
}
const inApp = (run, ...args) => Promise.race([sleep(120000).then(() => { throw Error('The app did not answer'); }), (async () => {
  const [device] = await _android.devices();
  try {
    const page = await appPage(device);
    await page.getByRole('navigation', { name: 'Main' }).waitFor({ timeout: 60000 });
    return await page.evaluate(run, ...args);
  } finally { await device.close(); }
})()]);
process.on('uncaughtException', (error) => {
  console.error(error);
  writeFileSync('drill/logcat.txt', adb('shell', 'ps', '-A') + adb('logcat', '-d'));
  shot('failed');
  process.exit(1);
});

const roster = JSON.stringify({ drill: { id: 'drill', createdAt: 1, updatedAt: 2, editionId: 'mage-ascension-2e', schemaVersion: 1,
  sheet: { identity: { name: 'Drill Character' }, inventoryTalismans: [{ Name: 'Kept' }] } } });

install('good');
open();
await inApp((data) => localStorage.setItem('mage_chars', data), roster);
await sleep(8000); // Chromium writes storage to disk every few seconds.
shot('1-good');
console.log('The good version runs and holds a character.');

// Two real fingers on the touch screen, so that Android's own zoom setting counts too.
adb('root');
adb('wait-for-device');
const screens = adb('shell', 'getevent', '-lp').split('add device').filter((d) => d.includes('ABS_MT_POSITION_X'));
const touch = (screens.find((d) => /multi_touch_1"/.test(d)) || screens[0]).match(/\/dev\/input\/event\d+/)[0];
const [maxX, maxY] = ['X', 'Y'].map((axis) => Number(screens[0].match(new RegExp(`ABS_MT_POSITION_${axis}.*max (\\d+)`))[1]));
console.log(`Touch screen ${touch}, ${maxX} x ${maxY}`);
function pinchScreen() {
  const send = (...events) => events.map((e) => `sendevent ${touch} ${e}`).join('\n');
  // Android takes a finger without pressure for one that only hovers.
  const finger = (slot, r) => [`3 47 ${slot}`, '3 58 1024', `3 53 ${Math.round(maxX * (0.5 + r))}`, `3 54 ${Math.round(maxY * (0.5 + r / 2))}`];
  const lines = [send('3 47 0', '3 57 1', '3 47 1', '3 57 2', '1 330 1')];
  for (let i = 0; i <= 15; i++) lines.push(send(...finger(0, -0.18 - i * 0.015), ...finger(1, 0.18 + i * 0.015), '0 0 0'));
  lines.push(send('3 47 0', '3 57 4294967295', '3 47 1', '3 57 4294967295', '1 330 0', '0 0 0'));
  execFileSync('adb', ['shell'], { input: lines.join('\n') + '\nexit\n', timeout: 60000 });
}
{
  const [device] = await _android.devices();
  const page = await appPage(device);
  const scale = async () => { await sleep(1000); return page.evaluate(() => visualViewport.scale); };
  console.log(await page.evaluate(() => navigator.userAgent));
  await page.reload();
  await page.getByText('Drill Character').waitFor({ timeout: 60000 });
  await page.evaluate(() => {
    window.fingers = 0;
    addEventListener('touchstart', (e) => { window.fingers = Math.max(window.fingers, e.touches.length); }, { capture: true, passive: true });
  });
  pinchScreen();
  assert.equal(await page.evaluate(() => window.fingers), 2, 'both fingers reach the app');
  assert.equal(await scale(), 1, 'only a sheet can be zoomed');
  await page.getByText('Drill Character').click();
  const menu = page.getByLabel('Sheet section');
  await menu.waitFor({ timeout: 60000 });
  for (const section of ['map:0', '0:skills', 'map:0']) {
    await menu.selectOption(section);
    assert.ok(await scale() < 1.01, `${section} opens at the normal size`);
    pinchScreen();
    const zoomed = await scale();
    shot('pinch-' + section.replace(':', '-'));
    assert.ok(zoomed > 1.3, `${section} can be pinched, got ${zoomed}`);
  }
  await device.close();
}
console.log('Two fingers zoom the character sheet, and only the sheet.');

// The notebook of a signed-in player, without a connection. The on-screen keyboard leaves the line
// that was tapped in sight. Back closes first the keyboard, then the notebook and then the sheet.
// Also with the largest text, because Android's older browsers measure an enlarged page differently.
{
  const [device] = await _android.devices();
  const page = await appPage(device);
  adb('shell', 'settings', 'put', 'secure', 'show_ime_with_hard_keyboard', '1');
  const back = () => adb('shell', 'input', 'keyevent', '4');
  const tapAt = (x, y) => adb('shell', 'input', 'tap', String(Math.round(x * dpr)), String(Math.round(barHeight + y * dpr)));
  // Where something can be touched, whatever the browser says about its position.
  const place = (selector) => page.evaluate((selector) => {
    const at = { left: 1e4, top: 1e4, right: 0, bottom: 0 };
    for (let y = 1; y < innerHeight; y += 2) for (let x = 1; x < innerWidth; x += 2) {
      if (!document.elementFromPoint(x, y)?.closest(selector)) continue;
      at.left = Math.min(at.left, x - 1); at.right = Math.max(at.right, x + 1);
      at.top = Math.min(at.top, y - 1); at.bottom = Math.max(at.bottom, y + 1);
    }
    return at;
  }, selector);
  const height = () => page.evaluate(() => Math.min(innerHeight, visualViewport.height));
  const isOpen = () => page.locator('.notebook').isVisible();
  const field = page.locator('.notebook textarea');

  await page.evaluate((roster) => {
    const id = 'a0000000-0000-4000-8000-000000000001', user = { id, aud: 'authenticated', role: 'authenticated', email: 'drill@example.test', app_metadata: {}, user_metadata: {} };
    localStorage.setItem('sb-drill-auth-token', JSON.stringify({ access_token: `x.${btoa(JSON.stringify({ sub: id, exp: 4e9 }))}.x`, refresh_token: 'x', token_type: 'bearer', expires_in: 1e6, expires_at: 4e9, user }));
    localStorage.setItem(`mage_chars:user:${id}`, roster);
  }, roster);
  // How far down the page begins on the screen. This touch does nothing else.
  const dpr = await page.evaluate(() => {
    addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); window.touched = e.touches[0].clientY; }, { capture: true, once: true, passive: false });
    return devicePixelRatio;
  });
  adb('shell', 'input', 'tap', '100', '200');
  await until('a touch', () => page.evaluate(() => window.touched));
  const barHeight = 200 - await page.evaluate(() => window.touched) * dpr;

  for (const [size, zoom] of [['normal', 1], ['xl', 1.25]]) {
    await page.evaluate((size) => localStorage.setItem('mage_text_size', size), size);
    await page.reload();
    // Not Playwright's own click: on an enlarged page in an older browser, it clicks beside the element.
    await page.getByText('Drill Character').evaluate((e) => e.click(), null, { timeout: 60000 });
    await page.getByLabel('Sheet section').waitFor({ timeout: 60000 });
    const [width, full] = [await page.evaluate(() => innerWidth), await height()];
    const button = await place('.notebook-tab');
    shot(`notebook-button-${size}`);
    assert.ok(button.right >= width - 2 && button.right - button.left > 20 && button.bottom - button.top > 100, `${size}: the button is at the side: ${JSON.stringify(button)}`);
    tapAt((button.left + button.right) / 2, (button.top + button.bottom) / 2);
    await until('the notebook opens', isOpen);
    await field.fill(Array.from({ length: 60 }, (_, i) => `Line ${i + 1}`).join('\n'));
    await field.evaluate((e) => { e.blur(); e.scrollTop = e.scrollHeight; });
    await sleep(1000);
    const wide = await place('.notebook');
    shot(`notebook-open-${size}`);
    assert.ok(wide.left <= 2 && wide.right >= width - 2 && wide.bottom >= full - 2, `${size}: the notebook lies over the lower part: ${JSON.stringify(wide)}`);

    const text = await place('.notebook textarea');
    tapAt(width / 2, text.bottom - 30);
    await until('the keyboard', async () => await height() < full - 100);
    adb('shell', 'input', 'text', 'HERE');
    await until('the typed word', async () => (await field.inputValue()).includes('HERE'));
    await sleep(1000);
    shot(`notebook-keyboard-${size}`);
    const line = await field.evaluate((e) => {
      const { paddingTop, lineHeight } = getComputedStyle(e), row = e.value.split('\n').findIndex((words) => words.includes('HERE'));
      const top = parseFloat(paddingTop) + row * parseFloat(lineHeight) - e.scrollTop;
      return { row, top, bottom: top + parseFloat(lineHeight), height: e.clientHeight };
    });
    const left = await height(), above = await place('.notebook'), words = await place('.notebook textarea');
    const all = JSON.stringify({ left, line, above, words });
    assert.ok(line.row > 40 && line.top >= 0 && line.bottom <= line.height, `${size}: the tapped line is in sight: ${all}`);
    assert.ok(Math.abs(words.bottom - words.top - line.height * zoom) < 6 && above.top >= 0 && above.bottom >= left - 2, `${size}: the notebook is above the keyboard: ${all}`);

    back();
    await until('the keyboard is gone', async () => await height() > full - 5);
    assert.ok(await isOpen(), `${size}: the first Back only closes the keyboard`);
    back();
    await until('the notebook is closed', async () => !await isOpen());
    assert.ok(await page.getByLabel('Sheet section').isVisible(), `${size}: the sheet stays open`);
    back();
    await page.getByLabel('Sheet section').waitFor({ state: 'hidden', timeout: 60000 });
    await page.getByText('Drill Character').waitFor({ timeout: 60000 });
    assert.match(front(), /MainActivity/);
  }
  await page.evaluate(() => { for (const key of Object.keys(localStorage)) if (key !== 'mage_chars') localStorage.removeItem(key); });
  await page.reload();
  await device.close();
}
console.log('The keyboard leaves the text of the notebook in sight, and Back closes one thing at a time.');

install('broken');
for (const start of [1, 2]) {
  open();
  await until(`broken start ${start}`, () => /MainActivity/.test(front()));
  await sleep(4000);
  assert.match(front(), /MainActivity/, 'the first two failures only count');
  stop();
}
open();
await until('the repair screen', () => /RecoveryActivity/.test(front()));
await sleep(5000);
adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml');
const screen = adb('shell', 'cat', '/sdcard/ui.xml');
shot('2-repair');
assert.match(screen, /Mage needs repair/);
assert.match(screen, /Try opening Mage again/);
console.log('The broken version opens the repair screen on the third start.');

install('recovery');
stop();
open();
const kept = await inApp(() => localStorage.getItem('mage_chars'));
shot('3-recovered');
assert.equal(kept, roster);
assert.match(adb('shell', 'dumpsys', 'package', pkg), /versionCode=102/);
stop();
open();
await inApp(() => 0);
assert.match(front(), /MainActivity/);
console.log('The recovery version installed over it, opens normally, and kept the character unchanged.');
process.exit();
