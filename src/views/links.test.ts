import { describe, expect, it } from "vitest";
import { formatDuration, parseTimestamp, shortHeroName } from "../format";
import type { VideoSource } from "../types";
import { draftOf, editableSource, toLinksInput } from "./links";

const chapter = { youtube_id: "caQEkGE7w4Y", start_sec: 660, end_sec: 1320 } as VideoSource;
const netflix = { key: "netflix", provider: "Netflix", url: "https://www.netflix.com/watch/1", note: null };

describe("editing links", () => {
  it("shows a chapter with readable times", () => {
    expect(draftOf(chapter, [netflix])).toEqual({
      video: "https://www.youtube.com/watch?v=caQEkGE7w4Y",
      start: "11:00",
      end: "22:00",
      streams: [{ url: netflix.url, note: "" }],
    });
  });

  it("does not turn an untouched built-in video into a personal one", () => {
    const shown = draftOf(chapter, [netflix]);
    expect(toLinksInput(structuredClone(shown), shown, false).youtube).toBeNull();
  });

  it("keeps a personal video when only a stream changes", () => {
    const shown = draftOf(chapter, []);
    const input = toLinksInput({ ...shown, streams: [{ url: netflix.url, note: " " }] }, shown, true);
    expect(input).toEqual({
      youtube: "https://www.youtube.com/watch?v=caQEkGE7w4Y",
      start_sec: 660,
      end_sec: 1320,
      streams: [{ url: netflix.url, note: null }],
    });
  });

  it("saves a changed time and drops empty rows", () => {
    const shown = draftOf(chapter, []);
    const input = toLinksInput({ ...shown, end: "21:30", streams: [{ url: " ", note: "" }] }, shown, false);
    expect(input.end_sec).toBe(1290);
    expect(input.streams).toEqual([]);
  });

  it("keeps a start time that has no end time", () => {
    const shown = draftOf({ ...chapter, start_sec: 60, end_sec: null } as VideoSource, []);
    expect(shown.start).toBe("1:00");
    expect(toLinksInput(shown, shown, true)).toMatchObject({ start_sec: 60, end_sec: null });
  });

  it("edits a personal video even when it stopped working", () => {
    const own = { ...chapter, id: "user-e", status: "broken" } as VideoSource;
    const builtIn = { ...chapter, id: "official-e", status: "available" } as VideoSource;
    expect(editableSource([builtIn, own])).toBe(own);
    expect(editableSource([builtIn])).toBe(builtIn);
  });

  it("falls back to the built-in video when the field is cleared", () => {
    const shown = draftOf(chapter, []);
    expect(toLinksInput({ ...shown, video: "" }, shown, true).youtube).toBeNull();
  });
});

describe("format helpers", () => {
  it("round-trips times", () => {
    expect([0, 75, 1320, 3661].map(formatDuration)).toEqual(["0:00", "1:15", "22:00", "1:01:01"]);
    expect(["", "45", "1:15", "1:01:01"].map(parseTimestamp)).toEqual([null, 45, 75, 3661]);
    expect(() => parseTimestamp("ten")).toThrow("minutes:seconds");
  });

  it("shortens names without leaving a title behind", () => {
    expect(["Lord Garmadon", "The Overlord / Crystal King", "Master Wu", "Kai"].map(shortHeroName)).toEqual([
      "Garmadon",
      "Overlord",
      "Wu",
      "Kai",
    ]);
  });
});
