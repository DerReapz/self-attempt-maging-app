# Mage Player updates

| Release | App name | Source branch | Android package | Update tag |
| --- | --- | --- | --- | --- |
| full (public) | Mage Player | main | com.magesheet.ascension.gptfork | mage-player-public-apk |
| test (staging) | Mage Player [test] | staging | com.magesheet.ascension.staging | mage-player-staging-apk |

Full apps before 2.3.6 were called Mage Player [full] and were signed with throwaway keys, so Android needs them uninstalled before the full app can be installed. Back up their characters first.

Both packages use the shared Mage staging Supabase project. Local vaults are separate.

## Publishing

1. Develop on staging. Ordinary source edits do not publish updates. Increment .github/player-shell there to release a new APK to the test app.
2. Verify it on the test app. Check installation, restart, offline access and character persistence.
3. To release the same code to the full app, merge staging into main. The changed .github/player-shell starts Build APK there. Merge the DM repository's staging into main with it, so both full apps have the same version.
4. After the release job succeeds, tap Update now on the roster. Later defers that version for this session. Settings retains manual checks and installation. GitHub may cache the update files for a few minutes.

Interface-only (web) updates ended with 2.3.6. Every update is now an APK.

## APK updates

From 2.2.0, Update now installs new APKs. Build APK publishes the APK and apk.json to the update tag, which replaced a branch of the same name in 2.3.6. Installed apps read it, so never delete it. The app downloads the APK, checks its SHA-256, package and version code, and hands it to Android, which asks the user to confirm. The DM apps work the same way from mage-dm-public-apk (full) and mage-dm-staging-apk (test) in their own repository.

Every APK is signed with one permanent key, held in the MAGE_SIGNING_KEY secret of both repositories: a base64 PKCS12 file whose password and alias are Android's debug defaults, so the file itself must stay private. The build fails if the certificate differs from native-android/signing-cert.sha256. Android refuses updates signed with any other key, so losing the key means everyone has to reinstall. Apps older than 2.2.0 were signed with throwaway keys and need that one reinstall.

Keep native-android/ApkFeed.java, AppUpdates.java, RecoveryActivity.java and their test, scripts/apk-release.mjs, scripts/release-plan.mjs and its test, src/lib/appUpdates.js, src/lib/versionSync.js, src/components/AppUpdates.jsx and src/components/VersionSync.jsx identical in both repositories.

The recorder for automatic transcripts is shared in the same way: native-android/Recorder.java, RecorderService.java, RecorderTest.java and the five Speech files, src/lib/transcripts.js, src/lib/recordingView.js and its test, src/lib/chronicleExport.js and its test, src/components/RecordingBar.jsx and src/components/TranscriptPanel.jsx. How it works and how to set up the server is in supabase/TRANSCRIPTS.md in the DM repository.

So are the notes: src/lib/notebook.js, note.js and noteTree.js with their tests, src/lib/notebookFake.js, and in src/notes/ Notes.jsx, useRowDrag.js, pixels.js and notes.css. How they are stored and shared is in supabase/COMMAND.md in the DM repository. Every release checks the Notebook button and its window with scripts/check-notes.mjs.

## Going back to an earlier version

Android never installs a lower version code over a higher one, and uninstalling deletes local characters. So going back means building the older version's code again with a higher code and the same key. It installs like any update and keeps the app's data.

**Every release** is published with the version before it, rebuilt with the next code up. A phone gets it in one of these ways:

- Two starts in a row that never reach the interface open a repair screen made only of Android's own views. A start that hangs opens it after 45 seconds. The app's own crash screens have a **Repair Mage** button for it.
- **Restore previous version** in Settings, under App updates. In the DM app it is below the list of chronicles.
- `Mage-Recovery.apk` on the update tag always holds the recovery version, for an app that cannot open at all.

A phone that went back is not offered the faulty APK again, only the next release. To skip a faulty version as the recovery version, add a line such as `recovery 2.2.2` to the release marker file, or `recovery none` to publish without one. Remove the line for the release after.

**Mass rollback** moves everyone, in both apps:

1. The full apps roll back together, and so do the test apps. In each repository open **Actions**, then the Build APK workflow, then **Run workflow**. Choose the branch: `main` for the full apps, `staging` for the test apps.
2. Enter the same version, such as `2.2.3`, in both. A version that was never released stops with a list of those available, which is also in the summary of every run.
3. Each app builds and tests that version, then waits up to 45 minutes for the other. If one fails, neither changes.

Once both are published, an app being opened stays locked until it is updated. An app already open shows a warning, saves its work and locks after five minutes. An offline phone keeps working until it reconnects. Android still asks each person to confirm. The requirement stays in later releases, which are otherwise optional. Apps older than 2.2.3 are offered the update but not locked. The rollback does not change the source branch, so fix the fault there before the next release.

**Data.** A build stops if the older version cannot open, keep and back up characters saved by the newer one (scripts/check-rollback.mjs). Characters of an edition that the older version does not have yet, such as Mummy before 2.4.5, stay in its list, locked and unchanged, until the phone updates again. When a version starts to save a new optional field, add a character that uses it to scripts/rollback-characters.mjs. The player app copies every roster on the phone before each update and lists the newest five under **Safety copies** in Settings. Rollbacks never touch the online database, so database changes must keep working with the previous version. The Recovery drill workflow breaks and repairs the app on an Android emulator whenever the Android code changes.

## Web app for iPhones

iPhones cannot install the APK, so the same player app is also published as a website that is added to the Home Screen. The Web app workflow (.github/workflows/web-app.yml) publishes it with every release, to the branch gh-pages:

| Release | Address | Source branch |
| --- | --- | --- |
| full (public) | https://derreapz.github.io/self-attempt-maging-app/ | main |
| test (staging) | https://derreapz.github.io/self-attempt-maging-app/test/ | staging |

GitHub Pages has to be switched on once, after the first run has made gh-pages: **Settings**, **Pages**, **Deploy from a branch**, **gh-pages** and **/ (root)**, **Save**. Never edit gh-pages by hand.

- **Installing:** open the address in Safari, tap Share, then Add to Home Screen, and open Mage from there.
- **Data:** the Home Screen app keeps its own characters, apart from those in Safari. Deleting it deletes them, so sign in to have them backed up to the vault. The test and full apps share one address, so the test app puts `test:` before every name in the storage.
- **Offline:** web/sw.js keeps one complete version on the phone.
- **Updates:** an older copy moves to the new version by itself when it is opened (since 2.4.6), unless something is tapped first or a second window is open. Then the same Update now as in the Android app is offered on the character list.
- **Mass rollback:** the Build APK workflow moves the web app too, and open web apps lock as the APKs do. Versions before the web app cannot be published there; iPhones then stay on the version they have. There is no Restore previous version for a single iPhone.
- **Back** (since 2.4.13), or a swipe from the edge of an iPhone, goes one step back inside Mage, as in the Android app. On the first screen it leaves Mage. See src/lib/webBack.js.
- **Android:** the web app also works there. Android keeps the page above its own buttons but still reports the space they take, so scripts/web-app.mjs leaves that space only on iPhones.
- **Exports** open the iPhone's share sheet, which has Save to Files.
- **Not on iPhones:** listening for transcripts. It is written for Android. Before a recording, players in the web app are asked as well and can answer (since 2.4.24).

scripts/web-app.mjs adds the web parts only when `VITE_WEB_APP` is set, so APK builds are not affected. scripts/check-web.mjs tries the result in Chrome, not in Safari.

## Rulebooks

The Rulebook button at the end of every sheet (src/rulebook) downloads the book that the DM uploaded for that edition, or takes a PDF from the phone. Books stay in the app's IndexedDB on that phone, outside backups and safety copies. Deleting the app deletes them. The test and full web apps share one address and so also share their books. Never put a book into this repository. How sharing works is in supabase/RULEBOOKS.md in the DM repository.

## Compatibility and recovery

Avoid irreversible data migrations.

The client trusts this repository over HTTPS and compares the download with the SHA-256 digest in its manifest. The checksum detects inconsistent files. Anyone who can write both files can replace the code, so restrict write access to the release branches. There is no independent release signature.

The first launch of a downloaded version uses a pending flag. A launch that fails before React confirms startup returns to the last confirmed version on restart or after the startup timeout. Restore bundled version switches the interface back without clearing account storage. Back up characters before changing APK installations, particularly with debug signatures.

Validate installation with a disposable character. Check the version after restart, open the sheet offline, re-export the character and verify the previous data. Test Restore bundled version and then reinstall the update.
