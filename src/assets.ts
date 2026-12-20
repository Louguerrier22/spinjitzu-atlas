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

export function getCharacterPortrait(
  characterId: string,
  faction = "",
  element = "",
): string {
  const id = characterId.toLowerCase();
  if (id === "kai" || id === "wyldfyre") return "/assets/minifigs/fire.jpg";
  if (id === "jay") return "/assets/minifigs/lightning.jpg";
  if (id === "zane") return "/assets/minifigs/ice.jpg";
  if (id === "cole" || id === "arin") return "/assets/minifigs/earth.jpg";
  if (id === "lloyd") return "/assets/minifigs/energy.jpg";
  if (id === "nya" || id === "sora") return "/assets/minifigs/water.jpg";
  if (id === "wu" || id === "misako" || id === "pixal") return "/assets/minifigs/master.jpg";
  if (id === "riyu") return "/assets/minifigs/dragon.jpg";
  if (faction.toLowerCase().includes("villain")) return "/assets/minifigs/villain.jpg";

  const el = element.toLowerCase();
  if (el.includes("fire") || el.includes("heat")) return "/assets/minifigs/fire.jpg";
  if (el.includes("lightning")) return "/assets/minifigs/lightning.jpg";
  if (el.includes("ice")) return "/assets/minifigs/ice.jpg";
  if (el.includes("earth")) return "/assets/minifigs/earth.jpg";
  if (el.includes("energy")) return "/assets/minifigs/energy.jpg";
  if (el.includes("water") || el.includes("tech")) return "/assets/minifigs/water.jpg";
  if (el.includes("dragon")) return "/assets/minifigs/dragon.jpg";
  return "/assets/minifigs/master.jpg";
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
