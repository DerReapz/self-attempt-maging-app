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

### Required tests for Task 1.2
- Guided-created character opens with all entered values intact.
- Blank-created character initialises to the current default sheet and saves in canonical wrapper format.
- Editing then reloading preserves every sheet field and timestamps.
- Save subscriptions still fire for vault and DM sync.
- Existing legacy records remain readable.
- No data loss when a character is created, edited, deleted or restored.

### Required tests for Task 1.3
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
