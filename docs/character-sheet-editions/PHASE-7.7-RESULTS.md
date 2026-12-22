# Phase 7.7 · Release validation · 20 December 2026

**Hold the shared rollout.** Four release blockers were reproduced. The existing automated suites pass but do not cover all interactions between clients. The original baseline was local. See the hosted follow-up below.

## 7.7.F · Hosted database verified on 20 December 2026

The isolated mage-staging project passed all 12 catalogue checks after schema.sql, explicit authenticated grants and migrations 012–016. The hosted transaction used two synthetic player identities and one DM under the authenticated database role. It confirmed private vault isolation, stale save rejection, blocked direct writes, protection against unversioned shared updates and DM access to two shared characters. A pending 2E offer left five potions with the sender. Accepting three twice left two carried and four owned by the recipient, who began with one. Rollback left zero profiles. The backend includes staging-grants.sql, staging-preflight.sql and staging-smoke.sql under supabase/tests. The snapshot restore and upgrade rehearsal ran locally.

Real sign-in, email recovery, live Realtime delivery, concurrent clients, offline reconnects, hosted restore, installed Android and live provider checks remain open. Keep production unchanged. Legacy compatibility patches under compat require separate builds.

## Follow-up · 7.7.E

**Local regression passed. Proceed to isolated staging only.** All four updated web clients compiled. The five automated suites recorded 257 passes, with some coverage shared between builds. All 79 browser scenarios passed after correcting two outdated test selectors. The upgrade sequence passed 26 database checks. The detailed [test log](TEST-LOG.md) separates those results from negative controls.

| Original issue | Retest on updated builds |
| --- | --- |
| Account switching | Same-ID characters, guest storage, return to the original account and reload with an unavailable vault stayed isolated. |
| Stale backups | The newer server copy survived replay. The local draft stayed available until a confirmed restore. |
| Mismatched shared sheets | A passive legacy write was rejected. Explicit switches kept the name, source, edition, schema and sheet together. |
| Mixed roster crashes | The updated legacy player exposed read-only data and uploaded only editable profiles. Both DM builds handled legacy, 2E and M20. |

The legacy compatibility builds are separate patches. Deploying the fork alone does not update installed clients. Keep unpatched versions isolated and leave the live database unchanged until 7.7.F and release review.

## Follow-up · 7.7.D

**Local retest passed for finding 4 on separate updated legacy builds.** The original main snapshots remain unchanged. Both failed when opening newer editions. The original player also published passively. The compatibility changes are separate from the fork. They require an app update.

The updated legacy player opens legacy sheets in its existing editor. Newer editions and unsupported versions are read-only, available as saved data and included in local exports. Cloud uploads and chronicle publishing from this player are restricted to editable legacy sheets. The updated DM dashboard shows the dedicated 2E view and a read-only fallback for M20. The original legacy creation rules have not been reclassified as 2E.

**Release gate.** Keep unmodified installs away from mixed data. Require compatible clients or separate deployments. Stage 015 and 016 with matching applications. No new migration is needed for D. Test actual installed builds, native storage and the account upgrade path before authorising any rollout.

## Follow-up · 7.7.C

**Local retest passed for finding 3.** Before the fix, the captured main player request replaced Second Mage’s sheet with Legacy Ada while retaining the 2E edition and source ID. After migration 016 the same request failed and all shared fields remained intact. The DM could still read Second Mage as 2E.

An untagged character can still receive old session writes. Once it has a source, edition or schema version, a player update requires a matching revision and complete metadata. Push Now shows the shared and proposed characters before switching. A change during confirmation requires a fresh review. On a conflict, review the shared sheet with the DM before deciding whether to replace it.

**Hold rollout.** Stage 016 after 015 with the updated player. Older clients cannot update tagged rows. The 015 vault restriction still applies. No existing mismatched records were repaired. Finding 4 was subsequently retested on updated legacy clients in 7.7.D.

## Follow-up · 7.7.B

**Local retest passed for finding 2.** Manual backup, autosave and offline recovery now compare the last acknowledged server revision. Both captured direct writes failed against migration 015 and the newer notes survived. Confirmed transfers rotate the revision too. A clean manual backup leaves it unchanged.

**Conflict recovery.** The local draft stays on the device and the other copy remains in the vault. On Characters, use JSON for the affected character to keep the draft separately. Open Cloud (error), select Overwrite Local for that character and confirm only if the cloud copy should replace it. Review and reconcile any wanted local changes from the export. There is no automatic field merge. Force pull can discard local-only data.

**Release hold.** The candidate needs migration 015 after 014. Existing players can still read their own vault but cannot write directly after 015. Upgrade both clients or isolate their databases before shared deployment. Never enable the old unconditional write path as a fallback. Rehearse backups and rollback on an isolated staging copy. Validate two real devices, simultaneous tabs, storage pressure, offline reconnect and installed Android. Finding 3 was subsequently retested in 7.7.C.

## Follow-up · 7.7.A

**Local retest passed.** The findings below describe the original test run. The local player now uses the Supabase user ID for character storage and chronicle links. Identity changes remount the account UI and invalidate queued writes, old subscriptions and delayed restores. A cached session can reopen its own local roster without a vault response.

The two original account-switch scenarios now show neither the previous character nor a write to the second account. Same-ID rosters and return to the original account passed at 375 and 1280 px. See the [test log](TEST-LOG.md). No existing server records were inspected or repaired.

**Upgrade guidance.** The earlier shared storage key does not establish ownership. Its contents remain visible in signed-out mode on that device. Export the desired device-only characters while signed out, then sign in and import the backup explicitly. Check the cloud roster first to avoid duplicates. Reconnect the intended chronicle and configure backup destinations or API keys separately for each account. Treat signed-out data as shared by anyone using that browser profile.

**Still to verify.** Test two real staging users with separate email addresses, sign-out during a pending save, returning after a restart, simultaneous tabs, loss of network and installed Android. Confirm that no private character or link crosses accounts. Local key separation does not encrypt device storage. Finding 2 was subsequently retested in 7.7.B.

## Scope

The player and DM candidates were gpt-fork 18f27d7 and 2a7e003. The comparison builds were player main 1efe6ca and DM main 294549f. The actual installed versions have not been established. The earlier test kit also includes a modified legacy player. Its results are separate from the unmodified main observations below.

The tests used artificial accounts and characters, Chromium with intercepted requests, local builds with test settings, and disposable PostgreSQL via PGlite with simulated authentication. For database replays we substituted local user and session IDs, applied migrations 012–014, and modelled a merge updating only fields supplied by the client. Hosted PostgREST and Realtime behaviour still require staging confirmation.

## Release blockers and retests

### 1. Switching accounts can copy characters between vaults · Critical · 7.7.3

Sign in as A with a populated vault, let the device load the character, sign out in Settings, then sign in as B with an empty vault in the same browser. Do not edit a character or select backup.

The old roster stayed visible. The player sent a player_characters write for A’s character with B as player_id. Repeated independently with a legacy sheet and a Second Edition sheet. These were intercepted requests. No actual personal data was transmitted. Database row isolation alone cannot prevent an app sending a valid write under the wrong account.

Review src/lib/vault.js onSignedOut, onSignedIn and pullVaultNow, the shared mage_chars key, and session links. Isolate local records, pending work and links by account. Preserve offline data and require an explicit decision about unowned local sheets. Retest switching in both directions, restarting offline and signing out with an upload pending. B must see and upload none of A’s characters. A must recover the original intact.

### 2. Stale manual backups can overwrite newer notes · Critical · 7.7.2

Load a legacy record on device A at 16:00 UTC. Model device B changing its notes at 16:01 UTC without A receiving the update. Click Backup to Cloud on A. Both player builds sent a POST followed by a HEAD count. Replaying the captured writes separately against a row containing B’s newer notes restored the older notes and timestamp. Local same-ID file restore protections do not cover this path.

Review pushAllVault and upsertCharacter. Require an atomic comparison with the last known server revision, including the path used by legacy writers. Surface conflicts and retain both versions until resolved. Retest manual backup, delayed autosave, reconnect, delete and edit races. Verify field values and revisions, not just row counts.

### 3. A passive legacy write can mismatch session content and edition · Critical · 7.7.1

Link a legacy character locally. Switch the shared session to a 2E character elsewhere. Open the unmodified main player with the legacy link and let the vault load without editing. It submitted a characters write without source_char_id, edition_id or schema_version. On replay the row held Legacy Ada’s sheet with Second Mage’s ID and a 2E tag. The fork sent no passive writes in the equivalent tests. Explicit fork legacy → 2E → legacy transitions kept metadata aligned.

Prevent older writers from replacing a tagged session unless they can supply and verify its source, edition and revision. If that cannot be guaranteed, isolate legacy writes. Repeat against staging with the actual installed build. Confirm the same result after an inventory transfer and reconnect.

### 4. Legacy clients fail on newer editions · High · 7.7.1

Load a mixed vault or campaign, then open 2E and M20 sheets separately. The unmodified main player displayed its application error screen. The main DM dashboard failed when treating numeric Arete as an array. Both main builds handled legacy sheets. The fork player opened all three. The fork DM rendered legacy and 2E, including XP, combat and conversion notes, and provided an M20 read-only fallback.

Keep newer sheets out of unsupported clients until safe read-only handling or version separation is verified. Confirm unsupported records round-trip without changes.

## Initial test evidence before fixes

| Check | Local outcome |
| --- | --- |
| Fresh Node suites | Player 189/189, DM 12/12, cross-app 3/3. No skips. |
| Builds | Both gpt-fork and both main web builds succeeded with test configuration. |
| Broad browser regression | 75 of 79 initially passed. Three checks used obsolete selectors. Guided M20, Spells and Sphere coverage passed in targeted reruns. The original DM M20 failure was reproduced. This suite included a patched legacy fixture. The unmodified main matrix and newly identified blockers are additional checks. |
| 2E player | Blank and guided creation, XP, conversion, cancellation, original preservation, combat, healing, save and reopen passed. All 45 Sphere ranks and the overview passed at two widths. |
| Recovery | Local JSON, embedded PDF and ZIP collision tests, failed-storage handling, offline editing and newer-local sync checks passed. Stale remote overwrite failed separately. |
| Database and permissions | 26 baseline database checks passed, including isolation, deletion locks and stale linked-edit protection. The additional mixed-writer tests exposed the failures above. |
| Inventory | 2E → 2E and 2E → legacy database scenarios passed. Covered permissions, pending state, decline, cancel, partial and whole transfers, repeated acceptance, stale items and inventory revision protection. Mocked popup flows passed at 375 and 1280 px for legacy and 2E. |
| Authentication and advisors | Simulated signup, confirmation, recovery and email changes passed for both candidates. Oracle and Cassandra passed mocked API and clipboard checks. Account switching failed separately. |

## Remaining gates · 7.7.4–7.7.6

Repeat the four local retests against hosted staging before release. Use isolated hosted staging for actual installed versions, two signed-in players and a DM, real email delivery, account recovery, concurrent offers, disconnects, Realtime and rollback rehearsal. Run installed Android file, restart and recovery checks and live provider checks with synthetic inputs. Local browser dimensions do not validate native behaviour. The database portion is now verified separately. Android and live provider checks are pending. No production release approval.
