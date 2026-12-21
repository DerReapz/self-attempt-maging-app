import test from 'node:test';
import assert from 'node:assert/strict';
import { canEditLegacy } from './canEditLegacy.js';
test('the legacy roster keeps foreign editions and numeric Arete read-only', () => {
  const sheet = { arete: [true] };
  assert.ok(canEditLegacy({ sheet }));
  assert.ok(!canEditLegacy({ sheet: { arete: 2 } }));
  assert.ok(!canEditLegacy({ sheet, editionId: 'mage-ascension-m20' }));
  assert.ok(!canEditLegacy({ sheet, schemaVersion: 10 }));
});
