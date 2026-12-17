import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultM20 } from './schema.js';
import { experienceQuotes } from './experience.js';

const costs = sheet => Object.fromEntries(experienceQuotes(sheet).map(q => [q.name, q.cost]));

test('M20 XP quotes use the current rating for one increase and never spend XP', () => {
  const sheet = defaultM20();
  sheet.arete = 3;
  sheet.affinity = 'Life';
  sheet.spheres.Life = sheet.spheres.Mind = 2;
  sheet.spheres.Time = 3;
  sheet.attributes.mental.Wits = 3;
  sheet.abilities.skills.Drive = 1;
  sheet.willpower.current = 1;
  const before = structuredClone(sheet);
  const q = costs(sheet);
  assert.equal(q.Arete, 24);
  assert.equal(q.Willpower, 5);
  assert.equal(q.Wits, 12);
  assert.equal(q.Life, 14);
  assert.equal(q.Mind, 16);
  assert.equal(q.Time, undefined);
  assert.equal(q.Prime, 10);
  assert.equal(q.Art, 3);
  assert.equal(q.Drive, 2);
  assert.deepEqual(sheet, before);
});

test('M20 quotes omit unresolved affinity, capped traits and unapproved Background types', () => {
  const sheet = defaultM20();
  sheet.arete = sheet.willpower.permanent = 10;
  sheet.spheres.Mind = 1;
  sheet.attributes.physical.Strength = 5;
  Object.assign(sheet.backgrounds, { Allies: 2, Avatar: 2, Enhancement: 2, Sanctum: 3 });
  const q = costs(sheet);
  for (const name of ['Arete', 'Willpower', 'Strength', 'Mind', 'Avatar', 'Backup']) {
    assert.equal(q[name], undefined);
  }
  assert.equal(q.Allies, 6);
  assert.equal(q.Enhancement, 12);
  assert.equal(q.Sanctum, 18);
  sheet.affinity = 'Life';
  sheet.spheres.Mind = 5;
  assert.equal(costs(sheet).Mind, undefined);
});

test('p. 253: Ability XP uses three for a first dot and twice the current rating thereafter', () => {
  const sheet = defaultM20();
  for (const [rank, expected] of [[0, 3], [1, 2], [2, 4], [4, 8], [5, undefined], [6, undefined]]) {
    sheet.abilities.talents.Art = sheet.abilities.skills.Drive = sheet.abilities.knowledges.Law = rank;
    const q = costs(sheet);
    for (const name of ['Art', 'Drive', 'Law']) assert.equal(q[name], expected, name + ' at ' + rank);
  }
});
