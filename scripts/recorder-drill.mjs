// Runs on the emulator started by .github/workflows/recorder-drill.yml. A server on
// this computer stands in for Supabase, and a made-up voice goes into the
// emulator's microphone. Proves that a phone records only after its owner agrees,
// leaves its microphone off until everyone else has agreed as well, goes on with
// the screen off, in the background and in Doze, comes back when Android ends the
// app, catches up after losing its connection, and keeps nothing once everything
// is sent.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { closeSync, mkdirSync, openSync, writeFileSync, writeSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { _android } = createRequire(import.meta.url)('playwright-core');

const pkg = 'com.magesheet.drill', transcript = randomUUID(), pass = 'a'.repeat(64), HZ = 150;
const adb = (...args) => execFileSync('adb', args.map(String), { encoding: 'utf8', maxBuffer: 1e8, timeout: 120000 });
const shell = (...args) => adb('shell', ...args);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) => writeFileSync(`drill/${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8, timeout: 60000 }));
const done = (text) => console.log(`${((Date.now() - began) / 1000).toFixed(0).padStart(4)} s  ${text}`);
const began = Date.now();
async function until(what, test, seconds = 60) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(500)) { const found = await test(); if (found) return found; }
  throw Error(`Timed out: ${what}`);
}
const within = (seconds, what, work) => Promise.race([work, sleep(seconds * 1000).then(() => { throw Error(`Timed out: ${what}`); })]);

// ── The server ────────────────────────────────────────────────────────────
// Like migration 034 with one phone: whatever is well above the noise is its owner.
let frames, spans, uploads, decided, end, busy, hold;
let last = {};
const fresh = () => { frames = new Map(); spans = []; uploads = []; decided = Math.floor(Date.now() / 250); end = null; busy = hold = false; };
// The last player accepts. What is said in the next three and a half seconds does not count yet.
const accept = () => { hold = false; decided = Math.floor(Date.now() / 250) + 15; };
fresh();
function tick({ p_pass, p_state, p_upto, p_floor, p_levels }) {
  assert.equal(p_pass, pass);
  last = { state: p_state, at: Date.now() };
  for (const part of p_levels) {
    assert.match(part.s, new RegExp(`^[(-x]{${12 * part.v.length}}$`), 'twelve letters describe every quarter second');
    part.v.forEach((v, i) => frames.set(part.f + i, { v, floor: p_floor, tone: part.p[i], own: !!part.own }));
  }
  const now = end ?? Math.floor(Date.now() / 250);
  if (hold) {
    decided = now;
    spans = spans.filter((s) => s.state === 'done');
    return { now: Date.now(), status: 'active', decided, end: now, hold, wait: 2000, spans: [] };
  }
  const target = p_state === 'on' ? Math.min(p_upto, now) : now;
  for (; decided < target; decided++) {
    const open = spans.find((s) => s.state === 'open'), loud = (frames.get(decided)?.v ?? -96) > p_floor + 15;
    if (loud && open) open.to = decided;
    else if (loud) spans.push({ id: randomUUID(), from: decided, to: decided, state: 'open' });
    else if (open && decided > open.to + 3) open.state = 'ready';
  }
  if (p_state !== 'on' || end) for (const s of spans) if (s.state === 'open') s.state = 'ready';
  return {
    now: Date.now(), status: end ? 'ended' : 'active', decided, end: now, hold, wait: spans.some((s) => s.state === 'open' && s.to < decided - 1) ? 250 : null,
    spans: spans.filter((s) => s.state === 'ready').map((s) => ({ ...s, head: 1, tail: 1 })),
  };
}
const server = createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const body = Buffer.concat(chunks), answer = (status, value) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(value));
  if (request.url === '/rest/v1/rpc/speech_tick') return answer(200, tick(JSON.parse(body)));
  const span = spans.find((s) => s.id === (request.headers['x-mage-span'] || JSON.parse(body).p_span));
  if (request.url === '/functions/v1/transcribe') {
    if (busy) return answer(503, { state: 'wait', problem: 'busy' });
    assert.equal(request.headers['x-mage-pass'], pass);
    uploads.push({ audio: body, type: request.headers['content-type'], span, at: Date.now() });
  } else uploads.push({ lost: true, span }); // speech_save: the phone no longer has the sound
  span.state = 'done';
  return answer(200, { state: 'done' });
}).listen(54400);

// ── The voice ─────────────────────────────────────────────────────────────
// The emulator plays a file into its microphone, as 44.1 kHz stereo whatever the
// file says. Its console starts the file from the beginning again.
// Like real speech it pauses for a moment every second. A steady buzz from the
// first moment of a recording is background noise to the app, and rightly so.
const CD = 44100, longest = 6;
function voice(seconds) {
  const sound = Buffer.alloc(CD * longest * 4);
  for (let i = 0; i < CD * seconds; i++) {
    if (i % CD >= CD * 0.8) continue;
    let x = 0;
    for (let k = 1; k <= 10; k++) x += Math.sin(2 * Math.PI * HZ * k * i / CD + k) / k;
    for (const side of [0, 2]) sound.writeInt16LE(Math.round(1300 * x), i * 4 + side);
  }
  const file = openSync(process.env.QEMU_WAV_IN_PATH, 'r+');
  writeSync(file, sound, 0, sound.length, 44); // after the header
  closeSync(file);
}
async function say(seconds) {
  voice(seconds);
  adb('emu', 'avd', 'rewindaudio');
  const from = Date.now();
  await sleep(seconds * 1000 + 1200);
  voice(0);
  return from;
}
function check({ audio, type, lost, span, at: came }, from, seconds) {
  assert.ok(!lost, 'the phone kept the sound');
  assert.equal(type, 'audio/mp4', 'the phone compressed the sound');
  writeFileSync('drill/speech.m4a', audio);
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', 'drill/speech.m4a', '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], { maxBuffer: 1e8 });
  const pcm = new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~1))), length = pcm.length / 16000;
  // The lag at which the loudest part of the sound repeats itself is one period of the voice.
  const power = (from) => { let sum = 1; for (let i = from; i < from + 1856; i++) sum += pcm[i] ** 2; return sum; };
  let at = 0;
  for (let i = 0; i + 1856 <= pcm.length; i += 400) if (power(i) > power(at)) at = i;
  const alike = (lag) => { let same = 0, own = 1; for (let i = at; i < at + 1600; i++) { same += pcm[i] * pcm[i + lag]; own += pcm[i] ** 2; } return same / own; };
  let best = 40;
  for (let lag = 40; lag < 256; lag++) if (alike(lag) > alike(best) + 0.02) best = lag;
  const late = span.from * 250 - from;
  assert.ok(Math.abs(16000 / best - HZ) < 6, `heard ${16000 / best} Hz instead of ${HZ}`);
  assert.ok(length > seconds - 0.3 && length < seconds + 2.5, `${length} s of sound for ${seconds} s of speech`);
  assert.ok(Math.abs(late) < 1500, `written down ${late} ms off`);
  return `${length.toFixed(1)} s for ${seconds} s spoken, ${late} ms after it began, ${(audio.length / 1024).toFixed(0)} KB, ${((came - from) / 1000 - seconds).toFixed(1)} s after the last word`;
}
// Everything said so far has been sent.
const sent = (from, seconds) => until('everything to be sent',
  () => decided * 250 > from + seconds * 1000 + 2000 && spans.every((s) => s.state === 'done'), 90);
async function speech(where, seconds = 3) {
  await until('the microphone to be on', () => microphone() === 'on');
  const before = uploads.length, from = await say(seconds);
  await sent(from, seconds);
  assert.equal(uploads.length, before + 1, 'the speech arrives in one piece');
  done(`Speech ${where} arrives: ${check(uploads[before], from, seconds)}.`);
}

// ── The phone ─────────────────────────────────────────────────────────────
const inApp = (run, arg) => within(120, 'the app to answer', (async () => {
  const [device] = await _android.devices();
  try {
    // By its process number: asked for by name, Playwright 1.56 takes any process for the app
    // whose line in the phone's list contains these digits, even if they are its memory use.
    const pid = await until('the app to run', () => running(pkg)[0]);
    const page = await (await device.webView({ socketName: `webview_devtools_remote_${pid}` })).page();
    await page.waitForFunction(() => window.Capacitor?.Plugins?.Recorder && document.querySelector('nav'), null, { timeout: 60000 });
    return await page.evaluate(run, arg);
  } finally { await device.close(); }
})());
const phone = (method, options = {}) => inApp(([m, o]) => Capacitor.Plugins.Recorder[m](o).catch((e) => ({ error: e.message })), [method, options]);
const open = () => shell('am', 'start', '-n', `${pkg}/.MainActivity`);
const screen = () => { shell('uiautomator', 'dump', '/sdcard/ui.xml'); return shell('cat', '/sdcard/ui.xml'); };
async function tap(what) {
  const spot = await until(`"${what}" on the screen`, () => screen()
    .match(new RegExp(`(?:text|resource-id|content-desc)="(?:[^"]*/)?${what}"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`, 'i')));
  const [x1, y1, x2, y2] = spot.slice(1).map(Number);
  shell('input', 'tap', (x1 + x2) >> 1, (y1 + y2) >> 1);
}
const service = () => shell('dumpsys', 'activity', 'services', pkg);
const running = (name) => shell('ps', '-A', '-o', 'PID,NAME').split('\n').map((l) => l.trim().split(/\s+/)).filter((p) => p[1]?.startsWith(name)).map((p) => p[0]);
const pageProcess = 'com.android.webview:sandboxed_process';
// The way Android ends something to make room.
function kill(name) {
  const found = running(name);
  assert.ok(found.length, `${name} is running`);
  shell('su', '0', 'kill', '-9', ...found);
  return found;
}
async function killApp() {
  const [old] = kill(pkg), killed = Date.now();
  await until('Android to start the recorder again', () => { const [now] = running(pkg); return now && now !== old && last.at > killed && /isForeground=true/.test(service()); });
}
// Android's own record, which its privacy settings show as well.
function microphone() {
  const use = shell('cmd', 'appops', 'get', pkg, 'RECORD_AUDIO');
  return /\(running\)/.test(use) ? 'on' : /time=/.test(use) ? 'off' : 'never used';
}
// Says something while Mage waits for someone.
async function unheard(where, use) {
  const count = frames.size;
  await say(3);
  await sleep(4000);
  assert.ok(Date.now() - last.at < 5000, 'the phone keeps asking');
  assert.deepEqual([last.state, microphone(), frames.size, kept()], ['on', use, count, ''], 'the microphone stays off');
  done(`While Mage waits ${where}, nothing is heard.`);
}
async function listensBySelf(where) {
  const from = Date.now();
  accept();
  await until('the microphone to come on by itself', () => microphone() === 'on', 20);
  done(`Everyone has accepted, and the microphone comes on by itself ${where}, within ${((Date.now() - from) / 1000).toFixed(1)} s.`);
  await sleep(4000);
}
const kept = () => shell(`run-as ${pkg} ls no_backup/speech 2>/dev/null || true`).trim();
const start = () => phone('start', { url: 'http://10.0.2.2:54400', key: 'drill', pass, transcript });
async function stopped() {
  await until('the service to end', () => !/RecorderService/.test(service()));
  assert.doesNotMatch(shell('dumpsys', 'notification', '--noredact'), /Recording (this session|paused)|Waiting for everyone/);
  await until('the phone to forget the sound', () => !kept());
}

mkdirSync('drill', { recursive: true });
try {
  adb('logcat', '-c');
  adb('install', '-r', 'drill/recorder.apk');
  open();
  assert.deepEqual(await phone('status'), { state: 'off', lost: '' });
  assert.match((await start()).error, /may not use the microphone/);
  let answer = phone('allow');
  await tap('permission_deny_button');
  assert.deepEqual(await answer, { microphone: 'denied' });
  assert.match((await start()).error, /may not use the microphone/);
  assert.doesNotMatch(service(), /RecorderService/);
  done('Refusing the microphone starts nothing.');

  answer = phone('allow');
  await until('the question again', () => /permission_allow_foreground_only_button/.test(screen()));
  shot('1-microphone');
  await tap('permission_allow_foreground_only_button');
  await tap('permission_allow_button');
  assert.deepEqual(await answer, { microphone: 'granted' });
  fresh();
  hold = true;
  assert.equal((await start()).state, 'waiting');
  await until('reports', () => last.state === 'on');
  assert.match(service(), /isForeground=true/);
  shell('cmd', 'statusbar', 'expand-notifications');
  await until('the notification', () => /Waiting for everyone/.test(screen()));
  assert.match(screen(), /The microphone is off\./);
  shot('2-waiting');
  shell('cmd', 'statusbar', 'collapse');
  await unheard('for the other players', 'never used');
  shell('input', 'keyevent', 'KEYCODE_HOME');
  await killApp();
  await unheard('and Android has ended the app', 'never used');
  shell('input', 'keyevent', 'KEYCODE_SLEEP');
  await until('the screen to turn off', () => !/mWakefulness=Awake/.test(shell('dumpsys', 'power')));
  await sleep(5000);
  await listensBySelf('with the screen off');
  assert.match(shell('dumpsys', 'notification', '--noredact'), /Recording this session/);
  await speech('after everyone accepted');
  shell('input', 'keyevent', 'KEYCODE_WAKEUP');
  shell('wm', 'dismiss-keyguard');
  open();
  assert.equal((await phone('status')).state, 'on');

  await phone('teach', { on: true });
  const lesson = await say(5), { taught } = await phone('status');
  await phone('teach', { on: false });
  await sent(lesson, 5);
  assert.ok(taught >= 12, `the lesson was heard for ${taught / 4} s`);
  assert.ok([...frames.values()].filter((f) => f.own && f.tone !== null).length >= 8, 'the voice was measured');
  done('Teaching a voice works.');

  await speech('in the app');
  shell('input', 'keyevent', 'KEYCODE_HOME');
  await speech('with the home screen in front');

  // The page shown by the app has a process of its own.
  const app = running(pkg);
  kill(pageProcess);
  await speech('after Android ended the page');
  assert.deepEqual(running(pkg), app, 'the app goes on');
  open();
  await until('the page again', () => running(pageProcess).length);
  await sleep(3000);
  assert.equal((await phone('status')).state, 'on');
  shell('input', 'keyevent', 'KEYCODE_HOME');
  await killApp();
  await speech('after Android ended the app, which came back by itself');

  shell('input', 'keyevent', 'KEYCODE_SLEEP');
  await until('the screen to turn off', () => !/mWakefulness=Awake/.test(shell('dumpsys', 'power')));
  await speech('with the screen off');
  shell('dumpsys', 'battery', 'unplug');
  shell('dumpsys', 'deviceidle', 'enable'); // off in Android without Google Play services
  console.log(`        ${shell('dumpsys', 'deviceidle', 'force-idle').trim()}`);
  assert.match(shell('dumpsys', 'deviceidle', 'get', 'deep'), /IDLE/);
  await speech('in Doze');
  hold = true; // someone no longer wants to be recorded
  await until('the microphone to go off', () => microphone() === 'off');
  await sleep(3000); // what it heard until then arrives
  await unheard('in Doze', 'off');
  await listensBySelf('in Doze');
  await speech('in Doze, after everyone accepted again');
  assert.match(shell('dumpsys', 'deviceidle', 'get', 'deep'), /IDLE/);
  shell('dumpsys', 'deviceidle', 'unforce');
  shell('dumpsys', 'battery', 'reset');

  shell('cmd', 'connectivity', 'airplane-mode', 'enable');
  await sleep(4000);
  const before = uploads.length, first = await say(3);
  await sleep(3000);
  const second = await say(2);
  await sleep(6000);
  assert.equal(uploads.length, before);
  shell('cmd', 'connectivity', 'airplane-mode', 'disable');
  await sent(second, 2);
  assert.equal(uploads.length, before + 2);
  done(`Without a connection it waits: ${check(uploads[before], first, 3)}; then ${check(uploads[before + 1], second, 2)}.`);

  shell('input', 'keyevent', 'KEYCODE_WAKEUP');
  shell('wm', 'dismiss-keyguard');
  shell('cmd', 'statusbar', 'expand-notifications');
  await until('the notification', () => /Recording this session/.test(screen()));
  shot('3-notification');
  await tap('Pause');
  await until('the pause', () => last.state === 'paused');
  const silent = uploads.length, count = frames.size;
  await say(3);
  await sleep(4000);
  assert.deepEqual([uploads.length, frames.size], [silent, count], 'nothing is heard while paused');
  shot('4-paused');
  await killApp();
  await say(3);
  await sleep(4000);
  assert.deepEqual([last.state, uploads.length, frames.size], ['paused', silent, count], 'coming back does not turn the microphone on');
  await tap('Resume');
  await until('the end of the pause', () => last.state === 'on');
  await speech('after Pause and Resume in the notification');

  // The service is busy, and Android ends the app before the sound could be sent.
  busy = true;
  const waiting = uploads.length, said = await say(3);
  await until('the stretch to be known', () => spans.some((s) => s.state === 'ready'));
  await sleep(5000);
  assert.ok(kept(), 'the sound waits on the phone');
  shell('am', 'force-stop', pkg);
  busy = false;
  await sleep(3000);
  assert.equal(uploads.length, waiting);
  open();
  const back = await phone('status');
  assert.equal(back.lost, transcript, 'the app says that it stopped listening');
  await until('the rest', () => uploads.length > waiting, 90);
  done(`The app was ended, and sends the rest when opened: ${check(uploads[waiting], said, 3)}.`);
  await stopped();
  assert.equal((await phone('status')).state, 'off');

  fresh();
  assert.equal((await start()).lost, '');
  await speech('after joining again');
  shell('cmd', 'statusbar', 'expand-notifications');
  await tap('Stop this phone');
  await until('the goodbye', () => last.state === 'left');
  await stopped();
  shell('cmd', 'statusbar', 'collapse');
  done('"Stop this phone" in the notification ends the service and leaves nothing behind.');

  fresh();
  await start();
  await until('the microphone to be on', () => microphone() === 'on');
  await say(2);
  end = Math.floor(Date.now() / 250);
  await until('the last stretch', () => uploads.length);
  await stopped();
  assert.deepEqual(await phone('status'), { state: 'off', lost: '' });
  done('When the DM ends the recording, the phone sends the rest and stops.');

  shot('5-end');
  assert.doesNotMatch(adb('logcat', '-d', '-b', 'crash'), new RegExp(pkg), 'no crashes');
  assert.doesNotMatch(adb('logcat', '-d'), new RegExp(`ANR in ${pkg}|did not then call Service.startForeground`));
  console.log('PASSED');
} catch (error) {
  console.error(error);
  console.log({ last, decided, end, busy, hold, spans, uploads: uploads.map((u) => [u.type, u.audio?.length, u.span?.from]), levels: [...frames].slice(-80).map(([f, { v, floor }]) => `${f % 1000}:${Math.round(v)}/${Math.round(floor)}`).join(' '), kept: kept() });
  try { shot('failed'); writeFileSync('drill/failed.xml', screen()); } catch { /* nothing to show */ }
  writeFileSync('drill/services.txt', service() + shell('cmd', 'appops', 'get', pkg) + shell('ps', '-A'));
  writeFileSync('drill/logcat.txt', adb('logcat', '-d'));
  process.exitCode = 1;
}
process.exit();
