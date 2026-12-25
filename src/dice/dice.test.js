import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_DICE, clampDice, d10, rollDice, tally } from './dice.js';

test('every face of a D10 is equally likely', () => {
  const faces = Array(11).fill(0);
  for (let byte = 0; byte < 250; byte++) faces[d10(() => byte)]++;
  assert.deepEqual(faces, [0, ...Array(10).fill(25)]);
  // Bytes that would favour the low faces are rolled again.
  const bytes = [255, 250, 9];
  assert.equal(d10(() => bytes.shift()), 10);
});

test('rolls the number of dice asked for, highest first', () => {
  const faces = [3, 10, 1, 7];
  assert.deepEqual(rollDice(4, () => faces.shift()), [10, 7, 3, 1]);
  assert.deepEqual(rollDice(0), []);
  assert.equal(rollDice(999).length, MAX_DICE);
  assert.ok(rollDice(MAX_DICE).every((v) => Number.isInteger(v) && v >= 1 && v <= 10));
});

test('the number of dice stays between none and the maximum', () => {
  assert.deepEqual([-1, 0, 5, MAX_DICE + 1].map(clampDice), [0, 0, 5, MAX_DICE]);
});

test('counts the tens and the ones', () => {
  assert.equal(tally([10, 10, 5, 1]), '2 tens · 1 one');
  assert.equal(tally([5]), '0 tens · 0 ones');
});
