import test from 'node:test';
import assert from 'node:assert/strict';
import { convertLegacyToM20 } from './convert.js';
import { defaultM20, validateM20 } from './schema.js';
import { mergeSheet } from '../mage-ascension-unconfirmed/defaultSheet.js';

test('named fields cross groups without guessing replacements or assuming starting limits', () => {
  const legacy = mergeSheet({
    identity: { name: 'Ada', tradition: 'Verbena', paradigm: 'A / B', avatar: 'Dynamic' },
    appearance: 'Tall', mental: { Resolve: 4 }, social: { Composure: 3 },
    mentSkills: [{ label: 'Occult', value: 5, spec: 'Wards' }],
    spheres: [{ name: 'Time', value: 4, descs: ['Custom'] }],
    backgrounds: [{ name: 'Avatar', value: 2 }],
    arete: [true,true,true,true,true], quint: [true,false,true],
    willpower: [1,2,-1], xpTotal: '035', xpSpent: 'unknown',
  });
  const before = structuredClone(legacy);
  const { sheet, losses } = convertLegacyToM20(legacy);
  assert.deepEqual(legacy, before);
  assert.equal(validateM20(sheet).valid, true);
  assert.equal(sheet.identity.affiliation, 'Verbena');
  assert.equal(sheet.identity.essence, '');
  assert.equal(sheet.focus.paradigm, '');
  assert.equal(sheet.appearance, 'Tall');
  assert.equal(sheet.attributes.social.Appearance, 1);
  assert.equal(sheet.attributes.mental.Perception, 1);
  assert.equal(sheet.abilities.knowledges.Occult, 5);
  assert.match(sheet.specialties, /Wards/);
  assert.equal(sheet.spheres.Time, 4);
  assert.equal(sheet.backgrounds.Avatar, 2);
  assert.equal(sheet.arete, 5);
  assert.equal(sheet.quintessence, 2);
  assert.equal(sheet.experience.earned, 35);
  for (const clue of ['A / B', 'Dynamic', 'Composure = 3', 'Resolve = 4', 'willpower[3]', 'unknown', 'Custom']) {
    assert.ok(losses.some(item => item.includes(clue)), clue);
  }
});

test('duplicate, malformed and custom fields remain in the report without accidental target writes', () => {
  const source = mergeSheet({
    spheres: [{ name: 'Time', value: 2 }, { name: 'TIME', value: 4 }],
    backgrounds: [{ name: 'constructor', value: 5 }],
    physical: { Strength: 'unrated', rare: false }, extra: { custom: ['legacy'] },
    identity: { avatar: '4' }, xpSpent: '-10',
  });
  const { sheet, losses } = convertLegacyToM20(source);
  assert.deepEqual(sheet, defaultM20());
  for (const clue of ['spheres[1].value = 2', 'spheres[2].value = 4', 'constructor', 'unrated', 'rare = false', 'legacy', '-10']) {
    assert.ok(losses.some(item => item.includes(clue)), clue);
  }
});

test('every legacy top-level field is accounted for or reported when populated', () => {
  const source = mergeSheet(null);
  for (const [section,value] of Object.entries(source)) {
    if (typeof value === 'string') source[section] = 'sample';
    else if (Array.isArray(value)) source[section] = [ { extra: 'custom' } ];
    else if (typeof value === 'object') value.extra = 'custom';
    else source[section] = 1;
  }
  const { losses } = convertLegacyToM20(source);
  for (const key of Object.keys(source)) {
    if (['appearance','notes','history'].includes(key)) continue;
    assert.ok(losses.some(item => item.startsWith(key)), key);
  }
});
