# M20 creation rules — first source audit

**Priority update (2026-12-18):** M20 remains an optional supported edition. Second Edition is the primary ruleset for new development. This audit and the existing M20 profile remain intact; the final printed layout reconciliation is deferred. The user has supplied legible screenshots of pages 249 and 253. These are M20-specific evidence, not evidence for Second Edition.

Source: the supplied *Mage: The Ascension 20th Anniversary Edition Core Rulebook* EPUB, Onyx Path Publishing. References use the book's page numbers. No source file, artwork or extracted book text is included in the repository.

## Implemented scope

`src/editions/mage-ascension-m20/creation.js` models part of a standard new mage's allocation. This is separate from the editable character schema. The registered M20 profile accepts a reviewed conversion from unconfirmed v1. See the ledger and mapping below.

| Reference | Checked behaviour |
| --- | --- |
| pp. 250, 255 | Nine Attributes start at one. Distribute 7, 5 and 3 additional dots across independently prioritised groups. Maximum five per Attribute. |
| pp. 250, 252, 255 | Each of three Ability groups has eleven primary entries. Allocate 13, 9 and 5 dots by priority. The three-dot ceiling applies before freebie purchases. |
| pp. 250, 256 | Focus includes a paradigm, practice and at least seven instruments. Trimmed, case-insensitive duplicate entries count once as an application safeguard. |
| pp. 250–253, 257 | Six initial dots across nine ordinary Spheres. One explicit affinity must be allowed by the chosen group and have a dot. Arete starts at one, caps at three during creation and bounds Sphere ranks. The caller supplies permitted affinities. |
| pp. 250, 257, 330–331 | Initial Willpower is five. Initial Quintessence follows the Avatar Background rating. Paradox starts at zero. Track permanent and current Willpower separately in the eventual schema. |
| pp. 253, 257, 261, 642 | Standard base budget is 15. Up to seven Flaw points can supplement it. Page 261 independently supports Arete, Ability and standard Background unit costs. The cost helper returns a signed balance, not a legality decision. |

## Initial review checklist (see subsequent findings below)

- Verify individual faction restrictions, the full primary and secondary Ability rules, special Background costs and eligibility, Merits, Flaws and health and resource tracking. Backgrounds receive seven initial points (pp. 250, 256). Budget enforcement is pending.
- Track base ratings separately from purchased increases. Before finishing creation, reconcile all purchases, including Arete increases, against the sheet. Initial allocation checks alone cannot authorise saving.
- Keep optional Technocratic Sphere variants (p. 253), alternate Flaw limits (p. 642) and optional Resonance (p. 333) separate from the standard baseline.
- Existing Composure and Resolve ratings have no automatic destination in Appearance or Perception. Narrative appearance is also distinct from the M20 Appearance rating. Never equate the app's Avatar text with an Avatar Background rating or its damage-style Willpower track with permanent Willpower.
- Recheck ordinary and interactive M20 sheet fixtures before enabling PDF mapping. Existing characters must never be reassessed against starting budgets.

## Deferred to the final M20 task

The [last task in the M20 plan](PLAN.md#final-m20-task--resolve-ocr-gaps-on-pages-249-and-253) covers the blank sheet on p. 249 and both cost tables on p. 253. Continue with the core labels on pp. 250 and 252 and independently verified costs. Leave any unverified experience calculations unavailable until confirmed.

## Final audit in progress — 2026-12-17

- The supplied EPUB has OCR text only at 249 and 253. A [public two-page M20 form](https://mrgone.rocksolidshells.com/pdf/M20/M20_2-Page_BW_Interactive.pdf) independently matches the identity groups, nine Attributes, 33 named primary Abilities, ten Willpower spaces per track and seven wound levels. Accept Cosmology as a short label for Cosmology / Subdimensions. This form has 20 shared resource controls. Pages 331–332 give Paradox priority on overlap. Warn without deleting data. This comparison cannot establish an exact match to p. 249.
- Pages 253 and 336–338 support read-only one-dot XP estimates. A first Ability costs 3, a first Sphere 10. For increases use the current rank times 4 for Attributes, 7 or 8 for affinity or other Spheres, 8 for Arete (Seeking required), and 1 for permanent Willpower. The reference stops at five for standard traits, ten for Arete and Willpower, and the current Arete for Spheres. With no known affinity, omit existing Sphere estimates.
- Page 336 treats Background spending as optional. Show only listed examples with an existing rating, at three times the rating, doubled for Enhancement and Sanctum. These are estimates without eligibility decisions, mutations or spending.
- The supplied p. 253 screenshot confirms five creation freebie points per purchased Attribute dot and twice the current rating in XP for an existing Ability increase (a new Ability still costs three XP). Attribute purchases are tracked separately from the initial 7/5/3 pools and retain the total cap of five. XP estimates do not spend points.

## Standard schema and creation ledger
- Identity, primary traits and ordinary Sphere affinities follow pp. 248, 250–252 and 255–257. The guided path uses a named group and one allowed affinity. The editor accepts custom affiliations.
- Backgrounds use seven base points. Enhancement, Sanctum and Totem cost two per dot (pp. 313, 324, 327). Requisitions and Secret Weapons require the Union (pp. 321, 325). Storyteller eligibility, role prerequisites, pooled or extended Backgrounds, custom specialisations and individual Merit and Flaw descriptions require manual review.
- The guided path uses primary Abilities, ordinary Spheres and standard ratings up to five. Record secondary abilities and additional traits as text. Track permanent and current Willpower separately (p. 330), permanent Paradox as a subset of total Paradox (pp. 313, 331), and seven standard wound levels (p. 406). The resource editor warns when the combined count exceeds the 20 spaces on the reference form.
- Guided point reconciliation uses Arete increases, additional Attribute, Ability, Background and Sphere dots, Willpower, Quintessence bundles and manually priced Merits and Flaws. Unknown costs are excluded. This does not certify every possible character.

## Unconfirmed v1 to M20 v1 review

| Source | Treatment |
|---|---|
| Name, concept, chronicle, tradition | Transfer text. Tradition becomes the affiliation label only. No inferred affinity. |
| Strength, Dexterity, Stamina, Charisma, Manipulation, Intelligence, Wits | Copy nonnegative integer ratings by exact key. |
| Skills, Backgrounds and Spheres | Copy uniquely named ratings across groups. Keep named ability specialties as text. No positional equivalence. Report unassigned ratings, descriptions, duplicates and extra fields. |
| Arete and Quintessence | Count boolean marks. A missing or unusable Arete rating needs review. |
| XP, appearance, history and notes | Copy integer XP and narrative text. Keep narrative appearance separate from the Attribute. |
| Composure, Resolve, Avatar, Paradigm, Willpower, health and Paradox | Require player review. Start with M20 defaults and list original values. |
| Other identity details, tenets, touchstones, merits, flaws, haven, gear, other narrative, custom data | Preserve the complete original. Report populated unmapped leaves with source paths. The new sheet receives no arbitrary foreign fields. |
