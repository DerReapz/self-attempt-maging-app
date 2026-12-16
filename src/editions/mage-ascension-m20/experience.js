import { attributes, primaryAbilities, spheres } from './creation.js';

// Core pp. 253, 336–338. Quotes for one standard increase only.
// Never infer an affinity, award a dot, or debit the character.
const optional = ['Allies', 'Backup', 'Chantry', 'Contacts', 'Enhancement',
  'Influence', 'Library', 'Sanctum', 'Spies'];

export function experienceQuotes(sheet) {
  const quotes = [];
  function add(name, rank, max, factor, first, note = '') {
    if (!Number.isSafeInteger(rank) || rank < 0 || rank >= max) return;
    const cost = rank === 0 ? first : factor && rank * factor;
    if (cost) quotes.push({ name, rank, cost, note });
  }
  add('Arete', sheet.arete, 10, 8, null, 'Seeking required');
  add('Willpower', sheet.willpower.permanent, 10, 1);
  for (const [group, names] of Object.entries(attributes)) {
    for (const name of names) add(name, sheet.attributes[group][name], 5, 4);
  }
  for (const name of spheres) {
    const known = spheres.includes(sheet.affinity);
    const affinity = name === sheet.affinity;
    add(name, sheet.spheres[name], Math.min(5, sheet.arete), known ? (affinity ? 7 : 8) : null, 10,
      affinity ? 'Affinity Sphere' : '');
  }
  for (const [group, names] of Object.entries(primaryAbilities)) {
    for (const name of names) add(name, sheet.abilities[group][name], 5, null, 3);
  }
  for (const name of optional) {
    const double = name === 'Enhancement' || name === 'Sanctum';
    add(name, sheet.backgrounds[name], 5, double ? 6 : 3, null, 'Optional · Storyteller approval');
  }
  return quotes;
}
