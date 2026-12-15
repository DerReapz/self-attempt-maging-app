# Character Sheet Editions — Current Status

## Current checkpoint
- Current task: **1.1 — Audit character storage**
- Status: **Audit complete; no application code changed**
- Working branch: `feature/character-sheet-editions-foundation`
- Base branch: `main`
- Next task: **1.2 — Repair character creation storage**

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

### F1 — Guided creation writes the wrong shape (high priority)
- `src/screens/CharacterCreator.jsx`, `Step6.handleCreate()` calls `wizardToSheet(wiz)` and assigns the returned raw sheet directly to `all[id]`.
- It does not wrap the sheet as `{ id, createdAt, updatedAt, sheet }`.
- The normal sheet editor, player vault and DM sync expect `ch.sheet`.
- Consequence: wizard-created records can be treated as empty/default sheets by downstream code and their actual fields may not be included in cloud pushes.

### F2 — Blank creation uses a wrapper but starts with null sheet
- `src/screens/CharacterList.jsx`, `handleNew()` creates `{ id, createdAt, updatedAt, sheet: null }`.
- The editor can apparently initialise this path separately, but the canonical persisted shape should be verified and made consistent in Task 1.2.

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
- `vault.js` writes only `ch.sheet` into the cloud `sheet` column.
- `rowToLocal()` reconstructs `{ id, sheet, createdAt, updatedAt }`.
- Any future outer fields such as `editionId`, `schemaVersion`, import provenance or custom metadata would be lost unless the cloud contract is extended or metadata is embedded in the sheet payload.

### F7 — DM session sync also sends only raw sheet data
- `dmSync.js` upserts `{ session_id, player_id, name, sheet: ch.sheet || {} }`.
- DM app reads the `characters.sheet` JSONB column and passes it to `mergeSheet()`.
- Edition metadata outside `sheet` is not currently sent to the DM dashboard.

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

## No changes made
No application source, database schema, migrations, or production data were changed during Task 1.1.
