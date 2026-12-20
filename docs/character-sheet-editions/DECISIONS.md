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

## Confirmed backup interchange contract (Task 1.3)
- JSON backups use the envelope `{ format: "mage-character-backup", version: 1, exportedAt, characters }`.
- A single-character JSON backup uses the same envelope with one entry in `characters`; a library backup contains all valid local records.
- The importer also accepts the former unversioned `mage_chars` map and direct historical single-character wrapper/raw-sheet JSON.
- Historical blank-character wrappers with `sheet: null` are retained as an empty sheet object so the current default-sheet merge can initialise them when opened.
- PDF backups remain app-generated PDFs containing the `MAGE_DATA:` base64 payload in PDF metadata. Browser downloads use the metadata-bearing PDF generator, matching the Android path.
- ZIP backups contain one restorable app-generated PDF per character. Unsupported PDFs inside a ZIP are skipped and reported; a PDF without the app marker is rejected rather than partially imported.
- Importing a record with an ID that already exists restores over that same local ID, consistent with the prior import behaviour.


## Confirmed sync data contract (Task 1.4)
- The private player vault remains keyed by `(player_id, char_id)` and stores the raw edition sheet JSON. The existing `created_at` column is used to persist the character's local creation timestamp; `client_updated_at` carries its update timestamp.
- The vault mapper retains additional outer metadata when merging cloud sheet updates into a record already present on the same device. The current database does not persist arbitrary outer metadata, so edition identity, schema version and provenance are not guaranteed after a fresh-device restore.
- The DM share remains keyed by `(session_id, player_id)` and stores the raw sheet in `characters.sheet`, because the DM application currently renders that raw sheet shape.
- The current one-character-per-player-per-session model is retained: one local character is selected for each session, while a player may keep many characters in the private vault and may participate in multiple sessions.
- Leaving a session removes that player's shared `characters` row before deleting membership and clearing the local session binding. This does not delete the local character or its private-vault backup.
- Phase 6 must extend both sync payloads and the database contract before outer edition metadata can be relied on across devices or in the DM dashboard.


## Confirmed character edition metadata contract (Task 2.1)
- Canonical local wrappers now use `editionId` as outer metadata: `{ id, createdAt, updatedAt, editionId, sheet }`.
- Edition IDs are stable lowercase kebab-case machine identifiers. Their human-readable labels and rules behaviour will live in the edition registry, not on each character.
- The reserved fallback is `mage-ascension-unconfirmed`. It identifies the current app's Mage: The Ascension sheet family while explicitly leaving the published rules edition unconfirmed. It must not be presented as a specific rules edition.
- Missing/blank/invalid edition IDs resolve to the fallback. Valid explicit IDs, including IDs unknown to an older client, are preserved.
- No edition is inferred from the sheet's field layout or field names.
- `schemaVersion` is a separate concern describing serialized payload shape; it is defined in Task 2.2, not conflated with `editionId`.
- Full contract: `docs/character-sheet-editions/METADATA-CONTRACT.md`.

## Confirmed character sheet schema version contract (Task 2.2)
- Canonical local wrappers now use `schemaVersion` alongside `editionId`: `{ id, createdAt, updatedAt, editionId, schemaVersion, sheet }`.
- `schemaVersion` is a positive safe integer scoped to the serialized `sheet` payload for its `editionId`. It does not version the outer wrapper or the JSON backup envelope.
- The legacy/bootstrap default is version `1`. Missing or invalid values resolve to 1.
- Explicit valid future versions are preserved even when an older client does not support them. Clients must never clamp a future version down to the locally supported version.
- Edition-specific current versions and exact migration functions belong in the edition registry. Migrations must be explicit, sequential and non-destructive; no automatic sheet transformation is introduced by Task 2.2.
- The current Supabase vault and DM session payloads still omit wrapper metadata. Task 2.2 preserves/defaults schemaVersion locally; Phase 6 must extend database and sync contracts for reliable cross-device propagation.

## Confirmed edition registry contract (Task 2.3)
- The edition registry in `src/editions/registry.js` owns edition lookup/registration, schema status, default and normalised sheet operations, validation, sequential migrations and import mapping.
- An edition definition supplies a stable ID, display metadata, a schema/version contract, rules descriptor, lazy renderer and creation-flow loaders, and source-specific import mappers.
- Unknown but syntactically valid edition IDs are not redirected to the current app profile.
- The initial registered profile is `mage-ascension-unconfirmed`, displayed as the current app profile with its published rules edition explicitly unconfirmed. Its schema is version 1 and uses the existing `DEFAULT_SHEET` / `mergeSheet` implementation.
- The profile's rules descriptor records the existing creator's pools, choices and costs. It is an inventory of current app behaviour, not a certified edition rules source.
- Initial import adapters accept only app JSON backup records and the app-generated PDF `MAGE_DATA:` payload. General PDF ingestion remains Phase 4.
- The current profile owns its default sheet, rule catalogue, guided creator and character renderer under `src/editions/mage-ascension-unconfirmed/`. The previous `src/data/defaultSheet.js` and `src/screens/*` paths remain compatibility facades.
- The guided creator reads initial attribute/ability/sphere/background ratings, pools, caps, track sizes and freebie costs from the same `MAGE_CREATION_RULES` object exposed by the registered profile.
- The initial profile remains explicitly unconfirmed as to its exact published Mage rules edition; the extracted module preserves current app behaviour without relabelling it as a verified publication edition.
- `App.jsx` dispatches creation/editor screens through `EditionScreen`, selecting the renderer from the character's `editionId` and blocking unsupported schema states before editing.
- Blank creation obtains its default from the registry, while JSON/app-PDF/ZIP restore paths use the edition import mapper. General PDF extraction remains Phase 4.
- Full API and initial-profile contract: `docs/character-sheet-editions/REGISTRY-CONTRACT.md`.

## Confirmed guided-creation edition selection (Task 3.1)
- Guided character creation begins with a registry-driven selector sourced from `listEditions()`; the UI does not maintain a separate hard-coded list of edition IDs.
- The selector only lists registered profiles that expose a creation loader. The selected stable `editionId` is passed to the registry-based creation dispatcher and persisted on the new canonical character record.
- When a profile's `publishedEdition` is null, the selector identifies its publication edition as unverified. The current Mage profile remains `mage-ascension-unconfirmed`.
- The separate Blank Sheet and Import / Restore actions are not yet routed through this selector. Task 3.2 is responsible for unifying the creation methods behind a common flow.

## Proposed architecture (pending Phase 2 design)
- A canonical character record wrapper contains identity, timestamps, `editionId`, `schemaVersion` and the edition-specific sheet payload.
- `editionId` and the edition-scoped serialized-payload `schemaVersion` are confirmed in Tasks 2.1 and 2.2 respectively.
- The registry contract and initial module isolation/runtime dispatch are implemented in Tasks 2.3–2.4. Phase 3 adds player-facing edition selection and settings.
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
- The single-character and whole-library JSON formats share one versioned backup envelope; the number of records in its `characters` map distinguishes the two.
- Should the DM dashboard support rendering every edition, or initially display a safe read-only generic view for unsupported editions?


## Confirmed creation-method flow (Task 3.2)
- The character roster's primary creation action opens one method chooser containing Guided Creation, Blank Sheet and Import / Restore.
- Guided Creation and Blank Sheet both require edition selection before creating a character. The selected ID is persisted on the canonical record.
- Blank Sheet obtains its payload from the selected edition's `createEditionDefaultSheet()` registry path; it does not use a global default-sheet import.
- Import / Restore does not ask the user to select a new edition. Supported app backups carry their own character edition metadata and are restored through the edition import mapper.
- At this stage, PDF import means app-generated PDFs carrying the app's embedded character payload, plus JSON and PDF ZIP backups. Third-party PDF extraction remains Phase 4.


## Confirmed creation validation contract (Task 3.3)
- Every newly created sheet must pass through `prepareEditionSheet(editionId, sheet)` before it is saved. The helper uses the selected registered profile's normalizer and validator and stamps that profile's current schema version.
- Guided and blank creation use this shared gate. Existing app JSON/PDF imports continue to use the registered source mapper, which applies the same normalize-then-validate sequence and refuses unsupported/future schema versions.
- The guided creator's rule catalogue and numeric creation parameters are edition-owned. The registry's `rules` reference and the creator's `MAGE_CREATION_RULES` import are the same object; there must not be a second independently maintained copy of those values.
- The current profile validator is a structural payload validator. It must not be described as a complete rules legality engine or as verification against a published Mage edition.
- A failed preparation must stop before local storage is modified. No implicit edition conversion or schema downgrade is allowed.


## Task 3.4 — Edition settings safeguards
- Edition settings are character-specific, not global. They display current metadata and registered alternatives without changing the record.
- A cross-edition change is blocked until an explicit reviewed converter and confirmation flow exist in Phase 5. Same-edition, unsupported source/target and non-current schema are rejected.
- Pending editor changes are flushed before entering settings. Settings do not themselves save or change edition metadata.


## Task 4.1 — PDF classification decisions
- Use gpt-fork for subsequent player development, retaining the original branch as a checkpoint.
- Treat raw PDF markers as provisional only. Real parser inspection must identify forms and page content; no text alone does not prove a scanned document.
- Keep external PDF persistence blocked until extraction, mapping and review are available. Preserve existing backup validation.

## Baseline repairs
- Wrap jsPDF arraybuffer output in Uint8Array. Keep the early structural rejection of malformed identity and assert its specific error. Omit the unverified publication edition from exported PDF subjects.

## Task 4.1 parser selection
- Use the lazy PDF.js legacy build and matching Vite worker URL relative to the app, with local bytes and no external document service. It exposes form flags, text and drawing operations. Use pdf-lib only to generate object-stream fixtures, since its form editing can strip XFA.
- Password challenges and encryption metadata take precedence. Read backup data only from active Keywords. Reject damaged markers. XFA takes precedence over standard forms. Inspect every remaining page, excluding annotations. A raster without extractable text is a candidate for review. Empty or inconclusive content stays unknown.
- The raw classifier remains a provisional utility. Never use it to authorise restore. The byte extractor is now asynchronous for both ZIP and single imports.

## Task 4.2 — Standard AcroForm extraction
- Preserve repeated widget entries and raw choice arrays, export values, default values, options, one-based pages and PDF rectangles. PDF.js field summaries expose only the first list choice. Prefer page values and retain unmatched tree entries with a missing-widget warning. Never execute embedded actions. Unplaced multi-select values may be incomplete and need review.

## Task 4.3 — Ordinary PDF text and positions
- Keep every page in parser order and preserve text item strings, direction, dimensions, line endings and source transforms. The additional x/y coordinates locate baseline origins in the scale-one display viewport from its top left, accounting for page rotation and crop. No assumptions about column reading order.

## Task 4.4 — Map PDF evidence to the selected profile
- Restrict paths to known schema leaves, omit fixed skill labels, support direct attribute, identity and ability names. No assignment for conflicts, multiple choices or unconvertible input. Retain all source evidence, including unmatched runs. Only a supplied profile selects the mapper.

## Task 4.5 — Flag unknown, missing and ambiguous evidence
- Missing means absent or blank, including optional fields. It is informational. Identical repeated values agree. Conflicts, unconvertible values and multi-selects for scalar fields require review. Keep raw candidates and locations.

## Task 4.6 — Validate mapped PDF values
- Validate known, unique schema leaves and exact types, editor dot values 0–5 and DamageTrack states -1, 0, 1, 2. Existing characters may exceed starting budgets. Never clamp ratings or claim publication rules compliance. Validation of assignments alone does not permit saving.

## Task 5.1 — PDF import preview
- Keep one file picker and bypass creation for backups. Only present registered PDF-capable profiles for external sheets. No persistence or original PDF storage in preview.

## Task 5.2 — Manual PDF corrections
- Keep edits in memory and separate from the source. Whitespace-only or cleared input uses defaults. Use explicit yes/no choices and reject invalid numeric strings without rounding or coercion.

## Task 5.3 — Confirmed PDF character creation
- Use current-schema checks, assignment validation and prepareEditionSheet on a fresh default sheet. Read the roster strictly before adding a new ID. Do not retain source PDFs or draft evidence in the character. Users must explicitly accept omissions and are advised to keep their originals. Standard sync subscriptions apply.

## Task 5.4 — Explicit edition conversion workflow
- Check both schema versions, clone input, validate both profiles, require a loss report and block unchanged sheets even with reordered keys. Preview remains read-only.

## Task 5.5 — Preserve sources and confirm conversion losses
- Recompute against the current roster before writing, reject stale or modified previews and require separate loss acknowledgement. A distinct ID preserves the original and avoids replacing the linked session sheet. Normal vault behaviour applies to copies.

## Task 6.1 — Player sync metadata
- Use nullable sibling columns and select complete vault rows for compatibility. Retry only recognised missing-column failures for the legacy v1 profile. Never strip a valid unknown profile or future version for a legacy server.

## Task 6.2 — Supabase metadata migration
- Add edition_id and schema_version to both tables, source_char_id to characters only. Enforce slug and safe integer ranges for non-null values. Migration leaves existing keys, policies and raw sheets untouched. Apply before enabling any nonlegacy profiles.

## Task 6.3 — Edition-aware DM dashboard
- Legacy rows use the unconfirmed v1 profile. Unknown profiles, unsupported schema versions and incompatible structures bypass profile-specific summaries and rendering. Export only the selected session fields, with a legacy column fallback.

## Task 6.4 — Cross-application regression checks
- Cross-app regression tests run explicitly with a DM checkout argument so ordinary player tests remain standalone. Synthetic in-memory storage and JSON transfer cover both raw sheet and metadata contracts. Keep migration 012 unapplied pending a separate rollout.

## First published conversion target

The user selected **Mage: The Ascension 20th Anniversary Edition (M20)** as the second profile and first conversion destination. The initial direction is from the unconfirmed app profile to M20. This decision establishes the destination only. It does not identify the source as a published edition, approve a reverse converter or authorise rewriting existing characters.

Proposed profile ID is `mage-ascension-m20`. Use the M20 core rulebook as the proposed rules baseline. [Onyx Path’s character sheet catalogue](https://theonyxpath.com/character-sheets/) lists standard and interactive M20 sheets for layout and import testing. Sheet layout cannot establish the rules identity of an imported character.

## M20 source checkpoint

Use the supplied core EPUB for the new M20 profile. Keep the allocation ledger isolated until the complete schema, creation and renderer contract is ready. Do not copy unverified costs from the existing app. See [M20 rules](M20-RULES.md).

## M20 task order

Defer the p. 249 sheet and p. 253 freebie and experience table corrections to one final M20 task. These OCR gaps do not block independent development. Do not assign guessed prices or mappings.

## M20 schema and guided allocation
Keep character data independent of creation budgets. Preserve extensions and separate permanent and current Willpower. Count base purchases and freebie additions separately. Leave unsupported costs unavailable.

## M20 profile integration
Keep the legacy profile first. Share PDF evidence grouping but use separate approved target paths. Leave ambiguous Appearance and Avatar labels for manual review. The M20 PDF is a readable summary with a complete embedded backup. The editor blocks overwriting a concurrently changed record.

## M20 source field review
Legacy Wizard stores Essence under Avatar and may combine Nature and Demeanor in Paradigm. Do not assign those values automatically. Match named traits uniquely, preserve the original and report unmatched evidence.


## M20 forward converter registration
- Enable only the reviewed unconfirmed v1 to M20 v1 direction. Reuse explicit preview, target validation and loss consent. Never relabel or replace the source, and never inherit its session links. Reverse conversion remains unavailable. Local verification covers conversion and simulated transfer. Deployment checks remain separate.

## M20 price and wheel evidence
Provide one-dot XP estimates only for confirmed cases. Keep freebie costs separate. Warn on wheel overflow without clipping values. Generic numbered PDF controls stay in review until an explicit mapping is established.

## Phase 7.1 — Primary ruleset confirmed (2026-12-18)

The user confirms that the campaign uses Mage: The Ascension Second Edition and all its core rules. Second Edition is the authoritative primary ruleset for future implementation. This supersedes M20 as the primary development priority, not the earlier decision to support M20 as a separate edition and conversion destination.

- Retain `mage-ascension-unconfirmed` and `mage-ascension-m20` exactly as existing persisted identities. Do not infer that the legacy schema is Second Edition from the campaign's ruleset alone.
- Treat primary development priority, preferred new-character selection, and legacy metadata fallback as distinct concepts. No default change before the Second Edition module is verified and compatibility is assessed.
- Second Edition core rulebook and sheet evidence must govern new mechanics; do not transplant M20 or legacy numerical assumptions without verification. Document campaign-specific variations separately.
- Preserve original characters and require reviewed directional converters, explicit consent and loss reporting for any conversion. No automatic relabelling or bulk migration.
- Retain M20 as optional support; defer its remaining layout checkpoint. Preserve old/new client compatibility and leave production database rollout separately authorised.

## Phase 7.2 — Second Edition source evidence (2026-12-18)

Use the supplied 1995 White Wolf Second Edition core book (WW4300) as the primary source. [The source audit](SECOND-EDITION-RULES.md) records the scan fingerprint, printed and PDF references, and open questions. The specific printing number remains unverified.

- Keep the 13/9/5 Ability allocation as a recommendation supported by the chart and worked example. The prose differs. Record the interpretation before enforcing a creation budget.
- Keep the permanent Willpower rating and current pool distinct. The book gives opposite shape legends, so ambiguous imports need review.
- Keep paper layout, core mechanics and Storyteller options separate in the comparison. A shared label alone cannot establish that an older character conforms to Second Edition.
- Keep the source scan and OCR out of the repository. Existing IDs, runtime defaults and conversion permissions remain unchanged.

## Supabase connection on gpt-fork (2026-12-18)

Use the player repository’s existing client settings in both Actions builds. Reject missing settings and server keys before bundling. Keep local offline builds available. Check Auth separately from the database column checks. A successful public request cannot establish that signed-in writes, realtime or older clients are safe. Leave migration 012 and production data untouched. This is independent of Phase 7.

## 7.5.1 · Shared Sphere reference · 20 December 2026

The campaign uses WW4300. The global Spheres tab is explicitly Second Edition regardless of which character was last opened. Use the detailed chapter eight ranks, cross-check PDF 312 and cite printed pages. Treat examples as suggestions subject to Storyteller rulings. Keep the Life 2 apple example visible alongside the general Life 3 rule. Show rank numbers throughout to resolve conflicting labels in the old UI. Use the creator’s specialty mapping and derive overview cells from the same entries as the cards. This changes reference content only. No new edition mapping, character conversion or database migration is required.

## 7.5.2 · Spells and rituals · 20 December 2026

Keep the original example names for lookup. Tie requirements to the method described and show printed WW4300 pages. Use p. 245 for crafting, document the differing Prime 3 summary on p. 215 and keep the Background rules distinct. Let the table choose casting context. Compare ordinary single-roll outcomes without changing a character or assuming an extended ritual has triggered backlash. See the [comparison and limits](SECOND-EDITION-CASTING.md).

## 7.5.3 · Creation and experience · 20 December 2026

Use the current rating for XP prices. Apply the Talisman premium to both allocation and additional dots. Keep existing Experience text separate from spendable XP. Keep earned and spent points in one optional sheet history and save purchases with the rating. Retain manual edits, require player confirmation of story prerequisites, and preserve existing excess Quintessence. [Rules, source choices and limitations](SECOND-EDITION-ADVANCEMENT.md).

## 7.5.4 · Combat · 20 December 2026

Preserve the campaign’s temporary and permanent marks. Store wound type separately and show A for aggravated and N for natural-only injuries. Use an optional combat object on the v1 sheet and the existing guarded character save. Never apply a player's attack to another character automatically. The [combat audit](SECOND-EDITION-COMBAT.md) describes the rules and limits.

## 7.5.5 · Oracle and Cassandra · 20 December 2026

Keep the campaign advisors on Second Edition. Make character sharing optional, show the projected fields and isolate consultations when switching mages. Use local rank and casting data for checks. Treat generated advice as a proposal. [Scope and limits](SECOND-EDITION-ADVISORS.md).

## 7.6 · Conversion to Second Edition · 20 December 2026

Allow direct v1 copies from the legacy and M20 profiles. Keep the previous legacy to M20 route and block reverse conversion. Use the existing preview, validation and fresh-source checks. Require acknowledgement for each 2E copy. Keep XP as reference text and put narrative material in optional editable conversion notes. See the [mapping and loss review](SECOND-EDITION-CONVERSION.md).

## Phase 7.7.A · Ownership before sync

Use a stable user ID independent of the email address. Keep signed-out data and historical unassigned records separate from each signed-in roster. Never assign old local records to whoever signs in first. Offer explicit export and import for migration. Scope links, saved destinations, automated backup settings and AI keys per account. Invalidate late work even when a user signs back into the same account. Prior accidental uploads require separate review with the owners.

## 7.7.B · Local vault candidate · 20 December 2026

Use an opaque database revision per private character. A missing token permits only an insert. Compare the revision atomically on edits and permanent deletion. Require the signed-in owner and preserve the 013 inventory check inside the privileged save function. Realtime events prompt a fresh read. The app stores a canonical copy of acknowledged sheet content and edition metadata per account and character, separately from portable exports. This consumes extra device storage. Differing content without an established base requires review.

Migration 015 revokes direct browser writes to prevent older clients bypassing the comparison. This compatibility tradeoff requires staging and a release decision. No production change has been approved.

## 7.7.C · Shared session revisions · 20 December 2026

The local candidate keeps untagged legacy session writes available. A trigger consumes a one-use expected revision on tagged updates and rotates the stored UUID for all changes, including accepted inventory transfers. RLS continues to control ownership. The player uses conditional updates and separate inserts for first shares. Automatic edits also compare the prior sheet, source, edition and schema. Push Now asks for confirmation after loading the current share. No metadata-free fallback is permitted.

## 7.7.D · Separate legacy compatibility updates · 20 December 2026

Preserve the original main clients for regression comparisons. Keep compatibility changes separate from the edition-aware fork. The legacy player uses the account, vault and session safeguards from A–C. It must preserve foreign records in local JSON and embedded backups without editing or automatically publishing them. The legacy dashboard reuses the fork's read-only edition handling. A database migration alone cannot change installed renderers.

## 7.7.E · Release gate · 20 December 2026

The four updated web builds can proceed to isolated staging. Local results do not establish compatibility with the actual installed apps. Unmodified main clients must remain isolated from mixed-edition data. No release, merge or production migration was authorised by this test phase.
