# Mummy: The Resurrection

Edition ID `mummy-the-resurrection`, schema 1, in `src/editions/mummy-the-resurrection/`.

## Sources

The core rulebook and the four-page interactive sheet, both supplied by the project owner. Neither PDF belongs in this repository. The four blank page images (`page0.png` to `page3.png`) are included with the owner's approval. Code holds names, numbers and short summaries in our own words, with printed page numbers. The effects of spells stay in the book.

## Creation (chart p. 56)

| Step | Rule |
| --- | --- |
| Second Life | Attributes 6/4/3 over a base of one. Abilities 11/7/4, at most three each. Three points of Allies, Contacts, Fame, Influence or Resources. |
| Rebirth | Two Attribute dots, five Ability dots and two Background points. |
| Hekau | Three dots, at least one in the favored path. The Udja-sen have none. No path above Balance, or above three. |
| Spells | Two level one spells and two level one rituals (p. 78). Two of a level are needed before the next. |
| Start | Balance 1, Willpower 5, Sekhem equal to Balance. |
| Freebies | 15, of which five belong to the Second Life. Attribute 5, Ability 2, Hekau 5, Background 1, Balance 4, spell or ritual 1, Willpower 1. |

`creation.js` keeps the mortal, reborn and freebie layers apart, so going back a step cannot create free dots. Experience prices are on p. 146.

## Readings of the book

- Flaws give up to seven extra freebies, and Merits cost freebies.
- Permanent Sekhem has no freebie price, so it rises with Balance only.
- Attributes may pass five up to Balance (p. 142). The sheet prints the number beside the dots.
- Nine Abilities are in the book without a line on the sheet: Carousing, Seduction, Divination, Hypnosis, Riding, Traps, History, Poisons and Thanatology. They print under Other Traits, and return to their own place on import.
- Checked Willpower and Sekhem boxes on an imported form count as spent.

## Sheet

`widgets.js` holds the form's field names, `pdf.js` maps them, and `paper.js` writes on the pages in the form's 603 × 783 points. Every one of the 756 form fields was filled, imported and printed again to check its place.

## Limits

- DM rewards and offers between players need database update 023. A talisman arrives as a line of Equipment (Owned), because the sheet has no talisman rows.
- The Combat page has the rolls in [COMBAT-POOLS.md](COMBAT-POOLS.md). The rules helper of 2nd Edition Mage is not on it, because it uses other wound and damage rules.
- No conversion to or from the Mage editions.
