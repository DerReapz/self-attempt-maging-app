# Werewolf: The Apocalypse, 2nd Edition

Edition ID `werewolf-the-apocalypse-2e`, schema 1, in `src/editions/werewolf-the-apocalypse-2e/`.

## Sources

The 2nd Edition core rulebook and the two-page interactive sheet, both supplied by the project owner. Neither PDF belongs in this repository. Code holds names, numbers and short summaries in our own words, with printed page numbers. What a Gift or rite does stays in the book.

`page0.png` and `page1.png` are pictures of the two blank pages, included with the owner's approval (2026-12-25). `artwork.js` loads them. If they are missing, `paper.js` draws plain pages with the same places.

## Creation (chart p. 77)

| Step | Rule |
| --- | --- |
| Attributes | 7/5/3 over a base of one. |
| Abilities | 13/9/5, at most three each. A lupus cannot put these dots in Drive, Etiquette, Firearms, Computer, Law, Linguistics, Medicine, Politics or Science (p. 87). |
| Backgrounds | Five points. Some tribes cannot take some Backgrounds, also not with freebies. Silver Fangs put at least three in Pure Breed. |
| Gifts | One Level One Gift each from breed, auspice and tribe. |
| Start | Gnosis from the breed, Rage and Renown from the auspice, Willpower from the tribe. Rank 1. |
| Freebies | 15. Attribute 5, Ability 2, Background 1, Level One Gift 7, Rage 1, Gnosis 2, Willpower 1. |

A metis has a deformity (p. 86). All Red Talons are lupus. `creation.js` keeps the chart and freebie layers apart, so going back a step cannot create free dots.

Experience prices are on p. 188. Renown for each Rank is on p. 195, and the forms are on pp. 216–218. The sheet works out the values of the forms from the Attributes.

## Readings of the book

- The Rites Background gives its rating in levels of rites, two minor rites count as one level, and a rite needs as many dots of Rituals (p. 113).
- Totem is the only Background that XP can raise (p. 189). The table gives no price, so it costs one XP for each point.
- A Gift taught by another Garou instead of a spirit costs one XP more (p. 114).
- Rites are not bought with XP.
- The sheet marks bashing, lethal and aggravated damage. The book itself only separates aggravated from other damage.
- Checked Rage, Gnosis and Willpower boxes on an imported form count as spent. Checked Renown boxes are temporary Renown.
- The list in the interactive sheet also has a few Gifts from later books, such as Master of Fire. They import as text, without rules.

## Sheet

The interactive sheet has two pages, for Sheet I and II. Sheet III (Backgrounds, possessions, caern) and IV (First Change, history, description, pack chart, sketch) are drawn by `paper.js`. `pdf.js` maps the form's field names, and `paper.js` writes in its 603 × 783 points. Every form field was filled, imported and printed again to check its place. The sixteen values under the forms are not imported, because the app works them out.

## Limits

- DM rewards and offers between players need database update 027. A talisman arrives as a line of Equipment (Owned), because the sheet has no talisman rows.
- The Combat page has the rolls in [COMBAT-POOLS.md](COMBAT-POOLS.md). The rules helper of 2nd Edition Mage is not on it, because it uses other wound and damage rules.
- No conversion to or from other editions.
