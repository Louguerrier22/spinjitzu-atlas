// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { endEntrance, playEntrance } from "./ui/feedback";

describe("the page entrance", () => {
  afterEach(() => vi.useRealTimers());

  it("clears itself after a second, counted again for each replay and per host", () => {
    vi.useFakeTimers();
    const host = document.createElement("div");
    const other = document.createElement("div");
    playEntrance(host);
    vi.advanceTimersByTime(600);
    playEntrance(host);
    playEntrance(other);
    vi.advanceTimersByTime(600);
    expect(host.classList.contains("is-entering")).toBe(true);
    vi.advanceTimersByTime(400);
    expect(host.classList.contains("is-entering")).toBe(false);
    expect(other.classList.contains("is-entering")).toBe(false);
  });

  it("can be ended early", () => {
    const host = document.createElement("div");
    playEntrance(host);
    endEntrance(host);
    expect(host.classList.contains("is-entering")).toBe(false);
  });
});
