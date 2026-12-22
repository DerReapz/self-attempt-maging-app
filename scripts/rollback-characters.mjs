// Characters that use fields a new sheet does not start with. Add one here when
// a version begins to save a new optional field. See check-rollback.mjs.
import { ID, blank, talismanRows } from '../src/editions/mage-ascension-2e/schema.js';

const talismans = blank();
talismans.inventoryTalismans = talismanRows(talismans);
talismans.inventoryTalismans[0] = { ...talismans.inventoryTalismans[0], Name: 'Staff of Light', Level: '3' };

export default [
  { id: 'talismans', createdAt: 1, updatedAt: 2, editionId: ID, schemaVersion: 1, sheet: talismans },
];
