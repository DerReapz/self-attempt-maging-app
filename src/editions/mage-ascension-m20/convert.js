import { defaultM20 } from './schema.js';
import { DEFAULT_SHEET } from '../mage-ascension-unconfirmed/defaultSheet.js';

const rating = value => Number.isSafeInteger(value) && value >= 0;
const text = value => typeof value === 'string';
const key = name => name.trim().toLowerCase();

// Work from a copy of the validated legacy sheet. Remove only accounted
// values from the report. Unknown data always remains in the source record.
export function convertLegacyToM20(source) {
  const sheet = defaultM20();
  const remaining = structuredClone(source);
  const losses = [
    'Choose Appearance and Perception on the new sheet. Both start at 1. Composure and Resolve are separate traits.',
    'Review Willpower (5/5), health and Paradox. Legacy track marks do not identify M20 resource values.',
    'Review affiliation, affinity, Essence, Nature, Demeanor and focus. Legacy Avatar and Paradigm text can have several meanings.',
  ];
  function copy(row, name, target, type = text, targetName = name) {
    if (type(row[name])) {
      target[targetName] = row[name];
      delete row[name];
    }
  }
  for (const name of ['name','concept','chronicle']) copy(remaining.identity, name, sheet.identity);
  copy(remaining.identity, 'tradition', sheet.identity, text, 'affiliation');
  for (const name of ['appearance','history','notes']) copy(remaining, name, sheet);

  for (const [section, names] of Object.entries({
    physical: ['Strength','Dexterity','Stamina'], social: ['Charisma','Manipulation'], mental: ['Intelligence','Wits'],
  })) {
    for (const name of names) copy(remaining[section], name, sheet.attributes[section], rating);
  }
  for (const [legacy, field] of [['xpTotal','earned'], ['xpSpent','spent']]) {
    const raw = remaining[legacy];
    if ((rating(raw) || (text(raw) && /^\d+$/.test(raw))) && rating(Number(raw))) {
      sheet.experience[field] = Number(raw);
      delete remaining[legacy];
    }
  }
  for (const [legacy, field] of [['arete','arete'], ['quint','quintessence']]) {
    const track = remaining[legacy];
    if (track.every(mark => typeof mark === 'boolean')) {
      const dots = track.filter(Boolean).length;
      if (field === 'arete' && (dots < 1 || dots > 10)) {
        losses.push('The Arete track has no usable rating. The copy starts at 1.');
      } else {
        sheet[field] = dots;
        delete remaining[legacy];
      }
    }
  }

  // Resolve by unique names across all groups. Never choose between duplicates.
  const specialties = [];
  function transferRows(sections, targets, label) {
    const index = new Map(targets.flatMap(target => Object.keys(target).map(name => [key(name), { target, name }])));
    const rows = sections.flatMap(section => remaining[section]);
    const counts = new Map();
    for (const row of rows) {
      if (!text(row?.[label])) continue;
      const name = key(row[label]);
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    for (const row of rows) {
      if (!text(row?.[label]) || !rating(row.value)) continue;
      const name = key(row[label]);
      const match = index.get(name);
      if (!match || counts.get(name) !== 1) continue;
      match.target[match.name] = row.value;
      if (label === 'label' && text(row.spec)) {
        if (row.spec.trim()) specialties.push(match.name + ' — ' + row.spec);
        delete row.spec;
      }
      delete row[label];
      delete row.value;
    }
  }
  transferRows(['physSkills','socSkills','mentSkills'], Object.values(sheet.abilities), 'label');
  transferRows(['backgrounds'], [sheet.backgrounds], 'name');
  transferRows(['spheres'], [sheet.spheres], 'name');
  sheet.specialties = specialties.join('\n');

  // Retain original indices so a player can locate custom values in the source.
  function report(value, defaults, path) {
    if (Array.isArray(value) && Array.isArray(defaults)) {
      value.forEach((item, i) => report(item, defaults[i], path + '[' + (i + 1) + ']'));
    } else if (value && typeof value === 'object' && defaults && typeof defaults === 'object') {
      for (const [name, child] of Object.entries(value)) {
        report(child, Object.hasOwn(defaults, name) ? defaults[name] : undefined, path ? path + '.' + name : name);
      }
    } else if (value !== defaults || path === 'social.Composure' || path === 'mental.Resolve') {
      losses.push(path + ' = ' + JSON.stringify(value));
    }
  }
  report(remaining, DEFAULT_SHEET, '');
  return { sheet, losses };
}
