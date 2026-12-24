import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { place, webApp } from './web-app.mjs';

test('an APK build is left alone', () => {
  assert.equal(webApp({}), null);
  assert.throws(() => webApp({ VITE_WEB_APP: 'public' }), /VITE_WEB_BUILD/);
});

test('publishing the test app and the full app never touches the other', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'web-app-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const site = join(dir, 'site'), read = (file) => JSON.parse(readFileSync(join(site, file)));
  let count = 0;
  const release = (channel, build, options) => {
    const dist = join(dir, `dist${count++}`);
    mkdirSync(dist);
    writeFileSync(join(dist, 'web.json'), JSON.stringify({ channel, version: 'v' + build, build }));
    writeFileSync(join(dist, `file-${build}.js`), '');
    return place(dist, site, options);
  };
  mkdirSync(join(site, '.git'), { recursive: true });
  release('staging', 1);
  release('public', 2);
  release('staging', 3);
  assert.equal(read('web.json').build, 2);
  assert.equal(read('test/web.json').build, 3);
  assert.ok(existsSync(join(site, 'file-2.js')) && existsSync(join(site, '.git')));
  assert.ok(!existsSync(join(site, 'test/file-1.js')), 'the version before is removed');
  assert.throws(() => release('public', 2), /already published/);
  release('public', 5, { rollback: true });
  assert.equal(read('web.json').minimum, 5);
  release('public', 6);
  assert.equal(read('web.json').minimum, 5, 'phones that missed the rollback still have to follow');
  assert.equal(read('test/web.json').minimum, undefined);
});
