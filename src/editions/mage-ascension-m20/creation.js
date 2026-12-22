// M20 core, Chapter Six, pp. 250–257. This is a creation ledger, not the
// persistent sheet schema. Never apply initial budgets to imported characters.
export const attributes = {
  physical: ['Strength', 'Dexterity', 'Stamina'],
  social: ['Charisma', 'Manipulation', 'Appearance'],
  mental: ['Perception', 'Intelligence', 'Wits'],
};

export const primaryAbilities = {
  talents: ['Alertness', 'Art', 'Athletics', 'Awareness', 'Brawl', 'Empathy', 'Expression',
    'Intimidation', 'Leadership', 'Streetwise', 'Subterfuge'],
  skills: ['Crafts', 'Drive', 'Etiquette', 'Firearms', 'Martial Arts', 'Meditation',
    'Melee', 'Research', 'Stealth', 'Survival', 'Technology'],
  knowledges: ['Academics', 'Computer', 'Cosmology / Subdimensions', 'Enigmas', 'Esoterica',
    'Investigation', 'Law', 'Medicine', 'Occult', 'Politics', 'Science'],
};

export const spheres = ['Correspondence', 'Entropy', 'Forces', 'Life', 'Matter', 'Mind', 'Prime', 'Spirit', 'Time'];

function ratings(names, initial) {
  return Object.fromEntries(names.map(name => [name, initial]));
}

function categories(groups, initial) {
  return Object.fromEntries(Object.entries(groups).map(([group, names]) => [group, ratings(names, initial)]));
}

// A purchased dot is an increase, not the free first dot in the base pool.
export function emptyAttributePurchases() {
  return categories(attributes, 0);
}

export function startM20Allocation() {
  return {
    attributes: categories(attributes, 1),
    abilities: categories(primaryAbilities, 0),
    focus: { paradigm: '', practice: '', instruments: [] },
    affinity: null,
    spheres: ratings(spheres, 0),
    arete: 1,
  };
}

// Priorities are independent for Attributes and Abilities. Count only the
// allocated dots above the free starting ratings. Reject unknown inputs so
// secondary or custom traits cannot accidentally escape budget accounting.
function checkPools(values, groups, floor, cap, budgets, field, errors) {
  const totals = [];
  if (!values || Object.keys(values).some(key => !Object.hasOwn(groups, key))) {
    errors.push(field + '.categories');
    return;
  }
  for (const [group, names] of Object.entries(groups)) {
    const row = values[group];
    if (!row || Object.keys(row).length !== names.length ||
        names.some(name => !Object.hasOwn(row, name) || !inRange(row[name], floor, cap))) {
      errors.push(field + '.' + group);
      return;
    }
    totals.push(names.reduce((sum, name) => sum + row[name] - floor, 0));
  }
  totals.sort((a, b) => b - a);
  if (budgets.some((budget, i) => totals[i] !== budget)) errors.push(field + '.budget');
}

function inRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

const filled = value => typeof value === 'string' && value.trim().length > 0;

// Validate only these initial stages. The caller must supply the permitted
// affinities for the chosen group, never infer them from the highest rating.
export function allocationErrors(draft, allowedAffinities) {
  const errors = [];
  checkPools(draft.attributes, attributes, 1, 5, [7, 5, 3], 'attributes', errors);
  checkPools(draft.abilities, primaryAbilities, 0, 3, [13, 9, 5], 'abilities', errors);
  const focus = draft.focus;
  if (!filled(focus?.paradigm) || !filled(focus?.practice)) errors.push('focus.beliefs');
  const tools = Array.isArray(focus?.instruments) ? focus.instruments : [];
  if (new Set(tools.filter(filled).map(tool => tool.trim().toLowerCase())).size < 7) {
    errors.push('focus.instruments');
  }
  const ranks = draft.spheres;
  if (!inRange(draft.arete, 1, 3)) errors.push('arete');
  if (!ranks || Object.keys(ranks).length !== spheres.length ||
      spheres.some(name => !Object.hasOwn(ranks, name) || !inRange(ranks[name], 0, draft.arete))) {
    errors.push('spheres.ratings');
  } else if (spheres.reduce((sum, name) => sum + ranks[name], 0) !== 6) {
    errors.push('spheres.budget');
  }
  if (!Array.isArray(allowedAffinities) || !allowedAffinities.includes(draft.affinity) ||
      !spheres.includes(draft.affinity) || !(ranks?.[draft.affinity] >= 1)) errors.push('affinity');
  return errors;
}

// pp. 250, 253, 257, 261 and 642. Only confirmed unit prices are exposed.
// A Background purchase here means one ordinary-cost dot. Special costs
// and Merits require separate accounting.
const prices = new Map([
  ['attribute', 5], ['ability', 2], ['ordinaryBackground', 1], ['sphere', 7],
  ['arete', 4], ['willpower', 1], ['quintessenceBundleOfFour', 1],
]);

export function freebieBalance(purchases, flawPoints = 0) {
  if (!inRange(flawPoints, 0, 7)) throw new RangeError('Standard Flaws allow up to seven points.');
  let remaining = 15 + flawPoints;
  for (const [trait, quantity] of Object.entries(purchases)) {
    if (!prices.has(trait) || !inRange(quantity, 0, 22)) {
      throw new RangeError('Unsupported purchase or invalid quantity: ' + trait);
    }
    remaining -= prices.get(trait) * quantity;
  }
  return remaining;
}

export function initialResources(avatarRating) {
  if (!Number.isSafeInteger(avatarRating) || avatarRating < 0) throw new RangeError('Invalid Avatar rating.');
  return { willpower: 5, quintessence: avatarRating, paradox: 0 };
}
