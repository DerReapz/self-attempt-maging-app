// WW4300 printed pages. The names are player-facing examples, not a claim
// that the book publishes each one as a named rote. Context determines type.
function entry(name, req, pages, effect) {
  return { name, req, pages, effect };
}

export const rotes = {
  Correspondence: [
    entry('Locate Object / Person', 'Correspondence 1', '188–189',
      'Sense the whereabouts of a known object or person nearby and map local space. Finding a distant person calls for remote senses and a connection. Identifying a living Pattern may also need Life.'),
    entry('Perfect Aim', 'Correspondence 1', '165, 175, 188',
      'Judge distance and direction to a visible target. Resolve the attack separately. Use the optional Ability rule if the Storyteller agrees.'),
    entry('Spatial Ward', 'Correspondence 2', '189',
      'Subtract ward successes from attempts to scry, teleport or move things through the boundary in either direction. A selective physical ban is a separate rank 3 conjunction.'),
    entry('Correspondence Sensing', 'Correspondence 2', '188–190',
      'Extend a sense to a distant place. Seeing several locations simultaneously takes Correspondence 3.'),
    entry('Teleport Self', 'Correspondence 3', '170, 188–190',
      'Cross with what you carry. Check the destination and use the connection chart. A passage for others requires Correspondence 4.'),
    entry('Teleport Object', 'Correspondence 2 + Matter 2', '188–189',
      'Send or retrieve a small, simple item up to about the size of a cat. Substitute Life 2 for a small living target. A large gateway takes Correspondence 4.'),
    entry('Co-location', 'Correspondence 4', '188',
      'Manifest in several places. Mind 1 helps process simultaneous perceptions. Add Life 2 for independent actions.'),
  ],
  Entropy: [
    entry('Sense Fate & Fortune', 'Entropy 1', '192',
      'Spot a weak point or auspicious sign. A hunch about the outcome can still be wrong.'),
    entry('Lucky Break', 'Entropy 2', '192',
      'Favour a possible random event. Repeating a precise result raises the challenge. Agree the event before rolling.'),
    entry('Jinx', 'Entropy 2', '192–193',
      'Turn a chance occurrence against someone. A lasting curse on a living subject belongs at Entropy 4.'),
    entry('Accelerate Decay', 'Entropy 3', '166, 192–193',
      'Hasten wear in a predictable system. A worn mechanism might fail now, while stone usually erodes slowly. Direct injury through Entropy starts at 4.'),
    entry('Destroy the Threads', 'Entropy 4', '166, 171, 193',
      'Turn a living body’s chances of recovery against it. Direct vulgar injury here is aggravated. The damage chart limits the result.'),
  ],
  Forces: [
    entry('Control Light', 'Forces 2', '196–197',
      'Bend or focus existing light locally. Large-scale control moves to Forces 4.'),
    entry('Electrical Control', 'Forces 2', '196, 198',
      'Redirect a nearby current or discharge static. Creating energy from Quintessence calls for Forces 3 and Prime 2.'),
    entry('Control Fire', 'Forces 2', '196',
      'Move heat away from a flame or concentrate existing heat on a small scale.'),
    entry('Lightning Bolt', 'Forces 3', '166, 171, 199',
      'Route a nearby electrical discharge toward a visible target. The target can soak. Use the Forces damage adjustment. Add Prime 2 to supply energy from nothing.'),
    entry('Fireball', 'Forces 3 + Prime 2', '170, 196–197',
      'Conjure a ball of flame. The feat chart suggests two successes for conjuration. Resolve any attack separately. Converting available energy can avoid the Prime requirement.'),
    entry('Gravitic Shift', 'Forces 4', '197, 199',
      'Concentrate gravity over an area. The printed example uses three successes for double gravity and four for triple.'),
    entry('Stasis Field', 'Forces 4', '197, 221',
      'Redirect existing motion over an area. New movement is still possible. For a true frozen moment use Time 4.'),
  ],
  Life: [
    entry('Sense Life', 'Life 1', '165, 200',
      'Detect nearby organisms and assess health. Use Correspondence to bypass a solid obstruction.'),
    entry('Heal Self', 'Life 2', '165, 200, 202',
      'Restore your own body using the benefit chart. Treatable aggravated wounds require vulgar healing. Backlash and Pattern leakage require natural recovery.'),
    entry('Heal Others', 'Life 3', '163, 200, 202',
      'Repair another person’s injuries. Normally require at least two successes. Repeated attempts cannot keep healing the same injury.'),
    entry('Body Crafting', 'Life 4', '200–201, 203',
      'Modify another complex body within its basic form. Similar changes to yourself use Life 3. Lasting improvements require separate adjudication.'),
    entry('Transform Life', 'Life 5', '201',
      'Change another complex being into a different species. Life 4 covers your own change to a similar mass and size, with limits on special abilities.'),
    entry('Create Life', 'Life 5 + Prime 2', '187, 200–201',
      'Create a complex body from Quintessence. Intelligence and a soul do not follow automatically. General simple creation uses Life 3, with the apple exception on p. 187.'),
  ],
  Matter: [
    entry('Analyze Matter', 'Matter 1', '204, 206',
      'Read physical structure, age clues and composition. A reconstruction of past events needs other magick.'),
    entry('Repair / Damage', 'Matter 3', '204–205',
      'Reshape damaged parts or weaken a structure. A seamless repair needs knowledge of how the item works.'),
    entry('Shaping', 'Matter 3', '204–205',
      'Change form or state while respecting the material’s properties.'),
    entry('Transmutation', 'Matter 2', '204',
      'Exchange simple substances while keeping shape, state and temperature. Changes in energy can require Forces.'),
    entry('Alter Weight', 'Forces 2', '196, 199, 204–205',
      'Adjust local gravity for a small load. Matter 3 can compress the object without changing its weight. Use Forces 4 for the larger gravity field.'),
    entry('Construct', 'Matter 4', '163, 205',
      'Rework existing materials into a complex object. Creation from nothing adds Prime 2 and functional electronics may need Forces, as in the computer example.'),
  ],
  Mind: [
    entry('Mental Wall', 'Mind 1', '208, 210',
      'Shield your own thoughts from casual scrutiny. Protection can be overcome. Shielding other minds requires Mind 3.'),
    entry('Mindspeak', 'Mind 2', '208',
      'Send a brief image, word or feeling to an unshielded mind. A two-way conversation takes Mind 3.'),
    entry('Read Thoughts', 'Mind 2', '208',
      'Scan immediate surface thoughts. Digging for a particular memory requires a deeper probe.'),
    entry('Illusion', 'Mind 3', '208, 210',
      'Project false perceptions into a linked mind. Other people and cameras still perceive the original scene.'),
    entry('Deep Probe', 'Mind 3', '170, 210',
      'Seek a particular memory or sensation. Deep reading is a difficult feat. An aware subject can resist.'),
    entry('Mind Control', 'Mind 4', '167, 209, 211',
      'Direct conscious behaviour. Check resistance and duration. Rewriting the underlying personality takes Mind 5.'),
    entry('Mass Illusion', 'Mind 3', '165, 208, 210',
      'Link multiple minds and project a shared impression. Establish how many targets the successes cover.'),
  ],
  Prime: [
    entry('Sense Quintessence', 'Prime 1', '212, 214',
      'Simple detection usually uses Perception. Identify charged objects, Nodes and flows of Quintessence. Perceiving a source does not automatically transfer its energy.'),
    entry('Fuel Spells', 'Prime 3 for external sources', '131, 165, 171',
      'Personal Quintessence can lower difficulty without this rank. Channel outside energy through Prime 3. This changes difficulty, not the dice pool or Paradox award.'),
    entry('Imbue Item', 'Prime 2', '214, 245',
      'Intensify an existing weapon or protective item on the spiritual level. The weapon example takes concentration and at least five successes. Stored powers use Talisman creation.'),
    entry('Dispel Magic', 'Prime 1 + one dot in each involved Sphere', '167, 174',
      'Unweave a continuing Effect with Arete at difficulty 8. Cancel the original successes over one or more turns. A botch restarts the attempt. Instant damage cannot be unwoven.'),
    entry('Create Talisman', 'Prime 4 + embedded Effects', '133–134, 215, 245',
      'See the ritual procedure. The short Prime entry lists 3, but the detailed crafting sequence specifies Prime 4.'),
  ],
  Spirit: [
    entry('Spirit Sight', 'Spirit 1', '216',
      'Sense spirits and read the local Gauntlet from this side.'),
    entry('Beckon Spirit', 'Spirit 2', '216',
      'Call across the barrier. Answering is the spirit’s choice. Waking a dormant spirit takes Spirit 3.'),
    entry('Step Sideways', 'Spirit 3', '170, 216–218',
      'Cross personally into the Umbra. Use the local Gauntlet chart. Ordinary clothing and gear add one to difficulty and required successes. Bulky loads add two instead.'),
    entry('Bind Spirit', 'Spirit 4', '217, 219, 245',
      'Bind a spirit into a prepared object. A fetish usually needs ten successes. Consider the spirit’s wishes and reaction.'),
    entry('Open Portal', 'Spirit 4', '217–218',
      'Breach the Gauntlet so others may cross. Spirits can pass too. Seal the breach afterwards.'),
    entry('Empower Spirit', 'Spirit 5', '217',
      'Repair spiritual substance and restore Power using the damage chart. Granting new Charms is outside this example.'),
  ],
  Time: [
    entry('Sense Time', 'Time 1', '220, 222–223',
      'Keep precise time and spot disturbances or contingent magick. Understanding a trigger calls for Time 2.'),
    entry('Past Sight', 'Time 2', '170, 221',
      'Examine the past here using the timespan chart. Add Correspondence 2 to inspect another location.'),
    entry('Acceleration', 'Time 3', '221, 223',
      'Accelerate a small field. Three successes double speed, four triple it. Base extra actions on the increase in speed.'),
    entry('Future Sight', 'Time 2', '170, 221',
      'View a likely future here. More distant predictions are less dependable. Acting on the vision can alter events.'),
    entry('Temporal Stasis', 'Time 4', '221–222',
      'Freeze a moment or leave a working suspended until a trigger. A delayed spell also needs its own Spheres.'),
    entry('Time Travel', 'Time 5', '222–223',
      'Anchor a jump into the future at this location. Backwards travel remains speculative. The sight chart is not a travel timetable.'),
  ],
};

// Some earlier combinations are single-Sphere workings when narrowed to
// the stated result. Keep their names so players can still find them.
export const combinations = [
  entry('Psychometry', 'Mind 2', '204, 208',
    'Read strong mental traces on an object. Matter 1 adds physical analysis. A full replay of the past is a different working.'),
  entry('Distant Strike', 'Correspondence 2 + Forces 3', '165–166, 170, 188, 199',
    'Locate the distant target and direct an existing discharge there. Meet the connection requirement and apply the long-range penalty below Correspondence 3. Resolve any defence.'),
  entry('Spirit Weapon', 'Prime 2', '171, 214',
    'Enchant a weapon with concentration and five or more successes. It can strike spirits and cause aggravated wounds to Awakened beings without increasing its damage amount.'),
  entry('Mindlink', 'Mind 3', '167, 208, 210',
    'Exchange thoughts and impressions with willing participants. The telepathy example links one other mind per success. Life is unnecessary for communication alone.'),
  entry('Warding Circle', 'Correspondence 2 + Spirit 2', '189, 216–217',
    'Resist scrying and reinforce the local Gauntlet. Neither guarantees an alarm. A selective ban on a particular spirit instead calls for Correspondence 3 and Spirit 3, a connection and at least five successes.'),
  entry('Ghost-Touched', 'Spirit 2', '216',
    'Briefly reach across the Gauntlet or make your voice heard. Moving bodily into the Penumbra requires Spirit 3.'),
  entry('Entropy Ward', 'Entropy 3 + Matter 2', '192–193',
    'Protect an object against wear and invest it with good fortune. Simple preservation alone uses Entropy 3.'),
  entry('Phantom Road', 'Correspondence 3', '188–190',
    'Step to a point beyond a wall with carried gear. The wall stays solid. A gateway others can use needs Correspondence 4.'),
  entry('Healing Sleep', 'Life 3 + Mind 2', '165, 202, 208',
    'Heal a companion while suggesting calm. The impulse cannot guarantee sleep. Apply the ordinary healing limits without recurring free recovery.'),
  entry('Ectoplasmic Form', 'Spirit 3', '216–218',
    'Cross into the Umbra, where the body becomes ephemera. Remaining on Earth while partially intangible would require a separate Storyteller ruling.'),
];

export const rituals = [
  entry('Cleansing Ward', 'Spirit 2', '216–217',
    'Mark the perimeter with a focus and strengthen the Gauntlet. Use Spirit 4 to close a breach. Agree on any separate Resonance cleansing with the Storyteller.'),
  entry('Seeking Knowledge', 'Time 2 + Mind 3', '170, 208, 221',
    'Examine a past scene here and share impressions through a mental link. Choose the timespan first. Add Correspondence 2 for another place. This grants no universal archive of events.'),
  entry('Binding an Entity', 'Spirit 4', '217, 219, 245',
    'Prepare a vessel and bind an Umbrood as a fetish. Usually ten successes in total. Quintessence is optional and may help appease the spirit. This does not grant general command of supernatural beings.'),
  entry('Consecration of a Talisman', 'Prime 4 + embedded Effects', '133–134, 215, 245',
    'Use the detailed p. 245 procedure despite the Prime 3 summary on p. 215. Begin with a well-made vessel, vulgar Prime 4, one permanent Willpower and ten successes. Invest ten Quintessence per point of item Arete, capped by your own. For the powers, each Sphere dot costs one Quintessence and an Arete roll at fixed difficulty 8, one day per roll. Fuel the item with Prime 4. Check both the Arete capacity on p. 245 and the level and conjunction limits on p. 133. Each activation uses one stored Quintessence.'),
  entry('Calling Down the Storm', 'Forces 4 or Forces 5', '165, 197, 199',
    'Direct an existing storm with Forces 4. Convert a major energy source into a tempest with Forces 5. Add Prime 2 for creation from Quintessence. Agree scale, range and duration before rolling. Apply ordinary witness and Paradox rules.'),
  entry('Great Healing', 'Life 3', '165, 171–172, 200, 202',
    'Treat another person’s injuries in one concerted working. Use the benefit chart. Healing aggravated wounds is vulgar, and backlash or Pattern leakage must heal naturally. A second healer cannot repeat the attempt on the same wounds.'),
];

export const ritualRules = [
  entry('Extended casting', 'Accumulate successes', '163–164, 171',
    'Agree the target and time per roll with the Storyteller. A roll may take a turn or hours. Keep accumulated successes. Each failed roll raises subsequent difficulty by one. After an outside interruption roll Willpower at difficulty 8 or botch.'),
  entry('Botches and Paradox', 'Track rolls after the first', '164, 167',
    'Each extra roll adds one point to a potential backlash. A slow ritual grants no Paradox discount. To salvage a first botch, spend a turn and one temporary Willpower, lose one prior success and continue at +1 difficulty. A second botch destroys the working and brings Paradox.'),
  entry('Working together (optional)', 'Choose one method', '172',
    'Participating mages must communicate and know at least one dot of every involved Sphere. Fully qualified casters roll in turn and pool successes. Alternatively a lead mage rolls with one success per lesser helper, or one per five participating acolytes. These acolytes do not count as witnesses. A botch exposes every mage to the same Paradox unless they spend Willpower to avoid it.'),
];

export const contexts = ['Coincidental', 'Vulgar without Sleeper witnesses', 'Vulgar with Sleeper witnesses'];

// Ordinary casting only. Do not fold anti-magick, extended backlash or
// special Effect rules into the single-roll totals.
export function casting(rank, modifier = 0) {
  if (!Number.isInteger(rank) || rank < 1 || rank > 5 || !Number.isInteger(modifier)) {
    throw new RangeError('Choose rank 1–5 and a whole difficulty modifier.');
  }
  const adjustment = Math.max(-3, Math.min(3, modifier));
  return contexts.map((context, i) => ({
    context,
    difficulty: Math.max(3, Math.min(10, rank + 3 + i + adjustment)),
    success: i === 0 ? 0 : 1,
    botch: [rank, rank + 1, 2 * (rank + 1)][i],
  }));
}

export const castingRules = [
  entry('Before the roll', 'Arete, foci and witnesses', '134–136, 162–164, 167, 181–182',
    'Choose the result, Spheres and foci. Roll up to your usable Arete. If permanent Willpower falls below Arete it limits usable Arete and Sphere ranks. The highest rank actually used sets base difficulty. Judge the visible result in context. A Sleeper must be present and able to observe it. A camera alone is not a witness.'),
  entry('Modifiers and resources', 'Ordinary total ±3 · difficulty 3–10', '131, 136, 164–165, 171',
    'Fast casting or a distant or obscured subject adds 1. Extra time, a unique focus or using a focus you have transcended can each subtract 1. Research, sympathetic links and Nodes can help. Distraction can hinder. Spend personal Quintessence for −1 each within Avatar and three per turn. Using outside energy this way requires Prime 3. One temporary Willpower can buy one success once per turn.'),
  entry('Optional casting rules', 'Sensory rolls, Abilities and coincidences', '165, 172, 175',
    'Simple intuitive detection such as Prime 1 usually calls for Perception. Unusual senses like Spirit or Matter use a magick roll. Sharing a sense adds 1 difficulty and becomes vulgar with witnesses if shared with a Sleeper. An appropriate Ability roll the turn before casting can lower difficulty by one per success within the ordinary cap. The reverse can aid an Ability. Under the optional domino rule, each pair of conspicuous coincidences after the first in a scene adds 1 difficulty.'),
  entry('Required successes', 'Judge the feat separately from difficulty', '163–164, 170–171',
    'Self-only workings generally need one or two successes. Affecting another existing subject usually takes at least two. The suggested feat scale is simple 1, standard 2, difficult 3, impressive 4, mighty 5–10, outlandish 10–20, godlike 20+. For simple one- or two-success feats, Arete exceeding difficulty can allow a brief automatic result.'),
  entry('Resolution and Paradox', 'Check net successes after defence', '164, 167, 169, 171, 176–179',
    'Half the target can give a partial result, the full target succeeds and 150% is extraordinary. Zero net successes is failure. More ones than successes is a botch. A temporary Willpower point can cancel a single-roll botch without making the spell succeed. For an extended working see Rituals. A gain of six or more or a pool over ten can prompt backlash. The Storyteller rolls the total pool at difficulty 6 and expels a point per success.'),
  entry('Range and connections', 'Use range or connection', '165–166, 170',
    'Normally work within sensory reach. Bypassing a solid barrier requires Correspondence. Long-distance work below Correspondence 3 adds 1 difficulty. Examples by success count are 1 visible or blood relative, 2 very familiar, 3 familiar, 4 visited once, 5 only heard of, 6+ anywhere on Earth without a link. As a guide allow one nearby subject per success unless the Effect naturally covers an area.'),
  entry('Spirit and Time', 'Special success charts', '166, 170',
    'Gauntlet difficulty and required successes are Node 3/1, deep wilderness 5/2, rural 6/3, urban 7/4, downtown 8/5, Technocracy lab 9/5. Technocratic dimensional science treats the lab as a Node. Time sight for 1, 2, 3, 4, 5, 6+ and 10+ successes reaches within a year, 5, 20, 50, 100, 500 and 1,000+ years respectively.'),
  entry('Damage and duration', 'Apply the chart after resolving the Effect', '165–166, 171',
    'Use the damage column for healing benefits too. For damage alone, adjust successes by +1 for Forces or −1 for Mind. Direct Entropy damage starts at rank 4. Indirect injuries resolve normally. Combining repeated damage and duration by adding their success costs is optional. Conjured objects can persist.'),
  entry('Resistance and aggravated wounds', 'Check the attack method', '166–167, 171',
    'Aware targets may dodge material attacks with Dexterity + Dodge or resist mental ones with Willpower at difficulty 6. Each success cancels one attack success. Physical attacks such as lightning can be soaked. A direct vulgar assault on a Pattern may bypass soak. Aggravated examples include vulgar Life rending, direct vulgar Entropy against life, vulgar Prime attacks, Prime-charged weapons and summoned spirit attacks. Merely using Prime to create energy does not make it aggravated.'),
  entry('Countermagick, anti-magick and unweaving', 'Three different responses', '167, 173–174',
    'Basic defence against a recognised incoming spell requires a dot in each involved Sphere. Roll Arete at 7 to cancel successes individually. Anti-magick requires Prime 2 and a full action. Roll Prime at 8 and spend one Quintessence per success used to raise enemy difficulty by one, even beyond +3, up to 10. To dismantle a lasting spell use unweaving at 8 with Prime 1 and a dot in each involved Sphere.'),
];

export const damageChart = [
  ['1', '0', 'One turn'], ['2', '2', 'One scene'], ['3', '6', 'One day'],
  ['4', '8', 'One story'], ['5', '10', 'Six months'], ['6+', '3 × successes', 'Storyteller decides'],
];
