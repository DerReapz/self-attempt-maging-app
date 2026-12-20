# Phase 7.7 · Release validation

Planning checkpoint · 20 December 2026 · No production rollout approved

**First decision** — Can the installed legacy build and gpt-fork share a Supabase project without either overwriting a newer character, misreading another edition or duplicating an inventory transfer? Treat shared writes as unverified until tested with the actual installed versions.

## Baseline

| Component | Tested gpt-fork revision | Local checks |
| --- | --- | --- |
| [Player](https://github.com/DerReapz/self-attempt-maging-app/commit/6a7a60663db78d35b602b2372b0e7c76f7755f8b) | 6a7a606 | 189 passed |
| [DM](https://github.com/DerReapz/mage-app-dm-backend/commit/2a7e003bd36c8f3bac74a7b9804d0d2c93d2357d) | 2a7e003 | 12 passed |
| Player and DM edition checks | Same pair | 3 passed |

The [player workflow](https://github.com/DerReapz/self-attempt-maging-app/actions/runs/50576239181) passed. No push workflow result was returned for the DM revision. These checks cover local logic and simulated payloads. Repeat them for changed code and record the new revisions.

## Work sequence

| Step | Exercise | Evidence needed to close |
| --- | --- | --- |
| 7.7.1 · Old and new clients | Identify the actual installed player and DM builds. Compare their read and write paths against the candidate builds. Replay the matrix below locally, then in isolated hosted staging. | Before and after records for every pairing. Unsupported writes leave both sheet and metadata intact. Any unknown or unsafe writer blocks a shared rollout. |
| 7.7.2 · Backup and offline recovery | Restore JSON, embedded PDF and ZIP backups into empty and occupied rosters. Retry a stale restore, interrupted save, offline edit and reconnect. | No silent replacement, duplicate sync or lost notes. Cancel leaves the roster unchanged. Confirmed conflicting restores use new IDs. |
| 7.7.3 · Accounts and DM sessions | Use two synthetic players and a DM. Verify account recovery, vault isolation, session join, character switching, disconnect and reconnect. Inspect 2E combat, XP and conversion notes visible to the DM. | Only intended recipients see shared data. Session rows retain the correct source ID, edition, version and sheet. No stale or cross-account writes. |
| 7.7.4 · Inventory offers | Send a partial stack and a whole item. Test popup acceptance, decline, repeated acceptance, concurrent spending and reconnect. | No transfer before acceptance. Exactly one debit and credit on acceptance. Quantities across both characters remain constant. Decline or stale offers leave both unchanged. |
| 7.7.5 · Player and device regression | Repeat creation, editing, conversion, combat, recovery and backup on desktop and installed Android. Check general and opted-in advisor modes with synthetic data. | Reopen the app after each critical save. Confirm readable sheets, working files and unchanged originals. Record actual provider results separately from mocks. |
| 7.7.6 · Release decision | Review failed and untested cases, reproduce fixes, rehearse rollback and reconcile open 7.3 and 7.5 items. | List supported build combinations, remaining limitations, verified recovery path and release recommendation. Production rollout needs a separate decision. |

## First test matrix

Use disposable characters with distinct names, known inventories and dated notes. Keep a copy of each original before the run. Use isolated test accounts and verify the project target before staging writes. Record the installed versions, staging migration state and access policies. Check migrations 012–014 by their actual objects and behaviour before proposing any SQL changes.

| Scenario | Pass condition |
| --- | --- |
| Old player saves legacy, new player edits, old player submits stale copy | Newer notes and sheet data survive or an explicit conflict prevents the overwrite. |
| New player creates 2E or M20, old player opens or syncs the roster | Unsupported records remain intact. No default legacy values written into a newer sheet. |
| Same session switches legacy → 2E → legacy with old and new DM readers | Character ID, source ID, edition, version and content agree after every switch. An unsupported DM view fails safely. |
| Convert a linked legacy character to 2E, then restore the old backup | Original session link remains intact. Copy IDs remain distinct and no inventory moves between records. |
| Player disconnects during a pending offer, then an older client saves | Reconnection cannot reverse a completed transfer or duplicate the item. |

For each case log the build pair, environment, synthetic fixture, action, expected result, actual result, evidence and retest status in the [test log](TEST-LOG.md). Redact identifiers, credentials and recovery links. Keep unrun cases open.

**Stop conditions** — Any silent overwrite, edition mismatch, unauthorised access, inventory imbalance or failed recovery blocks shared deployment. If a legacy writer cannot be made safe, evaluate isolating its writes or keeping builds separate. Rehearse recovery in staging before deciding. Reverting an app build alone cannot recover overwritten data.
