# Adding a World of Darkness edition

Players can already use any other game with a sheet that their own AI reads, see [OTHER-GAMES.md](OTHER-GAMES.md). An edition of its own adds rules, guided creation, the printed pages, Combat and rewards.

Use Werewolf (`werewolf-the-apocalypse-2e`) as the pattern. Mummy shows a four-page sheet. `npm test` runs `src/editions/contract.test.js`, which checks every registered edition and names what is missing.

## What the project owner supplies

- The rulebook as a PDF, and its exact edition.
- The interactive (fillable) character sheet as a PDF.
- Permission to include pictures of that sheet's blank pages. Ask for each edition, because both repositories are public. Without it, leave the PNG files out and let `paper.js` draw plain pages, as it does for Werewolf.

Neither PDF goes into a repository. Copy no rulebook prose: only names, numbers and short wording of our own, with page numbers.

## Reading the sources

- `node scripts/read-form.mjs <sheet.pdf>` lists the form's fields with their places.
- Rulebooks may be scans without text. Use OCR to find passages, and check every table on the page image.
- Write the summary first: `<EDITION>-RULES.md` in this folder, with the creation chart, freebie and XP prices, readings of unclear rules, and limits. Tell the owner about the readings.

## Player app

Create `src/editions/<id>/`:

| File | Holds | Shared parts |
| --- | --- | --- |
| `schema.js` | Trait names in printed order, `blank`, `range`, `validate` | `sheetSchema.js` |
| `tracks.js` | Ratings with ten boxes, such as Willpower | `ratingBoxes.js` |
| `creation.js` | The creation chart and freebies: `draft`, `evaluate` | |
| `experience.js`, `Experience.jsx` | XP prices | `experienceLog.js`, `ExperienceLog.jsx` |
| `Creator.jsx` | The steps of the guided creator | `CreatorFrame.jsx`, `SheetFields.jsx` |
| `Fields.jsx`, `Sheet.jsx`, `Overview.jsx` | Sheet screens and tap areas | `SheetShell.jsx`, `PageMap.jsx`, `InventoryPage.jsx`, `HistoryPage.jsx` |
| `artwork.js`, `paper.js`, `paperPDF.js` | Page pictures and printing on them | `pen.js`, `sheetPDF.js` |
| `pdf.js` | Which form field fills which trait | `formMapping.js` |
| `profile.js` | The edition's entry | `ownBackups` |

`profile.js` also describes the edition to the rest of the app:

- `card`: the name for a nameless character, the line in the character list, and the rating shown there.
- `pdfNote`: how checked boxes on an imported form are read.
- `talismans`: where an accepted talisman lands, if the sheet has no rows for them.
- `paradox: false`: removes the Paradox option from the dice roller.

Then register it at the end of `registry.js`, add its printer to `papers` in `src/utils/pdfExport.js`, and add its id to the list in `registry.test.js`. The build finds the pictures by itself. With more than five editions, the edition list leaves out the descriptions, so that about ten fit on a phone.

## DM app

- One entry in `editions` in `src/lib/characterEdition.js`: label, `check`, names, list line, and the reward name with its database update.
- A page such as `WerewolfView.jsx`, built with `BookView.jsx`, added to `views` in `CharacterSheetView.jsx`. Any part of the sheet without a place of its own belongs in `rest`, so that nothing is hidden.
- Rewards, loot and trades need a database update that repeats the whole list in `reward_editions()` with the new id. Copy `030_changeling_rewards.sql` and its test. Numbers 028 and 029 belong to the Google map and 030 to Changeling, 031 to rulebooks, 032 to the command centre and 033 to the note folders, 034 to recording consent, 035 to the players' notebooks, 036 to enemies, 037 to the turn order, 038 to the biographies and 039 to the names in the Dice Log, so the next one is 040. If several updates are pending, each must contain all ids of the earlier ones.
- Health and the other numbers that the DM can change from the command centre are listed in `src/tracks/tracks.js`. Add the edition there, and keep the file identical in both repositories. It then also gets the Combat page, so check its rules for initiative, soak and wounds in `src/combat/pools.js` ([COMBAT-POOLS.md](COMBAT-POOLS.md)).

From this repository, `node scripts/check-editions.mjs <DM checkout>` checks that the DM app has a page for every edition except M20, and that its copies of the sheets are the same as here.

- Enemies use the player app's own sheets. Copy the edition's folder to `src/editions/<id>/` there, without `Creator.jsx`, `pdf.js`, `paperPDF.js`, `profile.js` and tests, and add it to `src/enemies/enemies.js` and `src/enemies/EnemySheet.jsx`. After changing a sheet here, copy the changed files again.

## Rulebook button

A sheet built with `SheetShell.jsx` ends with the Rulebook button without further work, and the DM app lists every edition of `characterEdition.js` for uploading. A sheet with a frame of its own needs `<Rulebook editionId={ID}/>` at its end. `scripts/check-rulebook.mjs` checks every edition.

## Before a release

1. `npm test` in this repository, and `node --test src/lib/*.test.js` in the DM repository.
2. `node scripts/check-rollback.mjs <new checkout> <previous release>`. The older app must keep the new characters locked and unchanged.
3. `node scripts/check-web.mjs`, which also checks that every edition is in view at iPhone size.
4. Open the version pull requests of both repositories together with the feature. Otherwise it does not reach phones.
