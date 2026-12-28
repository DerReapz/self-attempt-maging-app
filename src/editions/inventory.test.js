import test from 'node:test';
import assert from 'node:assert/strict';
import { moveItem } from './inventory.js';
import { talismanBag } from './talismanBag.js';
import { mergeSheet } from './mage-ascension-unconfirmed/defaultSheet.js';
import { buildPlayerVaultRow, mapPlayerVaultRowToLocal } from '../lib/characterSyncPayloads.js';

test('only the selected duplicate moves, retaining text, empty slots and notes', () => {
  const sheet = { gearCarried: ['Key', 'Key'], equipmentOwned: ['Book', '', 'Coin'], page3Notes: { style: 'Ink' } };
  const moved = moveItem(sheet, 'gearCarried', 1);
  assert.deepEqual(moved.gearCarried, ['Key', '']);
  assert.deepEqual(moved.equipmentOwned, ['Book', 'Key', 'Coin']);
  assert.deepEqual(moveItem(moved, 'equipmentOwned', 1), sheet);
  assert.deepEqual(sheet.gearCarried, ['Key', 'Key']);
  assert.deepEqual(sheet.equipmentOwned, ['Book', '', 'Coin']);
});

test('full inventory grows without truncation through vault and legacy merge', () => {
  const sheet = mergeSheet({ gearCarried: Array(8).fill('Torch'), equipmentOwned: ['  Silver ring  '], page3Notes: { mentor: 'A' } });
  const moved = moveItem(sheet, 'equipmentOwned', 0);
  const row = buildPlayerVaultRow('player', 'one', { sheet: moved });
  const restored = mergeSheet(mapPlayerVaultRowToLocal(row).sheet);
  assert.deepEqual(restored.gearCarried, [...sheet.gearCarried, '  Silver ring  ']);
  assert.deepEqual(restored.equipmentOwned, ['']);
  assert.deepEqual(restored.page3Notes, sheet.page3Notes);
});

test('blank, missing or stale rows do not trigger another move', () => {
  const sheet = { gearCarried: [' ', 'Key'], equipmentOwned: [''] };
  const moved = moveItem(sheet, 'gearCarried', 1);
  for (const i of [0, 1, 2, -1]) assert.equal(moveItem(moved, 'gearCarried', i), moved);
  assert.equal(moveItem(moved, 'notes', 0), moved);
});

import { readStack } from './inventory.js';
test('legacy numbers remain part of names and explicit stacks have bounded quantities', () => {
  assert.deepEqual(readStack('5 torches'), { quantity: 1, name: '5 torches' });
  assert.deepEqual(readStack('12 × Silver coin'), { quantity: 12, name: 'Silver coin' });
  assert.equal(readStack('9999999 × Book').quantity, 1);
});

test('a talisman is named after the place its sheet keeps it', () => {
  const roster = { a: { editionId: 'mummy-the-resurrection' }, b: { editionId: 'mage-ascension-2e' }, c: { editionId: 'werewolf-the-apocalypse-2e' }, d: { editionId: 'changeling-the-dreaming-2e' } };
  assert.deepEqual(['a', 'b', 'c', 'd', 'gone'].map(id => talismanBag(id, roster)), ['Equipment (Owned)', 'Talismans', 'Equipment (Owned)', 'Equipment (Owned)', 'Talismans']);
});
