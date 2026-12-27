import test from 'node:test';
import assert from 'node:assert/strict';
import { createWebUpdates, needsHomeScreen, separateStorage, web } from './webApp.js';

function storage(start = {}) {
  const map = new Map(Object.entries(start));
  return { get length() { return map.size; }, key: (i) => [...map.keys()][i] ?? null, getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), all: () => Object.fromEntries(map) };
}
const answer = (body) => async () => ({ ok: true, json: async () => body });

test('nothing changes outside the web app', () => {
  assert.equal(web, null);
  assert.equal(needsHomeScreen({ standalone: false }), false);
});

test('the test app never sees or clears the full app\'s characters', () => {
  const real = storage({ mage_chars: 'full', 'test:mage_chars': 'old' });
  const mine = separateStorage(real, 'test:');
  assert.equal(mine.getItem('mage_chars'), 'old');
  mine.setItem('mage_text_size', 'large');
  assert.deepEqual([mine.length, mine.key(0), mine.key(1), mine.key(2)], [2, 'mage_chars', 'mage_text_size', null]);
  mine.clear();
  assert.deepEqual(real.all(), { mage_chars: 'full' });
});

test('a newer build is offered and an older one is not', async () => {
  const at = (build) => createWebUpdates({ build, channel: 'staging' }, { worker: undefined, get: answer({ version: '2.5.0', build: 20 }) });
  assert.deepEqual(await at(10).check(), { available: 'web-20', name: '2.5.0' });
  assert.deepEqual(await at(20).check(), {});
  assert.equal((await at(20).ready()).channel, 'mage-player-staging-web');
});

test('only builds below the minimum must follow a rollback', async () => {
  const at = (build) => createWebUpdates({ build, channel: 'public' }, { worker: undefined, get: answer({ version: '2.4.9', build: 40, minimum: 30 }) }).sync.check();
  assert.deepEqual(await at(20), { required: true, name: '2.4.9' });
  assert.equal((await at(30)).required, false);
  const first = createWebUpdates({ build: 1, channel: 'public' }, { worker: undefined, get: answer({ version: '2.5.0', build: 2 }) });
  assert.equal((await first.sync.check()).required, false);
});

function phone({ waiting = null, controlled = true, used = () => false } = {}) {
  const log = [];
  const worker = Object.assign(new EventTarget(), { controller: controlled ? {} : null,
    register: async () => ({ waiting: waiting && { postMessage: (m) => { log.push(m); worker.dispatchEvent(new Event('controllerchange')); } },
      installing: null, update: async () => log.push('download') }) });
  const updates = createWebUpdates({ build: 1, channel: 'public' }, { worker, get: answer({ version: '2.5.0', build: 2 }), patience: 0, used,
    keep: async () => log.push('copy'), save: () => log.push('save'), reload: () => log.push('reload') });
  return { log, worker, updates };
}

test('an update copies, downloads, saves and only then restarts', async () => {
  const { log, updates } = phone({ waiting: true });
  assert.deepEqual(await updates.check({ install: 'web-2' }), { installed: true });
  await new Promise((r) => setTimeout(r, 700));
  assert.deepEqual(log, ['copy', 'download', 'activate', 'save', 'reload']);
});

test('an update that did not arrive complete changes nothing', async () => {
  const { log, updates } = phone();
  await assert.rejects(updates.check({ install: 'web-2' }), /not ready yet/);
  assert.deepEqual(log, ['copy', 'download']);
});

test('opening an older copy moves it to the new version once, without a tap', async () => {
  const { log, updates } = phone({ waiting: true });
  assert.equal((await updates.check()).available, 'web-2');
  await updates.check();
  await new Promise((r) => setTimeout(r, 700));
  assert.deepEqual(log, ['download', 'copy', 'activate-if-alone', 'save', 'reload']);
});

test('an app in use is never restarted by itself', async () => {
  for (const answers of [[true], [false, true], [false, false, true]]) {
    const { log, updates } = phone({ waiting: true, used: () => answers.length > 1 ? answers.shift() : answers[0] });
    assert.equal((await updates.check()).available, 'web-2');
    await new Promise((r) => setTimeout(r, 700));
    assert.ok(!log.includes('activate-if-alone') && !log.includes('reload'), log.join());
  }
});

test('the first visit does not restart the page', async () => {
  const { log, worker } = phone({ controlled: false });
  worker.dispatchEvent(new Event('controllerchange'));
  await new Promise((r) => setTimeout(r, 700));
  assert.deepEqual(log, []);
});
