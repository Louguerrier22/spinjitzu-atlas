import { describe, expect, it } from "vitest";
import catalog from "../../../catalog/atlas-catalog.json";
import sources from "../../../docs/codex-sources.md?raw";
import lore from "../../preview/lore.json";
import { episodeLabel, searchCodex, SECTIONS } from "./index";

const groups = SECTIONS.flatMap((s) => s.groups);
const entries = groups.flatMap((g) => g.entries);
const episodes = new Set(catalog.collections.flatMap((c) => c.episodes.map((e) => e.id)));
const collections = new Set(catalog.collections.map((c) => c.id));
const characters = new Set(lore.characters.map((c) => c.character.id));
const pictures = new Set(Object.keys(import.meta.glob("/public/assets/**/*.jpg")));
const names = (query: string) => searchCodex(query).map((hit) => hit.entry.name);

describe("codex data", () => {
  it("gives every entry a unique id, a name, a detail and a description", () => {
    const ids = entries.map((e) => e.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    expect(entries.filter((e) => !e.name.trim() || !e.detail.trim() || !e.text.trim())).toEqual([]);
  });

  it("only links episodes that are in the catalog", () => {
    const linked = entries.flatMap((e) => (e.episode ? [e.episode] : []));
    expect(linked.length).toBeGreaterThan(80);
    expect(linked.filter((id) => !episodes.has(id))).toEqual([]);
  });

  it("only points at characters and pictures the app already has", () => {
    expect(entries.filter((e) => e.characterId && !characters.has(e.characterId))).toEqual([]);
    expect(entries.filter((e) => e.art && !pictures.has(`/public${e.art}`))).toEqual([]);
    expect(searchCodex("merge").flatMap((h) => (h.entry.collectionId ? [h.entry.collectionId] : []))).not.toHaveLength(0);
    expect(searchCodex("a").filter((h) => h.entry.collectionId && !collections.has(h.entry.collectionId))).toEqual([]);
  });

  it("colors every tornado in the tornado picker", () => {
    const tornadoes = groups.filter((g) => g.layout === "tornadoes").flatMap((g) => g.entries);
    expect(tornadoes.length).toBeGreaterThanOrEqual(12);
    expect(tornadoes.filter((e) => !e.spin || e.spin.length < 3)).toEqual([]);
  });

  it("records a source for every group of entries", () => {
    expect(groups.map((g) => g.title).filter((title) => !sources.includes(`## ${title}`))).toEqual([]);
  });
});

describe("episode labels", () => {
  it("names seasons, specials and Dragons Rising in plain words", () => {
    expect(episodeLabel("s01-e07")).toBe("Season 1, episode 7");
    expect(episodeLabel("s11_fire-e09")).toBe("Season 11 Fire, episode 9");
    expect(episodeLabel("dr_s02-e05")).toBe("Dragons Rising 2, episode 5");
    expect(episodeLabel("pilots-e02")).toBe("Pilot 2");
    expect(episodeLabel("mini_movies_2011-e04")).toBe("Mini-movie 4");
    expect(episodeLabel("day_of_departed-e01")).toBe("Day of the Departed");
    expect(episodeLabel("the_island-e02")).toBe("The Island 2");
  });
});

describe("codex search", () => {
  it("forgives apostrophes, hyphens and capitals", () => {
    expect(names("destinys bounty")[0]).toBe("Destiny's Bounty");
    expect(names("KEYTANA")[0]).toBe("Key-Tanas");
    expect(names("pixal")).toContain("Titan Mech");
  });

  it("needs every word and puts name matches first", () => {
    expect(names("golden weapon")).toEqual(expect.arrayContaining(["Sword of Fire", "Scythe of Quakes"]));
    expect(names("shatterspin")[0]).toBe("Shatterspin");
    expect(names("kai true potential")[0]).toBe("Kai's True Potential");
  });

  it("covers the story tree and big ideas too", () => {
    expect(searchCodex("first spinjitzu master").map((h) => h.section)).toContain("Story tree");
  });

  it("returns nothing for blank or unknown words", () => {
    expect(searchCodex("   ")).toEqual([]);
    expect(searchCodex("zzzznothing")).toEqual([]);
  });
});

describe("whole words", () => {
  it("does not find a word hidden inside another one", () => {
    const names = searchCodex("oni").map(({ entry }) => entry.name);
    expect(names.some((name) => /Oni/.test(name))).toBe(true);
    expect(names).not.toContain("Aeroblades");
  });
});
