# Second Edition creation and XP

Phase 7.5.3 · 20 December 2026 · [Checkpoint](STATUS.md) · [Source audit](SECOND-EDITION-RULES.md)

All references use printed WW4300 pages. Add 17 for the supplied PDF.

## Using the XP panel

Open a 2E character and select **XP** above the four sheet tabs. Record the unspent opening balance or a new Storyteller award once, with an optional session note. Choose a trait, review the current rating, cost and remaining XP, and confirm any story prerequisites. **Spend** buys one dot. The XP history records the UTC date, change, trait progression, any discount or Seeking outcome and optional note.

The Experience text on Sheet I remains available as notes. Imported text might contain lifetime totals, previous spending and session numbers, so it never creates spendable XP automatically. Direct sheet edits remain available for corrections and do not spend or refund XP. History entries and notes travel with the sheet, including linked DM copies. This is a player-managed record. Storyteller awards and training are confirmed at the table.

## Creation and storage

- **Do** (p. 125) caps at two through the whole creation process, including freebies. Advancement above two requires experience and training. The XP panel asks about an Akashic teacher.
- **Talismans** (pp. 133–134, 139) use two Background points per dot. The app charges two freebies for an additional dot by applying the ordinary one-freebie price per Background point. The specific rule takes precedence over the general chart. Start a named row with Talisman, Device or Fetish. Custom item names alone cannot establish the Background type. Optional item Arete is separate from the mage’s own Arete and remains manual.
- **Quintessence** (pp. 87, 131, 139, 212) starts at Avatar. Prime 1 permits storage above Avatar. Each freebie adds four, up to the campaign ceiling of ten. An older value above the current storage limit remains visible and can be lowered. Changing Avatar or Prime does not silently destroy points. The separate ten-box campaign tracks remain in place.

## Prices and prerequisites

The charts on pp. 139 and 228 agree. Multiply by the current rating before purchase.

| Trait | First dot | Further dots |
| --- | --- | --- |
| Attribute | Already rated | ×4 |
| Talent or Skill | 3 | ×2 |
| Knowledge | 3 | ×1 |
| Tradition specialty Sphere | 10 | ×7 |
| Other Sphere | 10 | ×8 |
| Arete | Already rated | ×8 |
| Willpower | Already rated | ×1 |

The specialty comes from the character’s current Tradition. A freely chosen starting dot for an Orphan or Hollow One does not establish a named Tradition specialty. Backgrounds change through story events. Permanent Willpower advancement unlocks the new box and preserves existing spent marks. A reduction in usable Arete from Willpower loss leaves learned ratings intact (p. 134).

Sphere purchases require study and cannot exceed permanent Arete. Allow at least a month per lower level and potentially a year or more from rank three. The player confirms the learning and adds any new focus on Sheet I. Arete requires a successful Seeking and Epiphany or an explicit Storyteller waiver (pp. 227–228).

For a study discount, use one relevant Mentor or Library rating, or another character’s Instruction roll, at difficulty 7. The player confirms eligibility and study time and enters successes, saving one XP each with at least one payable. Use at least one week per attempt. Double time from the fourth consecutive use of the same Library on a subject. These time requirements do not replace Sphere study. The panel follows the broader Ability and Sphere wording on p. 227. Page 132 specifically mentions Knowledge and Sphere research. Approve other library subjects with the Storyteller. Instruction uses the teacher’s reported result up to five. The app cannot verify the external teacher, study calendar or dice.

## Persistence

An optional xpLog array on mage-ascension-2e v1 stores signed changes. The balance is their sum. Each purchase saves the updated rating and entry together through the existing roster conflict check. Legacy sheets with no log have a zero ledger balance. New writes neither relabel characters nor change the database schema. Existing exports embed the history in the app backup payload.
