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

### Required tests for Task 1.4
- Player vault push/pull/restore retains all required character fields.
- DM session sync retains sheet values and, after edition metadata is introduced, edition identity.
- DM view renders legacy characters without failure.
- One-character-per-player-per-session constraint is understood and accepted or redesigned.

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

