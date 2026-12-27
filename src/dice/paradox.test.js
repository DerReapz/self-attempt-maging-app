import test from 'node:test';
import assert from 'node:assert/strict';
import { createEditionDefaultSheet, listEditions } from '../editions/registry.js';
import { paradoxOf } from './paradox.js';

test('reads the Paradox of every edition', () => {
  const start = Object.fromEntries(listEditions().map(({ id }) => [id, paradoxOf(createEditionDefaultSheet(id))]));
  assert.deepEqual(new Set(Object.values(start)), new Set([0]));
  assert.equal(paradoxOf({ paradox: 4 }), 4);
  assert.equal(paradoxOf({ paradox: [1, 2, 1, 0, 0] }), 3);
  assert.equal(paradoxOf({ paradox: 25 }), 20);
  assert.equal(paradoxOf(undefined), 0);
});
