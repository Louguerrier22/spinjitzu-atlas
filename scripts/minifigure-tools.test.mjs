import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildCollection, heroOf, parseCsv } from "./minifigure-tools.mjs";

const collection = JSON.parse(readFileSync(new URL("../catalog/minifigures.json", import.meta.url), "utf8"));

describe("minifigure tools", () => {
  it("reads quoted CSV cells", () => {
    expect(parseCsv('id,name\r\n1,"Kai, ""ZX"""\r\n2,Jay\n')).toEqual([
      { id: "1", name: 'Kai, "ZX"' },
      { id: "2", name: "Jay" },
    ]);
  });

  it("recognises heroes by who the figure is, not by the season in its name", () => {
    expect(heroOf("Kai (Sons of Garmadon)")).toBe("kai");
    expect(heroOf("Lloyd Garmadon in Dark Green Hoodie")).toBe("lloyd");
    expect(heroOf("Lord Garmadon / Overlord (The Final Battle)")).toBe("garmadon");
    expect(heroOf("Samurai X / Nya (Rebooted)")).toBe("nya");
    expect(heroOf("Samurai X (P.I.X.A.L) (Sons of Garmadon / Hunted)")).toBe("pixal");
    expect(heroOf("Sensei Wu")).toBe("wu");
    expect(heroOf("Kaiju Warrior")).toBeUndefined();
  });

  it("keeps figures of Ninjago sets only and lists every set once", () => {
    const built = buildCollection(
      {
        themes: [
          { id: "1", name: "Ninjago", parent_id: "" },
          { id: "2", name: "Movie", parent_id: "1" },
          { id: "3", name: "City", parent_id: "" },
        ],
        sets: [
          { set_num: "a", name: "Dojo", year: "2015", theme_id: "1" },
          { set_num: "b", name: "Boat", year: "2012", theme_id: "2" },
          { set_num: "c", name: "Bus", year: "2010", theme_id: "3" },
        ],
        inventories: [
          { id: "10", set_num: "a" },
          { id: "11", set_num: "b" },
          { id: "12", set_num: "c" },
          { id: "13", set_num: "a" },
        ],
        inventory_minifigs: [
          { inventory_id: "10", fig_num: "f1" },
          { inventory_id: "13", fig_num: "f1" },
          { inventory_id: "11", fig_num: "f1" },
          { inventory_id: "12", fig_num: "f2" },
        ],
        minifigs: [
          { fig_num: "f1", name: "Kai", img_url: "" },
          { fig_num: "f2", name: "Driver", img_url: "x" },
        ],
      },
      new Date("2026-12-23"),
    );
    expect(built.figures).toEqual([{ id: "f1", name: "Kai", hero: "kai", image: undefined, year: 2012, sets: ["b", "a"] }]);
    expect(built.sets).toEqual({ a: "Dojo", b: "Boat" });
  });

  it("ships the full collection", () => {
    expect(collection.figures.length).toBeGreaterThan(1000);
    expect(new Set(collection.figures.map((f) => f.id)).size).toBe(collection.figures.length);
    for (const figure of collection.figures) {
      expect(figure.sets.every((num) => collection.sets[num])).toBe(true);
      expect(figure.image ?? "https://cdn.rebrickable.com/").toMatch(/^https:\/\/cdn\.rebrickable\.com\//);
    }
  });
});
