// Keeps one complete version of Mage on the phone, so it opens without a
// connection. scripts/web-app.mjs fills in the first two lines for each build.
const NAME = '__NAME__', BUILD = '__BUILD__';
const FILES = __FILES__; // path beside this script: its SHA-256
const FONTS = 'mage-fonts', FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const CACHE = NAME + BUILD, HOME = new URL('./', self.location).href;

// Right after a release, a server can still hand out a file of the last version.
// The digests make the whole installation fail then, and it is tried again later.
self.addEventListener('install', (event) => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(Object.entries(FILES).map(([path, integrity]) =>
    new Request(new URL(path, HOME), { cache: 'reload', integrity })));
  await keepFonts(cache).catch(() => {}); // Mage opens without them, in a plainer type
})()));

// The first visit loads its fonts before this script is in charge, so they are
// fetched here, for the alphabet that Mage is written in.
async function keepFonts(cache) {
  const html = await (await cache.match(new URL('index.html', HOME))).text();
  const link = html.match(/https:\/\/fonts\.googleapis\.com\/css2[^"]+/)[0].replaceAll('&amp;', '&');
  const fonts = await caches.open(FONTS);
  if (await fonts.match(link, { ignoreVary: true })) return;
  const css = await fetch(link);
  const files = [...(await css.clone().text()).matchAll(/\/\* latin \*\/[^}]*?url\((https:[^)]+)\)/g)].map((m) => m[1]);
  await fonts.addAll([...new Set(files)]);
  await fonts.put(link, css);
}

// Another window may hold something unfinished, so only a tap on "Update now"
// moves several windows at once.
self.addEventListener('message', (event) => {
  if (event.data === 'activate') self.skipWaiting();
  if (event.data === 'activate-if-alone') event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (open.filter((c) => c.url.startsWith(HOME)).length <= 1) await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(NAME) && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (FONT_HOSTS.includes(url.hostname)) return event.respondWith(font(request));
  // The test app is a folder inside the full app's address, so anything that is
  // not one of this version's own files is left alone.
  const page = url.origin + url.pathname;
  const path = page === HOME ? 'index.html' : page.startsWith(HOME) ? page.slice(HOME.length) : '';
  if (Object.hasOwn(FILES, path)) event.respondWith(own(new URL(path, HOME).href, request));
});

async function own(file, request) {
  const cache = await caches.open(CACHE);
  return await cache.match(file) || fetch(request);
}

async function font(request) {
  const cache = await caches.open(FONTS);
  const kept = await cache.match(request, { ignoreVary: true });
  if (kept) return kept;
  const reply = await fetch(request);
  if (reply.ok || reply.type === 'opaque') await cache.put(request, reply.clone()).catch(() => {});
  return reply;
}
