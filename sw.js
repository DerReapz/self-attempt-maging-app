// Keeps one complete version of Mage on the phone, so it opens without a
// connection. scripts/web-app.mjs fills in the first two lines for each build.
const NAME = 'mage-player-web-public-', BUILD = '1798682018';
const FILES = {"assets/CharacterCreator-CD9oV8oA.js":"sha256-mmwBL/M7pw/wptj9bJFQXb+kZNDBwbOs+reDeqiJRRw=","assets/CharacterSheet-DH05ZzpH.js":"sha256-dzjyt4rGY2MHHZzeH5MdWyXsAPaw9XyQIW52fnrndqA=","assets/Creator-BuzJlm96.js":"sha256-F1TdSypZHuVt3zx/2pRa4JE6dZtyhNvIlX3r7Y9zNJU=","assets/Creator-D-EJDw7Q.js":"sha256-HNSTAcSo/UYVEVmb9Y9kU/ClveYXMZVLpzYAeNuwwyw=","assets/Creator-DyY2VyFo.js":"sha256-nmC5CMmMbMsew3KE+HsK/1hxQZo5J/Vz5C+qcBSkQ10=","assets/Creator-O08auYv7.js":"sha256-zZ0672r8yYAS9epwpNy+gwWyrUgU4TJH6963wvbhnPA=","assets/Creator-ejp6aA_A.js":"sha256-AU5+0UZYGnPXowiQHNV3CJ+NQe5kcGfhqGluluQGMPs=","assets/CreatorFrame-VcwuLA3h.js":"sha256-2wwhhv1rdxqVGLI9GJdYQwIAaMln1kTvn+eyTYAQ3hM=","assets/ExperienceLog-CrU3HBNo.js":"sha256-pO9sjY8W3Gr54oqscCNYAMjCePcwZ1LXD28GJhui+/M=","assets/Fields-1HE-I04x.js":"sha256-yoKD6r4cao8uLJMxSjwJwyw50ZQcuZIaZVEYf1ta2J4=","assets/Fields-CwupT-zH.css":"sha256-H4oZisK58d/OcnRcGfIBAuwzBWAIvrj6bg61F26KFEU=","assets/Fields-DNMfVxOT.js":"sha256-tmF9x5G45Wb4cRYOMB0LSYv41r/V5jx8Z4M67iy3TV4=","assets/Fields-Djdpe4dg.css":"sha256-B+8mqpRoA3TFCyikv2ZtCTwNjkjNLhaZJ2vykbA8X34=","assets/Fields-DuDvHUD7.js":"sha256-JDod7k+jBcGkYBkq5+hwXcsvGGgo/WMgDHyKiHyRsLY=","assets/Fields-Eixs0Ppj.css":"sha256-N/FqMUtXL5UxWzbpMKteKNa3hi/4kxzy+19WqYFEqiI=","assets/Fields-kGCHyfNh.js":"sha256-4S8c+xqLsi4NWI3CqkC3W6mjP7BsdorPM93JFF7AxBc=","assets/HistoryPage-DIKvMl9A.js":"sha256-UalyvDKj+bTCx8AL3IzSd63sz+yZ2z63l+D5E/9bK6c=","assets/Paper-BwZb-oWH.js":"sha256-0hGs/0udQ7lHphyabHZ7m97YblpEIHZo7GtN7xanlRU=","assets/Paper-DBrc4629.css":"sha256-9vRBE+OVooSUDoV5bPZFW9Jawg9jnDyZHGH0jPM74bo=","assets/Reader-Cqe8m2rq.js":"sha256-genR4vnNCKNZmkkE5yNqJ5ojiqJGwakj6vKMtImSOaI=","assets/Rulebook-BFspsJPL.js":"sha256-Vy35GJxYdCg/ebdYGFPnN7HKMvGoVcnHMqp9k6VAVDE=","assets/Rulebook-Dk9E_Zid.css":"sha256-SwXr5xd//rPZpRQeMa/ZOhizkB/vabt3Bbta0aOxBls=","assets/Sheet-BjhHBrgn.js":"sha256-+3a7IK5WFWRGU1vIZfgMbG5d0K/+dPGlqyJ6uVUNJRY=","assets/Sheet-Ccq41ZVd.js":"sha256-lISmtk8jo7hi7iKFvaB7nIJMMsmbuw1OsyyWnRuYhMc=","assets/Sheet-CgSJqf4E.js":"sha256-q4rqZP3yIa8MXHK5iN9P+OG5Z1Fckkug+qsEQnWUrzE=","assets/Sheet-CtPk8fHd.js":"sha256-UcfqldIwSnX2Fxtqucgl6BlpO9t94eaRqo/P/tcCFN4=","assets/Sheet-d1TCYOry.js":"sha256-19pBCap6TSQvwXCd9mLXmuXcUAkCstSraCiV1DSXE1I=","assets/SheetFields-BFlQxOvB.css":"sha256-RdqBfEApa5SNgroHS+dZ21E1ZBeIEy7S3BfdgFHep6s=","assets/SheetFields-bMVUrzBs.js":"sha256-0Zj1tRWA+f9v7ZG+uTypsN90NCVLKyYVfdEgn6IggVg=","assets/experienceLog-Caih7upR.js":"sha256-Wr3hL0rlFOM2zpl/axT/vdbs3ySBRwWHq1AtXwHxJAU=","assets/html2canvas.esm-CBrSDip1.js":"sha256-tPOt2Amm1Z9GJg6P1WyrJA8xU975dzhrIwqDnoywsoE=","assets/index-BapI63D4.js":"sha256-Td4JWOE06PPER7QnFaeIh1B4+Sghau4sdYHPUDPbC/E=","assets/index-Dd_ShJQR.js":"sha256-9cKYmZ+C7VWxFB74d+zTwvMVhtZyzyAP7s0Vo8ptAT4=","assets/index-Dnx5Acbx.css":"sha256-Bx4ViqtZVOMLDS0s+/rgN71ixDCOUFQ3M5McyF22ISU=","assets/index-muu68lbw.js":"sha256-Y9z6Bmf6ZZEbmooJ7csC828fkv6ibm6nDvtrXRJ/IGA=","assets/index.es-BKUb4j9x.js":"sha256-OISD97D7mSB/MNd9kLjmPB3S9YZbOJk4xbtY6s7TclI=","assets/jbig2-BUnLb-NU.wasm":"sha256-Rm9FwqYaaYFS+1QAwn5W/yzrc9y3H94/w2alAjCOqrA=","assets/openjpeg-HvMz5KIw.wasm":"sha256-fqSysEYTNwrU6cEWLadQzIi0sXbqwNDBZLPK/yP8CkY=","assets/pdf-ZbZmwU4y.js":"sha256-KhjLFwvZ0gS0PXEZ2nGAXLbdDFnyeaBKiUOuwI1zZ5g=","assets/pdf.worker.min-B5Yc7dP4.mjs":"sha256-tMg1Pe0NiNLiAJV0op604MP/fpQuzfUe9fcVZqlmfzE=","assets/pdf.worker.min-kg7KTZJr.js":"sha256-zurM9EM2bp6fRTFgWw6vNxKvlN0c5+9cRgplg30Syto=","assets/playerCombat-Dbog85Dw.css":"sha256-dOLkhiyWy4mVI1jnC0rQ01lCGFEcEYEGo8PusjEKTCA=","assets/purify.es-CLGrRn1w.js":"sha256-8nUqkfE2GtSi5nE6tOAL4rZ3rJHhqeQosKkb53rznUY=","assets/qcms_bg-3PJi_GXR.wasm":"sha256-Zj2GEm1fX8scYUkPlDU+KoN1ZguMVJirPrq1o0sIgA4=","assets/web-CuNAeT-r.js":"sha256-6ivzFmMAEf1TGBqOi5O4DnjPKjGijPjJxBdc6c0inKA=","assets/web-DAAnfaJk.js":"sha256-S+YL36ohUGickegR2sbld9LwsWaPDWRQvPUDBzxvjDA=","assets/web-DIF8aTYl.js":"sha256-7wGiwJrcnp73MLsKZ3lud+NwoQxB+t2ItD6v5uxhvps=","icon-180.png":"sha256-B7RMeF21APXIy7hQck2tbz3sCDgNqBW+bXa7S3Sws9k=","icon-192.png":"sha256-eJNMTwElr1eFFHW7CXFM3J4nsS3yxVpMnEE2KPe/jWU=","icon-512.png":"sha256-1GkDYMdlpGmlBJ76bOzb2jzuIWSUkXriR8ZOO3Goo4E=","index.html":"sha256-R+L9rCEbMH0GKS+QjiVGOWUuTeE5XFeD+h3vz+w6e68=","mage-version.txt":"sha256-9CF9iIQPanBWRp1leFsrniXw0kkW58LvwmXF0zwfNBY=","manifest.webmanifest":"sha256-hGWSQj/Mtw7n+5c9UYpTGkhEIcbyock0VtyhYZIVOHA="}; // path beside this script: its SHA-256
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
