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
const inApp = (run, ...args) => Promise.race([sleep(120000).then(() => { throw Error('The app did not answer'); }), (async () => {
  const [device] = await _android.devices();
  try {
    const page = await (await device.webView({ pkg })).page();
    await page.getByRole('navigation', { name: 'Main' }).waitFor({ timeout: 60000 });
    return await page.evaluate(run, ...args);
  } finally { await device.close(); }
})()]);
process.on('uncaughtException', (error) => {
  console.error(error);
  writeFileSync('drill/logcat.txt', adb('logcat', '-d'));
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
