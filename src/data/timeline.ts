import type { Collection } from "../types";

export interface SideQuest {
  parentId: string;
  releaseParentId?: string;
  label: string;
  canon?: boolean;
  hook: string;
}

const MAIN_SPECIALS = new Set(["pilots", "day_of_departed", "the_island"]);

export function isMainStory(col: Collection): boolean {
  return col.kind === "season" || MAIN_SPECIALS.has(col.id);
}

export const SIDE_QUESTS: Record<string, SideQuest> = {
  mini_movies_2011: {
    parentId: "pilots",
    label: "Canon Bridge",
    canon: true,
    hook: "Shows how Garmadon took over the Underworld right before Season 1!",
  },
  chen_shorts: {
    parentId: "s04",
    releaseParentId: "s05",
    label: "Optional Comedy",
    hook: "Silly comedy shorts about Master Chen's favorite villain chair — aired after Season 5, totally optional!",
  },
  tall_tales: {
    parentId: "s06",
    releaseParentId: "s05",
    label: "Optional Bonus",
    hook: "Funny Sky Pirate origin stories — aired right before Season 6, fun bonus!",
  },
  wus_teas: {
    parentId: "s07",
    label: "Optional Side Story",
    hook: "Goofy tea-shop adventures with Master Wu & the Ninja — pure fun, skip anytime!",
  },
  decoded: {
    parentId: "s07",
    label: "Optional Recap",
    hook: "A puzzle-adventure recap of Seasons 1–7 inside Zane's computer brain!",
  },
  monastery_tales: {
    parentId: "s09",
    label: "Canon Bridge",
    canon: true,
    hook: "Short flashbacks while the Ninja rebuild the Monastery before Season 10!",
  },
  prime_shorts: {
    parentId: "s11_ice",
    label: "Canon Prelude",
    canon: true,
    hook: "Quick arcade-mystery shorts that kick off Season 12: Prime Empire!",
  },
  virtues: {
    parentId: "the_island",
    releaseParentId: "s14",
    label: "Optional Bonus",
    hook: "Cool training mini-adventures where the Ninja jump across portals to rescue Wu!",
  },
  elemental_mechs: {
    parentId: "dr_s01",
    label: "Canon Bridge",
    canon: true,
    hook: "Introduces the mix-and-match Elemental Mechs used in Dragons Rising Season 2!",
  },
};

export const WHAT_COMES_NEXT: Record<string, string> = {
  pilots: "Lloyd accidentally frees the Snake Tribes!",
  s01: "Lloyd trains to become the Green Ninja!",
  s02: "The Overlord returns inside Borg Tower!",
  s03: "Searching for Zane at Chen's Tournament!",
  s04: "Ghost Master Morro escapes the Cursed Realm!",
  s05: "Djinjago collapses — Nadakhan seeks revenge!",
  s06: "Cole's ghost story wraps up in a 44-min special!",
  day_of_departed: "The Time Twins return to rewrite history!",
  s07: "Master Wu vanishes in time — enter the Oni Trilogy!",
  s08: "Ninja stranded in the First Realm while Garmadon rules!",
  s09: "The Oni invade Ninjago for the trilogy finale!",
  s10: "New 11-min era begins — Aspheera awakens!",
  s11_fire: "Rescue mission to the frozen Never-Realm!",
  s11_ice: "Players vanish inside a legendary arcade game!",
  s12: "Underground adventure in the Kingdom of Shintaro!",
  s13: "Expedition to a mysterious island & the Storm Amulet!",
  the_island: "Deep-sea battle against Prince Kalmaar & Wojira!",
  s14: "The Crystal King unites classic villains for the finale!",
  s15: "THE MERGE fuses all 16 Realms — new heroes rise!",
  dr_s01: "Blood Moon ritual & Tournament of the Sources!",
  dr_s02: "The Forbidden Five are unleashed!",
  dr_s03: "The portal gates scatter the Ninja across the Merged Realms!",
};
