// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { VideoSource } from "../types";
import { clampVolume, loadAudio, saveAudio } from "./audio";
import { EpisodePlayer, inClosingCredits } from "./player";
import { playableSources, segmentOf } from "./youtube";

const source = (change: Partial<VideoSource> = {}): VideoSource => ({
  id: "s",
  episode_id: "e",
  youtube_id: "dQw4w9WgXcQ",
  channel_name: "LEGO",
  language: "en",
  is_official: true,
  is_compilation: false,
  start_sec: 0,
  end_sec: null,
  status: "available",
  last_verified_at: null,
  priority: 1,
  ...change,
});

describe("audio settings", () => {
  beforeEach(() => localStorage.clear());

  it("clamps volume and starts from safe defaults", () => {
    expect([-10, 150, 42.6, Number.NaN].map(clampVolume)).toEqual([0, 100, 43, 80]);
    expect(loadAudio()).toEqual({ volume: 80, muted: false });
  });

  it("remembers volume and mute", () => {
    saveAudio({ volume: 35, muted: true });
    expect(loadAudio()).toEqual({ volume: 35, muted: true });
  });
});

describe("video sources", () => {
  it("cuts one chapter out of a long video", () => {
    expect(segmentOf(600, 1260, 1320)).toEqual({ start: 600, end: 1260, duration: 660 });
    expect(segmentOf(0, null, 1320)).toEqual({ start: 0, end: 1320, duration: 1320 });
  });

  it("only plays working official videos with a real id", () => {
    const good = source();
    const list = [source({ status: "broken" }), source({ is_official: false }), source({ youtube_id: "bad<script>" }), good];
    expect(playableSources(list)).toEqual([good]);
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
    currentDetail: { episode: { watched: true, platforms: ["youtube"], availability_status: "available" }, next_episode_id: "next" },
    app: { openEpisode: navigate },
    saveProgress: flush,
    cancelUpNext: vi.fn(),
    service: "youtube",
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

it("offers the next episode only during the credits or the countdown", () => {
  const player = Object.assign(Object.create(EpisodePlayer.prototype), {
    currentDetail: { next_episode_id: "next" },
    countdownTimer: null,
    upNextBar: {},
    btnUpNextCancel: {},
  });
  player.updateCreditPrompt(100, 660);
  expect(player.upNextBar.hidden).toBe(true);
  player.updateCreditPrompt(648, 660);
  expect(player.upNextBar.hidden).toBe(false);
  expect(player.btnUpNextCancel.hidden).toBe(true);
  player.countdownTimer = 1;
  player.refreshUpNext();
  expect(player.btnUpNextCancel.hidden).toBe(false);
  player.currentDetail.next_episode_id = null;
  player.refreshUpNext();
  expect(player.upNextBar.hidden).toBe(true);
});

describe("chapter inside a long video", () => {
  const tick = (times: number[], state = 1) => {
    vi.useFakeTimers();
    window.YT = { PlayerState: { PLAYING: 1, PAUSED: 2, ENDED: 0 } } as unknown as Window["YT"];
    const seekTo = vi.fn();
    const player = Object.assign(Object.create(EpisodePlayer.prototype), {
      session: 1,
      yt: { getPlayerState: () => state, getCurrentTime: () => times.shift(), seekTo },
      segment: { start: 1320, end: 2640, duration: 1320 },
      source: { is_compilation: true, end_sec: 2640 },
      position: () => 0,
      updateCreditPrompt: vi.fn(),
    });
    player.startTicker(1, vi.fn());
    vi.advanceTimersByTime(4000);
    vi.useRealTimers();
    return seekTo;
  };

  it("does not fight YouTube when it lands a few seconds early", () => {
    expect(tick([1315, 1316, 1317, 1318])).not.toHaveBeenCalled();
  });

  it("corrects a wrong start once, never in a loop", () => {
    expect(tick([0, 1, 2, 3])).toHaveBeenCalledOnce();
  });

  it("leaves the video alone while it is loading", () => {
    expect(tick([0, 0, 0, 0], 3)).not.toHaveBeenCalled();
  });
});

it("takes one step back at a time: countdown, then full screen, then close", () => {
  const player = Object.assign(Object.create(EpisodePlayer.prototype), {
    countdownTimer: 1,
    isFullscreen: true,
    upNextBar: document.createElement("div"),
    upNextText: {},
    btnUpNextNow: document.createElement("button"),
    btnUpNextCancel: {},
    refreshUpNext: vi.fn(),
    setFullscreen: vi.fn(function (this: { isFullscreen: boolean }, on: boolean) {
      this.isFullscreen = on;
    }),
  });
  expect(player.stepBack()).toBe(true);
  expect(player.stayHere).toBe(true);
  expect(player.isFullscreen).toBe(true);
  expect(player.stepBack()).toBe(true);
  expect(player.isFullscreen).toBe(false);
  expect(player.stepBack()).toBe(false);
});
