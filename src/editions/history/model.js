export function chronological(entries) {
  // ISO calendar dates, without timezone conversions. Preserve same-day order.
  return [...entries].sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'));
}

export function disconnectMember(chart, id) {
  return {
    ...chart,
    members: chart.members.filter(m => m.id !== id),
    links: chart.links.filter(l => l.from !== id && l.to !== id),
  };
}

export function connected(links, a, b) {
  return a === b || links.some(l => (l.from === a && l.to === b) || (l.from === b && l.to === a));
}

export function position(x, y) {
  return { x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y)) };
}

export function today(date = new Date()) {
  return [String(date.getFullYear()).padStart(4, '0'), ...[date.getMonth()+1,date.getDate()].map(n => String(n).padStart(2, '0'))].join('-');
}

export const minZoom = .25;

// The zoom at which this many members fit side by side. Six fit at full size.
export function fitZoom(count) {
  return Math.min(1, Math.max(minZoom, Math.sqrt(6 / Math.max(1, count))));
}

export function clampZoom(zoom) {
  return Math.min(1, Math.max(minZoom, zoom));
}

export function freePosition(members) {
  if (members.length < 6) {
    const angle = members.length * 2.4;
    return { x: 50 + 44 * Math.cos(angle), y: 50 + 44 * Math.sin(angle) };
  }
  // A larger chart fills up from its widest gap.
  let best, widest = -1;
  for (let y = 5; y <= 95; y += 5) for (let x = 5; x <= 95; x += 5) {
    const gap = Math.min(...members.map(m => Math.hypot(m.x - x, m.y - y)));
    if (gap > widest) { widest = gap; best = { x, y }; }
  }
  return best;
}
