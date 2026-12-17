import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startM20Allocation, allocationErrors, freebieBalance, initialResources,
} from './creation.js';
import { listEditions } from '../registry.js';

function example() {
  const d = startM20Allocation();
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
  return d;
}

test('distinct M20 starting traits are isolated and the M20 profile is selectable', () => {
  const d = startM20Allocation();
  assert.equal(d.attributes.social.Appearance, 1);
  assert.equal(d.attributes.mental.Perception, 1);
  assert.equal(d.attributes.social.Composure, undefined);
  assert.equal(d.attributes.mental.Resolve, undefined);
  assert.equal(Object.keys(d.spheres).length, 9);
  assert.deepEqual(Object.values(d.abilities).map(row => Object.keys(row).length), [11,11,11]);
  d.attributes.social.Appearance = 5;
  assert.equal(startM20Allocation().attributes.social.Appearance, 1);
  assert.equal(listEditions().some(row => row.id === 'mage-ascension-m20'), true);
});

test('budgets are independent, include free starting dots and reject unsupported traits', () => {
  const d = example();
  assert.deepEqual(allocationErrors(d, ['Mind']), []);
  d.attributes.physical.Strength++;
  d.abilities.skills.Research = 4;
  assert.deepEqual(allocationErrors(d, ['Mind']), ['attributes.budget', 'abilities.skills']);
  d.abilities.skills.Research = 2;
  d.abilities.skills.Extra = 1;
  assert.ok(allocationErrors(d, ['Mind']).includes('abilities.skills'));
});

test('affinity, Sphere budget, Arete limits and focus completeness are checked separately', () => {
  const d = example();
  assert.deepEqual(allocationErrors(d, ['Life']), ['affinity']);
  d.affinity = 'Forces';
  assert.deepEqual(allocationErrors(d, ['Forces']), ['affinity']);
  d.affinity = 'Mind';
  d.arete = 2;
  assert.deepEqual(allocationErrors(d, ['Mind']), ['spheres.ratings']);
  d.arete = 4;
  assert.ok(allocationErrors(d, ['Mind']).includes('arete'));
  d.arete = 3;
  d.spheres.Life--;
  d.focus.instruments[6] = ' A ';
  assert.deepEqual(allocationErrors(d, ['Mind']), ['focus.instruments', 'spheres.budget']);
});

test('starting resources depend on Avatar and the p. 261 example spends exactly 15 points', () => {
  assert.deepEqual(initialResources(4), { willpower: 5, quintessence: 4, paradox: 0 });
  assert.equal(freebieBalance({ arete: 1, ability: 5, ordinaryBackground: 1 }), 0);
  assert.equal(freebieBalance({ sphere: 2, willpower: 2 }), -1);
  assert.equal(freebieBalance({ quintessenceBundleOfFour: 1 }, 7), 21);
  assert.throws(() => freebieBalance({}, 8));
  assert.equal(freebieBalance({ attribute: 1 }), 10);
  assert.equal(freebieBalance({ attribute: 2 }), 5);
  assert.throws(() => freebieBalance({ attribute: 0.5 }));
  assert.throws(() => freebieBalance({ ability: -1 }));
});
