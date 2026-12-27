// The web app for iPhones, which cannot install the APK. It is opened from the
// Home Screen. In the Android app, and in development, `web` is null.
const { VITE_WEB_APP: channel, VITE_WEB_BUILD: build } = import.meta.env || {};
export const web = channel ? { channel, build: Number(build) } : null;

// `standalone` exists only on iPhones and iPads: true when opened from the Home Screen.
export const needsHomeScreen = (nav = navigator) => !!web && nav.standalone === false;
export const onHomeScreen = (nav = navigator) => !!web && nav.standalone === true;

// The test app and the full app share one web address, and so one storage in a
// browser. The test app keeps its own data by putting `prefix` before each name.
export function separateStorage(real, prefix) {
  const names = () => Array.from({ length: real.length }, (_, i) => real.key(i)).filter((k) => k.startsWith(prefix));
  return {
    get length() { return names().length; },
    key: (i) => names()[i]?.slice(prefix.length) ?? null,
    getItem: (key) => real.getItem(prefix + key),
    setItem: (key, value) => real.setItem(prefix + key, value),
    removeItem: (key) => real.removeItem(prefix + key),
    clear: () => names().forEach((key) => real.removeItem(key)),
  };
}

const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

// True once the person has tapped or typed anything since the app was opened.
function watchTouch(target = globalThis.window) {
  let used = false;
  for (const kind of ['pointerdown', 'keydown']) target?.addEventListener(kind, () => { used = true; }, { capture: true, once: true });
  return () => used;
}

// Moves to a new version by itself when Mage is opened, as long as nothing has
// been touched and no other window is open. Otherwise the new version is offered
// through the same "Update now" as in the Android app.
// `sync` is what VersionSync needs to follow a mass rollback.
export function createWebUpdates({ build: mine, channel: kind }, {
  worker = navigator.serviceWorker, get = fetch, reload = () => window.location.reload(), used = watchTouch(),
  save = () => window.dispatchEvent(new Event('mage-save')), keep = async () => {}, patience = 60000,
} = {}) {
  let registration;
  let had = !!worker?.controller, tried = false;
  // Every open window moves to the new version together, after saving.
  worker?.addEventListener('controllerchange', async () => {
    if (!had) { had = true; return; } // the first visit
    save();
    await wait(600);
    reload();
  });
  const register = async () => registration ||= await worker.register('./sw.js', { updateViaCache: 'none' });

  async function published() {
    const reply = await get('./web.json', { cache: 'no-store' }).catch(() => null);
    if (!reply?.ok) throw new Error('Could not reach the update service. Check your connection.');
    return reply.json();
  }

  async function download() {
    const found = await register();
    await found.update();
    for (const until = Date.now() + patience; found.installing && Date.now() < until;) await wait(100);
    return found;
  }

  async function installUnused() {
    if (tried || !worker || !had || used()) return;
    tried = true;
    const found = await download();
    if (!found.waiting || used()) return;
    await keep();
    if (!used()) found.waiting.postMessage('activate-if-alone');
  }

  async function install() {
    await keep().catch(() => {});
    if (!worker || !had) { save(); await wait(600); reload(); return; } // nothing is kept on this phone, so the page is always the newest
    const found = await download();
    if (!found.waiting) throw new Error('The update is not ready yet. Check your connection and try again in a few minutes.');
    found.waiting.postMessage('activate');
  }

  return {
    async ready() {
      // Without it Mage still works, but only while connected.
      if (worker) await register().catch(() => {});
      return { version: mine, bundled: mine, channel: `mage-player-${kind}-web` };
    },
    async check({ install: wanted } = {}) {
      if (wanted) { await install(); return { installed: true }; }
      const newest = await published();
      if (!(newest.build > mine)) return {};
      // After a rollback VersionSync asks for the move. Otherwise it stays on offer.
      if (!(newest.minimum > mine)) installUnused().catch(() => {});
      return { available: 'web-' + newest.build, name: newest.version };
    },
    sync: {
      async check() {
        const newest = await published();
        return { required: newest.minimum > mine, name: newest.version };
      },
      install,
    },
  };
}

// iPhones cannot save a download from a Home Screen app, so it goes to the share
// sheet, which has "Save to Files". Catching the click covers every export.
export function shareDownloads(nav = navigator, doc = document) {
  if (!onHomeScreen(nav) || !nav.canShare) return;
  doc.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[download]');
    if (!link?.href.startsWith('blob:') || !nav.canShare({ files: [new File(['.'], link.download, { type: 'application/pdf' })] })) return;
    event.preventDefault();
    const name = link.download;
    fetch(link.href).then((reply) => reply.blob()).then(async (blob) => {
      const files = [new File([blob], name, { type: blob.type })];
      try { await nav.share({ files }); }
      catch (error) { if (error.name !== 'AbortError') offer(files, nav, doc); } // closing the sheet is an AbortError
    });
  });
}

// Safari shares only shortly after a tap, and a large export can take longer.
function offer(files, nav, doc) {
  const dialog = doc.createElement('dialog');
  dialog.style.cssText = 'margin:auto;max-width:320px;padding:20px;border:1px solid #c8a84b;border-radius:8px;background:#141010;color:#e8d9b0;font:16px/1.5 system-ui;text-align:center';
  const text = doc.createElement('p');
  text.textContent = `${files[0].name} is ready.`;
  text.style.cssText = 'margin-bottom:14px;overflow-wrap:anywhere';
  const button = (label, action) => {
    const b = doc.createElement('button');
    b.textContent = label;
    b.style.cssText = 'min-height:44px;margin:0 5px;padding:8px 16px;border:1px solid #c8a84b;border-radius:7px;background:transparent;color:#c8a84b';
    b.addEventListener('click', action);
    return b;
  };
  const status = doc.createElement('p');
  status.setAttribute('role', 'status');
  dialog.append(text, button('Save file', () => nav.share({ files }).then(() => dialog.close(), (error) => {
    if (error.name !== 'AbortError') status.textContent = 'This phone could not share the file.';
  })), button('Close', () => dialog.close()), status);
  dialog.addEventListener('close', () => dialog.remove());
  doc.body.append(dialog);
  dialog.showModal();
}
