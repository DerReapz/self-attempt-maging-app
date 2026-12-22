import test from 'node:test';
import assert from 'node:assert/strict';
import { isOldApp, newestApk } from './oldApp.js';

const phone = (...plugins) => ({ isNativePlatform: () => true, isPluginAvailable: (name) => plugins.includes(name) });

test('only an installed app without the APK updater is old', () => {
  assert.equal(isOldApp(phone('PlayerUpdates')), true);
  assert.equal(isOldApp(phone('PlayerUpdates', 'AppUpdates')), false);
  assert.equal(isOldApp({ ...phone('PlayerUpdates'), isNativePlatform: () => false }), false);
});

test('the link points at the newest APK of the same channel', async () => {
  const asked = [];
  const get = (release, ok = true) => async (url) => { asked.push(url); return { ok, json: async () => release }; };
  const release = { channel: 'mage-player-staging-apk', file: 'Mage-Player-test-9.apk', version: '9.0.0' };
  const base = 'https://raw.githubusercontent.com/DerReapz/self-attempt-maging-app/mage-player-staging-apk/';
  assert.deepEqual(await newestApk('mage-player-staging-v1', get(release)), { version: '9.0.0', link: base + release.file });
  assert.equal(asked[0], base + 'apk.json');
  assert.equal(await newestApk('mage-player-public-v1', get(release)), null);
  assert.equal(await newestApk('mage-player-staging-v1', get({ ...release, file: '../x.apk' })), null);
  assert.equal(await newestApk('mage-player-staging-v1', get(null, false)), null);
});
