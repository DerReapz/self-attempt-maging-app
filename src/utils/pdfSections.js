import { willpowerBoxes } from '../editions/mage-ascension-2e/willpower.js';
import { attributes, abilities, health } from '../editions/mage-ascension-2e/schema.js';
import { attributes as m20Attributes, primaryAbilities } from '../editions/mage-ascension-m20/creation.js';

const label = key => String(key).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());

// The 2E sheet stores flat ratings, M20 stores a map per category.
// Use the same order as the interactive sheets without changing the backup.
export function pdfSections(sheet, m20) {
  const sections = [];
  function section(name, lines) {
    if (lines.length) sections.push([name, lines]);
  }
  function describe(value) {
    if (value == null || value === '') return '';
    if (Array.isArray(value)) return value.map(describe).filter(Boolean).join(', ');
    if (typeof value !== 'object') return String(value);
    if (value.name === '' && value.value === 0 && Object.keys(value).length === 2) return '';
    return Object.entries(value).flatMap(([key, child]) => {
      if (key === 'sketch' && String(child).startsWith('data:image')) return [];
      const text = describe(child);
      return text ? [label(key) + ': ' + text] : [];
    }).join('   |   ');
  }
  function fields(key, value) {
    const lines = Array.isArray(value) ? value.map(describe) :
      Object.entries(value || {}).map(([k,v]) => describe({[k]:v}));
    section(label(key), lines.filter(Boolean));
  }
  fields('identity', sheet.identity);
  for (const [key, groups] of [['attributes', m20 ? m20Attributes : attributes], ['abilities', m20 ? primaryAbilities : abilities]]) {
    for (const [group, names] of Object.entries(groups)) {
      const ratings = m20 ? sheet[key]?.[group] : sheet[key];
      section(label(key) + ' - ' + label(group), names.flatMap(name => {
        const spec = sheet.specialities?.[name];
        return ratings?.[name] == null ? [] : [name + ': ' + ratings[name] + (spec ? ' (' + spec + ')' : '')];
      }));
    }
  }
  section('Spheres', Object.entries(sheet.spheres || {}).map(([name, rating]) =>
    name + ': ' + rating + (sheet.foci?.[name] ? ' - ' + sheet.foci[name] : '')));
  const resources = ['arete','willpower','quintessence','paradox','permanentParadox','experience'];
  const tracks = resources.map(k => describe({[k]:sheet[k]})).filter(Boolean);
  if (!m20 && Array.isArray(sheet.willBoxes)) tracks.push('Willpower boxes: ' + willpowerBoxes(sheet).slice(0,sheet.willpower).map(v => ['-','Available','Spent'][v]).join(' / '));
  section('Resources and experience', tracks);
  section('Health', (sheet.health || []).map((v,i) => health[i].split(' ')[0] + ': ' +
    (m20 ? (v || 'Unmarked') : ['Unmarked','Temporary','Permanent'][v])));
  const done = new Set(['identity','attributes','abilities','specialities','spheres','foci','willBoxes','health',...resources]);
  const details = [];
  for (const [key, value] of Object.entries(sheet)) {
    if (done.has(key) || value == null || value === '') continue;
    if (typeof value === 'object') fields(key, value);
    else details.push(describe({[key]:value}));
  }
  section('Character details', details);
  return sections;
}
