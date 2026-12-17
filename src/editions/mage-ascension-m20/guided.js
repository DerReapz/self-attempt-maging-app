import { allocationErrors, emptyAttributePurchases, freebieBalance, spheres } from './creation.js';
import { backgroundNames, defaultM20, normalizeM20, validateM20 } from './schema.js';

// Core pp. 250–252 and 257. Ordinary Sphere names only. Optional variants
// require their own mapping and must never be treated as extra Sphere dots.
export const affinities = {
  'Akashic Brotherhood': ['Mind', 'Life'],
  'Celestial Chorus': ['Prime', 'Forces', 'Spirit'],
  'Cult of Ecstasy': ['Time', 'Life', 'Mind'],
  Dreamspeakers: ['Spirit', 'Forces', 'Life', 'Matter'],
  Euthanatoi: ['Entropy', 'Life', 'Spirit'],
  'Order of Hermes': ['Forces'],
  'Society of Ether': ['Matter', 'Forces', 'Prime'],
  Verbena: ['Life', 'Forces'],
  'Virtual Adepts': ['Correspondence', 'Forces'],
  'Iteration X': ['Forces', 'Matter', 'Time'],
  'New World Order': ['Mind', 'Correspondence'],
  Progenitors: ['Life', 'Prime'],
  Syndicate: ['Entropy', 'Mind'],
  'Void Engineers': ['Correspondence', 'Forces'],
  'Ahl-i-Batin': ['Correspondence', 'Mind'],
  'Bata’a': ['Life', 'Spirit'],
  'Children of Knowledge': ['Forces', 'Matter', 'Prime', 'Entropy'],
  'Hollow Ones': spheres,
  'Kopa Loei': spheres,
  Ngoma: ['Life', 'Mind', 'Prime', 'Spirit'],
  Orphans: spheres,
  'Sisters of Hippolyta': ['Life', 'Mind'],
  Taftani: ['Forces', 'Matter', 'Prime', 'Spirit'],
  'Templar Knights': ['Forces', 'Life', 'Mind', 'Prime'],
  'Wu Lung': ['Spirit', 'Forces', 'Matter', 'Life'],
};

export const doubleCost = new Set(['Enhancement', 'Sanctum', 'Totem']);

export function newPurchases() {
  const { abilities, backgrounds, spheres } = defaultM20();
  return { attributes: emptyAttributePurchases(), abilities, backgrounds, spheres,
    willpower: 0, bundles: 0, meritPoints: 0, flawPoints: 0 };
}

const integer = n => Number.isSafeInteger(n) && n >= 0;
const known = (row, key) => Object.hasOwn(row, key);

// Derive costs and final ratings from the same ledger. The base is never
// edited by this function, even when the final validation fails.
export function evaluateCreation(base, purchases) {
  const sheet = normalizeM20(base);
  const group = sheet.identity.affiliation;
  const errors = allocationErrors(sheet, known(affinities, group) ? affinities[group] : []);
  const template = newPurchases();
  if (Object.keys(purchases).some(k => !known(template, k))) errors.push('freebies.unknown');
  if (!sheet.identity.name.trim()) errors.push('identity.name');
  const costs = { attribute: 0, ability: 0, ordinaryBackground: 0, sphere: 0, arete: sheet.arete - 1,
    willpower: purchases.willpower, quintessenceBundleOfFour: purchases.bundles };
  let backgroundCost = 0;
  function spend(target, additions, field, price, limit) {
    for (const [key, count] of Object.entries(additions)) {
      if (!known(target, key) || !integer(count) || !integer(target[key])) {
        errors.push(field + '.' + key);
        continue;
      }
      const weight = field === 'backgrounds' && doubleCost.has(key) ? 2 : 1;
      costs[price] += count * weight;
      target[key] += count;
      if (target[key] > limit) errors.push(field + '.' + key);
    }
  }

  for (const [field, price] of [['attributes', 'attribute'], ['abilities', 'ability']]) {
    const groups = purchases[field];
    if (!groups || typeof groups !== 'object' || Array.isArray(groups)) {
      errors.push(field + '.categories');
      continue;
    }
    for (const [name, row] of Object.entries(groups)) {
      if (!known(template[field], name) || !row || typeof row !== 'object' || Array.isArray(row)) {
        errors.push(field + '.categories');
      } else spend(sheet[field][name], row, field, price, 5);
    }
  }
  for (const [name, rating] of Object.entries(sheet.backgrounds)) {
    if (!backgroundNames.includes(name)) errors.push('backgrounds.unknown');
    else backgroundCost += rating * (doubleCost.has(name) ? 2 : 1);
  }
  if (backgroundCost !== 7) errors.push('backgrounds.budget');
  spend(sheet.backgrounds, purchases.backgrounds, 'backgrounds', 'ordinaryBackground', 5);
  spend(sheet.spheres, purchases.spheres, 'spheres', 'sphere', sheet.arete);
  const union = ['Iteration X', 'New World Order', 'Progenitors', 'Syndicate', 'Void Engineers'];
  if (!union.includes(sheet.identity.affiliation) && (sheet.backgrounds.Requisitions || sheet.backgrounds['Secret Weapons'])) {
    errors.push('affiliation.union');
  }
  if (sheet.identity.affiliation === 'Ahl-i-Batin' && sheet.spheres.Entropy) errors.push('affiliation.entropy');

  if (!integer(purchases.meritPoints) || !integer(purchases.flawPoints) || purchases.flawPoints > 7 ||
      (!!purchases.meritPoints !== !!sheet.merits.trim()) || (!!purchases.flawPoints !== !!sheet.flaws.trim())) {
    errors.push('meritsAndFlaws');
  }
  let remaining = null;
  try {
    remaining = freebieBalance(costs, purchases.flawPoints) - purchases.meritPoints;
    if (remaining !== 0) errors.push('freebies.budget');
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    errors.push('freebies.quantity');
  }

  const will = 5 + purchases.willpower;
  sheet.willpower = { current: will, permanent: will };
  sheet.quintessence = sheet.backgrounds.Avatar + 4 * purchases.bundles;
  sheet.paradox = sheet.permanentParadox;
  // The wheel's printed capacity is deferred to the final sheet check.
  if (sheet.permanentParadox > sheet.backgrounds.Enhancement) errors.push('permanentParadox');
  errors.push(...validateM20(sheet).errors);
  return { sheet, remaining, backgroundCost, errors, valid: errors.length === 0 };
}
