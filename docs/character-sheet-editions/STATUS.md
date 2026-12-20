# Character Sheet Editions — Current Status

## Current checkpoint · 20 December 2026

**7.8 · DM rewards** Open a chronicle and choose Rewards. Select one or more linked Second Edition v1 characters or use Select all. Enter XP per character and a reason, or an item name, quantity per character and optional description. XP goes directly into the cloud XP history. Never add the same award manually. Item offers wait for each player to accept, decline or defer. Accepted items occupy an Equipment (Owned) row. Descriptions stay in the notification and DM history. See the [validation log](TEST-LOG.md). Migration 017 is active only on staging and requires 016.

**7.7.A–E passed locally with updated clients. 7.7.F passed hosted database checks and synthetic role tests. Unmodified legacy builds still crash on newer editions. Shared deployment remains on hold.** See the [findings and follow-up](PHASE-7.7-RESULTS.md) and [release validation plan](RELEASE-VALIDATION.md). Staging migration 015 blocks direct vault writes. Migration 016 requires revision-aware updates to tagged shared characters. Keep the shared database unchanged until compatible builds are ready and tested in staging.

**7.6 complete on gpt-fork.** [Convert a legacy or M20 character to a separate 2E copy](SECOND-EDITION-CONVERSION.md) from Character edition. [Oracle and Cassandra](SECOND-EDITION-ADVISORS.md) use shared WW4300 guidance and optional character details. Open Combat on a Second Edition sheet to track turns, wounds and recovery. See the [combat audit](SECOND-EDITION-COMBAT.md) for rules and table decisions. The [creation and advancement guide](SECOND-EDITION-ADVANCEMENT.md) covers Do, Talismans, Prime storage, XP awards, single-dot purchases and study discounts. The [casting audit](SECOND-EDITION-CASTING.md) covers 55 rotes, ten combination examples and six rituals. The shared Spells screen includes a single-roll difficulty and Paradox calculator, a damage and duration chart, and extended casting guidance. The [Sphere audit](SECOND-EDITION-SPHERES.md) compares all 45 ranks with the supplied WW4300 scan. The shared Spheres tab now shows the campaign’s Second Edition reference with printed page numbers. The [core rules audit](SECOND-EDITION-RULES.md) remains the baseline for the other mechanics.

| Area | Verified progress | Remaining work |
| --- | --- | --- |
| 7.3 comparison | The reference audit documents differences from the previous app. | Complete the broader legacy, 2E and M20 comparison. |
| 7.4 profile | Player a886273 added mage-ascension-2e v1, guided and blank creation, four sheet pages, backup and import. DM 2a7e003 added a read-only view. | The supplied interactive sheet has 703 mapped controls. Its two illustration buttons need manual handling. |
| 7.5 rules | The dedicated 2E creator applies Do and Talisman limits. Prime gates extra storage. The XP panel records awards and purchases. Sphere, spell and casting references use WW4300. | Combat tracks individual characters. Oracle and Cassandra suggestions require Storyteller review. Live provider quality remains unverified. Casting is a reference aid. Study, training and Storyteller permissions require table confirmation. |
| 7.6 conversion | Legacy and M20 v1 sheets can create reviewed 2E v1 copies. Legacy → M20 remains available. 2E is first for new characters. | Reverse routes stay disabled. Verify converted copies in staging before release. |
| 7.7 validation | Local regression, browser and database checks are recorded in the [test log](TEST-LOG.md). Production checks confirmed the 012 columns, inventory objects and 014 support in both relevant functions. | Test offers with two signed-in players, staging sync, old and new clients, offline recovery and Android. No release sign-off. |

## Next development target

**7.7.F · Hosted staging and installed device checks.** Use mage-staging with verified client builds. Database checks passed. Test two players and a DM, email delivery, recovery, session changes, concurrent inventory acceptance, network interruptions, Realtime, rollback and native Android file recovery. The original main builds remain unsuitable for a shared mixed-edition environment. No production rollout approved.

## Historical implementation notes

The earlier checkpoints below record the state when written. For current scope and outstanding checks use the table above.

## Repositories
- Player application: https://github.com/DerReapz/self-attempt-maging-app
- DM application: https://github.com/DerReapz/mage-app-dm-backend

## Verified local storage contract (current implementation)
- Account rosters use `mage_chars:user:<uid>` in localStorage. Signed-out device data remains in `mage_chars`. Session links follow the same separation.
- The value is a JSON object keyed by local character ID.
- Normal editor, vault and DM-sync paths expect a character wrapper similar to:
  ```js
  {
    id: "local-character-id",
    createdAt: 0,
    updatedAt: 0,
    editionId: "mage-ascension-unconfirmed",
    schemaVersion: 1,
    sheet: { /* edition-specific character sheet fields */ }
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

### F3 — JSON export/import formats did not agree (resolved in Task 1.3)
- New exports use a versioned `mage-character-backup` JSON envelope with a `characters` map.
- Whole-library export writes all valid local records; the per-character JSON action writes a one-entry backup using the same format.
- Import recognises the new envelope, the former unversioned whole-library map, and direct single-character wrapper/raw-sheet JSON.
- Legacy raw-sheet records are normalised into the canonical wrapper for export and restore. Historical wrapper records with `sheet: null` are preserved as empty sheets for default-sheet initialisation.
- Unsupported backup format/version and malformed character data produce explicit errors.

### F4 — PDF export/import is an app-specific backup format, not general PDF ingestion (partially resolved in Task 1.3)
- App-generated PDFs carry a `MAGE_DATA:` base64 payload in PDF metadata, and the importer restores that payload.
- Browser/PWA PDF export from both the roster and open character editor now uses the same metadata-bearing PDF generator as Android. The previous browser print-dialog route could not reliably preserve restore metadata; PDFs created through that older route still lack the restore payload and must be re-exported from the local character record.
- PDF and ZIP export paths normalise legacy raw-sheet records before rendering, including scheduled cloud PDF backups.
- ZIP restore recovers supported app-generated PDFs and reports skipped PDFs.
- Ordinary third-party PDFs, AcroForms, XFA forms and scanned PDFs are still outside the importer. Unsupported PDFs are rejected clearly; general PDF ingestion remains Phase 4.

### F5 — JSON export previously passed through raw storage values (resolved in Task 1.3)
- JSON export now normalises records and excludes invalid records before writing the versioned backup payload.
- PDF ZIP export and scheduled PDF backup also normalise legacy raw-sheet records before rendering.

### F6 — Player cloud vault stores sheet JSON, not the complete outer record (partially resolved in Task 1.4)
- The checked-in `005_player_vault.sql` migration defines `player_characters` with `char_id`, `name`, `sheet`, `created_at`, `client_updated_at`, and `deleted_at`; the primary key is `(player_id, char_id)`.
- The vault mapper now writes the full ruleset sheet unchanged, keeps the local character ID as `char_id`, and writes the character's local `createdAt` into the existing `created_at` column. `client_updated_at` carries the local update timestamp.
- Pull, realtime merge and single-character restore map those timestamps back to the wrapper. If a record already exists locally, its outer metadata is retained while the remote sheet is applied.
- Existing cloud rows created before this change may contain a database insertion timestamp rather than the original local `createdAt`; for those rows the mapper uses the best available timestamp.
- The current vault schema still has no JSON metadata column for `editionId`, `schemaVersion`, provenance or other future wrapper metadata. Those fields cannot be recovered on a fresh device until the Phase 6 sync/schema work extends the contract.

### F7 — DM session sync sends the raw sheet payload (current contract retained)
- `dmSync.js` now uses a shared mapper to unwrap canonical records and legacy raw sheets before upserting `characters.sheet`.
- The DM app reads `characters.sheet` and passes it to `mergeSheet()`; the current sheet renderer therefore receives the expected raw sheet shape, not a nested `sheet.sheet` wrapper.
- Nested and custom sheet fields are retained in the JSONB payload. The DM table has no edition metadata or source local-character ID column, so outer metadata is not transferred yet. This remains Phase 6 integration work.

### F8 — Player and DM sheet defaults are not identical
- Both repositories have `src/data/defaultSheet.js`.
- The top-level key sets currently match.
- The player version contains an extra blank line and has a different layout, but no differing top-level keys were found in the comparison performed.
- They are maintained as separate copies, with the DM file explicitly describing itself as a hand-maintained mirror. This is a drift risk; nested defaults and merge behaviour still require systematic comparison/testing.

### F9 — One DM-shared character per player per session is the current intended model
- The DM `characters` table has `unique(session_id, player_id)`, and the player app stores one selected local-character ID per session in `mage_session_links`.
- A player may own any number of characters in the private vault and may participate in multiple sessions, but selects one local character to share with each session. The same local character can be selected in more than one session.
- `pushOne()` upserts on `session_id,player_id`; changing the selected character replaces that player's shared row for the same session. The current UI and database constraints agree, so Task 1.4 retained this behaviour rather than redesigning the data model.

### F10 — Leaving a session left a stale DM-visible character row (resolved in Task 1.4)
- The player UI said leaving would remove the character from the DM view, but `leaveSession()` previously deleted only the `session_members` row. The DM-visible `characters` row was not linked to membership by a cascading foreign key and could remain.
- `leaveSession()` now deletes the player's shared `characters` row for that session first, then deletes membership and clears the local session link. The local character and private player-vault copy are unaffected.
- The checked-in `characters_player_rw` RLS policy permits a player to delete their own row. Live RLS behaviour still needs a Supabase integration test.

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
- The precise published edition represented by the current wizard/default sheet remains unconfirmed. The reserved fallback `mage-ascension-unconfirmed` records that uncertainty and is not a published-edition assertion.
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
- At the Task 1.2 checkpoint, JSON interchange and general third-party PDF import remained outstanding. JSON interchange was resolved in Task 1.3; general third-party PDF ingestion remains Phase 4 scope.

## No production migration performed
No production database schema, Supabase rows, or user localStorage was changed. Code updates are isolated to the feature branch.

## Task 1.3 implementation checkpoint

### Changes committed on `feature/character-sheet-editions-foundation`
- `src/utils/storage.js`: added `createCharacterBackup()` and `parseCharacterBackup()`; introduced the versioned JSON format and compatibility with older whole-library maps and direct single-character JSON records. `exportCharsToJson()` now accepts a supplied collection and filename, enabling both whole-library and single-character JSON backups.
- `src/screens/CharacterList.jsx`: JSON import now restores every record in a backup; added a per-character JSON export action; whole-library export uses the same versioned format. PDF and ZIP restores normalise imported records before saving.
- `src/utils/pdfExport.js`: browser/PWA PDF downloads now use the metadata-bearing jsPDF renderer so app-generated PDFs retain their restore payload. Public PDF generation helpers normalise legacy records.
- `src/utils/backup.js`: PDF ZIP export normalises legacy records; exposed the byte extractor for focused round-trip tests.
- `src/utils/autoBackup.js`: scheduled cloud PDF backups now normalise legacy records before rendering.
- Added JSON compatibility tests in `src/utils/storage.test.js` and PDF/ZIP round-trip tests in `src/utils/backup.test.js`.

### Compatibility behaviour
- New JSON exports use `{ format: "mage-character-backup", version: 1, exportedAt, characters }`.
- One-character and whole-library backups use the same envelope; they differ only in the number of records in `characters`.
- The importer still accepts old unversioned library maps and direct single-character wrapper or raw-sheet JSON.
- Restore preserves character IDs. If an imported ID already exists locally, that record is replaced, matching the previous restore semantics.
- App-generated PDFs are intended to round-trip on browser and Android. ZIPs restore app-generated PDF entries and skip/report unsupported entries.
- Third-party PDFs are still not general-importable; this is deliberately left for Phase 4.

### Tests and verification
- Twelve storage/JSON tests passed in an isolated Node test run against the branch's storage-helper implementation.
- Four PDF/ZIP regression tests were added, covering PDF round-trip, legacy-sheet PDF export, ZIP restore with unsupported-file reporting, and explicit rejection of third-party PDFs. They were not executed here because `jspdf`, `fflate` and the Vite/project dependencies are not installed in the available runtime.
- Full repository `npm test`, Vite build, browser/Android testing and a live export/restore exercise remain pending.
- GitHub Actions reported no push-triggered workflow run for this commit; the repository workflow available in prior inspection is manually dispatched.


## Task 1.4 implementation checkpoint

### Changes committed on `feature/character-sheet-editions-foundation`
- Added `src/lib/characterSyncPayloads.js` to isolate and validate the player-vault and DM-session row mappings.
- Updated `src/lib/vault.js` to use those mappers for push, pull, realtime merge and individual restore. Invalid legacy raw objects are not uploaded; wrapped edition-specific sheet objects are accepted without hard-coding the future edition schema.
- Player-vault upserts now write the local creation time into the existing `player_characters.created_at` column and select that column on pull/restore. This avoids a new migration for that timestamp.
- Existing local outer metadata is preserved when a newer cloud sheet is merged onto the same device. Fresh-device restoration still cannot reconstruct outer fields not represented in the database.
- Updated `src/lib/dmSync.js` to build the raw `characters.sheet` payload through the shared mapper.
- Fixed `leaveSession()` so it deletes the player's DM-visible character row before removing session membership and clearing the session link. The private local character and vault backup remain.
- Added `src/lib/characterSyncPayloads.test.js` with eight mapping tests.

### Confirmed data-contract boundaries
- Private player vault: one row per `(player_id, char_id)`; stores the complete sheet JSON, its name, creation timestamp, update timestamp and deletion state. It remains private to the owning player under the checked-in RLS policy.
- DM session share: one row per `(session_id, player_id)`; stores the raw sheet JSON and display name. The DM reads that raw sheet and passes it to its existing merge/renderer.
- The app and database both implement one selected shared character per player per session. This is the current intended workflow; no schema redesign was made.
- Neither cloud table currently persists the full outer metadata object. `editionId`, `schemaVersion`, import provenance and other wrapper fields must be included in the Phase 6 schema/sync work before edition metadata can be relied on across new-device restores or in the DM dashboard.

### Tests and verification
- Sync-payload tests: **8 passed, 0 failed** in an isolated Node test run using the mapper and test code copied from the feature branch.
- The tests cover full nested sheet preservation, stable local IDs, same-device outer-metadata retention, persisted creation/update timestamps, fallback for old vault rows without `created_at`, raw-sheet DM payload shape, legacy raw-sheet inputs, malformed-input rejection and future wrapped sheet shapes.
- The full player app `npm test`, Vite build, and live Supabase push/pull/realtime/RLS tests were not run in this environment. No production data or database schema was changed.
- The DM view's current-sheet compatibility was inspected in `SessionDetailScreen.jsx` and `CharacterSheetView.jsx`; a browser-level DM render test remains pending.


## Task 2.1 implementation checkpoint

### Confirmed metadata contract
- Canonical local record wrapper: `{ id, createdAt, updatedAt, editionId, sheet }`.
- `editionId` is a stable lowercase kebab-case machine ID. It is not a display label and does not carry renderer/rules configuration.
- `mage-ascension-unconfirmed` is the reserved fallback for the current sheet until its exact published rules edition is confirmed. It must not be labelled as a specific published edition.
- Missing, blank or invalid edition IDs resolve to the fallback. Valid explicit IDs, including IDs unknown to an older client, are retained.
- Edition identity is never inferred from sheet fields.
- `schemaVersion` is independent of `editionId` and remains Task 2.2 scope.

### Changes committed on `feature/character-sheet-editions-foundation`
- Added `src/utils/editionMetadata.js` with the sentinel ID, kebab-case validation and fallback resolver.
- Updated `src/utils/storage.js`: new records receive the fallback unless given an explicit valid edition ID; legacy raw sheets and older wrappers are normalised with the fallback without mutating their source. Existing valid IDs are preserved.
- Updated `src/lib/characterSyncPayloads.js`: a cloud-only vault restore now gives the new local wrapper the fallback; an existing local edition ID is retained on same-device merge.
- Added `src/utils/editionMetadata.test.js` and extended the storage and sync mapping test files.
- Added `docs/character-sheet-editions/METADATA-CONTRACT.md` as the detailed reference for the field contract and deferred questions.

### Tests and verification
- Standalone edition metadata unit tests: **4 passed, 0 failed** using Node's built-in test runner against the new pure metadata module.
- Storage-helper and sync-mapper assertions for fallback/default behaviour have been committed but the complete test suites were not rerun in this environment.
- Full player app `npm test`, Vite build, browser/Android checks and live Supabase checks remain unverified.
- No Supabase schema migration or production data change was made. The current cloud payload limitation recorded in Task 1.4 remains for Phase 6.



## Task 2.2 implementation checkpoint

### Confirmed schema-version contract
- Canonical local wrapper: `{ id, createdAt, updatedAt, editionId, schemaVersion, sheet }`.
- `schemaVersion` is a positive safe integer describing the serialized `sheet` payload within its `editionId`; it does not version the wrapper or JSON backup envelope.
- Missing or invalid values resolve to bootstrap/legacy version `1`.
- Explicit valid future versions are preserved. An older client must not clamp a future version down to its own supported version.
- Exact current versions and migration functions are edition-specific registry responsibilities for Task 2.3. No speculative or automatic sheet migration is performed in Task 2.2.

### Changes committed on `feature/character-sheet-editions-foundation`
- Added `src/utils/schemaVersion.js` with default, validation and preservation helpers.
- Updated `src/utils/storage.js`: record creation and wrapper normalisation now include `schemaVersion`; raw legacy sheet fields are not mistaken for outer metadata.
- Updated `src/lib/characterSyncPayloads.js`: same-device vault merges preserve local schema versions; cloud-only or older cloud restores default to version 1 because the current table does not persist this field.
- Extended storage and sync tests; added `src/utils/schemaVersion.test.js`.
- Updated `METADATA-CONTRACT.md`, `DECISIONS.md`, `PLAN.md` and this checkpoint.

### Tests and verification
- Four standalone schema-version unit tests cover the default, positive-safe-integer validation, invalid values and preservation of higher future versions.
- Storage and sync test files now cover record defaults, legacy wrapping, backup normalisation, explicit future versions and vault restoration; the complete suites were not run in this runtime.
- Full player-app `npm test`, Vite build, browser/Android checks and live Supabase tests remain pending.
- The current Supabase schema still does not persist `schemaVersion`; cross-device and DM propagation remain Phase 6 scope. No database migration or production data change was made.


## Task 2.3 implementation checkpoint

### Registry contract
- Added `src/editions/registry.js` as the central registry for edition definitions, schema status, default/normalised sheet operations, validation, migration execution and import mapping.
- The registration contract requires a stable ID, schema/version functions, rules descriptor, lazy renderer and creation-flow loaders, and source-specific import mappers. Duplicate IDs are rejected.
- Unknown edition IDs remain unsupported; the registry does not silently redirect them to the current profile.
- Migration execution is explicit and sequential. Missing steps, future targets and downgrades are rejected.

### Initial registered profile
- Added `src/editions/mageAscensionUnconfirmed.js` for `mage-ascension-unconfirmed`.
- Its display name explicitly says the publication edition is unconfirmed; `publishedEdition` remains `null`.
- Schema version 1 delegates to the current `DEFAULT_SHEET` / `mergeSheet` structure. Normalisation rejects malformed provided fields, fills missing supported fields and retains unknown sheet fields.
- Structural validation checks the current payload's object/array/primitive sections. It is not a full game-rules legality engine.
- The rules descriptor records the current creator's allocation pools, options and costs, with a source note that these are current-app behaviour rather than a verified publication rules reference.
- At the Task 2.3 checkpoint, lazy loaders still pointed at the legacy screens; Task 2.4 moved those screens behind the profile and wired registry dispatch, as detailed below.
- Import mappers cover existing app JSON backup records and the app-generated PDF `MAGE_DATA:` payload only. Third-party PDFs remain Phase 4.

### Files added
- `src/editions/registry.js`
- `src/editions/mageAscensionUnconfirmed.js`
- `src/editions/registry.test.js`
- `docs/character-sheet-editions/REGISTRY-CONTRACT.md`

### Tests and verification
- Added 15 focused tests for registration, duplicate rejection, initial profile metadata, rules descriptor, default sheet isolation, normalisation/unknown-field retention, structural validation, unknown editions, schema compatibility, sequential migration behaviour and app backup/PDF import mapping/rejection.
- Tests and Vite build were **not executed**: the available container has no repository checkout and cannot resolve `raw.githubusercontent.com` to retrieve the branch. This is an environment limitation, not a passing test result.
- No character records, Supabase schemas or production data were changed.


## Task 2.4 implementation checkpoint

### Edition module extraction
- Created `src/editions/mage-ascension-unconfirmed/` as the first implementation module.
- Moved the existing `DEFAULT_SHEET` and `mergeSheet` implementation into its `defaultSheet.js`.
- Extracted guided-creation catalogues and mechanics into `rules.js`. The same `MAGE_CREATION_RULES` object is exposed through the registry profile and consumed by the guided creator for pools, rating caps, starting values, track sizes, background/sphere limits, freebie points and costs.
- Moved `CharacterCreator.jsx` and `CharacterSheet.jsx` into the edition directory.
- Preserved `src/data/defaultSheet.js`, `src/screens/CharacterCreator.jsx` and `src/screens/CharacterSheet.jsx` as compatibility re-exports. Other existing imports therefore keep their previous module paths.

### Runtime dispatch and import wiring
- Updated the registered profile lazy loaders to point at the edition-owned editor and creator modules.
- Added `src/editions/EditionScreen.jsx`. It resolves the character's `editionId`, loads the matching registered renderer/creation flow, and checks schema compatibility before opening a character.
- Updated `src/App.jsx` to route creator and editor rendering through `EditionScreen`.
- Updated blank-sheet creation to request the default payload from `createEditionDefaultSheet()` instead of importing a global sheet default.
- Updated JSON backup, app-generated PDF and PDF ZIP restoration in `CharacterList.jsx` to run through `mapImportedCharacterPayload()`. Import mapping now validates the target profile and retains unknown sheet fields before saving.
- Unknown edition IDs, valid future schema versions and schema versions that require migration are blocked from editing with an explanatory screen; old or invalid version metadata follows the documented version-1 compatibility fallback. The dispatch layer does not rewrite the stored payload.

### Tests and verification
- Extended `src/editions/registry.test.js` to check that the old default-sheet import path is a compatibility facade over the edition module, the creator's rule catalogue is the exact object exposed by the registered profile, and starting ratings come from the edition rule configuration. The registry test file currently contains 16 test cases.
- The existing registry suite also covers profile registration, default sheet isolation, rule metadata, schema validation/compatibility, sequential migrations, and import mapping/rejection.
- Tests were **not executed** in this environment. The GitHub connector can inspect and commit source files, but no repository checkout or build runtime is available here; the container also cannot resolve `raw.githubusercontent.com`.
- Full `npm test`, Vite build, runtime UI test, Android/browser checks and end-to-end import round trips remain pending.
- No local character records, Supabase schema, DM repository or production data were changed. Edition metadata persistence in cloud remains Phase 6.



## Task 3.1 implementation checkpoint

### Implemented
- Added `src/editions/EditionSelectionScreen.jsx`. It builds the selectable edition list from `listEditions()`, so it does not hard-code the current Mage profile as the only future option.
- The selector only presents registered profiles with a creation loader. It displays each profile's registry name and description.
- When `publishedEdition` is absent, the selector explicitly displays **PUBLISHED RULES EDITION NOT YET VERIFIED**. The current app profile is not relabelled as a verified published edition.
- Updated `App.jsx`: starting guided character creation opens the edition selector; selecting a profile passes its stable `editionId` into `EditionScreen`, which loads that profile's registered creation component.
- Updated `EditionScreen` and the current `CharacterCreator` so the selected ID reaches the final save operation and is written to the canonical character wrapper. The creator retains the unconfirmed profile as a default only for legacy/direct callers that do not supply an ID.
- Cancelling from the selector exits creation without creating or modifying a character.
- Extended the registry test to assert that selector choice data exposes the registered profile's name, description, publication status and creator identifier.

### Scope boundary
- This selector is currently placed on the guided-creation entry point. The existing **Blank Sheet** and **Import / Restore** actions remain on their previous paths for this task. Unifying guided creation, blank creation and PDF import behind a common method-selection flow is Task 3.2.
- The selected ID is routed through the existing registry dispatch. Edition-specific wizard behaviour and creation-flow contract refinements remain subject to Task 3.3 as additional profiles are introduced.

### Verification
- Source and documentation changes were committed to `feature/character-sheet-editions-foundation`.
- The focused registry test file was updated but **not executed**. The repository still has no available local checkout/dependency runtime in this session, so no passing test or build result is claimed.
- Browser/device interaction, multi-edition selection with a second registered profile, and end-to-end character creation remain pending runtime verification.
- No character records, Supabase data or DM application files were changed.


## Task 3.2 implementation checkpoint

### Implemented
- Added `src/editions/CreationMethodScreen.jsx` with three explicit routes: Guided Creation, Blank Sheet, and Import / Restore.
- Changed the roster's primary action to **CREATE OR IMPORT CHARACTER**. The separate blank-sheet and import buttons were removed so all three entry methods begin from the same chooser. Export and cloud-vault actions remain separate utilities.
- Guided Creation proceeds to the registry-driven edition selector and then loads the selected profile's creator.
- Blank Sheet proceeds to the same edition selector, creates the sheet using `createEditionDefaultSheet(editionId)`, saves a canonical wrapper with that `editionId`, and opens the new character.
- Import / Restore launches the existing importer without asking for a new edition. JSON backups, app-generated PDF payloads and PDF ZIP backups retain the edition identity recorded in the source character wrapper.
- The roster remains mounted behind the creation overlay and exposes its import handler through a ref. The method chooser invokes that handler synchronously from the Import / Restore click, preserving the browser's user-activation requirement for opening a file picker. The importer continues to update the roster through the shared storage subscription.
- The chooser explicitly states that import currently restores app-generated backups. General third-party PDF text extraction, AcroForms, XFA and scanned PDFs remain Phase 4.

### Scope and compatibility
- Existing import mapping and validation were retained; this task did not infer or overwrite the edition of an imported wrapper.
- The reserved legacy fallback remains applied only by the existing import mapping contract when older records lack a valid edition ID.
- No Supabase schema, DM app or cloud sync contract was changed.
- No character data was modified by these source changes.

### Verification
- Source changes and this checkpoint are committed to the feature branch.
- No tests or build were executed in this session; no passing result is claimed. Browser/device interaction, JSON/PDF/ZIP restore round trips and blank-sheet creation remain pending in a runnable app environment.


## Task 3.3 — Edition-specific wizard integration and rules-driven validation
Date: 2026-12-15

### Implemented
- Confirmed the registered Mage creation profile and guided creator share the same edition-owned `MAGE_CREATION_RULES` object. The creator's pools, initial ratings, choices, caps, track lengths and freebie costs remain sourced from that profile rather than a second rules table.
- Added `prepareEditionSheet(editionId, sheet)` to the registry as the shared creation gate. It resolves the selected profile, normalizes through its schema, validates the normalized result and returns the profile's current schema version.
- Routed blank-sheet creation through the shared gate before creating its canonical record.
- Routed guided wizard completion through the same gate before saving. Validation failure throws before local storage is changed.
- Confirmed the existing JSON/PDF payload import mapper already normalizes and validates imported data and rejects unknown editions, unsupported sources and non-current schema versions. It does not silently assign a newly selected edition to restored data.
- Added focused registry tests for successful preparation/default completion and rejection of malformed sheets.

### Verification boundaries
- Tests and build were **not executed**. The GitHub-connected workflow does not provide a local dependency runtime in this session; no passing result is claimed.
- Browser/device checks of guided, blank and import/restore flows remain pending.
- The current Mage profile validator remains a structural sheet-payload validator, not a complete tabletop rules adjudicator. Its creation UI allocation limits and costs are driven by the profile's rules object; a full rules legality engine is not claimed.
- Third-party PDF extraction remains Phase 4. Supabase and DM edition metadata remain Phase 6.
- No local character data, Supabase schema, production data or DM application code was changed.


## Task 3.4 — Per-character edition settings
- Added a character edition settings screen reachable from the current sheet editor. Pending edits are flushed before leaving the editor; returning reloads the stored character.
- Displays registered profile, edition ID, schema version/status, publication uncertainty and alternative registered editions.
- Pure eligibility helper blocks same-edition, unknown target, unknown source, non-current schema and absent reviewed converters. No relabeling, conversion or metadata write is performed by settings.
- Only one production edition is registered. Actual conversion and source preservation/review remain Phase 5.
- Tests added but not executed; full build and device checks pending. No DM or database changes.


## Task 4.1 — Partial checkpoint
- Development moved to gpt-fork, created from the original feature branch; original branch retained because the connector cannot rename/delete it.
- Added pdfClassification.js with provisional header, backup, encryption and form marker detection and a parser inventory classification contract.
- Single PDF restore now checks provisional classification before existing backup extraction. External PDFs remain blocked; ZIP restore unchanged.
- Raw markers are not definitive; compressed objects and page content require a real parser. No parser dependency or OCR implementation added. Task remains open.
- Tests added but not executed; full build and device verification pending.

## Baseline repairs before parser integration
- Restored PDF and ZIP byte generation and fixed invalid export filename expressions. All 63 existing tests now pass, superseding earlier pending unit checks.

## Task 4.1 completed
- inspectPdf reads PDF.js metadata and page content. Single and ZIP restore require the current Info Keywords payload. CharacterList still validates the edition and schema before saving. External sheets remain read-only.
- Fixture coverage and Chrome smoke results are in TEST-LOG. No Android, offline installation, OCR, external character persistence or live cloud verification.

## Task 4.2 — Standard AcroForm extraction
- inspectPdf(bytes, { extractFields: true }) returns fields and warnings for standard AcroForms only. No UI, mapping or saves. The backup path remains classification-only for external forms.

## Task 4.3 — Ordinary PDF text and positions
- inspectPdf(bytes, { extractText: true }) returns textPages only for ordinary documents. Mixed pages retain the image candidate indicator at document level. No OCR or inferred edition.

## Task 4.4 — Map PDF evidence to the selected profile
- Implemented in-memory mapping of AcroForm values and ordinary single-run label/value text. No template-specific dot recognition, cross-run guessing or automatic save.

## Task 4.5 — Flag unknown, missing and ambiguous evidence
- Draft review exposes unknown evidence, missing schema paths, ambiguous candidate groups, parser warnings and mixed-content status. No UI or storage changes.

## Task 4.6 — Validate mapped PDF values
- Phase 4 implementation complete. Registry drafts now include validation of mapped values. Unknown evidence, missing fields, conflicts and warnings remain separate. Only app backups can be restored. Phase 5 has no external PDF UI or persistence yet.

## Task 5.1 — PDF import preview
- Import / Restore recognises external text and standard form PDFs, requires explicit profile selection and displays assignments, validation, unmatched and conflicting entries, blank fields and source evidence. Cancelling clears the in-memory draft. Backup restore retains embedded metadata.

## Task 5.2 — Manual PDF corrections
- Proposed and ambiguous fields can be edited. Search the missing field list to enter values from unmatched evidence. Each edit can be undone. Original evidence remains available.

## Task 5.3 — Confirmed PDF character creation
- Final review shows the exact assignments, warns about omissions and requires confirmation after the last edit. Creation opens a new interactive character. App backup restoration retains its separate behaviour.

## Task 5.4 — Explicit edition conversion workflow
- Character settings support preview through an explicit directional converter. Only synthetic tests have a converter. No real conversion is available until a second profile and reviewed mapping are supplied.

## Task 5.5 — Preserve sources and confirm conversion losses
- Confirmed conversion creates a separate record and opens it. Original ID, sheet, timestamps, custom metadata and session links remain untouched. Only synthetic converters were tested. No second production profile or real converter exists.

## Task 6.1 — Player sync metadata
- Player vault and session writes now include separate edition metadata. Cloud and realtime restores accept legacy and new rows. Database rollout pending.

## Task 6.2 — Supabase metadata migration
- DM gpt-fork ddb8ffc contains migration 012 and matching schema.sql. Not deployed. New columns are nullable and no rows were backfilled.

## Task 6.3 — Edition-aware DM dashboard
- DM gpt-fork f7f1e4e displays edition and schema, preserves metadata on session JSON export and presents incompatible data read-only without merging defaults.

## Task 6.4 — Cross-application regression checks
- Both branches contain the implementation. The DM checkpoint is f7f1e4e. Run node scripts/check-editions.mjs ../dm from the player checkout with both repositories available. Historical findings above describe earlier checkpoints.
- No production rollout or main merge. No second production rules profile, real edition conversion, OCR or XFA extraction. Mapping recognises explicit labels and same-run label/value text. Other layouts need review. The APK workflow still targets Node 20. Use Node 24 for parser tests.

## M20 schema and guided allocation
Implemented an isolated v1 schema and standard guided ledger. Registration and UI are next. Optional systems and OCR work remain separate.

## M20 profile integration
M20 is selectable for blank, guided and external PDF creation. The editor uses explicit saves and flushes before returning or opening settings. App JSON, PDF and ZIP restore use the M20 schema. The DM app retains its read-only fallback for M20.

## M20 source field review
Reviewed the v1 forward map. Exact name matches and conservative omissions are documented in M20-RULES.md. Registration follows confirmation tests.


## M20 forward converter — implementation checkpoint
- Registered unconfirmed v1 → M20 v1 using the previously reviewed mapping. No reverse converter registered.
- Added production-pair regression coverage for preview non-mutation, consent, loss acknowledgement, stale/tampered previews, separate IDs, JSON/PDF/ZIP restore and simulated vault/session payloads.
- Verified locally on 2026-12-16 with automated checks, production build and Chrome. The DM fallback preserved the converted record in simulated sync. Live sync and Android remain pending.

## Phase 7.1 — Primary ruleset decision (2026-12-18)
- Second Edition core rules confirmed by the user; this supersedes M20 as the primary development target, not as an optional supported edition.
- Phase 7 added to the plan; next is source verification before auditing or implementing rules.
- No application code, runtime defaults, character records, edition IDs, converters, DM repository or Supabase changed at this checkpoint.

## Phase 7.2 — Second Edition source audit (2026-12-18)

- Verified the edition, sheet, creation and experience tables, and key rules against the supplied scan. [The audit](SECOND-EDITION-RULES.md) includes page references, unresolved wording and proposed regression cases.
- The conflicting Ability allocations and Willpower shape legends are legible in the book. No replacement screenshots are needed for these issues.
- Documentation only. No player or DM runtime changes, new profile, character edits, conversion changes or Supabase writes. Phase 7.3 is next.

## Supabase connection on gpt-fork (2026-12-18)

The web regression build and manual Android build use the existing repository client settings. The web bundle and public Auth check passed on [the first connected run](https://github.com/DerReapz/self-attempt-maging-app/actions/runs/50391908596). Both combined edition column checks returned HTTP 400. The follow-up check separates the legacy payload fields from the five fields in [DM migration 012](https://github.com/DerReapz/mage-app-dm-backend/blob/gpt-fork/supabase/migrations/012_character_editions.sql).

Do not assume new-edition sync works based on a successful build. No database changes, installed-device tests or signed-in sync tests were performed. Phase 7.3 remains next.
