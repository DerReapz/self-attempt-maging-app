# Player Staging web updates

The Android shell for com.magesheet.ascension.staging checks the mage-player-staging-updates branch on startup when Settings mounts. Settings also has a manual check. Installation requires a tap and a restart. The original APK remains available through Restore bundled version.

## Publishing

- Keep normal development on gpt-fork. These commits do not publish an update.
- For an approved web release, advance mage-player-staging-release to the exact tested gpt-fork commit. Create this branch on the first approved release. Use a fast-forward push. The Player staging web update workflow runs on that push.
- The workflow runs tests, builds web assets with the staging publishable key, and commits only latest.json and bundle.zip to mage-player-staging-updates. Both files are public. A workflow rerun retains its version number. Publish another commit for a new version.
- Check that the release job succeeded, then use Check for updates on a staging phone. GitHub may cache the manifest and archive separately for a few minutes. A checksum mismatch leaves the installed version untouched.
- Validate installation with a disposable test character. Check the version after restart, open the sheet offline, re-export the character and verify the previous data. Test Restore bundled version and then reinstall the update.

## Compatibility and recovery

Publish only web changes compatible with the v1 shell and its saved data. Changes to Java, Capacitor plugins, Android permissions, signing, launcher assets or other native resources require a new APK. Keep production and DM releases separate. Avoid irreversible data migrations in web releases.

The web update has the app's existing privileges. The client trusts this repository over HTTPS and compares the ZIP with the SHA-256 digest in its manifest. The checksum detects inconsistent files. Anyone who can write both files can replace the code, so restrict write access to the release branches. There is no independent release signature.

The first launch of a downloaded version uses a pending flag. A launch that fails before React confirms startup returns to the last confirmed version on restart or after the startup timeout. Restore bundled version switches the interface back without clearing account storage. Back up characters before changing APK installations, particularly with debug signatures.
