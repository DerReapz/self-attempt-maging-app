import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { endZoom } from '../lib/pinch.js';
import { isConfigured } from '../lib/supabase.js';
import { currentScope } from '../utils/accountScope.js';
import PlayerNotes from './PlayerNotes.jsx';
import { pixels } from './pixels.js';
import { usePlayerNotebook } from './usePlayerNotebook.js';
import { firstSize, getSide, keepSize, keptSize, narrow, released, shown, stretch, subscribeSide } from './windowSize.js';
import './notebook.css';

// For this long after closing, another press at the same place still belongs to the notebook. So the
// second half of a double click changes nothing either.
const AFTER = 400, SAME = 40;
const PRESSES = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'dblclick', 'auxclick', 'contextmenu'];

// The room for the notebook, and how much of the page `above` and `below` it is out of sight. In
// Safari and in Chrome on Android, the keyboard lies over the page, which may also be moved up.
function measure(room) {
  const { zoom, boxes } = pixels(room), box = room.getBoundingClientRect(), view = window.visualViewport;
  const top = box.top / boxes, bottom = box.bottom / boxes;
  const hidden = (length) => (length < 2 ? 0 : length); // not only rounded differently
  // A page that the player has magnified is another matter.
  const [above, below] = !view || view.scale > 1.01 ? [0, 0]
    : [hidden(view.offsetTop / zoom - top), hidden(bottom - (view.offsetTop + view.height) / zoom)];
  return { width: box.width / boxes, height: Math.max(0, bottom - top - above - below), above, below, zoom };
}

// The player's notebook: a button at the side of every screen, and the window that it opens over
// the page. `children` are the app's pages.
export default function NotebookWindow({ charId, children }) {
  const side = useSyncExternalStore(subscribeSide, getSide);
  return isConfigured() ? <Room side={side} charId={charId}>{children}</Room>
    : <div className="notebook-room"><div className="notebook-pages">{children}</div></div>;
}

function Room({ side, charId, children }) {
  const G = useTheme();
  const [scope] = useState(currentScope);
  const notebook = usePlayerNotebook(scope);
  const [phase, setPhase] = useState(null); // 'open', then 'closing' and 'closed'
  const [times, setTimes] = useState(0); // how often it was opened
  const [area, setArea] = useState(null), [size, setSize] = useState(keptSize);
  const [pull, setPull] = useState(null); // while an edge is dragged: where it began, and the size it makes
  const room = useRef(null), pages = useRef(null), tab = useRef(null), frame = useRef(null);
  const open = phase === 'open', held = open || phase === 'closing';

  function show() {
    endZoom();
    const now = measure(room.current);
    setArea(now);
    setSize((s) => s || firstSize(now));
    setPhase('open');
    setTimes((n) => n + 1);
  }
  // Closed with the keyboard, the next press of Enter opens it again. A press with the mouse or a
  // finger leaves nothing selected.
  const byKeys = useRef(false), last = useRef(null);
  const close = (e) => { byKeys.current = !e.detail; last.current = e.nativeEvent || e; setPhase('closing'); };
  const resize = (next) => { setSize(next); keepSize(next); };
  const now = useRef(); now.current = { phase, close };

  // A press on the page beside the open notebook only closes it. The page can still be scrolled.
  useEffect(() => {
    const el = pages.current;
    let ours = false; // whether this press began while the notebook was open
    const press = (e) => {
      const { phase, close } = now.current;
      if (e.type === 'pointerdown') ours = phase === 'open' || phase === 'closing' && Math.hypot(e.clientX - last.current.clientX, e.clientY - last.current.clientY) < SAME;
      // The keyboard and the app itself still reach the page.
      if (!ours || !e.isTrusted || (e.type === 'click' && !e.detail)) return;
      e.stopPropagation();
      if (!/^(pointer|touch)/.test(e.type)) e.preventDefault();
      if (e.type === 'click' && phase === 'open') close(e);
    };
    for (const type of PRESSES) el.addEventListener(type, press, { capture: true, passive: type.startsWith('touch') });
    return () => { for (const type of PRESSES) el.removeEventListener(type, press, true); };
  }, []);

  // The screen can be turned, a browser's window resized, and the keyboard opened.
  useLayoutEffect(() => {
    if (!open) return;
    const look = () => setArea(measure(room.current)), watch = new ResizeObserver(look), view = window.visualViewport;
    watch.observe(room.current);
    for (const type of ['resize', 'scroll']) view?.addEventListener(type, look);
    return () => { watch.disconnect(); for (const type of ['resize', 'scroll']) view?.removeEventListener(type, look); };
  }, [open]);

  // A tap into the text brings up the keyboard. The line that was tapped stays in sight.
  const tapped = useRef(0), before = useRef(null);
  const tap = (e) => { if (e.target.matches('textarea')) tapped.current = e.target.scrollTop + (e.clientY / area.zoom - e.target.getBoundingClientRect().top / pixels(e.target).boxes); };
  useLayoutEffect(() => {
    const field = document.activeElement;
    if (open && area.height < before.current?.height && frame.current.contains(field) && field.matches('textarea')) field.scrollTop = Math.max(field.scrollTop, tapped.current + 30 - field.clientHeight);
    before.current = area;
  }, [area]);

  // It grows out of the button and shrinks back into it.
  useLayoutEffect(() => {
    if (!held) return;
    const [all, small] = [frame, tab].map(({ current: e }) => [e.offsetTop, -e.offsetLeft - e.offsetWidth, -e.offsetTop - e.offsetHeight, e.offsetLeft]);
    frame.current.style.setProperty('--tab', `inset(${small.map((edge, i) => `${edge - all[i]}px`).join(' ')})`);
  }, [phase]);

  useLayoutEffect(() => {
    if (phase !== 'closing') return;
    if (byKeys.current) tab.current.focus({ preventScroll: true });
    else if (frame.current.contains(document.activeElement)) document.activeElement.blur();
    const timer = setTimeout(() => setPhase('closed'), AFTER);
    return () => clearTimeout(timer);
  }, [phase]);

  // On the document, because the sheet listens on the window, and would leave the open section.
  useEffect(() => {
    if (!open) return;
    const escape = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      frame.current.querySelector('[data-back]').click();
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [open]);

  useEffect(() => { if (open && !frame.current.contains(document.activeElement)) frame.current.focus({ preventScroll: true }); }, [open]);

  const colors = { '--accent': G.gold, '--edge': G.goldDim, '--line': G.border, '--rule': G.goldFaint, '--ink': G.text, '--dim': G.textDim, '--base': G.bg, '--card': G.card };
  const at = phase && (pull?.to || shown(size, area)), whole = phase && size.whole;
  // The edges and the corner follow the mouse or finger.
  const grip = (name) => {
    const to = (e) => stretch(pull.from, name === 'top' ? 0 : (side === 'right' ? pull.x - e.clientX : e.clientX - pull.x) / area.zoom, name === 'side' ? 0 : (pull.y - e.clientY) / area.zoom, area);
    return {
      onPointerDown(e) { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); setPull({ id: e.pointerId, x: e.clientX, y: e.clientY, from: at, to: at }); },
      onPointerMove(e) { if (pull?.id === e.pointerId) setPull({ ...pull, to: to(e) }); },
      onPointerUp(e) { if (pull?.id !== e.pointerId) return; setPull(null); resize(released(size, pull.from, to(e), area)); },
      onPointerCancel: () => setPull(null),
      onMouseDown: (e) => e.preventDefault(), // the cursor stays in the text
    };
  };
  // With a mouse the player can type at once. On a touch screen that would bring up the keyboard.
  const cursor = matchMedia('(pointer:fine)').matches ? times : 0;
  // The list of notes has a cross of its own where it covers the note, and Back closes that first.
  const tools = (covered) => <>
    <button type="button" className="notebook-icon" aria-label={whole ? 'Smaller' : 'Whole screen'} onClick={() => resize({ ...size, whole: !whole })}>
      <Icon d={whole ? 'M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5' : 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5'} /></button>
    <button type="button" className="notebook-icon" aria-label="Close" data-back={open && !covered ? '' : undefined} onClick={close}><Icon d="M6 6l12 12M18 6L6 18" /></button>
  </>;
  return <div className="notebook-room" ref={room} data-side={side}>
    <div className="notebook-pages" ref={pages} data-held={open || undefined}>{children}</div>
    {/* The second half of a double click on the cross can land here. */}
    <button type="button" className="notebook-tab" ref={tab} hidden={open} style={colors} onMouseDown={(e) => e.preventDefault()} onClick={(e) => { if (e.detail < 2) show(); }}><span>Notebook</span></button>
    {phase && <section role="dialog" aria-label="Notebook" className="notebook" tabIndex={-1} ref={frame} hidden={phase === 'closed'} data-phase={phase}
      data-narrow={narrow(area) || undefined} data-whole={whole || undefined} data-low={at.height < 300 || undefined} onPointerDown={tap}
      style={{ ...colors, bottom: area.below, ...whole ? { top: area.above } : { width: at.width, height: at.height } }}>
      {notebook.book ? <PlayerNotes {...notebook} charId={charId} open={open} cursor={cursor} wide={at.width >= 700} tools={tools} />
        : <Blank tools={tools(false)}>{scope.uid ? 'Opening…' : <>Sign in from <strong>Settings → DM Sync</strong> to keep notes about your characters and sessions.</>}</Blank>}
      {!whole && (narrow(area) ? ['top'] : ['top', 'side', 'corner']).map((name) => <div key={name} className="notebook-grip" data-grip={name} {...grip(name)} />)}
    </section>}
  </div>;
}

const Icon = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const Blank = ({ tools, children }) => <><div className="notes-top"><strong>Notebook</strong>{tools}</div><p className="notebook-hint">{children}</p></>;
