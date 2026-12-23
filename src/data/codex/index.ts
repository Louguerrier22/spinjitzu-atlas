import { BIG_IDEAS, LORE_TREE_TIERS } from "../lore";
import { PLACES } from "./places";
import { POWERS } from "./powers";
import { RIDES } from "./rides";
import { SPINJITZU } from "./spinjitzu";
import type { CodexEntry, CodexSection } from "./types";
import { VILLAINS } from "./villains";
import { WEAPONS } from "./weapons";

export type { CodexEntry, CodexGroup, CodexSection } from "./types";

export const SECTIONS: CodexSection[] = [SPINJITZU, WEAPONS, POWERS, RIDES, VILLAINS, PLACES];

export interface SearchHit {
  entry: CodexEntry;
  section: string;
}

interface Indexed extends SearchHit {
  name: string;
  title: string;
  everything: string;
  squashed: string;
}

export function plain(text: string): string {
  return text
    .normalize("NFD")
    .toLowerCase()
    .replace(/[\u0300-\u036f'’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const storyEntries: SearchHit[] = [
  ...BIG_IDEAS.map((idea, index) => ({
    section: "Big ideas",
    entry: {
      id: `idea-${index}`,
      name: idea.title,
      detail: idea.badge,
      text: `${idea.answer} ${idea.example}`,
      accent: idea.accent,
      art: idea.image,
      collectionId: idea.collectionId,
    },
  })),
  ...LORE_TREE_TIERS.flatMap((tier) => tier.nodes).map((node) => ({
    section: "Story tree",
    entry: {
      id: `tree-${node.id}`,
      name: node.label,
      detail: node.tag,
      text: `${node.summary} ${node.why}`,
      accent: node.accent,
      art: node.image,
      characterId: node.characterId,
      collectionId: node.collectionId,
    },
  })),
];

const INDEX: Indexed[] = [
  ...SECTIONS.flatMap((section) =>
    section.groups.flatMap((group) =>
      group.entries.map((entry) => ({ entry, section: section.label, group: group.title })),
    ),
  ),
  ...storyEntries.map((hit) => ({ ...hit, group: "" })),
].map(({ entry, section, group }) => {
  const name = plain(entry.name);
  const title = plain(`${entry.name} ${entry.detail}`);
  const everything = plain(
    [entry.name, entry.detail, entry.text, entry.also ?? "", group, ...(entry.facts ?? []).flat()].join(" "),
  );
  return { entry, section, name, title, everything, squashed: name.replaceAll(" ", "") };
});

const LONG_ENOUGH_TO_JOIN = 5;
const startsWord = (text: string, term: string) => ` ${text}`.includes(` ${term}`);

export function searchCodex(query: string): SearchHit[] {
  const wanted = plain(query);
  if (!wanted) return [];
  const terms = wanted.split(" ");
  const squashedQuery = terms.join("");
  const joined = (item: Indexed) => squashedQuery.length >= LONG_ENOUGH_TO_JOIN && item.squashed.includes(squashedQuery);
  const rank = (item: Indexed): number => {
    if (item.name.startsWith(wanted) || item.squashed.startsWith(squashedQuery)) return 0;
    if (terms.every((t) => startsWord(item.title, t)) || joined(item)) return 1;
    return terms.every((t) => startsWord(item.everything, t)) ? 2 : 3;
  };
  return INDEX.map((item) => ({ item, score: rank(item) }))
    .filter(({ score }) => score < 3)
    .sort((a, b) => a.score - b.score)
    .map(({ item }) => ({ entry: item.entry, section: item.section }));
}

const SPECIAL_LABELS: Record<string, string> = {
  pilots: "Pilot",
  mini_movies_2011: "Mini-movie",
  day_of_departed: "Day of the Departed",
  the_island: "The Island",
  s11_fire: "Season 11 Fire",
  s11_ice: "Season 11 Ice",
};

export function episodeLabel(episodeId: string): string {
  const [collection, part = ""] = episodeId.split("-e");
  const number = Number(part);
  if (collection === "day_of_departed") return SPECIAL_LABELS[collection];
  const rising = /^dr_s0?(\d+)$/.exec(collection);
  if (rising) return `Dragons Rising ${rising[1]}, episode ${number}`;
  const season = /^s0?(\d+)$/.exec(collection);
  if (season) return `Season ${season[1]}, episode ${number}`;
  const special = SPECIAL_LABELS[collection] ?? collection;
  return collection.startsWith("s11") ? `${special}, episode ${number}` : `${special} ${number}`;
}
