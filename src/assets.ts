export const HERO_MONASTERY_ART = "/assets/hero/monastery-hero.jpg";

const ERA_BANNERS: Record<string, string> = {
  classic: "/assets/eras/era-classic.jpg",
  oni: "/assets/eras/era-oni.jpg",
  wildbrain: "/assets/eras/era-wildbrain.jpg",
  dragons_rising: "/assets/eras/era-dragons-rising.jpg",
};

const SEASON_BACKDROPS: Record<string, string> = Object.fromEntries(
  Object.entries({
    tournament: ["s04", "chen_shorts", "the_island"],
    ghost: ["s05", "day_of_departed", "s06", "tall_tales"],
    mountain: ["s11_ice", "s13", "s07"],
    crystal: ["s03", "decoded", "s15"],
  }).flatMap(([art, ids]) => ids.map((id) => [id, `/assets/seasons/${art}.jpg`])),
);

const ERA_TONES = { classic: "red", oni: "purple", wildbrain: "blue", dragons_rising: "gold" } as const;

export function eraBanner(eraId: string): string {
  return ERA_BANNERS[eraId] ?? ERA_BANNERS.classic;
}

export function eraTone(eraId: string): "red" | "purple" | "blue" | "gold" {
  return ERA_TONES[eraId as keyof typeof ERA_TONES] ?? "red";
}

export function seasonBackdrop(collectionId: string, eraId: string): string {
  return SEASON_BACKDROPS[collectionId] ?? eraBanner(eraId);
}

const CHARACTER_PORTRAIT_MAP: Record<string, string> = {
  kai: "/assets/minifigs/fire.jpg",
  jay: "/assets/minifigs/lightning.jpg",
  zane: "/assets/minifigs/ice.jpg",
  cole: "/assets/minifigs/earth.jpg",
  lloyd: "/assets/minifigs/energy.jpg",
  nya: "/assets/minifigs/water.jpg",
  wu: "/assets/minifigs/master.jpg",
  garmadon: "/assets/minifigs/villain.jpg",
  riyu: "/assets/minifigs/dragon.jpg",
  arin: "/assets/minifigs/arin.jpg",
  sora: "/assets/minifigs/sora.jpg",
  wyldfyre: "/assets/minifigs/wyldfyre.jpg",
  pixal: "/assets/minifigs/pixal.jpg",
  misako: "/assets/minifigs/misako.jpg",
  pythor: "/assets/minifigs/pythor.jpg",
  overlord: "/assets/minifigs/overlord.jpg",
  chen: "/assets/minifigs/chen.jpg",
  morro: "/assets/minifigs/morro.jpg",
  nadakhan: "/assets/minifigs/nadakhan.jpg",
  harumi: "/assets/minifigs/harumi.jpg",
  aspheera: "/assets/minifigs/aspheera.jpg",
  kalmaar: "/assets/minifigs/kalmaar.jpg",
  ras: "/assets/minifigs/ras.jpg",
};

export function portraitOf(characterId: string): string {
  return CHARACTER_PORTRAIT_MAP[characterId.toLowerCase()] ?? "/assets/minifigs/master.jpg";
}

const RANKS: [watched: number, title: string][] = [
  [250, "Grand Master"],
  [150, "Spinjitzu Master"],
  [75, "True Potential"],
  [25, "Elemental Ninja"],
  [5, "Dojo Student"],
  [0, "Ninja Recruit"],
];

export function getNinjaRank(watchedEpisodes: number): { title: string; studCoins: number } {
  const [, title] = RANKS.find(([needed]) => watchedEpisodes >= needed) ?? RANKS[RANKS.length - 1];
  return { title, studCoins: watchedEpisodes * 100 };
}

export function getMinifigUnlockLevel(variantIndex: number): number {
  const tiers = [1, 3, 6, 10, 14];
  return tiers[variantIndex] ?? 1 + variantIndex * 3;
}

const OWNED_FIGS_KEY = "spinjitzu_atlas_owned_minifigs_v1";

export function getOwnedMinifigs(): Set<string> {
  try {
    const raw = window.localStorage.getItem(OWNED_FIGS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x): x is string => typeof x === "string")) : new Set();
  } catch {
    return new Set();
  }
}

export function toggleOwnedMinifig(figId: string): boolean {
  const owned = getOwnedMinifigs();
  let nowOwned = false;
  if (owned.has(figId)) {
    owned.delete(figId);
  } else {
    owned.add(figId);
    nowOwned = true;
  }
  try {
    window.localStorage.setItem(OWNED_FIGS_KEY, JSON.stringify([...owned]));
  } catch {
    return nowOwned;
  }
  return nowOwned;
}
