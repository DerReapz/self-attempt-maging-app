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
