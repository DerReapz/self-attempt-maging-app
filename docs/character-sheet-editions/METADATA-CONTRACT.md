# Character Edition Metadata Contract

Status: edition identity, schema version, registry and initial edition-module contracts confirmed in Tasks 2.1–2.4 (2026-12-15).

## Character record shape

The canonical local character wrapper is:

```js
{
  id: "local-character-id",
  createdAt: 0,
  updatedAt: 0,
  editionId: "mage-ascension-unconfirmed",
  schemaVersion: 1,
  sheet: {
    // Edition-specific character data.
  }
}
```

`editionId` belongs to the outer character record. It identifies the rules edition/profile selected for that character. It is not a sheet field and must not be inferred by inspecting sheet keys.

## Edition identifier

- Type: non-empty string.
- Format: lowercase kebab-case slug matching `^[a-z0-9]+(?:-[a-z0-9]+)*$`.
- Meaning: permanent machine identifier, not a human-readable label.
- The ID must remain stable if an edition's display name changes.
- Display names, publication details, schema defaults, creation flows, renderers and validation belong in the edition registry (Task 2.3), not duplicated on each character record.
- Unknown but syntactically valid IDs are preserved by clients that do not yet support them. A client must not silently rewrite a valid unknown ID to its own default.

## Reserved fallback

`mage-ascension-unconfirmed` is the reserved fallback identifier for the existing in-app Mage: The Ascension sheet where the exact published rules edition has not yet been confirmed.

This ID deliberately expresses uncertainty. It is not an assertion that the sheet matches a specific published edition.

The fallback is applied when:
- a newly created character has no explicitly selected edition yet;
- an older canonical wrapper has no `editionId`;
- a legacy raw-sheet record is wrapped;
- an `editionId` value is blank or does not meet the identifier format.

No rules edition is inferred from attributes, skills, spheres, tracks, field names or the apparent age of the record.

When edition selection is implemented in Phase 3, the selected registry ID will replace the fallback for characters created under a confirmed edition. Existing fallback records will remain unclassified until the user or a verified migration explicitly identifies their edition.

## Schema version contract (Task 2.2)

`editionId` answers: "Which rules edition/profile does this character use?"

`schemaVersion` answers: "Which serialized data shape/version is this sheet payload encoded with?"

They are independent. A given edition may evolve through multiple schema versions, and two editions may share some fields without being the same edition.

- Location: outer character wrapper, next to `editionId`; it versions the serialized `sheet` payload, not the wrapper itself.
- Type: positive safe integer (`Number.isSafeInteger(value) && value >= 1`).
- Scope: interpreted within the selected `editionId`; version 2 for one edition need not have the same shape as version 2 for another.
- Default: `1`, the legacy/bootstrap baseline for records that predate explicit schema metadata. It is not a declaration that every future edition will use the same current schema.
- Missing or invalid values: resolve to `1` during normalisation. A raw legacy sheet's own similarly named field remains sheet data and is not promoted to wrapper metadata.
- Future versions: valid explicit versions are preserved even when higher than the current client's known version. Older clients must not clamp them to a locally supported value or rewrite them to version 1.
- Backup format: the JSON envelope's top-level `version` continues to describe the backup container format. It is independent of each character's `schemaVersion`.

### Migration policy

Migrations are edition-specific and must be registered against an exact `editionId` and source version. They should be deterministic, explicit, sequential and non-destructive: apply a migration only when the exact next step is available; never guess a conversion, silently downgrade, or discard unknown fields. Preserve the original payload until a migration has succeeded and the migrated record has been safely saved.

Task 2.2 introduces and persists the version field and its validation/default rules. The edition registry owns each edition's supported/current version and migration functions. The player/DM editing paths must later prevent an older client from writing over an unsupported future schema; that guard is not claimed complete by this metadata task.

## Normalisation and persistence

- `createCharacterRecord()` supplies the reserved fallback when no edition is provided.
- `normalizeCharacterRecord()` adds the edition fallback and schema-version default to old records without mutating the original object.
- Valid explicit `schemaVersion` values, including future versions, survive normalisation unchanged.
- An explicit valid `editionId` survives normalisation, including a valid ID unknown to the current client.
- A raw legacy sheet receives the fallback; any similarly named field inside the raw sheet is not treated as wrapper metadata.
- JSON backups and app-generated PDF payloads carry the wrapper metadata locally, including `editionId` and `schemaVersion`.
- The player application blocks editor dispatch for unknown edition IDs, valid future schema versions and schema versions that require migration. Missing or invalid schema-version values still resolve to version 1 under the legacy compatibility contract; malformed character records that cannot be normalised are not opened. Unsupported editions are not silently opened using the current profile.
- The current Supabase player-vault and DM-session contracts do not persist the complete outer metadata. Cross-device and DM propagation of edition identity remains Phase 6 work and must not be represented as complete in Task 2.1.

## Deferred decisions

- Confirm the exact published rules edition represented by the current sheet.
- Verify the current app profile against the exact published Mage rules edition before assigning a more specific public edition identity.
- Add additional edition modules only when their schemas, rules, creation flows, renderers and import mappings can be independently specified and tested.
- Extend DM and cloud-vault metadata persistence in Phase 6.

## Phase 6 update (supersedes the earlier sync limitation once migration 012 is deployed)
Player vault and session writes include edition_id and schema_version beside the raw sheet. Session shares include source_char_id. Explicit remote metadata travels with the sheet. Legacy rows without it retain compatible local metadata, otherwise use the documented fallback. No provenance, PDF originals or arbitrary wrapper fields are uploaded. Legacy schemas can accept only unconfirmed v1 writes. Other profiles and versions require migration 012.
