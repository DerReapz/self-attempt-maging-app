# Character Sheet Editions — Decisions

This file records confirmed decisions. Proposed ideas are labelled accordingly and are not implementation requirements until accepted.

## Confirmed project constraints
1. Edition is a **per-character** setting, not a global application preference.
2. Users should be able to select an edition during character creation.
3. Users should be able to change a character's edition later, with safeguards against silent data loss.
4. PDF import should support ordinary PDFs and form-fillable PDFs.
5. Imported documents should populate the app's own interactive sheet; the PDF itself is a source document, not the live character sheet.
6. The DM app must remain compatible with player characters and their edition identity.
7. Development is split into small tasks with a durable checkpoint after each task.

## Confirmed storage contract (Task 1.2)
- New local character records use the outer wrapper `{ id, createdAt, updatedAt, sheet }`.
- `sheet` contains the ruleset-specific fields. Outer metadata is reserved for edition identity, schema version and provenance.
- Creation flows use the shared `createCharacterRecord()` helper.
- Legacy raw-sheet records are normalised for reading without a destructive bulk migration; the next editor save writes the canonical wrapper.
- The storage-map key is authoritative for the local character ID when normalising a stored record.

## Proposed architecture (pending Phase 2 design)
- A canonical character record wrapper should contain identity, timestamps, edition metadata, schema version and the edition-specific sheet payload.
- Suggested metadata names: `editionId` and `schemaVersion`.
- The edition registry should own schema defaults, renderer, creation flow, validation and import mapping.
- PDF processing should use deterministic/local extraction first. AI interpretation should be reserved for ambiguous/unrecognised layouts and fields.
- Ordinary PDF text extraction and AcroForm field extraction are distinct paths. XFA and scanned/image-only PDFs should be detected and handled explicitly rather than silently misread.
- Keep the current supported sheet as the first edition module until the actual rules edition is confirmed.

## Data integrity rules
- Never silently discard unknown imported fields.
- Never silently convert a character between editions.
- Preserve the original imported file or an import provenance record only if storage/privacy requirements and user consent are addressed.
- Conversion should be previewable, reversible where practical, and retain a backup of the source character data.
- Old records without edition metadata must remain readable through a documented legacy fallback.

## Open questions
- What exact Mage: The Ascension edition/rules profile does the current sheet represent?
- Should PDF originals be stored locally, in Supabase Storage, or discarded after successful extraction?
- Should collection JSON export/import be versioned as a separate backup format from single-character interchange?
- Should the DM dashboard support rendering every edition, or initially display a safe read-only generic view for unsupported editions?
