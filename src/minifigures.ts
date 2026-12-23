export interface Minifigure {
  id: string;
  name: string;
  hero?: string;
  image?: string;
  year: number;
  sets: string[];
}

export interface MinifigureCollection {
  updated_at: string;
  sets: Record<string, string>;
  figures: Minifigure[];
}

export interface FigureFilter {
  text: string;
  hero: string;
  owned: "all" | "owned" | "missing";
}

const OWNED_KEY = "spinjitzu_atlas_owned_minifigs_v1";
export const OTHERS = "others";

export const RENAMED: Record<string, string> = {
  "fig-nya-samurai": "fig-000871",
  "fig-garmadon-oni": "fig-012743",
  "fig-morro-ghost": "fig-001398",
  "fig-pixal-samurai": "fig-001930",
  "fig-arin-dr1": "fig-013774",
  "fig-cole-ghost": "fig-002711",
  "fig-cole-hero": "fig-010644",
  "fig-harumi-quiet": "fig-002809",
  "fig-jay-zx": "fig-002475",
  "fig-jay-avatar": "fig-002824",
  "fig-kai-dx": "fig-002727",
  "fig-kai-zx": "fig-000880",
  "fig-kai-deepstone": "fig-003012",
  "fig-kai-merge": "fig-013769",
  "fig-lloyd-golden": "fig-001426",
  "fig-lloyd-oni": "fig-002886",
  "fig-lloyd-golden-oni": "fig-012724",
  "fig-garmadon-4arm": "fig-002574",
  "fig-ras-wolf": "fig-015175",
  "fig-wu-legacy": "fig-010941",
  "fig-nya-nrg": "fig-011518",
  "fig-pythor-purple": "fig-002571",
  "fig-sora-dr1": "fig-013787",
  "fig-overlord-crystal": "fig-012725",
  "fig-wyldfyre-dr1": "fig-013772",
  "fig-zane-titanium": "fig-001429",
  "fig-zane-ice-emp": "fig-002151"
};

let collection: Promise<MinifigureCollection> | null = null;

export function loadMinifigures(): Promise<MinifigureCollection> {
  collection ??= import("../catalog/minifigures.json").then((m) => m.default as unknown as MinifigureCollection);
  return collection;
}

export function ownedFigures(): Set<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(OWNED_KEY) ?? "[]");
    const ids = Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
    return new Set(ids.map((id) => RENAMED[id] ?? id));
  } catch {
    return new Set();
  }
}

export function toggleOwned(id: string): boolean {
  const owned = ownedFigures();
  if (!owned.delete(id)) owned.add(id);
  localStorage.setItem(OWNED_KEY, JSON.stringify([...owned]));
  return owned.has(id);
}

export function countOwned(figures: Minifigure[], owned: Set<string>): number {
  return figures.filter((f) => owned.has(f.id)).length;
}

export function filterFigures(all: MinifigureCollection, filter: FigureFilter, owned: Set<string>): Minifigure[] {
  const words = filter.text.toLowerCase().split(/\s+/).filter(Boolean);
  return all.figures.filter((figure) => {
    if (filter.hero === OTHERS ? figure.hero : filter.hero !== "all" && figure.hero !== filter.hero) return false;
    if (filter.owned !== "all" && owned.has(figure.id) !== (filter.owned === "owned")) return false;
    if (words.length === 0) return true;
    const about = [figure.name, String(figure.year), ...figure.sets.flatMap((num) => [num, all.sets[num]])]
      .join(" ")
      .toLowerCase();
    return words.every((word) => about.includes(word));
  });
}

export function figureThumbnail(url: string): string {
  return url.replace(
    /^(https:\/\/cdn\.rebrickable\.com\/media)\/(sets\/[^/]+\/[^/]+\.jpg)$/,
    "$1/thumbs/$2/250x250p.jpg",
  );
}
