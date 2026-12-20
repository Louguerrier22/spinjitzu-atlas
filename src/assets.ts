export const HERO_MONASTERY_ART = "/assets/hero/monastery-hero.jpg";

export function getEraBanner(eraId: string): string {
  switch (eraId) {
    case "classic":
      return "/assets/eras/era-classic.jpg";
    case "oni":
      return "/assets/eras/era-oni.jpg";
    case "wildbrain":
      return "/assets/eras/era-wildbrain.jpg";
    case "dragons_rising":
      return "/assets/eras/era-dragons-rising.jpg";
    default:
      return "/assets/eras/era-classic.jpg";
  }
}

export function getSeasonBackdrop(collectionId: string, eraId: string): string {
  switch (collectionId) {
    case "s04":
    case "chen_shorts":
    case "the_island":
      return "/assets/seasons/tournament.jpg";
    case "s05":
    case "day_of_departed":
    case "s06":
    case "tall_tales":
      return "/assets/seasons/ghost.jpg";
    case "s11_ice":
    case "s13":
    case "s07":
      return "/assets/seasons/mountain.jpg";
    case "s03":
    case "decoded":
    case "s15":
      return "/assets/seasons/crystal.jpg";
    default:
      return getEraBanner(eraId);
  }
}

export function getEraBrickTheme(eraId: string): string {
  switch (eraId) {
    case "classic":
      return "brick-red";
    case "oni":
      return "brick-purple";
    case "wildbrain":
      return "brick-teal";
    case "dragons_rising":
      return "brick-gold";
    default:
      return "brick-red";
  }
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

export function getCharacterPortrait(
  characterId: string,
  _faction = "",
  _element = "",
): string {
  return CHARACTER_PORTRAIT_MAP[characterId.toLowerCase()] ?? "/assets/minifigs/master.jpg";
}

export function getNinjaRank(watchedEpisodes: number): {
  title: string;
  studCoins: number;
  nextRankAt: number;
} {
  const studCoins = watchedEpisodes * 100;
  if (watchedEpisodes >= 250) return { title: "Grand Master", studCoins, nextRankAt: 343 };
  if (watchedEpisodes >= 150) return { title: "Spinjitzu Master", studCoins, nextRankAt: 250 };
  if (watchedEpisodes >= 75) return { title: "True Potential", studCoins, nextRankAt: 150 };
  if (watchedEpisodes >= 25) return { title: "Elemental Ninja", studCoins, nextRankAt: 75 };
  if (watchedEpisodes >= 5) return { title: "Dojo Student", studCoins, nextRankAt: 25 };
  return { title: "Ninja Recruit", studCoins, nextRankAt: 5 };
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
    // Ignore storage quota errors in restricted webviews
  }
  return nowOwned;
}
