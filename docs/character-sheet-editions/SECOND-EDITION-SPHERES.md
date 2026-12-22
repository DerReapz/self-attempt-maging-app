# Second Edition Sphere audit

Phase 7.5.1 · 20 December 2026 · [Checkpoint](STATUS.md) · [Source record](SECOND-EDITION-RULES.md)

All 45 ranks were compared with the campaign’s **Mage: The Ascension Second Edition** core book (WW4300, 1995). This review covers the shared [Spheres data](../../src/data/spheres.js) and [player screen](../../src/screens/SphereReference.jsx). It leaves spells, rituals, the Oracle, character data and casting calculations outside this checkpoint.

## How to use the comparison

The previous heading comes from the player branch at [a886273](https://github.com/DerReapz/self-attempt-maging-app/blob/a8862738fd4d625d04ea7d227574f025d38d1f86/src/data/spheres.js). Each row identifies the current scope, including retained capabilities. A changed heading alone does not imply a mechanical error. The cards give sample uses. Actual Effects depend on the Storyteller, conjunctions, scale and successes.

The page column uses printed pages. Add 17 for the supplied PDF index. Cross-check the chart on PDF 312. Printed p. 187 explains how to combine Pattern Spheres. The old overview reversed the first two rank labels relative to the cards. Both views now use numbered ranks. Each Tradition listed is the one with the creation specialty. Other Traditions can learn that Sphere.

## Source conflicts and limits

- **Life** · The conjuration example on p. 187 uses Life 2 with Prime 2 for an apple. The detailed rank on p. 200 and the chart on PDF 312 give general simple creation to Life 3. Keep the apple as a Storyteller question.
- **Mind** · The heading on p. 209 repeats dreamwalking. The prose, inset table and PDF 312 put dreamwalking at 3 and brief astral projection at 4.
- **Time** · Page 221 allows an apparent forward jump through differential rates at 3. Anchored travel at 5 removes the traveller from the flow. Page 222 treats backwards travel as theory.
- **Prime** · The storage rule on p. 212 is documented in the reference. The creator and trackers still need a separate check. Page 213 describes a specialised Paradox application without granting general cancellation.

## Correspondence

Specialty · Virtual Adepts

| Rank | Previous heading | 2E scope and limits | Pages |
| --- | --- | --- | --- |
| 1 | Immediate Spatial Perception | **Read nearby space**. Sense directions, distances, nearby objects and distortions without relying on ordinary sight or hearing. | 188 |
| 2 | Sense & Touch at Range / Basic Warding | **Sense and reach across distance**. Extend a sense to a remote place or reinforce space against intrusion. Pulling a small target through requires Matter 2 or Life 2 as appropriate. The size limit is roughly a house cat. | 188 |
| 3 | Teleport Objects / Correspondence Gate | **Cross alone and seal rifts**. Slip through with what you carry, seal or prevent a breach, or perceive several locations together. Moving a target at a distance also calls for its Pattern Sphere. | 188 |
| 4 | Co-Location / Dimensional Overlap | **Open a gateway or appear in several places**. Open a passage for others or manifest in multiple places. A permanent gate takes at least ten successes. Mind 1 helps coordinate perceptions and Life 2 supports independent actions. | 188 |
| 5 | Spatial Mastery / Alter Topology | **Reshape distances and overlap places**. Stretch or compress dimensions while preserving mass. Entire locations can occupy the same space. | 189 |

## Entropy

Specialty · Euthanatos

| Rank | Previous heading | 2E scope and limits | Pages |
| --- | --- | --- | --- |
| 1 | Sense Fate & Flaw | **Recognise luck and flaws**. Spot strengths, weak points and signs of significance or deception. These intuitions can be mistaken. | 192 |
| 2 | Control Probability / Minor Curses | **Influence chance**. Nudge uncertain events toward a possible result. Repeating a precise stroke of luck gets harder. | 192 |
| 3 | Destroy & Unravel / Luck Zones | **Guide wear and failure**. Slow or hasten deterioration in predictable systems such as machines. Sudden failure needs a plausible weak point. Attaching luck to an object can require Matter 2. | 192–193 |
| 4 | Accelerate / Arrest Decay / Unravel Patterns | **Bless or curse living beings**. Influence the chances governing health, growth and inheritance, even across generations. Direct changes to anatomy belong to Life. | 193 |
| 5 | Destroy Anything / Rewrite Fate | **Steer the fate of ideas**. Shape how a thought develops, spreads or falls apart by guiding the connections people make. Direct control of a mind belongs to Mind. | 193 |

## Forces

Specialty · Order of Hermes

| Rank | Previous heading | 2E scope and limits | Pages |
| --- | --- | --- | --- |
| 1 | Perceive Forces | **Detect energy**. Perceive energy flows beyond human senses, including radiation, sound and gravity. | 196 |
| 2 | Control Minor Forces | **Direct minor forces**. Redirect, concentrate or disperse existing forces locally. The energy retains its kind. A house and a city block are very different scales. | 196 |
| 3 | Redirect & Amplify Forces / Combat Elemental | **Convert minor forces**. Change one form of energy into another at the previous scale. Add Prime 2 to supply energy from Quintessence. | 196–197 |
| 4 | Massive Force Control / Alter Physical Laws | **Direct major forces**. Control existing forces across a much larger area. Magnitude affects the successes required and spectacular feats risk Paradox. | 197 |
| 5 | Alter Physical Constants | **Convert major forces**. Transmute energy on a vast scale. Creation from Quintessence still calls for Prime 2. Large workings need many successes and remain subject to practical limits. | 197 |

## Life

Specialty · Verbena

| Rank | Previous heading | 2E scope and limits | Pages |
| --- | --- | --- | --- |
| 1 | Sense Life | **Read living Patterns**. Detect nearby organisms and assess their age, condition and health. | 200 |
| 2 | Heal, Strengthen & Minor Transform | **Alter simple life and heal yourself**. Heal or harm your own body. Modify a simple organism while keeping its basic identity. | 200 |
| 3 | Shapeshift Self / Advanced Healing | **Alter yourself and heal others**. Modify your human body, heal or harm others, or transform simple life. Creating simple organisms requires a suitable source Sphere such as Prime 2. The apple example on p. 187 uses Life 2 instead. Ask the Storyteller about that exception. | 200 |
| 4 | Heal Others / Transform Others / Create Life | **Alter complex life and change your form**. Modify another complex being within its basic form. Take a different living shape of comparable size and mass yourself. Special abilities may need additional Effects. | 201 |
| 5 | Rewrite Biology / Evolve Species | **Transform or create complex life**. Transform other creatures or change your own shape while retaining your mind and Arts. Creating a body needs an appropriate source Sphere. A mind or soul does not automatically follow. | 201 |

## Matter

Specialty · Sons of Ether

| Rank | Previous heading | 2E scope and limits | Pages |
| --- | --- | --- | --- |
| 1 | Matter Perception | **Examine substances**. Identify composition and structure, including concealed layers or objects within other objects. | 204 |
| 2 | Basic Transmutation | **Exchange simple substances**. Change material while retaining shape, temperature and state. Energy changes can require Forces. Prime 2 allows simple creations of a common uniform substance. | 204 |
| 3 | Transform & Transmute | **Reshape or change state**. Sculpt, compress or expand a material, or change its phase. Seamless repairs call for the relevant practical knowledge. | 204–205 |
| 4 | Complex Manufacture / Phase | **Make complex objects**. Rework multiple ordinary materials or a few rare ones into intricate objects. More ambitious transformations demand more successes. | 205 |
| 5 | Rewrite Atomic Properties | **Change physical properties**. Design substances with unusual properties or make one material selectively insubstantial to another. | 205 |

## Mind

Specialty · Akashic Brotherhood

| Rank | Previous heading | 2E scope and limits | Pages |
| --- | --- | --- | --- |
| 1 | Sense Minds & Thoughts | **Sense emotions and shield yourself**. Feel the intensity and mood of mental activity or impressions left behind. Influence your own dreams and shield your thoughts. You cannot yet read the thoughts themselves. | 208 |
| 2 | Probe Deep / Project Thoughts | **Read surface thoughts and send impulses**. Read unguarded surface thoughts or psychic traces. Send a simple image, word or feeling. Complex conversation requires a link. | 208 |
| 3 | Alter Memories / Astral Travel | **Link minds and enter dreams**. Communicate telepathically, project sensory illusions and enter another person’s dreams. A dreamer may control the encounter. | 208 |
| 4 | Dominate Will / Mass Illusions | **Control consciousness and project briefly**. Direct conscious actions or revise memories, which may resurface. Brief astral excursions from a meditating body last one turn per success. | 209 |
| 5 | Create / Destroy Minds / Dreamwalk | **Reshape the psyche and forge minds**. Rewrite subconscious identity, transfer a psyche, create a thinking mind or project for extended periods. The Avatar and its past lives remain beyond Mind alone. | 209 |

## Prime

Specialty · Celestial Chorus

| Rank | Previous heading | 2E scope and limits | Pages |
| --- | --- | --- | --- |
| 1 | Sense Quintessence & Tass | **Sense Quintessence**. Recognise Nodes, Tass, currents and charged objects. Prime 1 is needed to store free Quintessence beyond the Avatar rating. | 212 |
| 2 | Tap Nodes / Fuel Effects | **Weave energy and fuel creation**. Shape Quintessence into an etheric form or supply the energy for a new physical Pattern with the appropriate Sphere. | 212 |
| 3 | Create Tass / Enchant Objects | **Channel free Quintessence**. Draw available surplus from a source such as a Node or Juncture and direct it into yourself or another established Pattern. | 212–213 |
| 4 | Erase Magic / Prime Attacks | **Release raw energy from inert Patterns**. Return the raw Quintessence of matter or energy to the cosmic pool, unmaking the Pattern. Selective changes can require Matter or Forces. | 213 |
| 5 | Create/Destroy Nodes / Rewrite Patterns | **Alter the flow through life**. Interrupt or intensify the current sustaining living Patterns. An Awakened Avatar may recharge rapidly. The book also describes specialised work against random Paradox. | 213 |

## Spirit

Specialty · Dreamspeakers

| Rank | Previous heading | 2E scope and limits | Pages |
| --- | --- | --- | --- |
| 1 | Sense Gauntlet & Spirits | **See spirits and read the Gauntlet**. Sense nearby Umbral activity, ghosts, spirits and awakened objects. Assess the local barrier and its weaknesses. | 216 |
| 2 | Contact Spirits / Step Sideways | **Reach through or adjust the Gauntlet**. Touch or call spirits briefly across the barrier, or strengthen or thin it. Each success can lower difficulty by one for as many turns as successes, to a minimum of four. | 216 |
| 3 | Bind/Banish Spirits / Create Fetishes | **Step sideways and rouse spirits**. Cross personally into the Umbra and travel as far as the Horizon. Equipment complicates passage. Awaken a sleeping spirit or lull an active one. | 216–217 |
| 4 | Rend/Seal Gauntlet / Build Chantries | **Open or seal a passage and bind spirits**. Tear a breach others can cross, repair one or reinforce the barrier. Binding a spirit into an object can make a fetish and provoke hostility. | 217 |
| 5 | Reshape Umbra / Create Spirit Realms | **Shape ephemera and cross the Horizon**. Remake spiritual substance, restore a spirit’s Power, help build Umbral domains or venture into the Deep Umbra. | 217 |

## Time

Specialty · Cult of Ecstasy

| Rank | Previous heading | 2E scope and limits | Pages |
| --- | --- | --- | --- |
| 1 | Time Sense / See Near Future | **Measure time and detect disturbances**. Keep precise internal time and feel approaching temporal ripples or rifts. Seeing events in another moment requires the next rank. | 220 |
| 2 | Dilate / Compress Perception | **See past and possible future**. Observe earlier events or a probable future at your location. Add Correspondence 2 to view another place. Distant predictions are particularly unreliable. | 221 |
| 3 | Timestop / View Past Events | **Speed or slow time**. Change the relative rate of time. Extreme differences let the outside world advance rapidly while the subject still experiences time. | 221 |
| 4 | Travel into Past / Age Objects / Timeslips | **Freeze time and set triggers**. Suspend a local moment or arrange for another Effect to activate on a condition. The delayed working still needs its own Spheres. | 221–222 |
| 5 | Rewrite Timelines / Temporal Stasis | **Travel forward or step outside time**. Anchor a journey into the future or temporarily leave the flow of time. Taking other beings or objects out of time calls for Life or Matter. Travel into the past remains theoretical. | 222 |
