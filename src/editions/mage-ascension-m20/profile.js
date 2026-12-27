import { ID as SECOND } from "../mage-ascension-2e/schema.js";
import { fromM20 } from "../mage-ascension-2e/convert.js";
import { mageCard } from '../mageCard.js';
import { defaultM20, M20_ID, normalizeM20, validateM20, damage } from './schema.js';
import { attributes, primaryAbilities, spheres } from './creation.js';
import { affinities } from './guided.js';
import { mapPdfEvidence, pdfKey } from '../pdfEvidence.js';
import { resolveSchemaVersion } from '../../utils/schemaVersion.js';

const labels = new Map();
const targets = new Map();

function index(value, path = []) {
  if (value !== null && typeof value === 'object') {
    for (const [part, child] of Object.entries(value)) index(child, [...path, part]);
    return;
  }
  const target = { path, type: typeof value };
  targets.set(path.join('.'), target);
  labels.set(pdfKey(path.join('.')), target);
  const section = path[0];
  if (['attributes','abilities','backgrounds','identity','spheres','focus'].includes(section) &&
      !Array.isArray(defaults[section]) && !/^\d+$/.test(path.at(-1))) {
    labels.set(pdfKey(path.at(-1)), target);
  }
}

// Appearance and Avatar have both narrative and rated meanings. Unqualified
// labels alone cannot decide which value a third-party document contains.
const defaults = defaultM20();
index(defaults);
for (const name of ['appearance', 'avatar']) labels.delete(name);
for (const [alias, name] of Object.entries({
  'Cosmology': 'abilities.knowledges.Cosmology / Subdimensions',
  'Character Name': 'identity.name', 'Appearance rating': 'attributes.social.Appearance',
  'Physical description': 'appearance', 'Avatar rating': 'backgrounds.Avatar',
  'Current Willpower': 'willpower.current', 'Permanent Willpower': 'willpower.permanent',
  'Affinity Sphere': 'affinity', 'Areté': 'arete',
})) labels.set(pdfKey(alias), targets.get(name));

function validatePdfAssignments(assignments) {
  const errors = [];
  if (!assignments.length) errors.push({ code: 'no-mapped-values' });
  const seen = new Set();
  for (const { path, value } of assignments) {
    const key = path.join('.');
    const target = targets.get(key);
    if (!target || target.path.length !== path.length || target.path.some((part, i) => part !== path[i])) {
      errors.push({ path, code: 'unknown-target' });
      continue;
    }
    if (seen.has(key)) errors.push({ path, code: 'duplicate-target' });
    seen.add(key);
    if (target.type !== typeof value) errors.push({ path, code: 'wrong-type' });
    else if (target.type === 'number') {
      const min = key === 'arete' ? 1 : 0;
      const max = key === 'arete' || path[0] === 'willpower' ? 10 : Number.MAX_SAFE_INTEGER;
      if (!Number.isSafeInteger(value) || value < min || value > max) errors.push({ path, code: 'range', min, max });
    } else if (key === 'affinity' && !spheres.includes(value)) {
      errors.push({ path, message: 'Enter a standard Sphere name.' });
    } else if (path[0] === 'health' && !damage.includes(value)) {
      errors.push({ path, message: 'Use Bashing, Lethal or Aggravated.' });
    }
  }
  return { valid: !errors.length, errors };
}

function backup(payload) {
  if (payload?.editionId !== M20_ID || !payload.sheet || typeof payload.sheet !== 'object' || Array.isArray(payload.sheet)) {
    return { ok: false, code: 'invalid-m20-backup' };
  }
  return { ok: true, character: { ...payload, schemaVersion: resolveSchemaVersion(payload.schemaVersion) } };
}

export const m20Profile = {
  conversions: { [SECOND]: fromM20 },
  id: M20_ID, name: 'Mage: The Ascension — 20th Anniversary Edition',
  publishedEdition: 'M20', status: 'standard',
  description: 'M20 core traits, focus and Spheres. Guided creation covers standard allocations and freebie purchases.',
  schema: { currentVersion: 1, defaultSheet: defaultM20, normalizeSheet: normalizeM20, validateSheet: validateM20, migrations: {} },
  card: { ...mageCard(), line: s => 'M20 · ' + (s?.identity?.affiliation || 'Unaffiliated') },
  rules: { attributes, primaryAbilities, spheres, affinities },
  creation: { id: 'm20-creator', load: () => import('./Creator.jsx') },
  renderer: { id: 'm20-sheet', load: () => import('./Sheet.jsx') },
  importMapping: { 'app-json-backup-record': backup, 'mage-data-pdf-payload': backup },
  mapPdfDraft: source => mapPdfEvidence(source, labels),
  validatePdfAssignments,
};
