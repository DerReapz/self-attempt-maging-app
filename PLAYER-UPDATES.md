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

## Compatibility and recovery

Publish only web changes compatible with the v1 shell and its saved data. Changes to Java, Capacitor plugins, Android permissions, signing, launcher assets or other native resources require a new APK. Avoid irreversible data migrations in web releases.

The web update has the app's existing privileges. The client trusts this repository over HTTPS and compares the ZIP with the SHA-256 digest in its manifest. The checksum detects inconsistent files. Anyone who can write both files can replace the code, so restrict write access to the release branches. There is no independent release signature.

The first launch of a downloaded version uses a pending flag. A launch that fails before React confirms startup returns to the last confirmed version on restart or after the startup timeout. Restore bundled version switches the interface back without clearing account storage. Back up characters before changing APK installations, particularly with debug signatures.

Validate installation with a disposable character. Check the version after restart, open the sheet offline, re-export the character and verify the previous data. Test Restore bundled version and then reinstall the update.
