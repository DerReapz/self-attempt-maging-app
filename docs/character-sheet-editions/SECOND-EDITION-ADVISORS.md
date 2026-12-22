# Oracle and Cassandra · Second Edition

## Using the advisors

Choose Oracle for minimum Sphere requirements or Cassandra for a working in the mage’s paradigm. Both start with a general question. To check a character, select a saved Second Edition mage before typing. Review the sheet data disclosure. Cassandra starts with the recorded Tradition, which you can replace or expand.

In API mode the app shows required and usable ranks, an explanation for each proposal and printed reference pages. Expand the casting summary to compare the three ordinary casting contexts. In web mode paste the supplied prompt into the selected chat. If clipboard access fails, select the full prompt in the fallback field. Replies in external chats stay there and cannot receive local checks.

## Audit and corrections

| Previous behaviour | Phase 7.5.5 |
| --- | --- |
| Oracle mixed ranks 6–10 into 2E, linked vulgarity to rank and requested Bashing, Lethal and invented damage types. | Use the nine Spheres at ranks 1–5, contextual witnesses and normal or aggravated wounds. Unsupported workings can return no proposal. |
| Cassandra offered props and framing without checking requirements. | Ask for minimum ranks, honour recorded foci, separate creative suggestions from rules and explain missing prerequisites. |
| Browser and API instructions diverged. | Both use the same audited rank summaries, casting guidance, damage chart and ordinary outcomes. Only API results are parsed by the app. |
| Oracle interpreted generated markup and both screens tried to repair truncated JSON. | Display text literally. Reject malformed JSON, duplicate or unknown Spheres, invalid ranks and invalid structured attack types. |

Sources are the [45-rank audit](SECOND-EDITION-SPHERES.md), [casting audit](SECOND-EDITION-CASTING.md) and [combat audit](SECOND-EDITION-COMBAT.md) of the supplied WW4300 scan. Use pp. 134–136 for the permanent Willpower limit, pp. 162–167 and 170–175 for casting, defence and damage, and p. 262 for combat timing. The same functions as the Spells screen calculate the ordinary difficulty and Paradox table from the highest proposed rank. The comparison uses the lowest of the owned Sphere, Arete and permanent Willpower. It never spends resources or authorises a cast.

## Data and limitations

- Only validated mage-ascension-2e v1 sheets are selectable. The optional snapshot contains Tradition (80 characters), Arete, permanent Willpower, usable Arete, nine ratings and recorded foci for owned Spheres (120 characters each). Labels and IDs stay local. Free text typed into a question, paradigm or focus can contain identifying details. Review it first.
- Submitting sends the question and selected snapshot to the configured API or copies them for the external chat. Changing character or changing the selected snapshot clears that panel’s draft, results and in-memory history. Nothing is written to a character or Supabase.
- Generated rank choices, prose, soak rulings, special cases and narrative remain subject to Storyteller review. The app validates structure and computes a comparison against the proposed ranks. It cannot establish whether a model chose the right method or faithfully followed every instruction. The shared references increase input length and may increase provider charges.
