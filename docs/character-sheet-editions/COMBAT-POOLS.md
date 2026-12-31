# Combat page and dice pools

`src/combat/pools.js` reads from a sheet what somebody can roll in a fight. The player's Combat page (`PlayerCombat.jsx`) and the DM's fight use it, so both show the same dice. It covers every edition in `src/tracks/tracks.js`. M20 and the older Mage profile have no Combat page.

A roll button opens the dice roller filled in, through `src/dice/ask.js`. Nothing is rolled until Roll is pressed, so dice and difficulty can still be changed.

## Who sees what

A player sees the turn order, the actions of their own character, and a custom action: a name of their own with any attribute and ability. Health, pools and items are folded away under "Health and items". The DM's card has all of that open for everyone in the fight, with every attribute and ability, notes, and defeating or removing enemies. Each carried item has a Send button there. It makes the same offer as in the inventory: the other player accepts it, and the item stays until then. It costs no action.

The Dice Log shows what a roll was for, ready-made or custom, since version 2.4.30 with database update 039. Without the update, rolls arrive without a name.

## Rules

| | Mage 2nd Edition | Werewolf, Changeling 2nd Edition | Mummy |
| --- | --- | --- | --- |
| Initiative | Wits + Alertness, difficulty 4 (p. 79) | The same (Werewolf p. 209, Changeling p. 236) | One die, and Dexterity + Wits added to it |
| Attack | Dexterity + ability, at the weapon's difficulty, or 6 | The same | The same |
| Dodge | Dexterity + Dodge, difficulty 6 | The same | The same |
| Soak | Stamina + armour, difficulty 6 | Stamina, difficulty 6 | Stamina + armour rating, difficulty 6 |
| Damage | The weapon's, or Strength, difficulty 6 | The same | The same |
| Wounds | Take dice from everything except Arete (p. 264) | Take dice from actions, not from soak, damage or Willpower | As Werewolf |
| Armour's difficulty | Added to every Dexterity roll | Not in the app | Not in the app |

- **The Mummy book has no combat rules of its own** and refers to the other Storyteller games of its time. Its initiative here is the rule of those later games from general knowledge, not checked against a book.
- A Werewolf's form changes the attributes, as on the sheet. The player's choice stays on the device and is not on the sheet.
- The ability for a weapon is a guess: Firearms with a rate, ammunition or a name such as pistol, Brawl for claws and fists, otherwise Melee. Both apps let it be changed for each weapon.
- Damage is read from `5`, `Str`, `Str+2` or `Strength + 1`. With anything else there is no damage button, and the text is shown.
- Extra damage dice for successes, cover, splitting dice, specialities and magick are for the player and the DM to add in the roller.

The detailed tracker of 2nd Edition Mage ([SECOND-EDITION-COMBAT.md](SECOND-EDITION-COMBAT.md)) is on its Combat page under "Health and items", "Rules helper".

## Turn order

`src/combat/useTurns.js` reads `fight_turns` (database update 037) for the chronicles that the character is linked to. The DM's app writes only names and whose turn it is there. Without the update, or outside a fight, the page has no turn order.

## The same files in both apps

`pools.js` and its test, `Parts.jsx` and `combat.css` in `src/combat/`, and `ask.js`, `Roller.jsx` and `dice.css` in `src/dice/`. `scripts/check-editions.mjs` finds differences. `scripts/check-combat.mjs` checks the page in a browser.
