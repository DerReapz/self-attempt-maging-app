// Characters that use fields a new sheet does not start with. Add one here when
// a version begins to save a new optional field. See check-rollback.mjs.
import { ID, blank, talismanRows } from '../src/editions/mage-ascension-2e/schema.js';

const talismans = blank();
talismans.inventoryTalismans = talismanRows(talismans);
talismans.inventoryTalismans[0] = { ...talismans.inventoryTalismans[0], Name: 'Staff of Light', Level: '3' };

// As the database writes it when a talisman reward is accepted.
const rewarded = blank();
rewarded.inventoryTalismans = [{ Name: 'Ashwood wand', Level: '3', Arete: '2', Quintessence: '15', Appearance: 'Ash' }];
rewarded.inventoryRevision = '6e0f0d0c-6d0c-4a6e-9a51-0a8f1a3a7a11';

export default [
  { id: 'rewarded', createdAt: 1, updatedAt: 2, editionId: ID, schemaVersion: 1, sheet: rewarded },
  { id: 'talismans', createdAt: 1, updatedAt: 2, editionId: ID, schemaVersion: 1, sheet: talismans },
];
