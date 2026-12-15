import test from 'node:test';
import assert from 'node:assert/strict';
import {
  UNCONFIRMED_EDITION_ID,
  isValidEditionId,
  resolveEditionId,
} from './editionMetadata.js';

test('unconfirmed legacy edition is a stable reserved identifier', () => {
  assert.equal(UNCONFIRMED_EDITION_ID, 'mage-ascension-unconfirmed');
  assert.equal(isValidEditionId(UNCONFIRMED_EDITION_ID), true);
});

test('edition IDs accept lowercase kebab-case slugs only', () => {
  assert.equal(isValidEditionId('mage-ascension-20th-anniversary'), true);
  assert.equal(isValidEditionId('mage-ascension-second-edition'), true);
  assert.equal(isValidEditionId('Mage 2nd Edition'), false);
  assert.equal(isValidEditionId('mage_ascension'), false);
  assert.equal(isValidEditionId(''), false);
  assert.equal(isValidEditionId(null), false);
});

test('explicit valid IDs are preserved, including IDs unknown to this client', () => {
  assert.equal(
    resolveEditionId('mage-ascension-20th-anniversary'),
    'mage-ascension-20th-anniversary',
  );
  assert.equal(
    resolveEditionId('mage-ascension-future-release'),
    'mage-ascension-future-release',
  );
});

test('missing or invalid IDs use the unconfirmed fallback, never an inferred edition', () => {
  for (const value of [undefined, null, '', 'Mage 2e', 'unknown edition']) {
    assert.equal(resolveEditionId(value), UNCONFIRMED_EDITION_ID);
  }
});
