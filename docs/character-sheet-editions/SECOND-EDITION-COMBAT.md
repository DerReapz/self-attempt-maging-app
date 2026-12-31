# Second Edition combat and recovery · 7.5.4

Checked against the supplied Mage The Ascension Second Edition core scan, WW4300. References use printed pages. Add 17 for the PDF page number.

## At the table

1. Open a Second Edition character, select **Combat**, open **Health and items** and then **Rules helper**. The page itself is described in [COMBAT-POOLS.md](COMBAT-POOLS.md). Match the armour class to the Sheet II description. Check existing wound types before healing.
2. Start combat. Roll initiative and declare actions, including splits, dodges and magick. Use the adjustments for allocated dice, focus and situational modifiers.
3. Pick an attack or a Sheet II weapon and its class. Enter the defender’s dodge successes before rolling. Tell the defender the damage successes. They roll soak on their own sheet or apply the final loss directly, once.
4. For self-healing enter the resolved Life successes and levels in Recovery. This consumes the turn’s magick marker automatically. Use Mark magick used for other casting. Advance the turn to refresh initiative and magick. End combat keeps wounds and the event log.
5. Use Undo last change immediately in the open panel for corrections. It is available until another change or navigation. Recovery and damage also work outside combat.

## Rules checked

| Printed pages | Finding and implementation |
| --- | --- |
| 79–82, 256, 262 | D10s meeting difficulty score, ones cancel, excess ones botch. Players opt into repeating tens for a relevant recorded specialty at four or more dots. Wits plus Alertness at 4, ties together, zero last, botch skips the turn. Highest declares last and acts first. Per-turn initiative is supported. Scene initiative remains a table option. |
| 256–259, 262–263 | Dexterity plus the relevant Ability. Dodge cancels hits one for one. Close dodge starts at 6, with one more per additional opponent. Gunfire cover bases are 2, 4, 6, 7 and 8. Adjust from 6 manually. Difficulty is bounded to 2–10. Damage and ordinary soak roll at 6 and cannot botch. Firearms add surviving attack hits, crossbows and ordinary close attacks do not. |
| 259–263 | Sheet II’s four brawling rows match the summary. The detailed grapple rule defers harm and uses opposed Strength plus Brawl on later turns. Slam needs three hits, with excess added to Strength. Shortfalls report self-injury for separate application. Do uses its own damage bases plus hits. Bite and claw require suitable anatomy. Armour grants 1, 2, 3, 4 or 6 soak dice and raises Dexterity difficulties by 0–4. |
| 137, 139, 264–265 | Use the last marked level. Penalties from Bruised to Crippled are 0, 1, 1, 2, 2 and 5 dice. Page 264 says all pools except Arete, explicitly including Willpower. The tracker applies this to action, damage and soak pools, flooring the final pool at zero. Incapacitated blocks actions. Further injury prompts before recording death and never deletes the character. Optional stunning compares a single hit after soak with Stamina and skips the next turn. |
| 166, 260, 262 | One magick roll per turn. Material attack damage can be soaked. Mental or purely mystickal attacks bypass normal soak. Resolve resistance, countermagick, pushes up to three successes, Paradox and other casting consequences at the table. The marker is local to Combat. |
| 171, 202–203, 264–265 | Natural rest clears one level after 1 day, 3 days, 1 week, 1 month, 3 months, 3 months or 3 months respectively. Times accumulate. Players confirm elapsed time. Life healing uses allocated successes, yielding 0, 2, 6, 8, 10 and then three times successes from six up. Aggravated healing requires vulgar magick and one Quintessence per level. Backlash and Pattern leakage require natural healing. |
| 261–265 | Spirit combat, disease, poison, fire, falls and suffocation have distinct procedures. Resolve them externally and enter resulting losses directly. Ordinary combat soak would give incorrect results for falling (difficulty 8), fire (variable) and spirit attacks (countermagick or Arete). |

## Campaign and implementation decisions

- Page 264 uses X for aggravated. The campaign reserves a cross for permanent and a single stroke for temporary. Existing marks default to Normal for rules purposes. Review wound types changes classification independently. Permanent boxes stop automatic recovery. Gaps require manual review on Sheet I. Recovery removes levels from the end, with no automatic reordering of mixed injuries.
- Apply Life after resolving the spell. The tracker checks self-healing prerequisites and deducts the character’s own cost. Another healer confirms Life 3 and pays separately. Remaining injuries are marked treated after applying healing. New injuries can be treated, and retrying older ones requires confirmation of Storyteller approval after time has passed. Failed casts and group casting remain table decisions.
- This is one character’s tracker. The table orders combatants, manages action budgets, ammunition, terrain, ongoing grapples and unusual rulings. Attack results never edit opponents. Sheet II text remains intact. Use numeric damage or Strength with an optional integer offset.
- The optional v1 combat data travels with the character, including the 20 latest events. A shared sheet can expose those events to its DM. JSON and embedded app PDF backups retain them. No new server tables or live encounter service. Legacy and M20 sheets are unchanged.
