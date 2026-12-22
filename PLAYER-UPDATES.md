# Mage Player updates

| Release | App name | Source branch | Android package | Update branch |
| --- | --- | --- | --- | --- |
| [full] public | Mage Player [full] | gpt-fork | com.magesheet.ascension.gptfork | mage-player-public-updates |
| [test] staging | Mage Player [test] | staging | com.magesheet.ascension.staging | mage-player-staging-updates |

The labels are display names only. Package IDs, channel IDs and update branches are unchanged, so installed apps keep receiving their own updates.

Both packages use the shared Mage staging Supabase project. Local vaults are separate. The main branch and the legacy APK are independent of these releases.

## Publishing

1. Develop on staging. Ordinary source edits do not publish updates. Increment .github/player-web-release there to publish an experimental candidate. Wait for the regression and Player web update workflows to pass.
2. Verify the candidate on the experimental app. Check installation, restart, offline access and character persistence. Keep gpt-fork unchanged during testing. After verification, fast-forward gpt-fork to that exact staged commit. Do not create a merge commit or edit the release marker on gpt-fork.
3. Public delivery reruns tests and requires the published staging commit and matching web file digest, excluding only the per-channel build number. Each channel publishes only latest.json and bundle.zip. Re-stage any changed candidate before promoting it.
4. For shell changes, increment .github/player-shell or dispatch Build APK on the intended branch. New Android code requires an APK. Neither web update workflow runs Gradle.
5. After the release job succeeds, tap Update now on the roster. Later defers that version for this session. Settings retains manual checks and installation. Builds predating the banner need one manual update in Settings. GitHub may cache the manifest and archive separately for a few minutes. A checksum mismatch leaves the installed version untouched.

## APK updates

From 2.2.0, Update now also installs new APKs. Build APK publishes the APK and apk.json to mage-player-staging-apk or mage-player-public-apk. The app checks there first, then for a web update. It downloads the APK, checks its SHA-256, package and version code, and hands it to Android, which asks the user to confirm. The DM app works the same way from mage-dm-staging-apk in its own repository, and has no web updates.

Every APK is signed with one permanent key, held in the MAGE_SIGNING_KEY secret of both repositories: a base64 PKCS12 file whose password and alias are Android's debug defaults, so the file itself must stay private. The build fails if the certificate differs from native-android/signing-cert.sha256. Android refuses updates signed with any other key, so losing the key means everyone has to reinstall. Apps older than 2.2.0 were signed with throwaway keys and need that one reinstall.

Keep native-android/ApkFeed.java, AppUpdates.java, RecoveryActivity.java and their test, scripts/apk-release.mjs, scripts/release-plan.mjs and its test, src/lib/appUpdates.js, src/lib/versionSync.js, src/components/AppUpdates.jsx and src/components/VersionSync.jsx identical in both repositories.

## Going back to an earlier version

Android never installs a lower version code over a higher one, and uninstalling deletes local characters. So going back means building the older version's code again with a higher code and the same key. It installs like any update and keeps the app's data.

**Every release** is published with the version before it, rebuilt with the next code up. A phone gets it in one of these ways:

- Two starts in a row that never reach the interface open a repair screen made only of Android's own views. A start that hangs opens it after 45 seconds. The app's own crash screens have a **Repair Mage** button for it.
- **Restore previous version** in Settings, under App updates. In the DM app it is below the list of chronicles.
- `Mage-Recovery.apk` on the APK update branch always holds the recovery version, for an app that cannot open at all.

A phone that went back is not offered the faulty APK again, only the next release. To skip a faulty version as the recovery version, add a line such as `recovery 2.2.2` to the release marker file, or `recovery none` to publish without one. Remove the line for the release after.

**Mass rollback** moves everyone, in both apps:

1. In each repository open **Actions**, then the Build APK workflow, then **Run workflow**. Choose the release branch: `staging` for the [test] player app, `gpt-fork` for the [full] player app and the DM app.
2. Enter the same version, such as `2.2.3`, in both. A version that was never released stops with a list of those available, which is also in the summary of every run.
3. Each app builds and tests that version, then waits up to 45 minutes for the other. If one fails, neither changes.

Once both are published, an app being opened stays locked until it is updated. An app already open shows a warning, saves its work and locks after five minutes. An offline phone keeps working until it reconnects. Android still asks each person to confirm. The requirement stays in later releases, which are otherwise optional. Apps older than 2.2.3 are offered the update but not locked. The rollback does not change the source branch, so fix the fault there before the next release.

**Data.** A build stops if the older version cannot open, keep and back up characters saved by the newer one (scripts/check-rollback.mjs). When a version starts to save a new optional field, add a character that uses it to scripts/rollback-characters.mjs. The player app copies every roster on the phone before each update and lists the newest five under **Safety copies** in Settings. Rollbacks never touch the online database, so database changes must keep working with the previous version. The Recovery drill workflow breaks and repairs the app on an Android emulator whenever the Android code changes.

## Compatibility and recovery

Publish only web changes compatible with the v1 shell and its saved data. Changes to Java, Capacitor plugins, Android permissions, signing, launcher assets or other native resources require a new APK. Avoid irreversible data migrations in web releases.

The web update has the app's existing privileges. The client trusts this repository over HTTPS and compares the ZIP with the SHA-256 digest in its manifest. The checksum detects inconsistent files. Anyone who can write both files can replace the code, so restrict write access to the release branches. There is no independent release signature.

The first launch of a downloaded version uses a pending flag. A launch that fails before React confirms startup returns to the last confirmed version on restart or after the startup timeout. Restore bundled version switches the interface back without clearing account storage. Back up characters before changing APK installations, particularly with debug signatures.

Validate installation with a disposable character. Check the version after restart, open the sheet offline, re-export the character and verify the previous data. Test Restore bundled version and then reinstall the update.
