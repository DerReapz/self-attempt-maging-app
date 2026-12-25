// Keeps one complete version of Mage on the phone, so it opens without a
// connection. scripts/web-app.mjs fills in the first two lines for each build.
const NAME = 'mage-player-web-staging-', BUILD = '1798235380';
const FILES = {"assets/CharacterCreator-DtsSu4U7.js":"sha256-wLh05nLoQi2QEVFfC1kmd9uU4n+0fjC/U/Vsd4ISt/Q=","assets/CharacterSheet-8HQ5trss.js":"sha256-Zj5WOdVuLUp+ZbZOREDouhcw0V0u/gfPR2OB6jRBk8w=","assets/Creator-BsNLr_Mf.js":"sha256-lJMCYrl5uQYUMTzJ4oEQ0B6Mu8PhHg03PAMACnNs1Rs=","assets/Creator-CbReoSA7.js":"sha256-9GgVIJj4lKdfw+1jpO5WKKRu5nXn5VmRwtTgPbopWR4=","assets/Creator-CeYNSlWM.js":"sha256-TSglukNS0k1IFEiIIEnpsa6wl/KsEhqJ98/d9gcB6Wc=","assets/Creator-qmVyzJOL.js":"sha256-zu6Q9MKIBv8ImWddXekxGEqsncBa/UpasMmQeJCkudw=","assets/ExperienceLog-CtKtLSmo.js":"sha256-6JkY9uXUt1gaHfBy7T69r9VgcPe8Yrd/52vF5qQufBQ=","assets/Fields-CLTYgy76.js":"sha256-Jyb4H6F6vNyZ2zHiFcxoJY09Nu616GUlLxjH2HK3Gz8=","assets/Fields-ClLxYzu2.js":"sha256-e2h4zcpfmYf7s8wNAv0uilj5P0Nbt3vWbL1DDEc/svI=","assets/Fields-Djdpe4dg.css":"sha256-B+8mqpRoA3TFCyikv2ZtCTwNjkjNLhaZJ2vykbA8X34=","assets/Fields-Eixs0Ppj.css":"sha256-N/FqMUtXL5UxWzbpMKteKNa3hi/4kxzy+19WqYFEqiI=","assets/Fields-Mv0lswmA.js":"sha256-sdk57NX2ZcvmPy+6X3satP2WpvxrZUP0srW1ixGuFT0=","assets/HistoryPage-IvU3m0AN.js":"sha256-68Y8+9hT/lmphDmvaET0HPBZXtvOLQaE3pu8aDo4gzk=","assets/Sheet-B3lAX9NI.js":"sha256-fROhYN0Wl7biGN0Jnc1VwfQD225u60ND+7FFZfZOcp4=","assets/Sheet-BZ7IvCAU.js":"sha256-SsYSwoo7JmT0pTNbqpwLqpBW7mk2QoA2A8Pj5GfIK7o=","assets/Sheet-CKMNPlSn.js":"sha256-Qv6l45g2M6Uu4yQrMKguEd/tJoX1/ye7olhEDlhy2+I=","assets/Sheet-DEG-dys1.js":"sha256-SshzdA2WCzizoZ4JXcv1Tsn5PMPxaxeS3Uh01LJbylo=","assets/SheetFields-DjMpjuhB.js":"sha256-dJxgXop7qISxNf1FiMVwA+bJyHGfXYGACUHyoE6BtL0=","assets/SheetFields-VCHv8SV1.css":"sha256-uzNNAT3O8RgdfmUxa/3oC6AuflqrjpEEZgv2tueBXgQ=","assets/SheetShell-CwupT-zH.css":"sha256-H4oZisK58d/OcnRcGfIBAuwzBWAIvrj6bg61F26KFEU=","assets/SheetShell-RYCnZHsp.js":"sha256-onD453TA3YUcIlayvGNYFmf10g4JNZwTqsYPXbTl7Oc=","assets/experienceLog-Caih7upR.js":"sha256-Wr3hL0rlFOM2zpl/axT/vdbs3ySBRwWHq1AtXwHxJAU=","assets/html2canvas.esm-CBrSDip1.js":"sha256-tPOt2Amm1Z9GJg6P1WyrJA8xU975dzhrIwqDnoywsoE=","assets/index-BEDnkdSS.js":"sha256-zYOu/1VnLxA4dzarvCUe48RbIp9nrC7D0tjNZGouVBA=","assets/index-C3w7MivQ.js":"sha256-kXXWzLEWMF4OGo2VgJlmpJZ4ZEGDGE9zvLaBDm7VIP8=","assets/index-DUq1cdte.css":"sha256-oFmFK/RqYnR8g6hYw6oDbzolXGgwVDWMzqUf1VrEK4A=","assets/index-JrQC1sOd.js":"sha256-VgzEt2k+eBzp/gJRK75bC/Fh293N4IDWWnoH8mvg5Y4=","assets/index.es-1tChHhKP.js":"sha256-lRJ7U/V9Z4J06fJDx6IOc172bgD2juMlM/9Q7Gq9wBo=","assets/pdf-ZbZmwU4y.js":"sha256-KhjLFwvZ0gS0PXEZ2nGAXLbdDFnyeaBKiUOuwI1zZ5g=","assets/pdf.worker.min-B5Yc7dP4.mjs":"sha256-tMg1Pe0NiNLiAJV0op604MP/fpQuzfUe9fcVZqlmfzE=","assets/pdf.worker.min-kg7KTZJr.js":"sha256-zurM9EM2bp6fRTFgWw6vNxKvlN0c5+9cRgplg30Syto=","assets/purify.es-CLGrRn1w.js":"sha256-8nUqkfE2GtSi5nE6tOAL4rZ3rJHhqeQosKkb53rznUY=","assets/web-BXIKVhnP.js":"sha256-Qb/srZso0Gu3Gt51bBroWPZ7TvWkO3bnKF0HrhnGbYs=","assets/web-C3CoPK1Q.js":"sha256-TUJcVGZbAoDE+LYWTrg7xfh8r9j5u9nN5uHroDz2OMk=","assets/web-jBTUCjQx.js":"sha256-RAZ4UsNn9DDxDjHDIIj53k8SCdX1X5P6KKznVCHhoNc=","icon-180.png":"sha256-B7RMeF21APXIy7hQck2tbz3sCDgNqBW+bXa7S3Sws9k=","icon-192.png":"sha256-eJNMTwElr1eFFHW7CXFM3J4nsS3yxVpMnEE2KPe/jWU=","icon-512.png":"sha256-1GkDYMdlpGmlBJ76bOzb2jzuIWSUkXriR8ZOO3Goo4E=","index.html":"sha256-1b/agMqhdLEu6+hKuP4cFO1U3JVqMlPf5Sq3uOQgPhk=","mage-version.txt":"sha256-StaE+uYWL3YPbbDZQxMLx2U/3hXrUqANMeCcduPdWkE=","manifest.webmanifest":"sha256-oHs9P6XVRRx4tEWtme3+nR7fBW36Xv7k0kJ20h0TAPk="}; // path beside this script: its SHA-256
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
