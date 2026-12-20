import test from 'node:test';
import assert from 'node:assert/strict';
import { casting, damageChart, rotes, combinations, rituals, ritualRules, castingRules } from './secondEditionSpells.js';
import { spheres } from '../editions/mage-ascension-2e/schema.js';

const single = Object.values(rotes).flat();
const examples = [...single, ...combinations, ...rituals];
const find = name => examples.find(item => item.name === name);

test('all original groups, examples and rule cards have printed page references', () => {
  assert.deepEqual(Object.keys(rotes), spheres);
  assert.deepEqual([single.length, combinations.length, rituals.length], [55, 10, 6]);
  assert.equal(new Set(examples.map(item => item.name)).size, 71);
  for (const item of [...examples, ...ritualRules, ...castingRules]) {
    assert.match(item.pages, /^\d{3}(?:[–, ]+\d{3})*$/);
    assert.ok(item.req && item.effect && item.name);
  }
});

test('ordinary casting, chart pp. 163, 167 and 169', () => {
  const penalties = [[1,2,4],[2,3,6],[3,4,8],[4,5,10],[5,6,12]];
  for (let rank = 1; rank <= 5; rank++) {
    const rows = casting(rank);
    assert.deepEqual(rows.map(r => r.difficulty), [rank+3,rank+4,rank+5]);
    for (let mod = -3; mod <= 3; mod++) {
      const adjusted = casting(rank, mod);
      assert.deepEqual(adjusted.map(r => r.botch), penalties[rank-1]);
      assert.deepEqual(adjusted.map(r => r.success), [0,1,1]);
      adjusted.forEach((r,i) => assert.equal(r.difficulty, Math.min(10, Math.max(3, rows[i].difficulty + mod))));
    }
  }
  assert.deepEqual(casting(3, 6), casting(3, 3));
  assert.deepEqual(casting(3, -6), casting(3, -3));
  for (const rank of [0, 6, 2.5, NaN]) assert.throws(() => casting(rank), RangeError);
});

test('damage and benefit bands follow p. 171', () => {
  assert.deepEqual(damageChart.map(r => r[1]), ['0','2','6','8','10','3 × successes']);
  assert.deepEqual(damageChart.map(r => r[2]), ['One turn','One scene','One day','One story','Six months','Storyteller decides']);
});

test('corrected ranks and conjunctions', () => {
  for (const [name, required] of Object.entries({
    'Teleport Object':'Correspondence 2 + Matter 2', Fireball:'Forces 3 + Prime 2',
    'Transform Life':'Life 5', Shaping:'Matter 3', Mindlink:'Mind 3', 'Spirit Weapon':'Prime 2',
    'Step Sideways':'Spirit 3', 'Bind Spirit':'Spirit 4', 'Open Portal':'Spirit 4', 'Future Sight':'Time 2',
    'Binding an Entity':'Spirit 4', 'Great Healing':'Life 3',
  })) assert.equal(find(name).req, required, name);
  assert.match(find('Dispel Magic').effect, /difficulty 8/);
  assert.match(find('Consecration of a Talisman').effect, /permanent Willpower/);
  assert.match(find('Calling Down the Storm').effect, /Forces 5/);
});

test('extended rolls track potential backlash separately from ordinary Paradox', () => {
  const text = ritualRules.map(r => r.effect).join(' ');
  assert.match(text, /Each extra roll adds one point to a potential backlash/);
  assert.match(text, /lose one prior success/);
  assert.match(text, /second botch destroys/);
  assert.match(text, /Willpower at difficulty 8/);
});
