// Builds the web app: the same player app, opened from the Home Screen of an
// iPhone. `VITE_WEB_APP` is public or staging, and `VITE_WEB_BUILD` is a number
// that rises with each release. Without them nothing here runs, so the APK is
// the same as before.
//   node scripts/web-app.mjs place <dist> <site>   puts a build into the published site
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const source = fileURLToPath(new URL('../web/', import.meta.url));
const NAMES = { public: 'Mage Player', staging: 'Mage Player [test]' };
const TEST = 'test';

export function webApp({ VITE_WEB_APP: channel, VITE_WEB_BUILD: build } = process.env) {
  if (!channel) return null;
  if (!NAMES[channel] || !(Number(build) > 0)) throw Error('Set VITE_WEB_APP to public or staging, and VITE_WEB_BUILD to a number');
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
  const name = NAMES[channel];
  const icon = (size) => ({ src: `icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png' });
  let out;
  return {
    name: 'mage-web-app',
    apply: 'build',
    configResolved(config) { out = resolve(config.root, config.build.outDir); },
    transformIndexHtml(html) {
      return html
        // iPhones zoom into every small text field without maximum-scale.
        .replace('user-scalable=no', 'maximum-scale=1.0, user-scalable=no, viewport-fit=cover')
        // Android already keeps the page above its own buttons, but still reports the
        // space they take. Leaving that space as well puts an empty strip below the tabs.
        // Only iPhones and iPads have `standalone`, and only they need viewport-fit.
        .replace('<title>', `<script>
      if (!('standalone' in navigator)) {
        const viewport = document.querySelector('meta[name=viewport]');
        viewport.content = viewport.content.replace(', viewport-fit=cover', '');
        document.documentElement.classList.add('no-safe-area');
      }
    </script>
    <link rel="manifest" href="./manifest.webmanifest" />
    <link rel="icon" type="image/png" href="./icon-192.png" />
    <link rel="apple-touch-icon" href="./icon-180.png" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="${name}" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black" />
    <style>#root, #mage-nav { padding-left: env(safe-area-inset-left); padding-right: env(safe-area-inset-right); }
      .no-safe-area #mage-nav { padding-bottom: 0 !important; }
      .no-safe-area .dice-open { bottom: 14px; }</style>
    <title>`);
    },
    closeBundle() {
      for (const size of [180, 192, 512]) cpSync(join(source, `icon-${size}.png`), join(out, `icon-${size}.png`));
      writeFileSync(join(out, 'manifest.webmanifest'), JSON.stringify({
        id: './', name, short_name: name, start_url: './', scope: './', display: 'standalone',
        background_color: '#080808', theme_color: '#080808', icons: [icon(192), icon(512)],
      }, null, 2));
      const files = Object.fromEntries(readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && !['sw.js', 'web.json'].includes(f.name))
        .map((f) => join(f.parentPath, f.name)).sort()
        .map((f) => [relative(out, f).split(sep).join('/'),
          'sha256-' + createHash('sha256').update(readFileSync(f)).digest('base64')]));
      writeFileSync(join(out, 'sw.js'), readFileSync(join(source, 'sw.js'), 'utf8')
        .replace('__NAME__', `mage-player-web-${channel}-`).replace('__BUILD__', build)
        .replace('__FILES__', () => JSON.stringify(files)));
      writeFileSync(join(out, 'web.json'), JSON.stringify({ channel, version, build: Number(build) }) + '\n');
    },
  };
}

// The full app is at the site's address and the test app in the folder `test`.
// Each is replaced without touching the other. `rollback` makes the web apps
// already on phones move to this build, and that stays so in later releases.
export function place(dist, site, { rollback = false } = {}) {
  const info = JSON.parse(readFileSync(join(dist, 'web.json')));
  const folder = info.channel === 'public' ? site : join(site, TEST);
  mkdirSync(folder, { recursive: true });
  const old = existsSync(join(folder, 'web.json')) ? JSON.parse(readFileSync(join(folder, 'web.json'))) : {};
  if (old.build >= info.build) throw Error(`Build ${old.build} is already published`);
  for (const name of readdirSync(folder)) {
    if (name !== '.git' && !(folder === site && name === TEST)) rmSync(join(folder, name), { recursive: true });
  }
  cpSync(dist, folder, { recursive: true });
  const minimum = rollback ? info.build : old.minimum;
  if (minimum) info.minimum = minimum;
  writeFileSync(join(folder, 'web.json'), JSON.stringify(info) + '\n');
  writeFileSync(join(site, '.nojekyll'), '');
  return info;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [command, dist, site] = process.argv.slice(2);
  if (command !== 'place' || !site) throw Error('Use place <dist> <site>');
  console.log(place(dist, site, { rollback: !!process.env.ROLLBACK }));
}
