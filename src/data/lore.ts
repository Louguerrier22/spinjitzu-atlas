export interface LoreNode {
  id: string;
  image?: string;
  label: string;
  tag: string;
  accent: string;
  summary: string;
  why: string;
  characterId?: string;
  collectionId?: string;
}

export interface BigIdea {
  image: string;
  title: string;
  badge: string;
  accent: string;
  answer: string;
  example: string;
  collectionId: string;
}

export const LORE_TREE_TIERS: { title: string; nodes: LoreNode[] }[] = [
  {
    title: "Where Everything Came From",
    nodes: [
      {
        id: "source-dragons",
        image: "/assets/codex/source-dragons.jpg",
        label: "The 7 Source Dragons",
        tag: "Power Batteries",
        accent: "#f59e0b",
        summary:
          "Seven giant cosmic dragons who are the giant 'batteries' behind EVERY Elemental Power in Ninjago!",
        why:
          "Without them, Fire, Ice, Lightning, Earth, and every other ninja power would disappear. Baby Riyu is connected to them!",
        characterId: "riyu",
        collectionId: "dr_s02",
      },
      {
        id: "oni-and-dragons",
        image: "/assets/codex/rising-dragon.jpg",
        label: "Dragons & Oni",
        tag: "Creation vs. Destruction",
        accent: "#7c3aed",
        summary:
          "In the very first realm, Dragons had the power to CREATE and Oni had the power to DESTROY — and they fought forever.",
        why:
          "One special child was born half-Dragon and half-Oni, and he left to build a peaceful new world: Ninjago!",
        collectionId: "s09",
      },
    ],
  },
  {
    title: "The Creator of Ninjago",
    nodes: [
      {
        id: "fsm",
        image: "/assets/codex/golden-weapons.jpg",
        label: "First Spinjitzu Master",
        tag: "Built Ninjago",
        accent: "#eab308",
        summary:
          "The legendary hero who invented Spinjitzu and forged the 4 Golden Weapons to raise the island of Ninjago out of the sea.",
        why:
          "He is Master Wu and Lord Garmadon's dad — and Lloyd's grandfather!",
        collectionId: "pilots",
      },
    ],
  },
  {
    title: "The Two Brothers",
    nodes: [
      {
        id: "wu",
        label: "Master Wu",
        tag: "Teacher of the Ninja",
        accent: "#d97706",
        summary:
          "The wise brother who chose Creation and trained the original Ninja team at the Monastery of Spinjitzu.",
        why:
          "He recruited Kai, Jay, Zane, Cole, Nya, and Lloyd to protect Ninjago from evil!",
        characterId: "wu",
        collectionId: "pilots",
      },
      {
        id: "garmadon",
        label: "Lord Garmadon",
        tag: "Bitten by Evil",
        accent: "#991b1b",
        summary:
          "Wu's older brother who got bitten by the Great Devourer snake as a kid, turning him into a four-armed villain (and sometimes a good dad!).",
        why:
          "He is Lloyd's dad — their father-vs-son battle is the heart of classic Ninjago!",
        characterId: "garmadon",
        collectionId: "s01",
      },
    ],
  },
  {
    title: "The Original Ninja Team",
    nodes: [
      {
        id: "lloyd",
        label: "Lloyd (Green Ninja)",
        tag: "Team Leader",
        accent: "#16a34a",
        summary:
          "Started as a mischievous little kid trying to be bad like his dad, Lord Garmadon — then grew up to become the legendary Green Ninja and now Master Lloyd!",
        why:
          "He carries Energy power and leads both the classic team and the new Dragons Rising students!",
        characterId: "lloyd",
        collectionId: "s02",
      },
      {
        id: "core-four",
        label: "Kai, Jay, Zane, Cole & Nya",
        tag: "Elemental Heroes",
        accent: "#dc2626",
        summary:
          "Fire, Lightning, Ice (a Nindroid robot!), Earth, and Water — five best friends who save Ninjago together across 15 classic seasons!",
        why:
          "Every season unlocks new suits, vehicles, powers, and teamwork lessons!",
        characterId: "kai",
        collectionId: "s01",
      },
    ],
  },
  {
    title: "The Big Bang of Ninjago",
    nodes: [
      {
        id: "the-merge",
        image: "/assets/codex/the-merge.jpg",
        label: "THE MERGE",
        tag: "16 Worlds Become 1!",
        accent: "#0284c7",
        summary:
          "All 16 separate magical Realms suddenly smashed together into ONE giant super-world! People from different worlds became neighbors overnight.",
        why:
          "It scattered the original Ninja, created wild MergeQuakes, and kicked off Dragons Rising!",
        collectionId: "dr_s01",
      },
    ],
  },
  {
    title: "The New Heroes (Dragons Rising)",
    nodes: [
      {
        id: "arin",
        label: "Arin",
        tag: "Self-Taught Spinjitzu",
        accent: "#ea580c",
        summary:
          "A regular kid with NO elemental power who taught himself Spinjitzu from scratch and can even spin objects!",
        why:
          "He proves you don't need magic powers to be a real Ninja — and he's searching for his missing parents!",
        characterId: "arin",
        collectionId: "dr_s01",
      },
      {
        id: "sora",
        label: "Sora",
        tag: "Master of Tech",
        accent: "#ec4899",
        summary:
          "A brilliant inventor from Imperium who can snap her fingers and rebuild broken machines into awesome mechs!",
        why:
          "Her Tech power and inventions save the team over and over again!",
        characterId: "sora",
        collectionId: "dr_s01",
      },
      {
        id: "wyldfyre",
        label: "Wyldfyre & Riyu",
        tag: "Heat + Baby Dragon",
        accent: "#e11d48",
        summary:
          "Wyldfyre was raised by a dragon and blasts super-hot Heat; Riyu is a cute baby dragon who supercharges Ninja powers with a spark!",
        why:
          "Together with Lloyd, Kai, Arin, and Sora, they fight the Forbidden Five and protect the Source Dragons!",
        characterId: "wyldfyre",
        collectionId: "dr_s02",
      },
    ],
  },
];

export const BIG_IDEAS: BigIdea[] = [
  {
    image: "/assets/codex/spinjitzu.jpg",
    title: "What is Spinjitzu?",
    badge: "Ninja Martial Art",
    accent: "#eab308",
    answer:
      "Spinning super fast into a glowing tornado! Anyone who trains hard can learn it — even without elemental powers.",
    example: "Fun fact: Arin taught himself Spinjitzu AND invented Object Spinjitzu!",
    collectionId: "pilots",
  },
  {
    image: "/assets/codex/the-merge.jpg",
    title: "What Was The Merge?",
    badge: "16 Worlds → 1!",
    accent: "#0284c7",
    answer:
      "A giant cosmic smash that glued all 16 Realms into ONE mega-world! Now dragons, robots, and Ninja share the same sky.",
    example: "Wild MergeQuakes pop up and brand-new Elemental Masters awaken!",
    collectionId: "dr_s01",
  },
  {
    image: "/assets/codex/source-dragons.jpg",
    title: "Who Are the Source Dragons?",
    badge: "Power Batteries",
    accent: "#2563eb",
    answer:
      "Seven giant cosmic dragons who power EVERY Elemental Power (Fire, Ice, Lightning, Earth, Water, Tech, Heat)!",
    example: "Baby Riyu is connected to them and can supercharge Ninja powers!",
    collectionId: "dr_s02",
  },
  {
    image: "/assets/codex/golden-weapons.jpg",
    title: "The 4 Golden Weapons",
    badge: "Origin Gear",
    accent: "#ca8a04",
    answer:
      "Sword of Fire, Nunchucks of Lightning, Shurikens of Ice, and Scythe of Quakes — forged to create Ninjago itself!",
    example: "So powerful that only someone with 4 arms (like Garmadon) can hold all four!",
    collectionId: "pilots",
  },
  {
    image: "/assets/codex/rising-dragon.jpg",
    title: "Rising Dragon vs. Shatterspin",
    badge: "Ultimate Moves",
    accent: "#dc2626",
    answer:
      "Shatterspin is a forbidden dark tornado that smashes normal Spinjitzu. Rising Dragon is the heroic dragon move that beats it!",
    example: "Kai, Lloyd, Nya, and Wyldfyre train with ancient dragons to master it!",
    collectionId: "dr_s02",
  },
  {
    image: "/assets/codex/mechs-and-bounty.jpg",
    title: "Mechs, Dragons & Bounty",
    badge: "Ninja Rides",
    accent: "#7c3aed",
    answer:
      "Ninja travel in style — Elemental Dragons, mix-and-match LEGO Mechs, and their flying pirate ship Destiny's Bounty!",
    example: "Sora and PIXAL build and upgrade most of the team's coolest rides!",
    collectionId: "elemental_mechs",
  },
];
