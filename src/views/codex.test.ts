// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { App } from "../app";
import { renderCodex } from "./codex";

const app = { openEpisode: vi.fn(async () => {}), openCharacter: vi.fn(async () => {}), openCollection: vi.fn() };
let host: HTMLElement;

const button = (text: string, root: ParentNode = host) => {
  const found = [...root.querySelectorAll<HTMLButtonElement>("button")].find((b) =>
    `${b.textContent} ${b.getAttribute("aria-label")}`.includes(text),
  );
  if (!found) throw new Error(`No button "${text}"`);
  return found;
};
const search = async (text: string) => {
  const input = host.querySelector<HTMLInputElement>('input[type="search"]')!;
  input.value = text;
  input.dispatchEvent(new Event("input"));
  await vi.advanceTimersByTimeAsync(200);
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  window.matchMedia = vi.fn(() => ({ matches: false }) as MediaQueryList);
  Element.prototype.scrollIntoView = vi.fn();
  document.body.innerHTML = "<main></main>";
  host = document.querySelector("main")!;
  renderCodex(host, app as unknown as App);
  button("Story tree").click();
});

describe("codex page", () => {
  it("offers every section and a search box", () => {
    const tabs = [...host.querySelectorAll(".codex-tabs button")].map((b) => b.textContent);
    expect(tabs).toEqual([
      "Story tree",
      "Big ideas",
      "Spinjitzu",
      "Weapons",
      "Powers",
      "Dragons & rides",
      "Villains & teams",
      "Places & events",
    ]);
  });

  it("draws one live tornado at a time and switches it when picked", () => {
    button("Spinjitzu", host.querySelector(".codex-tabs")!).click();
    expect(host.querySelectorAll("canvas.vortex")).toHaveLength(1);
    button("Shatterspin", host.querySelector(".codex-picker")!).click();
    expect(host.querySelectorAll("canvas.vortex")).toHaveLength(1);
    expect(host.querySelector(".inspector-title")!.textContent).toBe("Shatterspin");
    expect(document.activeElement!.getAttribute("aria-pressed")).toBe("true");
  });

  it("opens the first episode of an entry", () => {
    button("Weapons", host.querySelector(".codex-tabs")!).click();
    const watch = host.querySelector<HTMLButtonElement>('[data-episode="s01-e08"]')!;
    expect(watch.getAttribute("aria-label")).toBe("Watch Season 1, episode 8");
    watch.click();
    expect(app.openEpisode).toHaveBeenCalledWith("s01-e08");
  });

  it("searches the whole codex and returns to the section afterwards", async () => {
    await search("djinn blade");
    expect(host.querySelector(".codex-count")!.textContent).toMatch(/^\d+ match/);
    expect(host.querySelector(".codex-card .tile-title")!.textContent).toBe("Djinn Blade");
    expect(host.querySelectorAll(".codex-tabs [aria-pressed='true']")).toHaveLength(0);
    await search("");
    expect(host.querySelector(".lore-tree")).not.toBeNull();
    expect(host.querySelector(".codex-tabs [aria-pressed='true']")!.textContent).toBe("Story tree");
  });

  it("keeps the keyboard place when showing every match", async () => {
    await search("the");
    const total = Number.parseInt(host.querySelector(".codex-count")!.textContent!, 10);
    expect(host.querySelectorAll(".codex-card")).toHaveLength(24);
    button("Show all").click();
    expect(host.querySelectorAll(".codex-card")).toHaveLength(total);
    expect(document.activeElement).toBe(host.querySelectorAll(".codex-card .tile-title")[24]);
  });

  it("says when nothing matches, and a section press clears the search", async () => {
    await search("zzzznothing");
    expect(host.textContent).toContain("Nothing matches");
    button("Powers", host.querySelector(".codex-tabs")!).click();
    expect(host.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe("");
    expect(host.textContent).toContain("Masters from the Tournament of Elements");
  });
});
