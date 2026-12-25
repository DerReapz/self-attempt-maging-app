// Keeps one complete version of Mage on the phone, so it opens without a
// connection. scripts/web-app.mjs fills in the first two lines for each build.
const NAME = 'mage-player-web-public-', BUILD = '1798231521';
const FILES = {"assets/CharacterCreator-DSSheNJ8.js":"sha256-KVx8oM6GtVvV+/pEIu5/ac4GWOrrLAPsGnbiMZ+D3TU=","assets/CharacterSheet-Cm-uVnCa.js":"sha256-nffuVBNwX7w2kFTiNVWf+PvLttvTQDnSbcMyWaOSGCU=","assets/Creator--V2T1hOK.js":"sha256-UEewDXQHGCkWMfnzqBGHKJlEh9GAisXrM6YGTh8C3rI=","assets/Creator-DNX5PXf4.js":"sha256-iNl17AeJyauRD0NhnZ14xPyrbqkmKj4wUJ1V39MC8e8=","assets/Creator-Daipir5v.js":"sha256-mpXVuQHNSLS3DrICrK3aFH4mcZCnQS16uBZet3UGgT0=","assets/Creator-Oc33bhBn.js":"sha256-H532LhyzbOBLRd8aUts+/dF6J3FP0AYDrS7V02DShKs=","assets/ExperienceLog-D7HzgCLw.js":"sha256-XM5i107WlTxqbPR5yBC7bHgFGLQogpLqRblfn4+6Vfo=","assets/Fields-Djdpe4dg.css":"sha256-B+8mqpRoA3TFCyikv2ZtCTwNjkjNLhaZJ2vykbA8X34=","assets/Fields-Dv54-IUx.js":"sha256-ujn+8Qt1LThPKmadsoW/SzxMLRS4RmgGnqO3edPRzEg=","assets/Fields-Eixs0Ppj.css":"sha256-N/FqMUtXL5UxWzbpMKteKNa3hi/4kxzy+19WqYFEqiI=","assets/Fields-fozM6WH6.js":"sha256-9bfV+8wPJd7E1vYVRvcGB5DHA9SxDmDK1j0zcQ5kVp0=","assets/Fields-tOqOkO0K.js":"sha256-BppL2zMi6HvpNZJ95SR8UtsqfVOvshUeXf4dbDGrkFg=","assets/HistoryPage-BfcTKZCN.js":"sha256-7WRQd0HC8uVUQNSMn98Z/8XDrb0ObW6d/cuoXzWhYAI=","assets/Sheet-02kqxNGH.js":"sha256-OvHoL9u/3mGHSY/ItNWxipZXPN4hGcP8ADio8QQSITU=","assets/Sheet-BAFi7uIM.js":"sha256-LzfavilvW/6mePPhQH4gAulYdwY+V9HpPCbtV9HwJlA=","assets/Sheet-BTCXDqQ3.js":"sha256-+XkZEtu6A9GPlXP8J6PuJI/G6ZIVexd6sIIMLSijVo8=","assets/Sheet-DFYWUjoi.js":"sha256-88Xs4IWVNPiyFXFro5EWsx4JAiaXt5zrzHwg5K2b150=","assets/SheetFields-VCHv8SV1.css":"sha256-uzNNAT3O8RgdfmUxa/3oC6AuflqrjpEEZgv2tueBXgQ=","assets/SheetFields-tm2uGhb_.js":"sha256-yxrMQM+0H8oD7JB8YdSM1Vtzt9VXnr7IcRS2RbMMVac=","assets/SheetShell-BcXosR9d.js":"sha256-ZESIkaw4BRCyWBudXKgQfQODQov0xKsKQK7gB2DNl54=","assets/SheetShell-CwupT-zH.css":"sha256-H4oZisK58d/OcnRcGfIBAuwzBWAIvrj6bg61F26KFEU=","assets/experienceLog-Caih7upR.js":"sha256-Wr3hL0rlFOM2zpl/axT/vdbs3ySBRwWHq1AtXwHxJAU=","assets/html2canvas.esm-CBrSDip1.js":"sha256-tPOt2Amm1Z9GJg6P1WyrJA8xU975dzhrIwqDnoywsoE=","assets/index-CKvXzRIS.js":"sha256-txnK2/uBQicOsr1aa7SUKMGiSLrAhUWcXyfvjZaAs9c=","assets/index-CbNYfwms.js":"sha256-nwrlqPoN+dMIeywxq6afihhky8m52coN4O8+XnuW55k=","assets/index-CvREaSDu.js":"sha256-0fg4Kpi5tgmkpS5VC9jEsE9p/uY7cmBCS1Sus5m+PUI=","assets/index-NP6oz5OF.css":"sha256-4g8sUlDGJhF2AQuRpJCCbtSVpgzzyCxrhZtvvUjEnio=","assets/index.es-FgXWIbIi.js":"sha256-9v0YOoJ6pCccy+a1q67ytIJ0bxUybRcKii2FplxZJsE=","assets/pdf-ZbZmwU4y.js":"sha256-KhjLFwvZ0gS0PXEZ2nGAXLbdDFnyeaBKiUOuwI1zZ5g=","assets/pdf.worker.min-B5Yc7dP4.mjs":"sha256-tMg1Pe0NiNLiAJV0op604MP/fpQuzfUe9fcVZqlmfzE=","assets/pdf.worker.min-kg7KTZJr.js":"sha256-zurM9EM2bp6fRTFgWw6vNxKvlN0c5+9cRgplg30Syto=","assets/purify.es-CLGrRn1w.js":"sha256-8nUqkfE2GtSi5nE6tOAL4rZ3rJHhqeQosKkb53rznUY=","assets/web-DHV8efw7.js":"sha256-aQbx7ORBQfRTA8Fufi8/lVBRQzEOZH5+LzgYbgMn8IQ=","assets/web-OdJHPT2O.js":"sha256-cv9E4abZ7IjQKKOYgUL+F9/fSG7A3yGj36ZY0lAI/ts=","assets/web-U1TmVGlr.js":"sha256-BLxCwkIqS3wLvktcZzKC4qhgbDULIyxftX077385CPw=","icon-180.png":"sha256-B7RMeF21APXIy7hQck2tbz3sCDgNqBW+bXa7S3Sws9k=","icon-192.png":"sha256-eJNMTwElr1eFFHW7CXFM3J4nsS3yxVpMnEE2KPe/jWU=","icon-512.png":"sha256-1GkDYMdlpGmlBJ76bOzb2jzuIWSUkXriR8ZOO3Goo4E=","index.html":"sha256-7MLiE5ll/kMPbmDLKgM9U6245xN4mFShqavbIt7CTyM=","mage-version.txt":"sha256-ZF4BE0v94/DV74c1jHVk4yovfnyjqk+4aJGb2cBFdRY=","manifest.webmanifest":"sha256-hGWSQj/Mtw7n+5c9UYpTGkhEIcbyock0VtyhYZIVOHA="}; // path beside this script: its SHA-256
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
