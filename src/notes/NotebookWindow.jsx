import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { isConfigured } from '../lib/supabase.js';
import { currentScope } from '../utils/accountScope.js';
import PlayerNotes from './PlayerNotes.jsx';
import { usePlayerNotebook } from './usePlayerNotebook.js';
import { firstSize, getSide, keepSize, keptSize, narrow, released, shown, stretch, subscribeSide } from './windowSize.js';
import './notebook.css';

// For this long after closing, a press on the page still belongs to the notebook. So the second
// half of a double click changes nothing either.
const AFTER = 400;
const PRESSES = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'dblclick', 'auxclick', 'contextmenu'];

// The room for the notebook in the page's own pixels. Text Size makes them larger than the
// screen's by `zoom`.
function measure(room) {
  const zoom = parseFloat(getComputedStyle(document.body).zoom) || 1, box = room.getBoundingClientRect();
  // Older browsers give the box in the page's pixels already.
  const scale = Math.abs(box.width - room.offsetWidth) < 1 ? 1 : zoom;
  return { width: box.width / scale, height: box.height / scale, zoom };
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
    const now = measure(room.current);
    setArea(now);
    setSize((s) => s || firstSize(now));
    setPhase('open');
    setTimes((n) => n + 1);
  }
  // Closed with the keyboard, the next press of Enter opens it again. A press with the mouse or a
  // finger leaves nothing selected.
  const byKeys = useRef(false);
  const close = (e) => { byKeys.current = !e.detail; setPhase('closing'); };
  const resize = (next) => { setSize(next); keepSize(next); };
  const now = useRef(); now.current = { open, held, close };

  // A press on the page beside the open notebook only closes it. The page can still be scrolled.
  useEffect(() => {
    const el = pages.current;
    let ours = false; // whether this press began while the notebook was open
    const press = (e) => {
      if (e.type === 'pointerdown') ours = now.current.held;
      // The keyboard and the app itself still reach the page.
      if (!ours || !e.isTrusted || (e.type === 'click' && !e.detail)) return;
      e.stopPropagation();
      if (!/^(pointer|touch)/.test(e.type)) e.preventDefault();
      if (e.type === 'click' && now.current.open) now.current.close(e);
    };
    for (const type of PRESSES) el.addEventListener(type, press, { capture: true, passive: type.startsWith('touch') });
    return () => { for (const type of PRESSES) el.removeEventListener(type, press, true); };
  }, []);

  // The screen can be turned, and a browser's window resized.
  useLayoutEffect(() => {
    if (!open) return;
    const watch = new ResizeObserver(() => setArea(measure(room.current)));
    watch.observe(room.current);
    return () => watch.disconnect();
  }, [open]);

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
    <div className="notebook-pages" ref={pages} data-held={held || undefined}>{children}</div>
    {/* The second half of a double click on the cross can land here. */}
    <button type="button" className="notebook-tab" ref={tab} hidden={open} style={colors} onMouseDown={(e) => e.preventDefault()} onClick={(e) => { if (e.detail < 2) show(); }}><span>Notebook</span></button>
    {phase && <section role="dialog" aria-label="Notebook" className="notebook" tabIndex={-1} ref={frame} hidden={phase === 'closed'} data-phase={phase}
      data-narrow={narrow(area) || undefined} data-whole={whole || undefined} style={{ ...colors, ...!whole && { width: at.width, height: at.height } }}>
      {notebook.book ? <PlayerNotes {...notebook} charId={charId} open={open} cursor={cursor} wide={at.width >= 700} tools={tools} />
        : <Blank tools={tools(false)}>{scope.uid ? 'Opening…' : <>Sign in from <strong>Settings → DM Sync</strong> to keep notes about your characters and sessions.</>}</Blank>}
      {!whole && (narrow(area) ? ['top'] : ['top', 'side', 'corner']).map((name) => <div key={name} className="notebook-grip" data-grip={name} {...grip(name)} />)}
    </section>}
  </div>;
}

const Icon = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const Blank = ({ tools, children }) => <><div className="notes-top"><strong>Notebook</strong>{tools}</div><p className="notebook-hint">{children}</p></>;
