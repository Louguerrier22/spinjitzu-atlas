import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { formatCatalog, mergeLinkEdits } from "./catalog-tools.mjs";

const text = readFileSync(new URL("../catalog/atlas-catalog.json", import.meta.url), "utf8");
const catalog = JSON.parse(text);
const now = new Date("2027-02-03T00:00:00Z");
const edits = (episodes) => ({ kind: "spinjitzu-atlas-link-edits", episodes });

describe("catalog tools", () => {
  it("formats the catalog exactly as it is stored, so edits make small diffs", () => {
    expect(formatCatalog(catalog)).toBe(text.replaceAll("\r\n", "\n"));
  });

  it("merges exported edits and raises the revision", () => {
    const { catalog: merged, applied } = mergeLinkEdits(
      catalog,
      edits({
        "virtues-e01": {
          youtube: { id: "abcdefghijk", start: 0, end: null },
          streams: [{ on: "netflix", url: "https://www.netflix.com/watch/1", note: null }],
        },
      }),
      now,
    );
    const episode = merged.collections.find((c) => c.id === "virtues").episodes[0];
    expect(applied).toEqual(["virtues-e01"]);
    expect(episode.youtube).toEqual([{ id: "abcdefghijk" }]);
    expect(episode.streams).toEqual([{ on: "netflix", url: "https://www.netflix.com/watch/1" }]);
    expect(merged.revision).toBe(2027020301);
  });

  it("always raises the revision, even twice in one day", () => {
    const once = mergeLinkEdits(catalog, edits({}), now).catalog;
    expect(mergeLinkEdits(once, edits({}), now).catalog.revision).toBe(once.revision + 1);
  });

  it("refuses unknown episodes and unrelated files", () => {
    expect(() => mergeLinkEdits(catalog, edits({ "nope-e01": {} }), now)).toThrow("Unknown episode");
    expect(() => mergeLinkEdits(catalog, { episodes: {} }, now)).toThrow("not a Spinjitzu");
  });
});
