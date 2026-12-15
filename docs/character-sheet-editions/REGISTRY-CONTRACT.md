# Edition Registry Contract

Status: implemented in Task 2.3 (2026-12-15).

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
- `migrateEditionSheet(editionId, sheet, fromVersion, targetVersion?)`: runs exact, sequential migration functions and validates the result. It refuses missing migration steps and downgrades.
- `mapImportedCharacterPayload(editionId, sourceType, payload)`: invokes the matching edition import mapper, checks schema compatibility, normalises without dropping unknown fields and validates the resulting sheet.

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

These values are a snapshot of the existing app behaviour. They are not certified as a published-edition rules reference. Task 2.4 will move the working creator/editor logic behind the edition module so the registry becomes the source used by the app, rather than leaving equivalent values embedded in the legacy screen.

### Renderer and creation flow

The registered lazy loaders currently point to the existing `CharacterSheet.jsx` and `CharacterCreator.jsx` screens. The descriptors are in place, but the screens still contain legacy inline edition-specific logic. Task 2.4 will isolate that implementation into the edition module and make the registry the dispatch point.

### Import mappings

The initial profile maps only:
- `app-json-backup-record`: an app character record or legacy raw sheet supplied by the existing Mage JSON backup path;
- `mage-data-pdf-payload`: the app-generated PDF's embedded `MAGE_DATA:` character payload.

The mapper preserves custom sheet fields, applies the reserved fallback only to legacy inputs without a valid wrapper edition ID, rejects a different explicit edition ID, and refuses future schema versions unsupported by this client.

Third-party ordinary PDFs, AcroForms, XFA forms and scanned PDFs are not mapped here. Their detection, extraction and field mapping remain Phase 4 work.

## Integration boundary

Task 2.3 establishes and tests the registry contract. It does not yet route the existing screens, character creation, PDF/JSON import buttons or DM rendering through the registry. That application-level extraction and dispatch work belongs to Task 2.4 and later phases. No Supabase schema change is made here.
