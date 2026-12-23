import { beforeEach, describe, expect, it } from "vitest";
import { countOwned, figureThumbnail, filterFigures, loadMinifigures, OTHERS, ownedFigures, RENAMED, toggleOwned } from "./minifigures";

const everything = { text: "", hero: "all", owned: "all" } as const;

describe("minifigure collection", () => {
  beforeEach(() => localStorage.clear());

  it("finds figures by hero, words, year and set number", async () => {
    const all = await loadMinifigures();
    const kai = filterFigures(all, { ...everything, hero: "kai" }, new Set());
    expect(kai.length).toBeGreaterThan(80);
    expect(kai.every((f) => f.hero === "kai")).toBe(true);
    expect(filterFigures(all, { ...everything, text: "kai 2011" }, new Set()).length).toBeGreaterThan(0);
    expect(filterFigures(all, { ...everything, text: "70643" }, new Set()).every((f) => f.sets.some((s) => s.startsWith("70643")))).toBe(true);
    expect(filterFigures(all, { ...everything, hero: OTHERS }, new Set()).some((f) => f.hero)).toBe(false);
  });

  it("splits owned from missing", async () => {
    const all = await loadMinifigures();
    const [first] = all.figures;
    expect(toggleOwned(first.id)).toBe(true);
    const owned = ownedFigures();
    expect(filterFigures(all, { ...everything, owned: "owned" }, owned)).toEqual([first]);
    expect(filterFigures(all, { ...everything, owned: "missing" }, owned)).toHaveLength(all.figures.length - 1);
    expect(countOwned(all.figures, owned)).toBe(1);
    expect(toggleOwned(first.id)).toBe(false);
  });

  it("carries over figures ticked in the old list", async () => {
    const all = await loadMinifigures();
    localStorage.setItem("spinjitzu_atlas_owned_minifigs_v1", JSON.stringify(["fig-kai-dx"]));
    const [id] = ownedFigures();
    expect(all.figures.find((f) => f.id === id)?.name).toContain("Kai DX");
    expect(Object.keys(RENAMED)).toHaveLength(27);
    for (const [old, now] of Object.entries(RENAMED)) {
      const hero = all.figures.find((f) => f.id === now)?.hero;
      expect(old.startsWith(`fig-${hero}-`), `${old} became a ${hero} figure`).toBe(true);
    }
  });
});

describe("figure pictures", () => {
  it("asks Rebrickable for the small thumbnail and leaves other addresses alone", () => {
    expect(figureThumbnail("https://cdn.rebrickable.com/media/sets/fig-000123/45678.jpg")).toBe(
      "https://cdn.rebrickable.com/media/thumbs/sets/fig-000123/45678.jpg/250x250p.jpg",
    );
    expect(figureThumbnail("https://example.com/media/sets/a/b.jpg")).toBe("https://example.com/media/sets/a/b.jpg");
  });
});
