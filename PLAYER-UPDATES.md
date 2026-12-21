# Mage Player updates

| Source branch | Android package | Update branch |
| --- | --- | --- |
| gpt-fork | com.magesheet.ascension.gptfork | mage-player-public-updates |
| staging | com.magesheet.ascension.staging | mage-player-staging-updates |

Both packages use the shared Mage staging Supabase project. Local vaults are separate. The main branch and the legacy APK are independent of these releases.

## Publishing

1. Commit changes to the intended source branch. Ordinary pushes do not publish updates.
2. To publish a compatible web change, increment the file .github/player-web-release on that branch. Review release markers when promoting a change between branches. The Player web update workflow runs on the push.
3. The workflow runs tests, builds web assets with the shared publishable key, and commits only latest.json and bundle.zip to the matching update branch. Both files are public. A rerun retains its version number. Publish another commit for a new version.
4. For shell changes, increment .github/player-shell or dispatch Build APK on the intended branch. New Android code requires an APK. Neither web update workflow runs Gradle.
5. After the release job succeeds, open Settings and use Check for updates. GitHub may cache the manifest and archive separately for a few minutes. A checksum mismatch leaves the installed version untouched.

## Compatibility and recovery

Publish only web changes compatible with the v1 shell and its saved data. Changes to Java, Capacitor plugins, Android permissions, signing, launcher assets or other native resources require a new APK. Avoid irreversible data migrations in web releases.

The web update has the app's existing privileges. The client trusts this repository over HTTPS and compares the ZIP with the SHA-256 digest in its manifest. The checksum detects inconsistent files. Anyone who can write both files can replace the code, so restrict write access to the release branches. There is no independent release signature.

The first launch of a downloaded version uses a pending flag. A launch that fails before React confirms startup returns to the last confirmed version on restart or after the startup timeout. Restore bundled version switches the interface back without clearing account storage. Back up characters before changing APK installations, particularly with debug signatures.

Validate installation with a disposable character. Check the version after restart, open the sheet offline, re-export the character and verify the previous data. Test Restore bundled version and then reinstall the update.
