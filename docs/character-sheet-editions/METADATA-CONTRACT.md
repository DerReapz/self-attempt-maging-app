# Character Edition Metadata Contract

Status: confirmed in Task 2.1 (2026-12-15).

## Character record shape

The canonical local character wrapper is:

```js
{
  id: "local-character-id",
  createdAt: 0,
  updatedAt: 0,
  editionId: "mage-ascension-unconfirmed",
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

## Separation from schema version

`editionId` answers: "Which rules edition/profile does this character use?"

`schemaVersion` answers: "Which serialized data shape/version is this sheet payload encoded with?"

They are independent. A given edition may evolve through multiple schema versions, and two editions may share some fields without being the same edition. The `schemaVersion` field and migration rules are intentionally defined in Task 2.2.

## Normalisation and persistence

- `createCharacterRecord()` supplies the reserved fallback when no edition is provided.
- `normalizeCharacterRecord()` adds the fallback to old records without mutating the original object.
- An explicit valid `editionId` survives normalisation, including a valid ID unknown to the current client.
- A raw legacy sheet receives the fallback; any similarly named field inside the raw sheet is not treated as wrapper metadata.
- JSON/PDF backups carry the wrapper metadata locally.
- The current Supabase player-vault and DM-session contracts do not persist the complete outer metadata. Cross-device and DM propagation of edition identity remains Phase 6 work and must not be represented as complete in Task 2.1.

## Deferred decisions

- Confirm the exact published rules edition represented by the current sheet.
- Define the schema version default and migration policy (Task 2.2).
- Define labels, descriptions, capabilities and renderers in the edition registry (Task 2.3).
- Define how unsupported edition IDs are presented in the player and DM applications.
