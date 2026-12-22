# Mage: The Ascension Second Edition — core rules audit

Phase 7.2 · 18 December 2026 · [Development plan](PLAN.md) · [Project status](STATUS.md)

The campaign uses the Second Edition core rules. This audit identifies the source, records rules that affect the companion and flags decisions that need review. It makes no changes to characters, defaults or sync. The comparison with the existing profiles belongs to Phase 7.3.

## Source and page numbering

The supplied scan has 314 PDF pages. The title page (PDF 18) identifies Second Edition. The credits (printed p. 2, PDF 19) identify White Wolf Game Studio, © 1995, printed in Canada. The back cover (PDF 314) gives **WW4300** and **ISBN 1-56504-400-2**. No numbered printing was established from these pages. Recheck any different printing against its own charts.

Scan SHA-256 `3456cedd0830e280121eb9c3aae07d431ea9c3bf2cbbe5931d97e8598486a5ad`

PDF positions start at 1. For the numbered references below, **PDF position = printed page + 17** in this copy. Checks include 2 → 19, 87 → 104, 169 → 186, 228 → 245 and 264 → 281. The index (PDF 308) identifies the creation charts as pp. 138–139. Use PDF positions for the unnumbered end sheets. The scan has no searchable text or form fields. OCR helped locate passages. The page images resolve the curved cost tables and the conflicting wording below.

## Sheet and import evidence

The blank character sheet is **PDF 313**. PDF 312 is a Sphere reference. The sheet is a visual reference for a future profile. It provides no form keys, filled examples or evidence that another sheet has the same field order.

| Section | What the printed sheet records |
| --- | --- |
| Identity | Name, Player, Chronicle, Nature, Essence, Demeanor, Tradition, Mentor, Cabal. Keep the Mentor name separate from the rated Background. |
| Attributes | Physical, Social and Mental, each with three five-dot ratings. The physical order is Strength, Dexterity, Stamina, unlike the list on p. 138. |
| Abilities | Three groups of 11 five-dot ratings. Preserve the group because XP costs differ. |
| Spheres | Nine five-dot ratings in three columns. |
| Advantages | Five write-in Background rows, ten Arete circles, ten Willpower circles and ten boxes, a shared 20-space wheel and seven Health boxes. |
| Combat and XP | Four weapon rows with difficulty and damage, and a single Experience area. The sheet gives no earned/spent breakdown. |

**Ability labels in sheet order** (trait descriptions on pp. 122–130, PDF 139–147)

- Talents — Alertness, Athletics, Awareness, Brawl, Dodge, Expression, Instruction, Intuition, Intimidation, Streetwise, Subterfuge.
- Skills — Do, Drive, Etiquette, Firearms, Leadership, Meditation, Melee, Research, Stealth, Survival, Technology.
- Knowledges — Computer, Cosmology, Culture, Enigmas, Investigation, Law, Linguistics, Lore, Medicine, Occult, Science.

Concept, magickal style, foci and personal history belong to creation (pp. 86–88 and 138, PDF 103–105 and 155) even without dedicated boxes. Keep supplementary data and extra rows when importing or converting. A paper layout limit alone is insufficient grounds to discard data.

## Creating a starting mage

| Printed pages | PDF | Evidence for the creator |
| --- | --- | --- |
| 86, 89, 138 | 103, 106, 155 | Attributes start at one each. Prioritise the three groups and add 7/5/3, up to five per Attribute. Abilities start at zero and have a three-dot ceiling during initial allocation. See the disputed budget below. |
| 87, 89, 138 | 104, 106, 155 | Allocate seven Background points and five Sphere dots plus one Tradition dot. Hollow Ones and other Orphans can choose that dot. Each starting Sphere is capped at the lower of Arete and three, including after freebies. Validate the completed allocation with the purchased Arete. |
| 87, 134, 226 | 104, 151, 243 | Start at Arete 1, Willpower 5, Quintessence equal to Avatar and Paradox 0. Three is the standard starting Arete ceiling. The book allows the troupe to start experienced mages differently. |
| 87, 90, 139 | 104, 107, 156 | Spend 15 freebie points to raise traits already bought. Track this separately from initial allocations and later XP. Do not assume a freebie can open an unpurchased trait. |
| 125, 133–134 | 142, 150–151 | The starting cap for Do is two, including freebies. Each Talisman dot uses **two** Background points. The optional extra Arete for a Talisman belongs to that item. |

The Tradition dot follows p. 138 (PDF 155). Akashic Brotherhood uses Mind, Celestial Chorus Prime, Cult of Ecstasy Time, Dreamspeakers Spirit, Euthanatos Entropy, Order of Hermes Forces, Sons of Ether Matter, Verbena Life and Virtual Adepts Correspondence. Keep the Tradition specialty distinct from personal affinity (p. 226, PDF 243) and a four-dot specialty (p. 187, PDF 204). A free choice alone does not establish eligibility for a Tradition XP discount.

## Spending and advancement

The freebie chart is on p. 139 (PDF 156). The two XP charts on pp. 139 and 228 (PDF 156 and 245) agree. For a one-dot increase, **r is the current rating before purchase**. The XP column gives the base price before any study discount.

| Trait | Freebies per additional dot | XP for the first dot | XP to increase an existing rating |
| --- | ---: | ---: | ---: |
| Attribute | 5 | Starts at 1 | 4r |
| Talent or Skill | 2 | 3 | 2r |
| Knowledge | 2 | 3 | r |
| Ordinary Background | 1 | Story award | Story award |
| Arete | 4 | Starts at 1 | 8r and Seeking rules |
| Willpower | 1 | Starts at 5 | r |
| Tradition specialty Sphere | 7 | 10 if new | 7r |
| Other Sphere | 7 | 10 | 8r |
| Quintessence | 1 point buys **four** units | No chart price | No chart price |

- **Awards and prerequisites** (pp. 130, 134, 227–229, PDF 147, 151, 244–246). The Storyteller awards XP and may grant Background changes through events. Increasing Spheres requires study. Arete normally requires a successful Seeking and Epiphany in addition to XP. Keep the cost estimate separate from permission to advance.
- **Study** (pp. 132–133, 227–228, PDF 149–150, 244–245). For eligible Ability or Sphere study, use one applicable source from Mentor, Library or Instruction. A difficulty-7 study roll can save one XP per success, with at least one XP payable. Check subject, instructor, duration and repeated study. The minimum week for the study roll does not replace the longer Sphere training guidance.

## Rolls, combat and injury

| Printed pages | PDF | Rule to check |
| --- | --- | --- |
| 79–82 | 96–99 | Roll d10s, usually Attribute + Ability. Combine at most two traits. A ten-point trait such as Willpower stands alone. Standard difficulty is 6, within 2–10. Each die meeting or beating difficulty scores. Each roll of 1 cancels a success. Excess 1s mean a botch, an exact cancellation means failure. |
| 81–82, 120, 187, 229 | 98–99, 137, 204, 246 | Split the smaller pool for multiple actions. Extended rolls accumulate successes and resisted rolls subtract opposing successes. An applicable Attribute or Ability specialty at four or more keeps the original 10 and rerolls it, repeating on another 10. Spheres can also have specialties at four or more. |
| 256–257, 260–263 | 273–274, 277–280 | Initiative is Wits + Alertness at difficulty 4, with the winner declaring last and acting first. Declare splits and magick. The combat summary permits one magick roll per turn. Roll Dexterity with the attack Ability or Dodge. Dodge successes cancel attack successes. Roll damage and Stamina soak at 6. Neither can botch. Firearm hits add remaining attack successes to damage dice, unlike ordinary melee or brawling. Check weapon exceptions. |
| 137, 139, 264–265 | 154, 156, 281–282 | Track Bruised through Crippled with penalties 0, −1, −1, −2, −2, −5. Incapacitated is a state and the next lost level means death. Wounds penalise Willpower rolls. Arete is exempt through Crippled. Track aggravated wounds separately. Natural healing proceeds one level at a time. Magickal healing of aggravated damage requires vulgar magick and one Quintessence per level. |

For further comparison, see dramatic actions (pp. 250–256, PDF 267–273), spirit traits and Charms (pp. 237–239, PDF 254–256), Umbral and Digital Web systems (pp. 239–245, PDF 256–262). These references locate further rules for review. They do not establish complete coverage of every situation or optional rule.

## Magick and resources

**Casting** (pp. 162–167, 169–171, PDF 179–184, 186–188). Establish the Effect, necessary Spheres, ranks, context and witnesses. Roll up to the usable Arete pool. Let **h** be the highest Sphere rank used in this Effect. A Sleeper witness must be physically present and able to observe it.

| Effect | Base difficulty | Paradox on success | Total Paradox for a single-roll botch |
| --- | ---: | ---: | ---: |
| Coincidental | h + 3 | 0 | h |
| Vulgar without witnesses | h + 4 | 1 | 1 + h |
| Vulgar with witnesses | h + 5 | 1 | 2 + 2h |

- Ordinary modifiers total at most ±3 and ordinary casting difficulty stays within 3–10. Distinguish a failed roll from a botch. For extended casting, count each roll after the first toward a potential backlash and track retries and prior successes (p. 164, PDF 181). Countermagick, anti-magick and unweaving have distinct rolls and exceptions, including anti-magick exceeding the usual +3 modifier (pp. 167, 172–175, PDF 184, 189–192).
- The feat, range, Gauntlet, time, success, damage and duration charts on pp. 170–171 (PDF 187–188) guide the Storyteller. Check conjunctions and each Sphere’s rank descriptions on pp. 186–223 (PDF 203–240, indexed on PDF 310). The quick sheet on PDF 312 summarises rank capabilities.
- **Foci** (pp. 87–88, 181–182, PDF 104–105, 198–199). Record one per known Sphere. Multiple Spheres can share a tool. Ordinarily one Sphere can go without a focus at Arete 2 and one more per further dot. Using a transcended focus can reduce difficulty by one. Review the separate rules for Sons of Ether, Virtual Adepts, Orphan technomancers and Technocrats before generalising.
- **Willpower** (pp. 134–136, 164, PDF 151–153, 181). Store permanent rating and current pool separately. Spending one temporary point for a guaranteed success is limited to once per turn. A drop in permanent Willpower below Arete limits usable Arete and Sphere ranks without erasing the learned ratings. Track spending, recovery and permanent loss separately.
- **Quintessence** (pp. 131, 136, 165, 171, PDF 148, 153, 182, 188). Avatar governs the initial reserve and per-turn absorption. It also limits personal spending to lower difficulty. Each such point lowers difficulty by one, up to three per turn within the normal modifier limit. Distinguish meditation at a Node, absorbing energy and using external energy during casting. The latter requires Prime 3.
- **Wheel and backlash** (pp. 136–137, 167, 176–179, PDF 153–154, 184, 193–196). Start at the left marker. Quintessence advances clockwise and Paradox counterclockwise. Incoming Paradox displaces Quintessence. Incoming Quintessence can fill only unoccupied spaces. Below 10 Paradox, one point fades per game week without further gain. Gaining six or more at once or accumulating over ten can prompt a Storyteller backlash. Roll stored plus newly incurred Paradox once at difficulty 6, expelling one per success. Preserve the pre-resolution total even if the wheel fills.

## Conflicts and review decisions

| Question | Source evidence | Recommended treatment pending review |
| --- | --- | --- |
| Tertiary Ability points | P. 86 (PDF 103) says seven. The worked example on p. 89 (PDF 106) spends five. P. 138 (PDF 155) shows 13/9/5 but mislabels the Ability step as Attributes. | Prefer **13/9/5** for a standard starting mage because the chart and example agree. Apply the initial three-dot limit to Abilities. Record the decision before enforcing it. |
| Willpower marks | P. 87 (PDF 104) assigns circles to maximum and boxes to current. P. 135 (PDF 152) reverses them. PDF 313 has no legend. | Label both values by meaning. Require review of ambiguous imports. Never exchange values solely on the strength of the mark shape. |
| Automatic successes | P. 80 (PDF 97) mentions exceeding difficulty. The detailed rule on p. 81 (PDF 98) includes equality. P. 164 (PDF 181) requires at least one above difficulty for simple magick outside the discretionary shortcut. | Keep mundane and magick checks separate. Prefer the detailed rule for ordinary checks. |
| Averting a botch | P. 135 (PDF 152) mentions loss of a prior success. P. 164 (PDF 181) distinguishes ritual recovery from shielding a failed spell. | Review single-roll and extended cases separately before automating costs or backlash. |
| Exactly ten Paradox | P. 137 (PDF 154) specifies below and above ten. P. 176 (PDF 193) describes accumulation over ten. | Leave the exact-ten decay decision to the Storyteller. Do not force a backlash solely for reaching ten. |

These are source or interpretation issues. Clearer screenshots of the same pages would not settle them. The printing number, any external errata and third-party form mappings remain unverified.

## Regression cases for later implementation

These proposed tests have yet to run against the app.

- With Arete 2, reject a starting Sphere at 3. With Arete 3, still reject Do 3 at creation. Raising Arete from 1 to 3 uses 8 freebies. Buying four extra Quintessence costs one freebie on an eligible existing reserve.
- At rating 2, a Knowledge increase costs 2 XP and a Skill increase costs 4. Increasing a Tradition specialty Sphere from 2 costs 14 XP versus 16 for another Sphere. A first Sphere dot costs 10 XP. Check prerequisites separately.
- At difficulty 6, rolls of `[6, 1]` fail and `[6, 1, 1]` botch on an ordinary action. Exercise damage and soak separately.
- At highest Sphere rank 3, the three base casting difficulties are 6, 7 and 8. The corresponding single-roll botches add 3, 4 and 8 Paradox.
- From 14 Quintessence and 5 Paradox, gaining 3 Paradox leaves 12 and 8. From 6 Quintessence and 12 Paradox, gaining 3 Quintessence leaves 8 and 12.
- Test mismatched Willpower marks, extra Background rows and reordered Attributes. Preserve the source and route unresolved mappings to review.

**Next — Phase 7.3.** Compare the player and DM paths for the legacy and M20 profiles against this evidence. Record shared behaviour, differences, campaign decisions and data-loss risks before implementing a separate profile.
