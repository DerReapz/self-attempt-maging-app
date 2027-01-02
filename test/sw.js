// Keeps one complete version of Mage on the phone, so it opens without a
// connection. scripts/web-app.mjs fills in the first two lines for each build.
const NAME = 'mage-player-web-staging-', BUILD = '1798857138';
const FILES = {"assets/CharacterCreator-DoPawEZP.js":"sha256-caNQ1D1vTmtUvomL/eHMt1HJBXEu4/4Cb2wRezV9br0=","assets/CharacterSheet-B_8wUkUY.js":"sha256-hHclhON9GzLQ29kKBrAHW1x3ly+TvsZ9ybtO9qOxYvI=","assets/Creator-B3ft2nG1.js":"sha256-eUqRSbpyvYbH+e/xMXaoXuA7x4pvcOSkuQIRioz14Hw=","assets/Creator-D98tfjy8.js":"sha256-zY/xWq7d2zim747NYh9OTmRdfWqq/iiDF9U5NiCBV+8=","assets/Creator-Do3918Tw.js":"sha256-VtZPSK0pxvuGGyxksEaWaWbVJY+teTPCHyycZirIl3c=","assets/Creator-Dvzkzwd0.js":"sha256-Z0taDmehPvwTCMX3CHQx6zPBOq75nEnw1bx94x/kdI0=","assets/Creator-bjugbDBe.js":"sha256-Qtct3LLa51mbVlE6PRF9r4SYpDpdOA1RsnwB8jyPa3w=","assets/CreatorFrame-B94y8kca.js":"sha256-fUc1NxNAefQ+E/z/AIvcNOWsb00HbJ8MAW/Juv1VVK8=","assets/ExperienceLog-BdxGJoVN.js":"sha256-f+yibJopdsiz2eztte346JfkqOi6TDVV8X/ZdPdSvbI=","assets/Fields-3ZkCC0ct.js":"sha256-lYCgnyA8Rka6bzgsjnL/+8FX+z9Fukg8WnCg8d02/0Q=","assets/Fields-BfF25xZ1.js":"sha256-tdmzCDInh4dbOs4+KtPfN2Q5fLkuF3c53mwYNye/znQ=","assets/Fields-BrMFBRuw.js":"sha256-zqwyKvugre0Xps8e/pq2gfOWQh9ysH8nsykbdTjCYmk=","assets/Fields-CwupT-zH.css":"sha256-H4oZisK58d/OcnRcGfIBAuwzBWAIvrj6bg61F26KFEU=","assets/Fields-DC1uWCun.js":"sha256-KxomHam0zy5UCdsHTM9XS4YMIfEhEuvuXCa1EazwWF8=","assets/Fields-Djdpe4dg.css":"sha256-B+8mqpRoA3TFCyikv2ZtCTwNjkjNLhaZJ2vykbA8X34=","assets/Fields-Eixs0Ppj.css":"sha256-N/FqMUtXL5UxWzbpMKteKNa3hi/4kxzy+19WqYFEqiI=","assets/HistoryPage-BKz_8o2T.js":"sha256-vPx/jeGszPipIp6IwQJ+jtpW4BlJYOLs9Vpio78inXI=","assets/PageMap-C9EiMual.js":"sha256-RW5EU5o6y7drLlNzPMubW2EDTw87ZJmS5k4ucQlqKxU=","assets/Paper-DBrc4629.css":"sha256-9vRBE+OVooSUDoV5bPZFW9Jawg9jnDyZHGH0jPM74bo=","assets/Paper-DgulX-fi.js":"sha256-Htu9FX++afbwqpE1Y8Jg8RtwbpKmGYrHdRfUZwZ08IA=","assets/Reader-B7i8_irc.js":"sha256-SSz4j/gektqfGDPR1ekPm4jwm4N/6mirf8L1Dhp3guk=","assets/Reader-DRVeIKHO.js":"sha256-oxH1k2GBpUkb9Yl7dgACj6NBQGsGLeD+fX29SK08u+U=","assets/Rulebook-Dk9E_Zid.css":"sha256-SwXr5xd//rPZpRQeMa/ZOhizkB/vabt3Bbta0aOxBls=","assets/Rulebook-KW-ROkq-.js":"sha256-KBWrOa85DkFdQ+wtkjyU4oZ1wvdbtdWNlioR9RJJbx0=","assets/Section-OC6EMCBf.js":"sha256-+iYTTi1K2ZBvCqy6D3rSiG+dL2sN6JK1tbt3flF3ogU=","assets/Section-mpIglFBk.css":"sha256-YeIaO6pDaB0yaHtUFAPaYTG+LnRe36jRvC2MDa0CjPU=","assets/Sheet-BTX72jto.js":"sha256-pScm4EIS9wT/ljZZhv+6xhCvNQUOpsFDJpCd3caJ5WE=","assets/Sheet-C8oxsOMg.js":"sha256-YASkOG+o+Ngz9cjjYAwcXNpo3tXm5anC0n04IIjYR0o=","assets/Sheet-CDEoSobB.js":"sha256-rUCdIz/JMgcKfhFa4OUOIX8k+uHvFJxKqCIgp2vhMYE=","assets/Sheet-D9raucEJ.js":"sha256-QKhJsZmjjIfmuO3khAR6mjKopq6ZNj4m55sbb3cunSQ=","assets/Sheet-P2SRNK0d.js":"sha256-obK4kfhTVO3khS2ito47uHRQc0LxfVBceLq307vtlOE=","assets/Sheet-RnhPh0NQ.js":"sha256-IP5Anrtt3XrEbaviIHWFVbyJlbLsJt21smSkAx47b0E=","assets/SheetFields-BFlQxOvB.css":"sha256-RdqBfEApa5SNgroHS+dZ21E1ZBeIEy7S3BfdgFHep6s=","assets/SheetFields-C4kOgdfF.js":"sha256-3N3apcmwdywRq5kYBwXb1Cta/W1FR9PaiKxk/MYO2JU=","assets/book-BaV7Yw2G.js":"sha256-cyXTkMROptCDjm5iKC0D1HC/0p1KzOGKyAjIuZ7j/PY=","assets/experienceLog-Caih7upR.js":"sha256-Wr3hL0rlFOM2zpl/axT/vdbs3ySBRwWHq1AtXwHxJAU=","assets/html2canvas.esm-CBrSDip1.js":"sha256-tPOt2Amm1Z9GJg6P1WyrJA8xU975dzhrIwqDnoywsoE=","assets/index-B5NaUfAa.js":"sha256-3K4SGNeVB857Y9h+hiToJEF7r/8Jj2MRN5f/RwMuPMQ=","assets/index-BhZX2iN7.js":"sha256-juqJPQy/Rfa8rK5fMxXuv9PS8H1WduKMJhni8GvQ/bw=","assets/index-DaUOCziJ.js":"sha256-ZzD1NQsfXhRmErqujKbM+UUM1lX1Nf9loqeHwx3m2fU=","assets/index-Dnx5Acbx.css":"sha256-Bx4ViqtZVOMLDS0s+/rgN71ixDCOUFQ3M5McyF22ISU=","assets/index.es-C9Nr7HB_.js":"sha256-oOB1HeX8GlQR039Dt4UNgErfWt+B8snTB7UmuhHg6Ck=","assets/jbig2-BUnLb-NU.wasm":"sha256-Rm9FwqYaaYFS+1QAwn5W/yzrc9y3H94/w2alAjCOqrA=","assets/openjpeg-HvMz5KIw.wasm":"sha256-fqSysEYTNwrU6cEWLadQzIi0sXbqwNDBZLPK/yP8CkY=","assets/pdf-ZbZmwU4y.js":"sha256-KhjLFwvZ0gS0PXEZ2nGAXLbdDFnyeaBKiUOuwI1zZ5g=","assets/pdf.worker.min-B5Yc7dP4.mjs":"sha256-tMg1Pe0NiNLiAJV0op604MP/fpQuzfUe9fcVZqlmfzE=","assets/pdf.worker.min-kg7KTZJr.js":"sha256-zurM9EM2bp6fRTFgWw6vNxKvlN0c5+9cRgplg30Syto=","assets/playerCombat-Dbog85Dw.css":"sha256-dOLkhiyWy4mVI1jnC0rQ01lCGFEcEYEGo8PusjEKTCA=","assets/purify.es-CLGrRn1w.js":"sha256-8nUqkfE2GtSi5nE6tOAL4rZ3rJHhqeQosKkb53rznUY=","assets/qcms_bg-3PJi_GXR.wasm":"sha256-Zj2GEm1fX8scYUkPlDU+KoN1ZguMVJirPrq1o0sIgA4=","assets/web-D1kloXtd.js":"sha256-tdZZHEoz5tTL3r+gGR+pouFYHRjL+vpS52+u5l765V0=","assets/web-DXuwT3KB.js":"sha256-OqifgsjwZWin2UVs4MAWO9kD5rUDHaKQKqoa/aHFaaE=","assets/web-Jb29xVZ3.js":"sha256-QyqyQEfOLF0jxI958WoCQyKAenTD1Eh1JyhSfEgOFXE=","icon-180.png":"sha256-B7RMeF21APXIy7hQck2tbz3sCDgNqBW+bXa7S3Sws9k=","icon-192.png":"sha256-eJNMTwElr1eFFHW7CXFM3J4nsS3yxVpMnEE2KPe/jWU=","icon-512.png":"sha256-1GkDYMdlpGmlBJ76bOzb2jzuIWSUkXriR8ZOO3Goo4E=","index.html":"sha256-7QRir9+6ddpdewoOLjgcRfEL89yEYHpmr997l0/fBeY=","mage-version.txt":"sha256-mnVFtecYBjmLylZ7gtdX5iSKG8jvn1DvuEG+3EzvBQc=","manifest.webmanifest":"sha256-oHs9P6XVRRx4tEWtme3+nR7fBW36Xv7k0kJ20h0TAPk="}; // path beside this script: its SHA-256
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
