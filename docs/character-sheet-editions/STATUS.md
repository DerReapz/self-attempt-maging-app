# Character Sheet Editions — Current Status

## Current checkpoint
- Current task: **1.2 — Repair character creation storage**
- Status: **Complete; canonical creation record and legacy read compatibility added**
- Working branch: `feature/character-sheet-editions-foundation`
- Base branch: `main`
- Next task: **1.3 — Check existing character compatibility**

## Repositories
- Player application: https://github.com/DerReapz/self-attempt-maging-app
- DM application: https://github.com/DerReapz/mage-app-dm-backend

## Verified local storage contract (current implementation)
- Storage key: `mage_chars` in `localStorage`.
- The value is a JSON object keyed by local character ID.
- Normal editor, vault and DM-sync paths expect a character wrapper similar to:
  ```js
  {
    id: "local-character-id",
    createdAt: 0,
    updatedAt: 0,
    sheet: { /* character sheet fields */ }
  }
  ```
- `src/utils/storage.js` owns `loadAll()`, `saveAll()`, ID generation, storage subscriptions and whole-library JSON export.
- `saveAll()` notifies subscribers; the vault and DM sync use this for cloud propagation.

## Findings

### F1 — Guided creation wrote the wrong shape (resolved in Task 1.2)
- Historical behaviour: `Step6.handleCreate()` stored the raw sheet directly in `all[id]`.
- Current behaviour: it uses `createCharacterRecord()` and stores `{ id, createdAt, updatedAt, sheet }`.
- Legacy raw-sheet characters are still recognised by `normalizeCharacterRecord()` when opened, listed or synchronised.

### F2 — Blank creation previously started with a null sheet (resolved in Task 1.2)
- Historical behaviour: `handleNew()` created a wrapper with `sheet: null`.
- Current behaviour: it creates a canonical wrapper containing `mergeSheet(null)` so the default sheet is present from the moment the character is created.

### F3 — JSON export/import formats do not agree (high priority)
- `exportCharsToJson()` in `src/utils/storage.js` serialises the entire `mage_chars` map.
- `CharacterList.jsx` imports a JSON file as if it were one character object, deriving one ID from `data.id` and wrapping the whole parsed object as one record.
- Consequence: importing the app's own whole-library JSON export does not restore the collection correctly.
- The UI accepts `.mage` and `.json`, but this JSON path is not a clearly versioned single-character or collection format.

### F4 — PDF export/import is an app-specific backup format, not general PDF ingestion
- `src/utils/pdfExport.js` creates the app's PDF.
- `src/utils/backup.js` embeds a `MAGE_DATA:` base64 payload in PDF metadata.
- `importFromPDF()` searches raw PDF bytes for that marker and parses the embedded JSON.
- Ordinary third-party PDFs and fillable PDFs are not currently imported; the importer explicitly rejects PDFs without the marker.
- ZIP backup contains one app-generated PDF per character; ZIP import only restores PDFs carrying the marker.

### F5 — Local JSON export preserves wrappers as-is
- `exportCharsToJson()` exports the complete current map, including whatever shape each stored record has.
- It does not normalise or validate records before export.

### F6 — Player cloud vault drops outer character metadata
- Supabase table `player_characters` stores `char_id`, `name`, `sheet`, `client_updated_at`, `deleted_at`.
- `vault.js` now normalises current and legacy records before writing only the character `sheet` into the cloud `sheet` column.
- `rowToLocal()` reconstructs `{ id, sheet, createdAt, updatedAt }`.
- Legacy sheet content is no longer mistaken for an empty `ch.sheet`, but future outer fields such as `editionId`, `schemaVersion`, import provenance or custom metadata would still be lost unless the cloud contract is extended or metadata is embedded in the sheet payload.

### F7 — DM session sync also sends only raw sheet data
- `dmSync.js` now normalises current and legacy character records before upserting the `sheet` JSONB payload.
- DM app reads `characters.sheet` and passes it to `mergeSheet()`.
- Legacy sheet values are now preserved on push, but edition metadata outside `sheet` is still not sent to the DM dashboard.

### F8 — Player and DM sheet defaults are not identical
- Both repositories have `src/data/defaultSheet.js`.
- The top-level key sets currently match.
- The player version contains an extra blank line and has a different layout, but no differing top-level keys were found in the comparison performed.
- They are maintained as separate copies, with the DM file explicitly describing itself as a hand-maintained mirror. This is a drift risk; nested defaults and merge behaviour still require systematic comparison/testing.

### F9 — DM database stores one character per player per session
- `characters` table has `unique(session_id, player_id)`.
- The DM sync upserts on `session_id,player_id`.
- A player therefore has one active character row per session in the current model, regardless of how many local characters they own.

## Key files inspected
### Player app
- `src/utils/storage.js`
- `src/utils/backup.js`
- `src/utils/pdfExport.js`
- `src/utils/autoBackup.js`
- `src/utils/cloudBackup.js`
- `src/lib/vault.js`
- `src/lib/dmSync.js`
- `src/screens/CharacterList.jsx`
- `src/screens/CharacterCreator.jsx`
- `src/screens/CharacterSheet.jsx`
- `src/screens/DMSyncSection.jsx`
- `src/components/CloudVaultModal.jsx`

### DM app
- `supabase/schema.sql`
- `src/data/defaultSheet.js`
- `src/screens/SessionDetailScreen.jsx`
- `src/screens/CharacterSheetView.jsx`

## Not yet verified
- Actual production Supabase schema may have migrations or live changes not represented by the checked-in schema file.
- Existing user localStorage records were not available for inspection.
- Nested schema equivalence and full player/DM renderer compatibility have not been exhaustively tested.
- The precise edition represented by the current wizard/default sheet must be confirmed before naming its edition ID.
- Scanned PDFs and XFA forms are outside the current importer and need separate implementation/design.

## Task 1.2 implementation checkpoint

### Canonical record contract
All newly created characters now use:
```js
{
  id: "local-character-id",
  createdAt: 0,
  updatedAt: 0,
  sheet: { /* character sheet fields */ }
}
```
Creation helpers preserve additional outer metadata so future edition identifiers and schema versions can be added without changing the wrapper contract.

### Changes committed on `feature/character-sheet-editions-foundation`
- `src/utils/storage.js`: added `createCharacterRecord()` and `normalizeCharacterRecord()`.
- `src/screens/CharacterCreator.jsx`: guided creation now stores a wrapped character record.
- `src/screens/CharacterList.jsx`: blank creation now stores a fully initialised default sheet in the wrapper; roster display and PDF ZIP preparation normalise legacy records. Single-character PDF export receives normalised records from the roster.
- `src/screens/CharacterSheet.jsx`: opening a legacy raw-sheet record now wraps it before editing, rather than treating it as an empty sheet.
- `src/screens/DMSyncSection.jsx`: legacy characters remain selectable for session linking.
- `src/lib/vault.js`: vault uploads unwrap legacy sheet content correctly.
- `src/lib/dmSync.js`: DM uploads unwrap legacy sheet content correctly.
- `package.json` and `src/utils/storage.test.js`: added the Node built-in test runner and five record-helper tests.

### Tests and verification
- Five storage-helper unit tests passed in an isolated Node test run against the updated storage helper implementation.
- The complete repository `npm test` and Vite production build were not run in this environment because a working repository checkout/dependency install was unavailable.
- JSX and cross-application runtime behaviour still require a full CI/build and device/browser pass.

### Compatibility behaviour
- Legacy records stored as raw sheet objects are read as canonical wrappers without mutating the original object.
- They are persisted in canonical form when next saved through the character editor.
- Existing wrapper records retain their sheet and additional metadata.
- No destructive bulk migration of localStorage or Supabase data was performed.
- The JSON interchange mismatch and general third-party PDF import remain Task 1.3 / Phase 4 scope, not Task 1.2.

## No production migration performed
No production database schema, Supabase rows, or user localStorage was changed. Code updates are isolated to the feature branch.
