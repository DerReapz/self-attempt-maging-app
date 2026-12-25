import { goBack } from './backButton.js';

// The web app is a single page, so the browser's Back button (or the swipe from
// the edge of an iPhone) would leave Mage. While there is something to go back
// to, spare entries are kept in the browser's history. Back then uses one up and
// does what Android's Back button does. On the first screen there are none, so
// Back leaves Mage as usual.
//
// Chrome skips entries that were made without a tap since the last Back. So they
// are made ahead, one for each tap, and not one at a time when Back is pressed.
const FIRST = 3, MOST = 20;

export const canGoBack = (doc = document) => !!doc.querySelector('dialog[open]') ||
  [...doc.querySelectorAll('[data-back]')].some((b) => b.getClientRects().length > 0);

export function createWebBack({ history, can, back }) {
  const place = () => history.state?.mageBack || 0;
  let at = place(), leaving = false;

  // Matches the spare entries to what is on the screen.
  function settle(tapped = false) {
    if (leaving) return;
    if (can()) {
      const want = at === 0 ? FIRST : Math.min(tapped ? at + 1 : at, MOST);
      // Safari refuses when there are very many in a short time.
      try { while (at < want) { history.pushState({ mageBack: at + 1 }, ''); at++; } } catch { /* the next tap tries again */ }
    } else if (at > 0) {
      leaving = true;
      history.go(-at);
    }
  }

  function moved() {
    const before = at;
    at = place();
    // Our own return to the first entry, or the browser's Forward button.
    if (leaving || at >= before) { leaving = false; return; }
    back();
  }
  return { settle, moved };
}

export function startWebBack() {
  const steps = createWebBack({ history: window.history, can: canGoBack, back: goBack });
  let timer, tapped = false;
  const soon = () => { timer ||= setTimeout(() => { const tap = tapped; timer = 0; tapped = false; steps.settle(tap); }, 100); };
  window.addEventListener('popstate', () => { steps.moved(); soon(); });
  // goBack() presses buttons as well, but those clicks are not trusted.
  document.addEventListener('click', (event) => { if (event.isTrusted) { tapped = true; soon(); } }, true);
  // Some screens open or close later than the tap, for instance after saving.
  new MutationObserver(soon).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-back', 'open'] });
  soon();
}
