// ─── Constants ────────────────────────────────────────────────────────────────

export const TRADITIONS = [
  { name: 'Akashic Brotherhood',  essence: 'Pattern' },
  { name: 'Celestial Chorus',     essence: 'Questing' },
  { name: 'Cult of Ecstasy',      essence: 'Dynamic' },
  { name: 'Dreamspeakers',        essence: 'Primordial' },
  { name: 'Euthanatos',           essence: 'Primordial' },
  { name: 'Order of Hermes',      essence: 'Pattern' },
  { name: 'Sons of Ether',        essence: 'Pattern' },
  { name: 'Verbena',              essence: 'Dynamic' },
  { name: 'Virtual Adepts',       essence: 'Dynamic' },
  { name: 'Hollow Ones',          essence: 'Questing' },
  { name: 'Independent / Orphan', essence: null },
];

export const TRADITION_AFFINITY = {
  'Akashic Brotherhood':  'Mind',
  'Celestial Chorus':     'Prime',
  'Cult of Ecstasy':      'Time',
  'Dreamspeakers':        'Spirit',
  'Euthanatos':           'Entropy',
  'Order of Hermes':      'Forces',
  'Sons of Ether':        'Matter',
  'Verbena':              'Life',
  'Virtual Adepts':       'Correspondence',
  'Hollow Ones':          'Entropy',
};

export const ARCHETYPES = [
  'Architect','Autocrat','Bon Vivant','Bravo','Caregiver','Celebrant','Child',
  'Competitor','Conformist','Conniver','Curmudgeon','Defender','Director','Deviant',
  'Eye of the Storm','Fanatic','Gallant','Judge','Loner','Martyr','Masochist',
  'Monster','Pedagogue','Penitent','Perfectionist','Rebel','Rogue','Scientist',
  'Survivor','Thrill-Seeker','Traditionalist','Trickster','Visionary',
];

export const ESSENCES = ['Dynamic','Primordial','Pattern','Questing'];

export const PHYS_ATTRS = ['Strength','Dexterity','Stamina'];
export const SOC_ATTRS  = ['Charisma','Manipulation','Composure'];
export const MENT_ATTRS = ['Intelligence','Wits','Resolve'];

export const ATTR_TOOLTIPS = {
  Strength:      'Raw physical power. Affects melee damage and feats of strength.',
  Dexterity:     'Speed, agility, and hand-eye coordination.',
  Stamina:       'Endurance, resistance to damage and fatigue.',
  Charisma:      'Natural charm and force of personality.',
  Manipulation:  'Ability to direct others through guile and social pressure.',
  Composure:     'Emotional steadiness under stress (replaces Appearance).',
  Intelligence:  'Raw reasoning and memory.',
  Wits:          'Quickness of mind, reaction speed.',
  Resolve:       'Mental fortitude and focus.',
};

export const PHYS_SKILLS  = ['Athletics','Brawl','Craft','Drive','Firearms','Larceny','Melee','Stealth','Survival'];
export const SOC_SKILLS   = ['Animal Ken','Etiquette','Insight','Intimidation','Leadership','Performance','Persuasion','Streetwise','Subterfuge'];
export const MENT_SKILLS  = ['Academics','Awareness','Finance','Investigation','Medicine','Occult','Politics','Science','Technology'];

export const ALL_SPHERES = ['Correspondence','Entropy','Forces','Life','Matter','Mind','Prime','Spirit','Time'];

export const SPHERE_TOOLTIPS = {
  Correspondence: 'Space and distance — teleportation, scrying, warding.',
  Entropy:        'Decay, chaos, fate — probability and order.',
  Forces:         'Energy — fire, electricity, gravity, light.',
  Life:           'Living matter — healing, shapeshifting, enhancement.',
  Matter:         'Inert matter — transmutation, sculpting, analysis.',
  Mind:           'Consciousness — telepathy, illusion, mental enhancement.',
  Prime:          'Quintessence and the Tellurian — the raw stuff of magic.',
  Spirit:         'The Umbra and spirit beings — perception and interaction.',
  Time:           'Temporal perception and manipulation.',
};

export const BG_OPTIONS = [
  'Allies','Arcane','Avatar','Contacts','Destiny','Dream','Fame','Familiar',
  'Finance','Influence','Library','Mentor','Node','Requisitions','Resources',
  'Sanctum','Spies','Talisman','Wonder','Other',
];

export const ATTR_POOLS = [7, 5, 3];
export const SKILL_POOLS = [13, 9, 5];


export const MAGE_CREATION_RULES = {
  source: 'Current CharacterCreator implementation; not a verified publication-edition specification.',
  traditions: TRADITIONS,
  traditionAffinity: TRADITION_AFFINITY,
  archetypes: ARCHETYPES,
  essences: ESSENCES,
  attributes: { physical: PHYS_ATTRS, social: SOC_ATTRS, mental: MENT_ATTRS },
  abilities: { physical: PHYS_SKILLS, social: SOC_SKILLS, mental: MENT_SKILLS },
  spheres: ALL_SPHERES,
  backgrounds: BG_OPTIONS,
  creation: {
    attributePriorityPools: ATTR_POOLS,
    skillPriorityPools: SKILL_POOLS,
    startingDotsPerAttribute: 1,
    startingDotsPerAbility: 0,
    startingSphereRating: 0,
    startingBackgroundRating: 0,
    maxAttributeRating: 5,
    maxAbilityRating: 4,
    maxStartingAbilityRating: 3,
    spherePoints: 6,
    maxStartingSphereRating: 3,
    sphereSlots: 6,
    sphereDescriptionSlots: 5,
    backgroundPoints: 7,
    maxBackgroundRating: 5,
    backgroundSlots: 9,
    freebiePoints: 15,
    areteTrackLength: 10,
    willpowerTrackLength: 15,
    quintessenceTrackLength: 10,
    freebieCosts: {
      attributeDot: 5,
      abilityDot: 2,
      backgroundDot: 1,
      sphereDotAfterCreation: 7,
      areteDot: 4,
      willpowerDot: 1,
    },
    startingArete: 1,
    maxAreteAtCreation: 3,
    startingWillpower: 5,
    maxWillpowerAtCreation: 8,
  },
};
