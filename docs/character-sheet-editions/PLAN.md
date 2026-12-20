# Character Sheet Editions — Development Plan

## Scope
Add per-character edition selection, guided creation by edition, PDF ingestion (ordinary and form-fillable PDFs), import review, conversion safeguards, and compatibility with the DM application.

## Working rules
- Work in small, independently verifiable tasks.
- Inspect dependencies before editing.
- Keep each task's scope narrow.
- Run relevant tests/builds after implementation.
- Do not merge to main without review.
- Update STATUS.md, DECISIONS.md, and TEST-LOG.md at each checkpoint.
- Preserve backward compatibility with existing character records unless a migration is explicitly planned and tested.

## Phase 1 — Stabilise existing character storage
- [x] 1.1 Audit character storage and persistence paths (audit complete; findings in STATUS.md).
- [x] 1.2 Repair character creation storage so all creation paths produce one canonical record shape.
- [x] 1.3 Repair and cover existing character compatibility: local records, JSON, PDF and ZIP backups (PDF/ZIP round trips passed in Node).
- [x] 1.4 Audit and harden player vault and DM session synchronisation (payload round-trip tests added; live Supabase checks remain pending).

## Phase 2 — Edition architecture
- [x] 2.1 Define per-character edition metadata (stable `editionId`, reserved legacy fallback and separation from schema version).
- [x] 2.2 Introduce per-character, edition-scoped sheet schema versioning (legacy default, future-version preservation and migration policy documented; the edition-specific migration registry/runner was added in Task 2.3).
- [x] 2.3 Create an edition registry for schemas, rules, renderers, validation and import mappings (registry API and initial unconfirmed app profile implemented).
- [x] 2.4 Isolate the current sheet as the first supported edition module (defaults, rules, renderer and creator moved behind the profile; app dispatch and import paths wired through the registry; focused tests passed).

## Phase 3 — Creation and settings
- [x] 3.1 Add a registry-driven edition selector at the guided character-creation entry point (selected `editionId` is passed to the registered creator and persisted on the new character; publication uncertainty is labelled).
- [x] 3.2 Unify guided creation, blank-sheet creation and app-backup import/restore behind a common creation-method flow (new characters select an edition; restored records retain their embedded edition metadata).
- [x] 3.3 Complete edition-specific wizard integration and rules-driven validation across creation methods (guided and blank creation now share a registry-backed normalize/validate/schema-stamp gate; imported payloads already use the same edition schema checks).
- [x] 3.4 Add per-character edition settings and guarded edition changes (inspection and eligibility UI implemented; conversion requires a reviewed profile pair).

## Phase 4 — PDF ingestion
- [x] 4.1 Detect ordinary PDFs, AcroForms, XFA forms and image-only/scanned PDFs (PDF.js integration and fixture verification complete).
- [x] 4.2 Extract standard AcroForm fields and values.
- [x] 4.3 Extract ordinary PDF text and useful positional information.
- [x] 4.4 Map extracted values into the selected edition schema.
- [x] 4.5 Flag unknown, missing and ambiguous fields.
- [x] 4.6 Validate mapped values against edition rules.

## Phase 5 — Import review and conversion
- [x] 5.1 Build an import preview.
- [x] 5.2 Allow manual correction before saving.
- [x] 5.3 Create an interactive character from confirmed import data.
- [x] 5.4 Add explicit edition conversion (workflow tested with synthetic profiles only, no production pair registered).
- [x] 5.5 Preserve source data and require confirmation for lossy conversion.

## Phase 6 — Player/DM integration
- [x] 6.1 Preserve edition metadata in player synchronisation.
- [x] 6.2 Update Supabase data contract where needed (migration 012 committed, not deployed).
- [x] 6.3 Make DM dashboard edition-aware.
- [x] 6.4 Run cross-application regression tests.

## Primary ruleset — confirmed 2026-12-18
Mage: The Ascension Second Edition (2nd Edition) and its core rules are the authoritative target for this project, as confirmed by the user. Retain the existing app profile and M20 as separate supported profiles. Confirmation of the campaign ruleset does not establish that every field in a legacy sheet conforms to Second Edition. Do not relabel, migrate, or change the runtime default until a verified Second Edition module and compatibility plan are available.

## Phase 7 — Second Edition primary ruleset (active)
- [x] 7.1 Record Second Edition as the primary ruleset; revise project priorities and preserve existing profiles.
- [x] 7.2 Verify the Second Edition core source, character sheet, creation tables, advancement, magick, resources and core systems. [Page references and open questions](SECOND-EDITION-RULES.md) include conflicting passages and the unconfirmed printing number.
- [ ] 7.3 Audit the existing app and M20 against Second Edition; distinguish core rules, campaign adaptations, schema differences, and compatibility requirements.
- [x] 7.4 Implement a distinct Second Edition schema, renderer, creator and edition registry profile with verified PDF mappings. Keep existing IDs unchanged.
- [ ] 7.5 Implement and validate Second Edition core creation, advancement and gameplay rules. Document coverage and unresolved core mechanics; keep optional rules separate.
  - [x] 7.5.1 [Audit all 45 Sphere ranks](SECOND-EDITION-SPHERES.md), update the shared player reference and record source conflicts.
  - [x] 7.5.2 [Audit spells, rituals and casting](SECOND-EDITION-CASTING.md) against the ranks, conjunctions and magick charts.
  - [x] 7.5.3 [Correct creation limits and implement Second Edition experience spending](SECOND-EDITION-ADVANCEMENT.md).
  - [x] 7.5.4 [Audit combat, wounds and recovery and implement per-character tracking](SECOND-EDITION-COMBAT.md).
  - [x] 7.5.5 [Align Oracle and Cassandra with WW4300 and add optional character checks](SECOND-EDITION-ADVISORS.md).
- [x] 7.6 [Review and test directional conversion, source preservation, loss consent and the preferred Second Edition choice](SECOND-EDITION-CONVERSION.md).
- [ ] 7.7 [Release validation plan and acceptance tests](RELEASE-VALIDATION.md). [Local findings](PHASE-7.7-RESULTS.md). No production rollout without separate approval.
  - [x] 7.7.A Implement account isolation and repeat the local account-switch tests. Hosted confirmation remains open.
  - [x] 7.7.B Protect vault backups from stale updates locally. Stage migration 015 with compatible clients before rollout.
  - [x] 7.7.C Prevent mismatched session metadata from older writers locally. Test migration 016 with installed clients in staging.
  - [x] 7.7.D Verify updated legacy clients locally. Keep unmodified clients isolated from mixed rosters.
  - [x] 7.7.E Repeat regressions after fixes. All four updated builds passed local checks.
  - [x] 7.7.F Verify isolated hosted database, revision guards and synthetic 2E transfers.
  - [ ] 7.7.F Complete signed-in staging, recovery and device validation.
  - [x] 7.8 Add DM rewards, persisted notifications and item acceptance for linked Second Edition characters. Test the database in staging and clients locally.

Phase 7 is the active priority. The earlier M20 work is retained as optional edition support; its final layout audit remains open but deferred.

## Follow-up beyond the original 27 checkpoints — M20 (optional edition)

- [x] Verify the standard M20 schema, creation rules and validation against the core rulebook. Document source references and optional rules separately. [Initial allocation checks and source audit](M20-RULES.md) complete. Standard ledger verified within the documented scope. Optional systems and deferred prices excluded.
- [x] Build and test a distinct profile with its own defaults, creator, renderer, validation and PDF mapping. Verified generated standard and interactive fixtures. Publisher layout checks remain pending. Preserve unsupported DM views until the DM renderer supports M20.
- [x] Review each source field as a direct mapping, a player choice or an omission. Test custom fields, conflicting values and experienced characters. Do not equate ratings by position.
- [x] Enable the forward converter only after validating the mapping and loss report. Test consent, cancellation, separate-copy creation, backup and sync round trips. Keep the source unchanged. (Verified locally with simulated sync. Staging and Android remain separate checks.)

### Final M20 task — Resolve OCR gaps on pages 249 and 253

Deferred while Phase 7 takes priority. The user has supplied legible screenshots of both pages; final layout reconciliation and regression tests remain outstanding.

- [ ] When M20 work resumes, check the supplied legible copies of both pages, correct affected mappings and costs, and record the results in [the rules audit](M20-RULES.md) and TEST-LOG.md. Continue earlier work using verified rules only.

The supplied p. 253 screenshot resolved the two outstanding prices; the creator and XP reference now implement both. Keep this checkpoint open until the printed p. 249 layout has been checked against both PDF import paths.

**Page 249.** Compare the printed sheet with the implemented field names, grouping and track layout. Correct any discrepancies and retest ordinary and fillable PDF mapping.

**Page 253.** Verify the Freebie Points and Experience Costs tables, especially the Attribute price per dot and obscured experience multipliers. Confirm units, caps and exceptions. Add regression tests for corrected values and run the player suite and production build before closing this task.
