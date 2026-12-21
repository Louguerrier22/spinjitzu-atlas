import { describe, expect, it, vi } from "vitest";
import { computeMindMapLayout } from "./mindmap";
import {
  buildOfficialYoutubeEmbedUrl,
  clampVolume,
  inClosingCredits,
  EpisodePlayer,
  computeSegmentBounds,
  formatDuration,
  loadSavedAudioSettings,
} from "./player";

describe("player helpers", () => {
  it("clamps volume cleanly and loads safe defaults", () => {
    expect(clampVolume(-10)).toBe(0);
    expect(clampVolume(150)).toBe(100);
    expect(clampVolume(42.6)).toBe(43);
    expect(clampVolume(Number.NaN)).toBe(80);
    expect(loadSavedAudioSettings()).toEqual({ volume: 80, muted: false });
  });
  it("formats durations cleanly", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(75)).toBe("1:15");
    expect(formatDuration(1320)).toBe("22:00");
    expect(formatDuration(3661)).toBe("1:01:01");
  });

  it("computes compilation segment bounds accurately", () => {
    const split = computeSegmentBounds(600, 1260, 1320);
    expect(split).toEqual({ start: 600, end: 1260, duration: 660 });

    const standalone = computeSegmentBounds(0, null, 1320);
    expect(standalone).toEqual({ start: 0, end: 1320, duration: 1320 });
  });

  it("builds strict youtube-nocookie embed URLs and rejects invalid IDs", () => {
    const url = buildOfficialYoutubeEmbedUrl("dQw4w9WgXcQ", 600, 1260);
    expect(url).toContain("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?");
    expect(url).toContain("start=600");
    expect(url).toContain("end=1260");

    expect(buildOfficialYoutubeEmbedUrl("invalid<script>", 0, null)).toBeNull();
    expect(buildOfficialYoutubeEmbedUrl("tooShort", 0, null)).toBeNull();
  });
});

describe("mindmap layout", () => {
  it("positions timeline and character modes cleanly", () => {
    const sample = {
      nodes: [
        { id: "root", kind: "root", label: "Ninjago Universe", subtitle: "", group: "universe", accent: "#F5A623", ref_id: "root" },
        { id: "era:classic", kind: "era", label: "Classic", subtitle: "2011-2017", group: "classic", accent: "#F5A623", ref_id: "classic" },
        { id: "col:s01", kind: "collection", label: "S01", subtitle: "season", group: "classic", accent: "#38BDF8", ref_id: "s01" },
        { id: "char:kai", kind: "character", label: "Kai", subtitle: "Fire", group: "Ninja", accent: "#EF4444", ref_id: "kai" },
        { id: "char:nya", kind: "character", label: "Nya", subtitle: "Water", group: "Ninja", accent: "#06B6D4", ref_id: "nya" },
      ],
      edges: [
        { from: "root", to: "era:classic", label: "era", kind: "hierarchy" },
        { from: "era:classic", to: "col:s01", label: "contains", kind: "hierarchy" },
        { from: "char:kai", to: "char:nya", label: "Siblings", kind: "character_relation" },
      ],
    };

    const timeline = computeMindMapLayout(sample, "timeline");
    expect(timeline.nodes).toHaveLength(3);
    expect(timeline.edges).toHaveLength(2);

    const chars = computeMindMapLayout(sample, "characters");
    expect(chars.nodes).toHaveLength(2);
    expect(chars.edges).toHaveLength(1);
  });
});

describe("credit prompts", () => {
  it("uses chapter-relative timing for short and full episodes", () => {
    expect(inClosingCredits(646, 660)).toBe(false);
    expect(inClosingCredits(647, 660)).toBe(true);
    expect(inClosingCredits(1301, 1320)).toBe(false);
    expect(inClosingCredits(1302, 1320)).toBe(true);
  });

  it("avoids guessing for clips and unknown lengths", () => {
    expect(inClosingCredits(119, 120)).toBe(false);
    expect(inClosingCredits(100, NaN)).toBe(false);
    expect(inClosingCredits(0, 0)).toBe(false);
  });
});

it("captures progress once while the next episode is loading", async () => {
  const navigate = vi.fn(async () => {});
  const flush = vi.fn();
  const player = Object.assign(Object.create(EpisodePlayer.prototype), {
    currentDetail: { episode: { watched: true }, next_episode_id: "next" },
    callbacks: { onNavigateEpisode: navigate },
    flushVideoProgress: flush,
    cancelUpNext: vi.fn(),
    countdownTimer: null,
    upNextBar: { hidden: false },
    btnUpNextCancel: {},
  });
  const pending = player.advanceToNextEpisode();
  player.advanceToNextEpisode();
  expect(flush).toHaveBeenCalledOnce();
  expect(navigate).toHaveBeenCalledOnce();
  await pending;
  expect(player.upNextBar.hidden).toBe(true);
  player.advanceToNextEpisode();
  expect(navigate).toHaveBeenCalledTimes(2);
});

it("shows only Play Next on hover, pause or credits and reserves Stay Here for autoplay", () => {
  const player = Object.assign(Object.create(EpisodePlayer.prototype), {
    currentDetail: { next_episode_id: "next" },
    countdownTimer: null,
    upNextBar: {},
    btnUpNextCancel: {},
  });
  player.updateCreditPrompt(100, 660);
  expect(player.upNextBar.hidden).toBe(true);
  player.hovering = true;
  player.updateCreditPrompt(100, 660);
  expect(player.upNextBar.hidden).toBe(false);
  expect(player.btnUpNextCancel.hidden).toBe(true);
  player.hovering = false;
  player.paused = true;
  player.updateCreditPrompt(101, 660);
  expect(player.upNextBar.hidden).toBe(false);
  player.paused = false;
  player.updateCreditPrompt(102, 660);
  expect(player.upNextBar.hidden).toBe(true);
  player.updateCreditPrompt(648, 660);
  expect(player.upNextBar.hidden).toBe(false);
  expect(player.btnUpNextCancel.hidden).toBe(true);
  player.countdownTimer = 1;
  player.refreshUpNext();
  expect(player.btnUpNextCancel.hidden).toBe(false);
  player.stayHere = true;
  player.countdownTimer = null;
  player.paused = true;
  player.refreshUpNext();
  expect(player.upNextBar.hidden).toBe(false);
  expect(player.btnUpNextCancel.hidden).toBe(true);
  player.currentDetail.next_episode_id = null;
  player.refreshUpNext();
  expect(player.upNextBar.hidden).toBe(true);
});
