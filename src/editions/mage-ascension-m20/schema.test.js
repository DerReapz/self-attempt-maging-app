import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultM20, normalizeM20, validateM20 } from './schema.js';
import { evaluateCreation, newPurchases } from './guided.js';

function example() {
  const d = defaultM20();
  d.identity = { name: 'Jo', affiliation: 'Orphans' };
  Object.assign(d.attributes.physical, { Strength: 2, Dexterity: 2, Stamina: 2 });
  Object.assign(d.attributes.social, { Charisma: 4, Manipulation: 4, Appearance: 2 });
  Object.assign(d.attributes.mental, { Perception: 3, Intelligence: 3, Wits: 2 });
  Object.assign(d.abilities.talents, { Art: 3, Athletics: 3, Awareness: 3, Empathy: 3, Leadership: 1 });
  Object.assign(d.abilities.skills, { Drive: 3, Research: 2 });
  Object.assign(d.abilities.knowledges, { Academics: 3, Computer: 3, Occult: 3 });
  d.focus = { paradigm: 'Belief', practice: 'Practice', instruments: ['a','b','c','d','e','f','g'] };
  d.arete = 3;
  d.affinity = 'Mind';
  Object.assign(d.spheres, { Mind: 3, Life: 2, Entropy: 1 });
  Object.assign(d.backgrounds, { Avatar: 3, Sanctum: 2 });
  const extras = newPurchases();
  extras.abilities.talents.Art = 2;
  extras.backgrounds.Avatar = 1;
  extras.willpower = 1;
  extras.bundles = 1;
  return { d, extras };
}

test('schema fills partial records, preserves extensions and permits advanced ratings', () => {
  const input = { arete: 6, identity: { custom: ['abc'] }, focus: { instruments: Array(9).fill('tool') } };
  const sheet = normalizeM20(input);
  assert.equal(sheet.focus.instruments.length, 9);
  assert.equal(sheet.identity.name, '');
  assert.equal(sheet.health.length, 7);
  assert.equal(validateM20(sheet).valid, true);
  sheet.identity.custom.push('new');
  assert.deepEqual(input.identity.custom, ['abc']);
  for (const bad of [{ identity: null }, { attributes: { social: [] } }, { health: ['other'] },
    { willpower: { permanent: 4, current: 5 } }, { experience: { earned: -1 } }]) {
    assert.equal(validateM20(bad).valid, false);
  }
});

test('purchases change ratings exactly once and use final Avatar for Quintessence', () => {
  const { d, extras } = example();
  const before = structuredClone(d);
  const result = evaluateCreation(d, extras);
  assert.deepEqual(result.errors, []);
  assert.equal(result.backgroundCost, 7);
  assert.equal(result.remaining, 0);
  assert.equal(result.sheet.abilities.talents.Art, 5);
  assert.equal(result.sheet.quintessence, 8);
  assert.deepEqual(result.sheet.willpower, { permanent: 6, current: 6 });
  assert.deepEqual(d, before);
});

test('rejects invalid affinities, restricted backgrounds, unpaid increases and unsupported costs', () => {
  const { d, extras } = example();
  d.identity.affiliation = 'Verbena';
  d.backgrounds.Requisitions = 1;
  extras.spheres.Mind = 1;
  extras.attribute = 1;
  const { errors } = evaluateCreation(d, extras);
  for (const code of ['affinity','backgrounds.budget','affiliation.union','spheres.Mind','freebies.unknown','freebies.budget']) {
    assert.ok(errors.includes(code), code);
  }
});

test('merits and flaws require descriptions and balanced costs', () => {
  const { d, extras } = example();
  extras.meritPoints = 2;
  extras.flawPoints = 2;
  assert.equal(evaluateCreation(d, extras).valid, false);
  d.merits = 'Merit';
  d.flaws = 'Flaw';
  assert.equal(evaluateCreation(d, extras).valid, true);
  extras.flawPoints = 8;
  assert.equal(evaluateCreation(d, extras).valid, false);
});

test('Attribute freebies start at zero and do not change the 7/5/3 allocation', () => {
  const { d } = example();
  const extras = newPurchases();
  assert.deepEqual(Object.values(extras.attributes).flatMap(Object.values), Array(9).fill(0));
  extras.attributes.physical.Strength = 1;
  extras.attributes.social.Charisma = 1;
  d.flaws = 'Three points';
  extras.flawPoints = 3; // 15 + 3 - 8 (Arete) - 10 (two Attributes)
  const before = structuredClone({ d, extras });
  const result = evaluateCreation(d, extras);
  assert.deepEqual(result.errors, []);
  assert.equal(result.remaining, 0);
  assert.equal(result.sheet.attributes.physical.Strength, 3);
  assert.equal(result.sheet.attributes.social.Charisma, 5);
  assert.deepEqual(evaluateCreation(d, extras), result);
  assert.deepEqual({ d, extras }, before);
  assert.equal(newPurchases().attributes.physical.Strength, 0);
  d.attributes.physical.Strength--;
  assert.ok(evaluateCreation(d, extras).errors.includes('attributes.budget'));
});

test('guided Attribute purchases enforce the final cap, budget, trait names and whole dots', () => {
  const { d, extras } = example();
  extras.attributes.social.Charisma = 1;
  const overspent = evaluateCreation(d, extras);
  assert.equal(overspent.remaining, -5);
  assert.deepEqual(overspent.errors, ['freebies.budget']);
  extras.attributes.social.Charisma = 2;
  assert.ok(evaluateCreation(d, extras).errors.includes('attributes.Charisma'));
  for (const count of [-1, 0.5, '1']) {
    extras.attributes.social.Charisma = count;
    assert.ok(evaluateCreation(d, extras).errors.includes('attributes.Charisma'));
  }
  extras.attributes.social.Charisma = 0;
  extras.attributes.physical.Unknown = 1;
  extras.attributes.bogus = {};
  const errors = evaluateCreation(d, extras).errors;
  assert.ok(errors.includes('attributes.Unknown'));
  assert.ok(errors.includes('attributes.categories'));
});
