export interface PortalPlace {
  x: number;
  y: number;
  order: number;
}

export interface BonusIsland {
  collectionId: string;
  realmId: string;
  label: string;
  dx: number;
  dy: number;
}

export const PORTALS: Record<string, PortalPlace> = {
  underworld: { x: 12, y: 20, order: 1 },
  ninjago: { x: 26, y: 44, order: 2 },
  madness: { x: 14, y: 68, order: 3 },
  cursed_realm: { x: 38, y: 20, order: 4 },
  cloud_kingdom: { x: 46, y: 42, order: 5 },
  djinjago: { x: 36, y: 74, order: 6 },
  departed_realm: { x: 54, y: 68, order: 7 },
  first_realm: { x: 60, y: 18, order: 8 },
  never_realm: { x: 68, y: 44, order: 9 },
  chima: { x: 70, y: 72, order: 10 },
  imperium: { x: 82, y: 22, order: 11 },
  land_of_lost_things: { x: 84, y: 44, order: 12 },
  administration: { x: 84, y: 68, order: 13 },
  mysterium: { x: 22, y: 86, order: 14 },
  city_of_temples: { x: 50, y: 86, order: 15 },
  spectral_lands: { x: 82, y: 89, order: 16 },
};

const MERGE_CENTER = "ninjago";
const INNER_RING = { size: 5, rx: 15, ry: 20 };
const OUTER_RING = { rx: 32, ry: 38 };

export function mergedPlace(realmId: string): { x: number; y: number } {
  const others = Object.keys(PORTALS).filter((id) => id !== MERGE_CENTER);
  const index = others.indexOf(realmId);
  if (index < 0) return { x: 50, y: 50 };
  const inner = index < INNER_RING.size;
  const ring = inner ? INNER_RING : OUTER_RING;
  const count = inner ? INNER_RING.size : others.length - INNER_RING.size;
  const angle = ((inner ? index : index - INNER_RING.size) / count) * Math.PI * 2 - Math.PI / 2;
  return { x: 50 + Math.cos(angle) * ring.rx, y: 48 + Math.sin(angle) * ring.ry };
}

export const STORYLINE_HOPS: [string, string][] = [
  ["underworld", "ninjago"],
  ["ninjago", "madness"],
  ["ninjago", "cursed_realm"],
  ["cursed_realm", "cloud_kingdom"],
  ["cursed_realm", "djinjago"],
  ["ninjago", "departed_realm"],
  ["ninjago", "first_realm"],
  ["ninjago", "never_realm"],
  ["cloud_kingdom", "chima"],
  ["ninjago", "imperium"],
  ["imperium", "land_of_lost_things"],
  ["land_of_lost_things", "administration"],
  ["administration", "mysterium"],
  ["mysterium", "city_of_temples"],
  ["city_of_temples", "spectral_lands"],
];

export const BONUS_ISLANDS: BonusIsland[] = [
  { collectionId: "mini_movies_2011", realmId: "underworld", label: "2011 Shorts", dx: 4, dy: -11 },
  { collectionId: "chen_shorts", realmId: "cursed_realm", label: "Chen's Chair", dx: -7, dy: -11 },
  { collectionId: "tall_tales", realmId: "djinjago", label: "Tall Tales", dx: -9, dy: -4 },
  { collectionId: "wus_teas", realmId: "ninjago", label: "Wu's Teas", dx: -10, dy: -12 },
  { collectionId: "monastery_tales", realmId: "first_realm", label: "Monastery Tales", dx: 10, dy: -10 },
  { collectionId: "prime_shorts", realmId: "never_realm", label: "Prime Shorts", dx: 9, dy: -11 },
  { collectionId: "elemental_mechs", realmId: "imperium", label: "Elemental Mechs", dx: 8, dy: -11 },
  { collectionId: "virtues", realmId: "ninjago", label: "Virtues", dx: -14, dy: 10 },
  { collectionId: "decoded", realmId: "ninjago", label: "Decoded", dx: 11, dy: 13 },
];

export const REALM_CHARACTERS: Record<string, string[]> = {
  ninjago: ["lloyd", "kai", "jay", "zane", "cole", "nya", "wu", "garmadon"],
  first_realm: ["wu", "garmadon", "kai", "jay", "zane", "cole"],
  underworld: ["garmadon", "wu", "kai", "jay", "zane", "cole"],
  madness: ["garmadon", "lloyd", "kai", "arin", "sora"],
  cloud_kingdom: ["lloyd", "kai", "nya", "arin", "sora", "morro"],
  cursed_realm: ["morro", "nya", "lloyd", "chen", "garmadon"],
  djinjago: ["nadakhan", "jay", "nya", "sora", "arin"],
  departed_realm: ["cole", "garmadon", "harumi", "morro", "pythor"],
  chima: ["wyldfyre", "ras", "kai", "lloyd", "riyu"],
  never_realm: ["zane", "kai", "lloyd", "nya", "cole", "jay"],
  imperium: ["sora", "arin", "lloyd", "riyu", "ras"],
  mysterium: ["lloyd", "arin", "sora", "wyldfyre", "cole"],
  land_of_lost_things: ["cole", "nya", "jay", "arin", "sora"],
  administration: ["jay", "zane", "arin", "sora"],
  city_of_temples: ["lloyd", "kai", "nya", "wyldfyre", "sora", "arin", "ras"],
  spectral_lands: ["lloyd", "arin", "sora", "wyldfyre", "ras", "riyu"],
};
