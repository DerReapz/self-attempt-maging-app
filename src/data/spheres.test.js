import test from 'node:test';
import assert from 'node:assert/strict';
import { SPHERE_DATA } from './spheres.js';
import { spheres, traditions } from '../editions/mage-ascension-2e/schema.js';

test('2E reference covers every sheet Sphere in order and identifies its specialty', () => {
  assert.deepEqual(SPHERE_DATA.map(s => s.name), spheres);
  assert.equal(new Set(SPHERE_DATA.map(s => s.id)).size, 9);
  for (const s of SPHERE_DATA) assert.equal(traditions[s.traditions], s.name);
});

// Printed WW4300 pages. Pin rank boundaries independently of the UI.
const ranks = {
  Correspondence: ['188 188 188 188 189', /nearby/, /reach/, /alone/, /gateway/, /overlap/],
  Entropy: ['192 192 192–193 193 193', /flaws/, /chance/, /wear/, /living/, /ideas/],
  Forces: ['196 196 196–197 197 197', /Detect/, /Direct minor/, /Convert minor/, /Direct major/, /Convert major/],
  Life: ['200 200 200 201 201', /Read/, /heal yourself/, /heal others/, /change your form/, /create complex/],
  Matter: ['204 204 204–205 205 205', /Examine/, /simple/, /state/, /complex/, /properties/],
  Mind: ['208 208 208 209 209', /emotions/, /surface/, /dreams/, /project briefly/, /forge minds/],
  Prime: ['212 212 212–213 213 213', /Sense/, /fuel/, /Channel/, /inert/, /life/],
  Spirit: ['216 216 216–217 217 217', /See/, /adjust/, /sideways/, /bind/, /Horizon/],
  Time: ['220 221 221 221–222 222', /Measure/, /possible future/, /slow/, /Freeze/, /forward/],
};
for (const s of SPHERE_DATA) {
  test(s.name + ' ranks agree with the audit and overview', () => {
    const [pages, ...checks] = ranks[s.name];
    assert.deepEqual(s.levels.map(l => l.pages), pages.split(' '));
    assert.deepEqual(s.overview, s.levels.map(l => l.title));
    s.levels.forEach((level, i) => {
      assert.equal(level.dots, '●'.repeat(i + 1));
      assert.equal(level.name, 'Rank ' + (i + 1));
      assert.match(level.title, checks[i]);
      assert.ok(level.body && level.examples.length >= 2 && level.examples.every(Boolean));
    });
  });
}
test('conjunctions and uncertain rulings remain visible', () => {
  const body = (name, rank) => SPHERE_DATA.find(s => s.name === name).levels[rank-1].body;
  assert.match(body('Correspondence', 2), /Matter 2 or Life 2/);
  assert.match(body('Forces', 3), /Prime 2/);
  assert.match(body('Life', 3), /187.*Life 2/);
  assert.match(body('Time', 2), /Correspondence 2/);
  assert.match(body('Time', 5), /past remains theoretical/);
});
