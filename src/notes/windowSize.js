// How large the open notebook is, and on which side of the screen. Each device remembers both.
// `area` is the room for it: the screen without the recording light and the on-screen keyboard.
const SIZE = 'mage_notes_size', SIDE = 'mage_notes_side';
const LEAST = { width: 280, height: 200 };
const NEAR = 24;

// Upright, a phone is too narrow for anything beside the notebook.
export const narrow = (area) => area.width < 600;
const between = (value, least, most) => Math.min(Math.max(value, least), most);

export function firstSize(area) {
  const part = area.height < 500 ? 1 : narrow(area) ? 0.62 : 0.7;
  return { width: 420, height: Math.round(area.height * part), whole: false };
}

// The part of a chosen size that there is room for.
export function shown(size, area) {
  if (size.whole) return { ...area };
  return {
    width: narrow(area) ? area.width : between(size.width, LEAST.width, area.width),
    height: between(size.height, LEAST.height, area.height),
  };
}

export const stretch = (from, wider, higher, area) => shown({ width: from.width + wider, height: from.height + higher }, area);

// The size after a drag. Let go close to the whole screen, it fills it.
export function released(size, from, to, area) {
  const larger = to.width > from.width || to.height > from.height;
  if (larger && to.width >= area.width - NEAR && to.height >= area.height - NEAR) return { ...size, whole: true };
  const kept = (side) => (to[side] === from[side] ? size[side] : to[side]);
  return { width: kept('width'), height: kept('height'), whole: false };
}

export function keptSize(storage = localStorage) {
  try {
    const { width, height, whole } = JSON.parse(storage.getItem(SIZE));
    return Number.isFinite(width) && Number.isFinite(height) ? { width, height, whole: !!whole } : null;
  } catch { return null; }
}
export function keepSize(size, storage = localStorage) {
  try { storage.setItem(SIZE, JSON.stringify(size)); } catch { /* No room on this device. */ }
}

const listeners = new Set();
export const getSide = () => (localStorage.getItem(SIDE) === 'left' ? 'left' : 'right');
export function setSide(side) {
  try { localStorage.setItem(SIDE, side); } catch { /* No room on this device. */ }
  for (const listener of listeners) listener();
}
export function subscribeSide(listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
