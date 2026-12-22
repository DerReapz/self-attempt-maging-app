# Character Sheet Editions — Test Log

## Task 1.1 — Storage audit
Date: 2026-12-15

### Performed
- Inspected player local storage helpers and save subscriptions.
- Traced guided and blank character creation.
- Traced JSON, app-generated PDF and ZIP import/export.
- Inspected manual and scheduled PDF ZIP backups.
- Inspected player cloud-vault push/pull/restore mapping.
- Inspected player-to-DM session synchronisation.
- Inspected DM Supabase schema and DM sheet renderer/defaults.
- Compared player and DM top-level default sheet keys.

### Results
- Audit-only task; no application build or runtime tests were run.
- No source code or database changes made.
- Confirmed structural mismatch in guided creation record.
- Confirmed whole-library JSON export versus single-record JSON import mismatch.
- Confirmed PDF importer only restores app-generated PDFs with embedded MAGE_DATA.
- Confirmed cloud vault and DM session sync currently transfer raw sheet data, not outer metadata.
- Player/DM default sheet top-level keys matched in the comparison performed; nested equivalence not fully verified.

### Task 1.2 test scope (implementation complete; runtime checks pending)
- Guided-created character opens with all entered values intact.
- Blank-created character initialises to the current default sheet and saves in canonical wrapper format.
- Editing then reloading preserves every sheet field and timestamps.
- Save subscriptions still fire for vault and DM sync.
- Existing legacy records remain readable.
- No data loss when a character is created, edited, deleted or restored.

### Task 1.3 regression coverage checklist (implementation added; results below)
- Round-trip single-character JSON export/import.
- Round-trip whole-library JSON backup/import.
- Round-trip app-generated PDF and ZIP backup.
- Confirm unsupported third-party PDF is reported clearly, not partially imported.
- Existing records with missing fields remain readable.

### Task 1.4 regression coverage checklist (implementation added; results below)
- Player vault payload preserves nested sheet values, stable IDs and creation/update timestamps.
- Player vault restore retains existing local metadata and supports older cloud rows without `created_at`.
- DM sync sends the raw sheet shape expected by the DM renderer.
- Legacy raw-sheet records and wrapped future-edition sheet shapes are handled.
- Invalid legacy raw objects are not sent to cloud tables.
- Leaving a session removes the shared DM character row before removing membership.

## Task 1.2 — Character creation storage repair
Date: 2026-12-15

### Implemented
- Added a shared canonical character-record factory.
- Added a non-mutating normaliser that recognises legacy raw-sheet records.
- Guided creation and blank creation now write the same wrapper structure.
- Character-sheet loading, roster display, PDF ZIP preparation, DM character selection, player vault uploads and DM session uploads now handle the legacy raw-sheet shape.
- Added Node built-in tests for canonical creation, generated IDs/timestamps, wrapper metadata preservation, legacy sheet wrapping and invalid input handling.

### Test results
- Storage helper tests: **5 passed, 0 failed** in an isolated Node test run.
- Full repository test command and Vite build: **not run**; a working local checkout and dependency install were unavailable.
- Browser/Android runtime and Supabase integration tests: pending.

### Follow-up
- Task 1.3 must verify JSON single-character and whole-library import/export compatibility, app-generated PDF/ZIP round trips, and legacy records.
- Task 1.4 must verify player vault and DM synchronisation end-to-end, including the currently raw-sheet-only database payload contract.


## Task 1.3 — Existing character and backup compatibility
Date: 2026-12-15

### Implemented
- Added versioned JSON backup format `mage-character-backup`, version 1.
- Whole-library and single-character JSON exports now use the same envelope.
- JSON restore accepts the new envelope, the previous unversioned whole-library export, and direct historical single-character wrapper/raw-sheet JSON.
- Restore paths normalise legacy raw-sheet records and retain their sheet content.
- Browser/PWA PDF export now uses the metadata-bearing PDF generator used by Android, so app-generated PDFs retain the `MAGE_DATA:` payload needed for restore.
- PDF ZIP export and scheduled cloud PDF backups normalise legacy records before building PDFs.
- Added PDF and ZIP regression tests, including explicit failure for third-party PDFs without the Mage Companion payload.

### Test results
- Storage and JSON compatibility tests: **12 passed, 0 failed** in an isolated Node test run using the branch's storage-helper implementation. Coverage includes legacy blank wrappers whose sheet payload was `null`, and filtering malformed local entries from exports.
- Added four PDF/ZIP tests in `src/utils/backup.test.js`; **not executed** in this environment because `jspdf` and `fflate` are not installed.
- Full repository `npm test` and Vite production build: **not run**; the project dependencies are unavailable in the current runtime and the container cannot resolve GitHub to clone/install them.
- GitHub Actions: no push-triggered run was returned for the latest implementation commit.
- Browser/PWA and Android export/restore testing: pending.

### Remaining boundaries
- Only PDFs generated by Mage Companion can currently be restored. Third-party ordinary PDFs, AcroForms, XFA and scanned/image-only PDFs remain Phase 4 work.
- Existing user localStorage data was not available for a real-device restore test.
- Importing a backup with a character ID already present replaces the local record with that ID; no production/local data was modified during this task.
- Task 1.4 remains focused on player vault and DM-session synchronisation.



## Task 1.4 — Player vault and DM session synchronisation
Date: 2026-12-15

### Inspected
- Player private-vault implementation in `src/lib/vault.js`.
- Player-to-DM session synchronisation and link storage in `src/lib/dmSync.js`.
- Player session binding and leave UI in `src/screens/DMSyncSection.jsx`.
- Cloud restore UI in `src/components/CloudVaultModal.jsx`.
- DM schema and migrations, including `supabase/migrations/005_player_vault.sql`.
- DM session character listing and sheet rendering in `src/screens/SessionDetailScreen.jsx` and `src/screens/CharacterSheetView.jsx`.

### Implemented
- Extracted the pure vault and DM row mappers into `src/lib/characterSyncPayloads.js`.
- Updated the private vault push, pull, realtime merge and single-character restore paths to use the shared mapping helpers.
- Vault upserts now persist the local character creation timestamp in the existing `created_at` column, alongside `client_updated_at`.
- Same-device cloud merges retain local outer metadata while applying the newer remote sheet. New-device restore still cannot reconstruct outer metadata that the database does not store.
- Updated DM sync to send the raw sheet object, matching the DM app's current `mergeSheet(character.sheet)` contract.
- Fixed `leaveSession()` to delete the player's shared DM-visible character row before deleting session membership and clearing the local link. The local character and player-vault backup remain intact.
- Added eight focused sync-mapper tests.

### Test results
- Sync payload tests: **8 passed, 0 failed** in an isolated Node test run against copied branch source and test files.
- Full player-app `npm test` and Vite build: **not run**; project dependencies are not installed in the available runtime.
- Live Supabase push/pull/realtime/RLS tests: **not run**; no production database was modified.
- DM browser-render test: pending; the current raw-sheet contract was checked against the DM view code.

### Confirmed data-model behaviour
- Player private vault: one row per `(player_id, char_id)`, storing each local character's sheet separately.
- DM session share: one row per `(session_id, player_id)`, matching the player's single selected local character per session. The same player may be in multiple sessions and may own multiple private characters.
- Leaving a session deletes only the DM-shared row and membership; it does not delete the player's local character or private-vault backup.
- Edition metadata outside the raw sheet is not carried through the current cloud schemas. Phase 6 sync/schema tasks must address this before edition identity and schema version are relied on across devices or in the DM dashboard.



## Task 2.1 — Per-character edition metadata contract
Date: 2026-12-15

### Implemented
- Defined `editionId` as stable lowercase kebab-case outer character metadata, separate from the sheet payload and its eventual schema version.
- Reserved `mage-ascension-unconfirmed` as the fallback for current and legacy sheet records until the exact published rules edition is verified.
- Added central validation/resolution helpers in `src/utils/editionMetadata.js`.
- New character creation, local record normalisation and cloud-only vault restore now apply the fallback when no valid edition ID is present.
- Explicit valid edition IDs, including IDs unknown to an older client, survive normalisation.
- Added the detailed `docs/character-sheet-editions/METADATA-CONTRACT.md` and standalone edition identity regression tests.

### Test results
- Standalone edition metadata tests: **4 passed, 0 failed** using Node's built-in test runner against the pure metadata module.
- Added/updated storage-helper and sync-mapper test assertions for new-character defaults, legacy wrapper/raw-sheet fallback, explicit edition preservation and cloud-only restore fallback. Full storage/sync suites were not rerun in this runtime.
- Full `npm test`, Vite build and browser/Android validation remain pending.

### Boundaries
- No specific published Mage: The Ascension edition has been assigned to existing characters. The fallback is explicitly unconfirmed.
- `schemaVersion` is not added in Task 2.1; its contract and migrations are Task 2.2.
- Edition metadata is local and backup-preserved for now. Supabase vault and DM session contracts still need the Phase 6 metadata extension for reliable cross-device and DM propagation.
- No database migration or production data change was made.



## Task 2.2 — Edition-scoped character sheet schema versioning
Date: 2026-12-15

### Implemented
- Added `src/utils/schemaVersion.js` with a bootstrap/legacy default of `1`, positive-safe-integer validation and a resolver that preserves all valid explicit versions, including higher versions unknown to an older client.
- Added `schemaVersion` to the canonical local wrapper beside `editionId`. It versions the serialized `sheet` payload within that edition, not the wrapper or the JSON backup envelope.
- Updated record creation and non-mutating normalisation. Old wrappers and raw legacy sheets receive version 1; a similarly named field inside a raw sheet remains payload data.
- Updated vault restore mapping: same-device merges preserve the local version; cloud-only restores default to version 1 because the current Supabase table does not store outer metadata.
- Documented the edition-specific, sequential, explicit and non-destructive migration policy. The registry and migration functions remain Task 2.3 work.

### Test coverage
- Added four standalone tests in `src/utils/schemaVersion.test.js` for the default, positive safe integers, invalid values and preservation of future versions.
- Extended `src/utils/storage.test.js` to cover canonical/default values, normalisation, JSON backup metadata, explicit versions and raw-sheet isolation.
- Extended `src/lib/characterSyncPayloads.test.js` to cover same-device preservation and cloud/legacy fallback behaviour.

### Verification boundaries
- Standalone schema-version tests: **4 passed, 0 failed** using Node's built-in test runner against the pure helper and test file copied into an isolated temporary directory.
- Full storage/sync suites, full `npm test`, Vite build and browser/Android validation remain pending.
- No schema transformation, data migration, Supabase DDL or production-data update was performed.


## Task 2.3 — Edition registry and initial profile
Date: 2026-12-15

### Implemented
- Added the generic edition registry with validated registration, unique-ID enforcement, lookups, UI-safe listing, schema compatibility states, edition-specific sheet operations, structural validation, sequential migration execution and source-specific import dispatch.
- Registered the current app sheet under `mage-ascension-unconfirmed`, explicitly labelled as a current app profile whose published rules edition is unconfirmed.
- Added the current app creator's rule/catalogue snapshot and creation allocation/cost parameters to the definition, with a note that these are implementation facts rather than a verified publication-edition rules reference.
- Added lazy component loaders for the existing character sheet editor and guided creator. Moving those implementations behind the module boundary and routing the app through the registry remains Task 2.4.
- Added mappers for existing app JSON backup records and app-generated PDF `MAGE_DATA:` payloads. Third-party PDF mapping remains Phase 4.
- Added `docs/character-sheet-editions/REGISTRY-CONTRACT.md`.

### Test coverage added
- Registry registration/duplicate and definition validation.
- Initial profile metadata, schema version and rules descriptor.
- Independent default sheet instances and default structure parity.
- Normalisation of partial sheets while preserving unknown fields.
- Structural validation and non-mutation.
- Unknown edition handling and schema compatibility states.
- No-op migration safety, sequential multi-step migrations, refusal of future versions/downgrades/newer targets.
- App JSON/PDF payload mapping, legacy fallback handling, malformed-section rejection, edition mismatch, future-schema and unsupported-source rejection.

### Verification boundaries
- The focused registry tests were **added but not executed** in this environment. There is no local repository checkout available and the container cannot resolve `raw.githubusercontent.com`; no passing result is claimed.
- Full `npm test`, Vite build, browser/Android tests and end-to-end import tests remain pending.
- At the Task 2.3 checkpoint, the legacy screens and import buttons were not yet routed through the registry; Task 2.4 completed that integration as recorded below.
- No Supabase schema migration, production data update or local character migration was performed.


## Task 2.4 — Isolate the current sheet as the first edition module
Date: 2026-12-15

### Implemented
- Moved the current default sheet object and merge helper into `src/editions/mage-ascension-unconfirmed/defaultSheet.js`.
- Extracted the current guided creator's traditions, archetypes, essences, attributes, abilities, spheres, backgrounds, priority pools, starting values, caps, track lengths and freebie costs into `rules.js`.
- The registry profile and guided creator now reference the same `MAGE_CREATION_RULES` object. Creation UI limits and costs are read from the edition configuration rather than being duplicated in the legacy screen.
- Moved the existing `CharacterCreator.jsx` and `CharacterSheet.jsx` implementations into the edition module.
- Retained the former `src/data/defaultSheet.js` and `src/screens/*` module paths as compatibility re-exports.
- Added `EditionScreen.jsx`; `App.jsx` now dispatches creation and editing through the registry.
- Added renderer schema compatibility gating. Unknown edition IDs, valid future schema versions and schema versions requiring migration do not enter the editor. Missing or invalid schema-version values use the legacy version-1 fallback; malformed records that cannot be normalised are not opened.
- Blank character creation now gets its default sheet through `createEditionDefaultSheet()`.
- JSON backup, app-generated PDF and PDF ZIP restore paths in `CharacterList.jsx` now use the profile's `mapImportedCharacterPayload()` adapter.

### Test coverage added/updated
- Registry suite now contains **16 focused tests**.
- Added assertions that the registered profile and creator share the same rule object, starting values are edition-configured, and the previous default-sheet import path remains compatible with the edition-owned implementation.
- Existing tests cover default-sheet isolation, normalisation with unknown-field preservation, structural validation, unknown editions, schema compatibility, no-op and sequential migrations, downgrade protection, and JSON/PDF mapper success and rejection paths.

### Verification boundaries
- The focused registry suite, full `npm test`, Vite build and browser/Android UI tests were **not executed** in this environment. GitHub source access was available for editing, but no repository checkout/test runtime was available in the container.
- End-to-end JSON/PDF/ZIP restore and blocked-future-schema UI behaviour remain to be verified in a working app runtime.
- At the Task 2.4 checkpoint, player-facing edition selection had not yet been added. Task 3.1 subsequently added a registry-driven selector to guided creation; blank-sheet and import paths remain on their prior flows pending Task 3.2.
- Third-party ordinary PDFs, AcroForms, XFA and scanned PDFs remain Phase 4. DM dashboard and Supabase edition metadata support remain Phase 6.
- No local character data, Supabase schema, production data or DM repository was modified.



## Task 3.1 — Registry-driven edition selection
Date: 2026-12-15

### Implemented
- Added a guided-creation edition selector backed by `listEditions()`.
- The selector presents only registered profiles with a creation component and shows the registry name and description.
- Profiles with no confirmed `publishedEdition` are clearly labelled as unverified rather than being presented as a named published rules edition.
- Updated the app entry flow so a selected edition ID is passed to `EditionScreen` and its registered creation loader.
- Passed the resolved ID through to the guided creator and into `createCharacterRecord()`, ensuring the saved wrapper retains the selected edition rather than reverting to the legacy fallback.
- Added registry assertions covering the data exposed for the selector's current choice.

### Verification boundaries
- Tests were **not executed** and no build result is claimed. There is no local checkout and dependency runtime available in this session.
- No browser/device test or second-edition end-to-end selection test was run.
- The selector is currently used for guided creation only. Blank Sheet and Import / Restore remain on their existing paths pending Task 3.2.
- No local character data, Supabase schema, production data or DM application code was changed.


## Task 3.2 — Unified character creation methods
Date: 2026-12-15

### Implemented
- Added a common method chooser for guided creation, blank-sheet creation and Import / Restore.
- Routed the roster's primary create action through the chooser and removed the separate blank/import entry buttons.
- Guided and blank paths both use the registry-driven edition selector.
- Blank creation uses the selected profile's registered default-sheet factory and stores the selected edition ID in the canonical wrapper.
- Import / Restore uses the existing JSON, app-generated PDF and PDF ZIP import paths. The selected edition is not imposed on imported data; source metadata is retained and validated through the registry mapper.
- Kept the roster component mounted while the chooser is displayed and exposed its existing importer through a ref. The chooser invokes the handler synchronously from the user click so browsers retain the user-activation context required for a file picker.

### Verification boundaries
- Tests and build were **not executed**. No repository checkout/dependency runtime was available in this session.
- Manual browser/device verification of all three methods is pending.
- Round-trip checks for JSON, app-generated PDF and PDF ZIP remain pending in the full app runtime.
- Third-party ordinary PDFs, AcroForms, XFA and scanned PDFs remain Phase 4.
- No local character records, Supabase schema, production data or DM application code was changed.


## Task 3.3 — Edition-specific creation validation
Date: 2026-12-15

### Implemented and inspected
- Added `prepareEditionSheet()` to the registry and routed both blank and guided creation through it before persistence.
- Confirmed the Mage creator's rule catalogues and numerical creation settings are sourced from the edition module and exposed by the registry as the same object.
- Added tests for normalization/default completion, current schema stamping, preservation of unknown sheet fields and rejection of malformed sheets.
- Inspected the existing import mapper: it checks edition/schema compatibility, normalizes, validates and rejects unsupported payloads before CharacterList writes imported records.

### Verification status
- New and existing registry tests: **not executed**.
- Full application test suite and production build: **not executed**.
- Browser/device creation and import/restore regression checks: pending.
- No tests/build are represented as passing. No production data or cloud schema was changed.


## Task 3.4 — Character edition settings
- Added focused tests for metadata display, no mutation, same edition, unknown source/target, future schema, invalid record and an alternate registered edition with no converter.
- Source inspection confirms settings have no persistence calls; current editor flushes edits before navigating.
- Tests, production build and browser/device checks not executed. Verify entry, return, persistence of pending edits and disabled conversion UI in a working runtime.


## Task 4.1 — Partial checkpoint
- Added three focused classification tests covering backup candidates, malformed markers, form hints, encrypted hints and parser-derived page inventories.
- Tests and build not executed. Actual document parsing, real PDF fixtures, compressed/encrypted PDFs and browser/Android verification remain pending.

## Baseline at 76d3396 and repairs
- Windows, Node 24.15.0, npm 11.12.1. npm ci succeeded with a workspace cache. Initial npm test reported 58 passes and two failures including a syntax error preventing the backup suite loading. Correcting both filename expressions and the stale validation assertion exposed three PDF/ZIP failures from unsupported uint8array output. After repair npm test passed 63/63.
- npm run build failed during esbuild config discovery on a sandbox-denied parent directory. Production build passed using Vite build({ ...config, configFile: false }) with vite.config.js imported directly, with chunk size and mixed import warnings.

## Task 4.1 verification (2026-12-15)
- npm test passed 67/67 on Node 24.15.0. Tests generate binary PDFs with jsPDF and pdf-lib including compressed AcroForm and hybrid XFA dictionaries, text, images, mixed pages, unused images, vectors, blank pages, damaged metadata, printed decoys, truncated input, password and owner-only encryption. The first hybrid fixture lost its XFA during automatic appearance updates. Disabling those updates preserved the packet and the test passed.
- Vite 5.4.21 production build passed via the config-import workaround above. The lazy parser chunk is about 558 kB and the local worker about 1.33 MB. A separate Vite production harness in headless Chrome 159 observed the local worker and verified ordinary text and app backup detection.
- No Android WebView, offline PWA, live Supabase or real player files tested. The APK workflow still selects Node 20, below the parser's supported Node runtime for tests. Use Node 24 locally.

## Task 4.2 — Standard AcroForm extraction
- npm test passed 69/69. Generated forms covered multi-page repeated names, accents, blanks, checked and unchecked boxes, radio exports, dropdowns, multiple selections and a missing page widget. Vite production API build passed with existing warnings. Chrome 159 read a text field through the local worker. Android and third-party sheet mapping remain unverified.

## Task 4.3 — Ordinary PDF text and positions
- npm test passed 71/71. Generated three-page fixture verified accents, separate runs, blank pages, crop and rotation. A form with printed text stayed on the form path. Vite production API build passed with existing warnings. Headless Chrome 159 read positioned text and repeated backup and form smoke checks. No offline or Android test.

## Task 4.4 — Map PDF evidence to the selected profile
- npm test passed 73/73. Generated text PDF and synthetic widget evidence covered typed assignments, arrays, unknown labels, conflicting names, attempted edition overrides, unsupported sources and explicit edition selection. Production Vite API build passed with existing warnings. No real third-party sheet template was supplied.

## Task 4.5 — Flag unknown, missing and ambiguous evidence
- npm test passed 74/74 and the Vite API production build passed with existing warnings. Focused review tests checked blanks, missing paths, unknown keys, conflicting and agreeing aliases, multiple choices and warning propagation.

## Task 4.6 — Validate mapped PDF values
- npm test passed 76/76. Checked legitimate advanced ratings, excessive ratings, locked damage, unsupported states, corrections, unknown paths, empty mappings, duplicates and incompatible types. Vite API production build passed with existing warnings. No device, live database or third-party character saves tested.

## Task 5.1 — PDF import preview
- 76/76 tests and npm run build passed (CLI run outside Windows sandbox to permit config discovery). Isolated headless Chrome production app at 375×720 verified text and form previews, unmatched data, no horizontal overflow, cancellation without roster writes and app PDF restore. External requests blocked. No Android device test.

## Task 5.2 — Manual PDF corrections
- 78/78 tests and npm run build passed. Isolated Chrome production flow verified editing an out-of-range rating, undo, searching for notes, adding text, cancellation, form evidence and app restore at 375px. No Android test.

## Task 5.3 — Confirmed PDF character creation
- 79/79 tests and npm run build passed. Node tests covered stale schema, absent consent, invalid drafts and unreadable roster protection. Isolated production Chrome verified disabled save, reconfirmation after edits, preserving the existing roster, opening a new sheet and reloading. No live sync or device verification.

## Task 5.4 — Explicit edition conversion workflow
- 81/81 tests and npm run build passed. Synthetic profiles exercised one-way mapping, stale versions, source mutation isolation, invalid output, missing loss reports and relabelling rejection. No published edition conversion claimed.

## Task 5.5 — Preserve sources and confirm conversion losses
- 82/82 tests and npm run build passed. Synthetic tests checked confirmation, loss acceptance, changed source, tampered report and source preservation. Chrome verified the single-profile settings block, return to editor and PDF flow. No live conversion, Android or cloud tests.

## Task 6.1 — Player sync metadata
- 84/84 tests and npm run build passed. Tested fresh-device metadata, explicit profile replacement, legacy rows, unknown IDs, future versions and restricted retry. No live Supabase access.

## Task 6.2 — Supabase metadata migration
- Executed migration twice against isolated PGlite tables with legacy JSON. Verified retained data and nulls, accepted maximum safe version and rejected invalid slugs, zero and excessive versions. DM build and 84 player tests passed. No live RLS, realtime or deployment verification.

## Task 6.3 — Edition-aware DM dashboard
- DM node --test passed 3/3, npm run build passed. Covered legacy, unknown, future, malformed data and backup query fallback. No authenticated session or realtime test.

## Task 6.4 — Cross-application regression checks
- Final regression run passed 84 player tests, 3 DM tests and 3 cross-repository tests. Both npm run build commands passed. Player build has chunk-size and mixed import warnings. Repeated isolated migration checks passed.
- Cross-app suite compares nested defaults and legacy merges, then follows a compressed AcroForm through corrections, confirmation, simulated fresh-device vault restore and DM display. Unknown profiles and future versions survive transfer. A headless Chrome production harness rendered the actual DM sheet component with player-generated current, future and unknown rows and verified read-only fallback.
- No authenticated cloud, RLS or realtime behaviour verified. No installed PWA or Android verification. No published conversion rules were assumed.

## M20 target selection

Documentation checkpoint only. Searched both development checkouts for M20 references and tracked PDFs. No M20 implementation, source PDF or mapping was found. The earlier synthetic conversion tests do not establish M20 compatibility.

## M20 initial creation allocation

- 88/88 player tests passed including four new M20 tests. Three cross-repository checks passed. Player npm run build passed with existing mixed-import and chunk warnings.
- Verified fresh defaults, independent priorities, initial caps, affinity eligibility, focus, Sphere allocations, Avatar-dependent resources, partial price accounting and the p. 261 worked expenditure. No interactive M20 sheet, real conversion or complete rules legality test is claimed.

## M20 task order update

Documentation only. Checked that the OCR task follows all four existing M20 tasks and covers both pages and both cost tables. Application code and rules are unchanged.

## M20 schema and guided allocation
92 player tests, 3 cross-app tests and production build passed. Covered custom data, advanced characters, allocations, special costs, restrictions and point reconciliation. No UI verification at this checkpoint.

## M20 profile integration
95 player and three cross-app tests passed, including generated ordinary and AcroForm fixtures, extended JSON/PDF/ZIP round trips and rejection of mismatched profiles and future schemas. Production build passed. Isolated Chrome at 375px verified guided and blank creation, overspend blocking, save, settings and reload, plus the old profile PDF flow. Publisher forms, device use and live sync remain unverified.

## M20 source field review
98 player tests and 3 cross-app checks passed, production build passed. An initial fixture accidentally duplicated Occult across skill groups and was correctly left unmapped. Fixed the single-match fixture and retained duplicate coverage. Tested custom data, malformed values, all top-level sections, advanced ratings and non-mutation.


## M20 forward converter — partial checkpoint
- Registered the actual reviewed v1 profile pair. Added two production regression tests (core conversion/JSON/sync and PDF/ZIP restore).
- No tests or build executed in this session. Prior 98 player and 3 cross-app passing checks are historical and do not verify these changes. Run npm test, npm run build and cross-app checks on Node 24; verify browser preview, cancellation, consent and opening the separate copy. Live sync remains deployment-dependent.

## 2026-12-16 — M20 forward conversion verified locally
- Node 24.15.0 passed 100 player tests including consent, stale and tampered previews, source preservation, JSON, PDF and ZIP restore. All three cross-app checks passed against DM f7f1e4e. Extended the compressed form case through conversion, simulated vault restore and DM read-only fallback, including corrected Strength and recovered notes.
- Windows denied esbuild a parent directory during configuration discovery. The production build passed using Vite's JS build API with the same vite.config.js imported directly and configFile disabled. Existing chunk size and mixed import warnings remain.
- Isolated Chrome at 375px passed PDF preview/cancellation, backup restore, conversion cancellation with unchanged roster, loss consent, separate copy, source equality, reverse block and reload. Also checked guided and blank M20 creation, editing, settings and reload. No live database, Android or offline verification.

## 2026-12-16 — Partial final M20 audit
- 102 player tests and 3 cross-app checks passed. Production build passed via the same Vite JS entry point. Chrome at 375px confirmed the XP reference left storage untouched, warned at 21 wheel points without reducing Quintessence and cleared the warning at 20. Reran creation, PDF and conversion flows.
- Generated text and interactive fixtures now test Cosmology. The public form linked in M20-RULES.md was tested locally without adding it to Git. PDF.js read 637 fields. After filling sample values, name, player and chronicle mapped. The numbered attributes1 text and checked dot2 survived in unknown evidence. No inference from numbering or layout.
- Still need legible original pages for exact layout, Attribute freebie price and existing Ability XP cost.

## 2026-12-17 — Top-down bugfix pass
- On Node 24.24, 115 player tests, three DM tests and three cross-app checks passed; both production web builds passed.
- Regression tests cover M20 Attribute freebies and Ability XP quotes; guarded legacy edits and creation; independent vault backup failures, newer edits and restore conflicts; and portable JSON downloads, unique ZIP filenames and recoverable roster failures.
- Cross-app checks used synthetic records, not production. Live Supabase, installed Android and the exact printed p. 249 PDF layout remain separate checks. These fixes do not make older clients safe to sync with new M20 records.
- Isolated Chromium at 375 × 720 passed ten workflows against the combined build: legacy editing and draft export, JSON/PDF/ZIP round trips, corrupt-roster refusal, blank and guided M20 creation, XP quotes, separate-copy conversion, and text/form PDF review. No external requests were allowed.

## Phase 7.1 — Primary ruleset decision (2026-12-18)
- Documentation-only checkpoint: record user confirmation of Second Edition core rules, add Phase 7, preserve M20 and legacy profile decisions, defer remaining M20 layout work.
- No application code or data contract changes. No new runtime tests or builds executed for this checkpoint; prior test results are historical. Confirm changed paths are documentation only and the active next task is 7.2.
- Before changing primary runtime selection or enabling Second Edition sync, require verified rules, profile-specific regression coverage, backup/restore and old/new client compatibility checks. No production database changes authorised.

## Phase 7.2 — Second Edition source checks (2026-12-18)

- Checked the supplied 314-page image scan. The title, credits and back cover identify Second Edition, White Wolf, © 1995, WW4300. No numbered printing was confirmed. See [the audit](SECOND-EDITION-RULES.md) for the fingerprint and page map.
- Checked printed/PDF pairs 2/19, 87/104, 169/186, 228/245 and 264/281. Visually checked the creation charts (PDF 155–156), the XP table (245), the casting charts (186–188) and the blank character sheet (313). The XP tables agree.
- Compared the Ability text, worked example and chart (PDF 103, 106, 155) and both Willpower legends (104, 152). The conflicts persist in the images. Logged them for review.
- Checked the documentation links, page pairs and task sequence. The proposed regression cases are pending implementation. No runtime tests, builds, live sync or database operations ran for this documentation checkpoint.

## Supabase connection on gpt-fork (2026-12-18)

- Run 50391908596 passed 115 player tests, built the web bundle, confirmed the client settings in the compiled JavaScript and reached public Auth settings. The edition metadata HEAD requests returned HTTP 400 for both tables.
- Tested the refined check locally with 15 synthetic cases including missing settings, both supported client key formats, rejected privileged keys, a mismatched project, missing bundle values, network and API failures, denied table access and a legacy schema. Checked both workflow files as YAML.
- The live check sends only GET for public Auth settings and HEAD with a zero-row limit for database columns. No sign-in, user data reads, uploads, migrations or production writes. APK assembly and signed-in sync remain separate checks.

## Phase 7.5.1 · 20 December 2026

- Checked WW4300 chapter eight and PDF 312 against the previous player reference at a886273. See the [rank comparison](SECOND-EDITION-SPHERES.md).
- Node 24 · `node --test` passed 154/154 including 11 new reference checks. `node scripts/check-editions.mjs ../d` passed 3/3 with the DM checkout at 2a7e003.
- Vite production build passed using test client settings. In local Chromium at 375 × 780 and 1280 × 780, opened all nine cards, expanded all 45 ranks by keyboard, checked descriptions, first examples and printed pages, then verified all 45 overview cells. No browser errors. These checks verify rendering and consistency. The source comparison is manual.
- Earlier profile work tested blank and guided creation, PDF import, JSON/PDF restore, DM viewing and simulated inventory transfers. Subsequent read-only Supabase checks confirmed Second Edition in inventory_peers and resolve_inventory, authenticated execution and anonymous exclusion. No live trades, Android tests, production writes or deployment during 7.5.1.

## Phase 7.5.2 · 20 December 2026

- Matched every prior example name at 77f111d to exactly one reviewed entry. Manually compared ranks, effects and ritual guidance with the WW4300 scan, including the printed charts on pp. 170–171 and crafting on p. 245.
- Node 24 passed 159/159 player tests and 3/3 cross-app checks. The five new tests include all ranks, ordinary modifiers and witness contexts, damage bands, sample conjunctions and ritual recovery. Vite built with test client settings and warned about chunk size.
- Local Chromium at 320 × 780 and 1280 × 780 opened all 71 examples and 13 rule entries by keyboard. Checked each explanation and page reference, rank 3 results with modifiers 0 and +3, and table fit. No browser errors. No live data, native device or AI service tests.

## Phase 7.5.3 · 20 December 2026

- Confirmed WW4300 creation limits, Prime storage, both XP charts and pp. 227–228 on study and Seekings. Updated the guided fixture to move the third starting Do dot to Firearms.
- Node 24 passed all 167 player tests and 3 cross-app checks. Coverage includes pricing, study, Arete, rating caps, unavailable purchases, retained inventory and history, XP validation and JSON/PDF round trips. Vite built with test settings and a chunk-size warning.
- Local Chromium used a blank character at 375 px and guided creation at 1280 px. Tested a 30 XP award, Seeking gate, Arete purchase, Instruction discount on Occult and persistence after reopening. Opened the guided character on the DM dashboard with simulated session data. No live player writes or Android tests.

## Phase 7.5.4 · 20 December 2026

- Audited WW4300 combat and injury charts and detailed rules. See [coverage and table decisions](SECOND-EDITION-COMBAT.md).
- All 178 player tests and 3 cross-app checks passed locally. Includes deterministic rolls, firearm and crossbow differences, Do, armour, stunning, death, healing costs and limits, old marks, correction and malformed state. JSON and embedded PDF backups round-tripped a 2E character with XP and combat data.
- Vite built with test settings and the existing chunk-size warning. Chromium at 375 and 1280 px exercised custom weapons, damage, undo, reopening, vulgar healing and cost, initiative, turn changes, Sheet I and natural recovery. Blank and guided XP flows and a simulated DM view also passed. Live sync, Android and multiplayer sessions remain untested.

## Phase 7.5.5 · 20 December 2026

- 183 player tests and 3 cross-app checks passed locally. New tests exercise both prompt paths, all 45 ranks, the sharing projection, permanent Willpower cap, malformed replies, rank limits and damage types.
- Vite built with test settings and the existing chunk-size warning. Local Chromium at 375 and 1280 px tested Oracle and Cassandra with a mocked API, a mixed roster, insufficient ranks, literal markup, character switching, denied clipboard access and unchanged roster data. Combat smoke tests passed at both widths.
- No real AI requests, provider credentials, live Supabase writes or Android tests. Provider availability and generated advice quality remain unverified.

## Phase 7.6 · 20 December 2026

- 189 player tests and 3 cross-app checks passed locally. The new coverage includes v1 direction gates, raw legacy records, M20 wounds, resource and rating limits, duplicate rows, extensions, inventory beyond six slots, unaccepted losses, altered previews and stale originals.
- Copies round-tripped through app JSON and embedded PDF backups and vault payload mapping. Session payloads used the copy ID. Vite built using test settings with the existing chunk-size warning.
- Local Chromium exercised legacy → 2E at 375 px and M20 → 2E at 1280 px. Checked cancellation, reset consent, blocked confirmation, source-only data in the report, new editor routing, editable notes, disabled reverse paths and unchanged source records. Synthetic roster only. Live transfers, staging sync and Android remain for 7.7.

## 7.7 planning baseline · 20 December 2026

- Rechecked player 6a7a606 and DM 2a7e003 on gpt-fork. Local Node suites passed 189 player and 12 DM tests. The player edition check against the DM checkout passed 3 additional tests. No failures or skips.
- [Next checks](RELEASE-VALIDATION.md) start with legacy writer compatibility. No hosted staging, device, live provider or production tests in this baseline.

## Phase 7.7.A · 20 December 2026 · Local only

- Player 193, DM 12 and shared edition checks 3 passed. The player Vite build succeeded with test settings. New automated coverage includes rapid account changes, late restore and Realtime callbacks, pending uploads, unassigned rosters, same-ID characters, session links and provider settings.
- Replayed the original sign-out → other account sequence in Chromium for both legacy and 2E characters. The second account displayed no previous character and sent no player-character writes. Tested a guest and two signed-in owners using the same character ID at 375 and 1280 px. Verified the second account’s explicit backup contained only its record, then switched back and reloaded the first roster with the vault unavailable.
- All 32 selected roster, restore, offline, linkage and related browser checks passed after correcting one fixture reader to follow the current session following login. Simulated account flows and 2E inventory popups passed. All service requests were intercepted. Hosted staging and installed Android remain untested.

## 7.7.B · 20 December 2026 · Local only

- Player 199/199, DM 12/12, cross-app 3/3. Both production builds compiled.
- In-memory PostgreSQL under simulated Supabase roles applied 015 twice over populated rows. Replayed the main and fork manual backups separately. Direct writes failed, the 16:01 notes survived, and an obsolete token with a future device timestamp failed. Tested duplicate creation, no-op save, stale and cross-owner deletes, valid delete and stale update after deletion.
- Extended the backend inventory test with vault checks. Acceptance changed revisions and stale inventory was rejected even with a matching vault token. Partial and whole transfers, replay, stale item, cancellation, decline and privacy checks passed.
- Chromium with mocked network at 375 and 1280 pixels verified visible conflict, rejected backup, reload, explicit restore confirmation and account switching. Unit tests covered delayed autosave, edits during restore, missing migration and successful unrelated writes.
- Pending hosted staging, real concurrent sessions, quota testing and native devices. No shared database or GitHub changes.

## 7.7.C · 20 December 2026 · Local only

- Player 201/201, DM 12/12 and cross-app 3/3. Both builds compiled. Replaced the obsolete metadata-stripping fallback test with coverage for rejection, confirmation and concurrent changes.
- Replayed the captured passive main write before and after 016. It reproduced the mismatch before and was blocked after each of four explicit legacy and 2E switches. Verified the complete row and DM interpretation.
- Applied 016 twice to populated in-memory PostgreSQL. Tested legacy-only insert and repeat write, upgrade, source removal, stale edits, owner isolation, accepted transfer, reconnect and attempted stale replacement. Vault and inventory suites passed.
- Chromium with simulated network at 375 and 1280 pixels showed no passive publish, named both characters on confirmation and displayed an error for a lost race without retrying after reload.
- Hosted staging and native devices remain pending. GitHub and production unchanged.

## 7.7.D · 20 December 2026 · Local only

- The unchanged main player showed its error screen on M20 and 2E and issued passive writes. The unchanged DM failed on numeric Arete. Both opened legacy sheets.
- Local source snapshots under tmp/qa/legacy-player (d508f5a) and tmp/qa/legacy-dm (cb58935) have independent compat/legacy-editions branches. Both source diffs passed git apply --check against the original main77 and od snapshots. No remote branches were created.
- Player 35/35 and DM 6/6. Both release builds compiled. These suites overlap prior tests and are reported separately.
- Dcheck.cjs exercised a mixed roster at 375 and 1280 pixels with simulated authentication and database responses. Both updated clients displayed all three profiles. Only the legacy player sheet was uploaded on manual backup and edit. Both foreign sheets were unchanged. The DM opened 2E with XP notes and M20 read-only.
- Dbackup.mjs compared all three records in both directions between the compatibility player and the fork. JSON and PDF ZIP round trips preserved complete records. Additional embedded-PDF tests cover future versions and Unicode.
- Local results do not validate deployed clients, live Realtime, Android storage or the upgrade of an installed application. No production changes.

## 7.7.E · Integrated local regression · 20 December 2026

The local player and DM candidates include the A–C changes. The updated legacy player and DM are separate source snapshots d508f5a and cb58935. All four web builds compiled with synthetic configuration. No GitHub or hosted database writes.

| Suite | Result |
| --- | --- |
| Player, DM and cross-app | 201, 12 and 3 passed respectively |
| Legacy compatibility player and DM | 35 and 6 passed respectively |
| Browser matrix | 77 of 79 on first pass. Tests 47 and 48 passed after targeting the counted Correspondence summary and the Prime filter separately from the Prime card. Rechecked rank 1 difficulty explicitly. |
| Database upgrade | 26 passed across the migration sequence. The earlier unguarded schema reproduced both captured session overwrite failures. After the guards were applied both writes failed safely and a conditional switch succeeded. |
| Conversion and recovery | At 375 and 1280 pixels, converted a linked legacy sheet to a 2E copy, imported an older backup with the original ID, and reopened. Three distinct records survived. The link stayed on the original, each inventory matched its own source and no share was published. |
| Files | Full JSON and PDF ZIP records round-tripped both ways between the fork and compatibility player. Empty and occupied imports, embedded PDF, cancellation and malformed inputs were exercised. |
| 2E workflows | Blank and guided creation, advancement, combat, healing, legacy and M20 conversion, all 45 Sphere ranks, spells, rituals, casting, DM views and mocked Oracle and Cassandra checks passed. |
| Authentication | Simulated signup, recovery, blocked attempts and email changes passed on the fork player and DM. Account isolation, unavailable vault and reload passed on both viewport sizes. |
| Offers | Legacy and 2E character popups in the fork player passed at 375 and 1280 pixels. Later, decline, acceptance, refresh and offering a partial stack without immediate deduction were checked. |

Totals overlap between suites. The local browser uses simulated HTTP responses. In-memory PostgreSQL runs with synthetic Supabase roles and sequential replays, so true concurrent transactions, network delivery, live providers, Android and rollback remain open for 7.7.F.

### Repeating the inventory regression

With PGlite available, run the following in the DM project. Each run creates an independent in-memory database.

```sh
node supabase/tests/inventory-offers.mjs legacy-to-2e
node supabase/tests/inventory-offers.mjs 2e-to-legacy
node supabase/tests/inventory-offers.mjs 2e-to-2e
```

All three passed. The sender's pre-transfer backup and shared edit were rejected after reconnect. Both sides retained the same transfer ID. Repeating acceptance did not change either balance. Partial and whole transfers, decline, cancellation, stale items and permissions passed.

## 7.7.F · Hosted database verified on 20 December 2026

The isolated mage-staging project passed all 12 catalogue checks after schema.sql, explicit authenticated grants and migrations 012–016. The hosted transaction used two synthetic player identities and one DM under the authenticated database role. It confirmed private vault isolation, stale save rejection, blocked direct writes, protection against unversioned shared updates and DM access to two shared characters. A pending 2E offer left five potions with the sender. Accepting three twice left two carried and four owned by the recipient, who began with one. Rollback left zero profiles. The backend includes staging-grants.sql, staging-preflight.sql and staging-smoke.sql under supabase/tests. The snapshot restore and upgrade rehearsal ran locally.

Real sign-in, email recovery, live Realtime delivery, concurrent clients, offline reconnects, hosted restore, installed Android and live provider checks remain open. Keep production unchanged. Legacy compatibility patches under compat require separate builds.

## 7.8 · Chronicle rewards · 20 December 2026

Both web builds succeeded. Vite warned about large player chunks. All 257 automated checks and 79 browser scenarios passed on the final builds. An earlier browser run overlapped a rebuild and three tabs lost their lazy-loaded assets. The full rerun used a fixed build.

- Chromium at 375 and 1280 px with intercepted service calls exercised group XP, single item, a lost reply and identical retry, recipient filtering, history, reconnect, XP updates on an open sheet, deferral, decline and acceptance. Existing player trades also passed at both widths.
- Local PostgreSQL-compatible tests and hosted mage-staging ran the rewards.sql transaction under simulated authenticated roles. Verified owner-only awards, batch rollback, duplicates, private fields, one and multiple recipients, recipient isolation, acknowledgement, decline, acceptance and link changes. Hosted result PASS with zero remaining rewards.
- The DM can retry an uncertain delivery from the same tab using the same request ID. A fresh submission is a new award. Check history before resending. An unsynced or relinked character can prevent a batch from completing. Local unsaved edits retain the existing vault conflict protections.
- Hosted tests used database roles. Real concurrent signed-in devices, Android, live notification timing and production remain outside this run.
