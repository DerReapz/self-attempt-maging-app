# Changeling: The Dreaming, 2nd Edition

Edition ID `changeling-the-dreaming-2e`, schema 1, in `src/editions/changeling-the-dreaming-2e/`.

## Sources

The 2nd Edition core rulebook, supplied by the project owner, and the two-page color sheet at its back. The fillable sheet that came with it belongs to Changeling: The Lost, a different game, so it is not used. No PDF belongs in this repository. Code holds names, numbers and short wording of our own, with printed page numbers. What a cantrip, Birthright, Merit or Flaw does stays in the book.

`page0.png` and `page1.png` are pictures of the two blank pages, included with the owner's approval (2026-12-26). The notes of the example character that the first page is printed with were painted over. `artwork.js` loads the pictures. If they are missing, `paper.js` draws plain pages with the same places in the PDF, but the form on screen (`Paper.jsx`) needs them.

## Creation (chart p. 122)

| Step | Rule |
| --- | --- |
| Attributes | 7/5/3 over a base of one. |
| Abilities | 13/9/5, at most three each. |
| Backgrounds, Arts, Realms | 5, 3 and 5 dots. |
| Start (p. 88) | Glamour, Willpower and Banality from the seeming: Childling 5/1/1, Wilder 4/2/3, Grump 3/5/5. |
| Freebies (p. 120) | 15. Attribute 5, Art 5, Glamour 3, Realm 3, Willpower 2, Ability 2, Background 1. Not Banality. |
| Merits and Flaws (p. 153) | Flaws add up to seven freebie points. |

The kith comes after the dots, so it can pass five (pp. 98–104): Satyr Stamina +1, Sidhe Appearance +2, Troll Strength +1 as a Wilder and +2 as a Grump, with as many extra Bruised levels. The player writes on the finished sheet, so `creation.js` works out which dots the chart covers and charges freebies for the rest. The three columns of Attributes and Abilities take the chart's pools in the order that covers the most dots. Merits and Flaws are read from the lines of Other Traits, such as `Iron Will (Merit 3)`.

Experience prices are on p. 276. Arts are on pp. 171–188 and Realms on pp. 188–189.

## Readings of the book

- Only the sidhe have to choose a house. A commoner may have one with a warning, because it needs the Storyteller's permission.
- Ailil, Balor, Leanhaun and Scathach are only shown as coats of arms in this book. They can be chosen, with a warning that their boon and flaw are not in it.
- House Liam starts with one more permanent Banality.
- Chimera can be bought for a companion and for an item, so it is listed twice.
- The Merit Huge Size adds one extra Bruised level, and the Flaw Disfigured sets Appearance to zero.
- An Attribute that a kith has raised can also be raised further with XP, up to five plus the kith's dots. Prices follow the rating on the sheet.
- The Merit Art Affinity is worth three quarters of the price, rounded up. Successes on the Mentor roll come off afterwards, and an Art or Realm never costs less than one XP.
- The examples of the Background Treasures use older cantrip levels. The chapter on Arts is followed.
- The book only separates aggravated from other damage, so a box is unmarked, wounded or aggravated.

## Sheet

The owner asked for the rulebook's sheet itself, not step-by-step forms (2026-12-26). `Paper.jsx` lays inputs, lists and tappable circles over the pictures of both pages, at the places that `paper.js` exports for the PDF. New characters are created on it, and on a wide screen a finished one is edited on it. Phones show the whole page first, and a tap brings one part of it close.

Sheet I and II are the printed pages. Sheet III (Backgrounds, possessions, freehold) and IV (Chrysalis, history, description, motley chart, sketch) are drawn by `paper.js` inside the frame of the first page. `paper.js` writes in the page's 612 × 792 points.

- Five Backgrounds, Arts and Realms are printed. A sixth line is drawn below them when it is needed, and more go to the continuation page.
- Dots beyond five are shown as +1 or +2 beside the Attribute.
- Extra Bruised levels are drawn to the left of the printed box.
- The Equipment lines on Sheet II repeat what Sheet III lists in full.

## Limits

- This sheet has no fillable form. `pdf.js` reads a home-made one by the names printed on the sheet, and leaves the rest for review.
- DM rewards and offers between players need database update 030. A talisman arrives as a line of Equipment (Owned).
- There is no weapons table on the sheet, so the Combat page ([COMBAT-POOLS.md](COMBAT-POOLS.md)) has rolls but no weapons.
- No conversion to or from other editions.
