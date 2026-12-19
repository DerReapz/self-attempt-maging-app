// Preserve positional slots for PDF rows and older character backups.
export function moveItem(sheet, from, index) {
  if (from !== 'gearCarried' && from !== 'equipmentOwned') return sheet;
  const to = from === 'gearCarried' ? 'equipmentOwned' : 'gearCarried';
  const item = sheet[from][index];
  if (!Number.isInteger(index) || typeof item !== 'string' || !item.trim()) return sheet;

  const source = sheet[from].slice();
  const target = sheet[to].slice();
  const empty = target.findIndex(value => value === '' || value == null);
  target[empty < 0 ? target.length : empty] = item;
  source[index] = '';
  return { ...sheet, [from]: source, [to]: target };
}
