# Edition Registry Contract

Status: registry contract implemented in Task 2.3; current profile extraction/runtime dispatch in Task 2.4; guided-creation selection in Task 3.1 (2026-12-15).

## Purpose

The registry is the central lookup point for edition-specific character behaviour. A registry entry is keyed by the permanent `editionId` and provides:

- the current sheet schema version, default sheet factory, normaliser, validator and version migrations;
- the rules/catalogue data needed by the edition's creation flow;
- lazy loaders for the edition's character renderer and creation flow;
- source-specific import mapping functions.

The registry does not infer an edition from sheet fields. A valid but unknown `editionId` remains unsupported by this client rather than being redirected to its default edition.

## Registry API

Implementation: `src/editions/registry.js`.

- `registerEdition(definition)`: validates the module contract and rejects duplicate IDs.
- `getEdition(editionId)`: returns the registered definition or `null`.
- `requireEdition(editionId)`: returns a definition or throws for an unsupported ID.
- `listEditions()`: returns UI-safe edition metadata without exposing functions.
- `getEditionSchemaStatus(editionId, schemaVersion)`: distinguishes current, future, invalid, unknown and migration-available/unavailable schema states.
- `createEditionDefaultSheet(editionId)`, `normalizeEditionSheet(editionId, sheet)` and `validateEditionSheet(editionId, sheet)`: delegate to the selected schema.
- `prepareEditionSheet(editionId, sheet)`: the required gate for new character creation. It normalizes, validates, and returns the current schema version with the prepared sheet; it throws before persistence when validation fails.
- `migrateEditionSheet(editionId, sheet, fromVersion, targetVersion?)`: runs exact, sequential migration functions and validates the result. It refuses missing migration steps and downgrades.
- `mapImportedCharacterPayload(editionId, sourceType, payload)`: invokes the matching edition import mapper, checks schema compatibility, normalises without dropping unknown fields and validates the resulting sheet.

To add an edition, follow [ADDING-AN-EDITION.md](ADDING-AN-EDITION.md). `contract.test.js` checks every registered edition.

Edition definitions must provide a stable ID and display name, schema functions/current version/migration map, a rules descriptor, lazy renderer and creation-flow loaders, and an import-mapper map.

## Initial registered profile

Implementation: `src/editions/mageAscensionUnconfirmed.js`.

- ID: `mage-ascension-unconfirmed`.
- Display name: **Mage: The Ascension — current app profile (edition unconfirmed)**.
- `publishedEdition`: `null`.
- Status: `legacy-current-profile`.
- Current schema version: `1`.

This is the app's existing sheet profile, not a claim that it corresponds to a particular published rules edition. The exact publication edition remains unconfirmed.

### Schema and validation

- The default sheet is built from the existing `DEFAULT_SHEET` / `mergeSheet` implementation.
- Normalisation fills missing current fields and retains unknown top-level and nested sheet data.
- Normalisation rejects malformed provided object/array/primitive sections before merging defaults. Structural validation then checks the required object/array sections and current boolean/numeric fields. It is a payload-shape check, not a complete rules legality engine.
- No v1-to-v2 migration is registered because no schema change has been introduced. When a schema changes, exact migration steps must be added here before declaring the new version current.

### Rules descriptor

The rules descriptor records the current `CharacterCreator` implementation: tradition and affinity choices, archetypes/essences, attribute and ability lists, sphere/background choices, allocation pools, freebie costs and creation caps.

These values are a snapshot of the existing app behaviour. They are not certified as a published-edition rules reference. The guided creator imports these values from `src/editions/mage-ascension-unconfirmed/rules.js`, and the registry exposes that same object as the profile's rules descriptor. Creation pools, starting values, caps, track lengths and costs therefore have one edition-owned source of truth.

### Renderer and creation flow

The registered lazy loaders now point to `src/editions/mage-ascension-unconfirmed/CharacterSheet.jsx` and `src/editions/mage-ascension-unconfirmed/CharacterCreator.jsx`. The existing editor and guided creator have been moved into the profile directory, and the guided creator consumes the profile's rule configuration for its initial ratings as well as its pools, caps and costs. `src/data/defaultSheet.js` and the former `src/screens/*` paths remain compatibility facades. The defaults, renderer, creator and rules catalogue now sit behind the current edition module.

### Import mappings

The initial profile maps only, and the CharacterList import paths now dispatch through `mapImportedCharacterPayload`:
- `app-json-backup-record`: an app character record or legacy raw sheet supplied by the existing Mage JSON backup path;
- `mage-data-pdf-payload`: the app-generated PDF's embedded `MAGE_DATA:` character payload.

The mapper preserves custom sheet fields, applies the reserved fallback only to legacy inputs without a valid wrapper edition ID, rejects a different explicit edition ID, and refuses future schema versions unsupported by this client.

Third-party ordinary PDFs, AcroForms, XFA forms and scanned PDFs are not mapped here. Their detection, extraction and field mapping remain Phase 4 work.

## Integration boundary

Task 2.4 now makes the registry operational in the player application. `App.jsx` dispatches creation and editing through `EditionScreen`; the renderer is selected from each character's `editionId`, and non-current or unsupported schema states are blocked from editing. Blank creation obtains its default sheet through `createEditionDefaultSheet`; app JSON and app-generated PDF/ZIP restore paths use the edition import mapper. Legacy import paths remain available through re-exports. DM rendering and cross-device metadata persistence remain Phase 6 work. No Supabase schema change is made here.


## Edition selection UI
- Guided creation choices are sourced from `listEditions()`; UI code must not maintain a parallel hard-coded edition catalogue.
- A selectable profile must expose the registry's creation loader.
- `EditionScreen` passes the resolved selection to that creator as the `editionId` prop. Creation components must persist that supplied ID on the new character wrapper rather than hard-coding their own profile ID.
- The current Mage creator defaults to `mage-ascension-unconfirmed` only when invoked directly without an `editionId`, preserving compatibility for older callers.
- The selector treats `publishedEdition: null` as unverified publication metadata and must not imply that the current app profile is a confirmed published edition.


## Creation-method integration (Task 3.2)
- Guided creation and blank-sheet creation both select a registered edition before creating a character.
- Blank creation must call `createEditionDefaultSheet(editionId)` and persist that same ID on the canonical character wrapper.
- Import / Restore must use the source record's edition metadata and the edition's import mapper; it must not substitute the edition currently selected for a new character.
- Current PDF restore support is limited to the app's embedded `MAGE_DATA:` payload. General third-party PDF ingestion is a separate Phase 4 concern.


## Import picker activation
- The creation-method chooser must invoke the existing import handler synchronously from the user's Import / Restore click. Do not defer the file input click to a state-driven effect, because browsers may block file pickers when user activation has expired.


## Creation validation integration (Task 3.3)

Guided and blank creation both call `prepareEditionSheet()` before `createCharacterRecord()` and `saveAll()`. The selected edition therefore controls normalization, validation and the schema version stamped on the new record. The current import mapper follows the same normalization/validation contract after checking source and schema compatibility. Future-version records are rejected for import/editing rather than downgraded.

The Mage guided creator reads its creation catalogues and numerical creation parameters from the edition module's `rules.js`. The registered profile exposes the same `MAGE_CREATION_RULES` object, so the creator and registry do not maintain separate values. The current validator checks required payload structure and field types; it is not a full rules legality engine.


## Task 3.4 — Settings eligibility
`src/editions/editionSettings.js` exposes `getCharacterEditionSettings(record)` and `getEditionChangeStatus(record, targetEditionId)`. Both are read-only. No cross-edition conversion is authorized by the current implementation. The renderer receives an optional `onEditionSettings` callback; it must flush pending changes before invoking it. Phase 5 will introduce explicit conversion and review.

## External PDF drafts (4.4)
mapPdfDraft(editionId, source) requires an explicitly selected registered profile with a mapPdfDraft function. Pass inspectPdf output with extractText or extractFields enabled. Source evidence, candidates and typed path assignments stay in memory, separate from the backup mapper. Paths are arrays of profile keys with zero-based numeric string indices. No record or ID is created.

## PDF review and validation (4.5–4.6)
Draft review contains unknown, missing and ambiguous evidence plus parser warnings and mixed-content status. Draft validation applies to assignments only. Use validatePdfAssignments(editionId, assignments) to recheck edits. A valid result cannot authorise saving or resolve review flags. Confirm the current edition schema and run the complete sheet preparation gate before any future save.

## Conversion preview (5.4)
A source profile may declare conversions[targetId] with sourceVersion, targetVersion and a deterministic convert(sheet) function returning { sheet, losses }. The converter must report every omission in losses, an array of descriptions. The registry cannot infer semantic loss. Use only reviewed converters pinned to current source and target versions. The only registered direction is unconfirmed v1 to mage-ascension-m20 v1. Save a separate copy after explicit confirmation and acknowledgement of any losses.

## M20 v1
The Mummy profile is mummy-the-resurrection. See MUMMY-RULES.md. It has no conversions, and the DM app has its own view for it.

The Werewolf profile is werewolf-the-apocalypse-2e. See WEREWOLF-RULES.md. It has no conversions either, and its own DM view. Form parts, XP history and PDF helpers that both use are in `SheetFields.jsx`, `experienceLog.js`, `sheetChecks.js` and `formMapping.js`.

The Changeling profile is changeling-the-dreaming-2e. See CHANGELING-RULES.md. It has no conversions and its own DM view.

The second registered profile is mage-ascension-m20. Explicit M20 backup wrappers restore through its own schema. New guided sheets use a separate allocation ledger, while blank, restored and experienced sheets use structural validation. See M20-RULES.md for supported scope. The DM app currently displays M20 as original read-only data.

## Phase 7.1 — Primary ruleset policy
Second Edition is the confirmed primary development target. It is not yet a registered profile. Primary preference must not replace an explicit per-character edition ID or the legacy metadata fallback. A verified Second Edition module will require its own permanent ID, schema, rules, creation/renderer loaders and import mapping. Its identity and readiness will be established in Phase 7. Existing IDs, normalisation, dispatch and conversion directions remain unchanged in 7.1. A preferred new-character choice will be introduced only after verification; older records and unsupported editions must never be silently reassigned to it.
