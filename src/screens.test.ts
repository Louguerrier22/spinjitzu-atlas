// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import html from "../index.html?raw";
import { api } from "./api";
import { coverStyle, CRESTS } from "./covers";

const click = (selector: string, text = "") => {
  const el = [...document.querySelectorAll<HTMLElement>(selector)].find((e) =>
    `${e.textContent} ${e.getAttribute("aria-label")}`.includes(text),
  );
  if (!el) throw new Error(`Nothing matches ${selector} "${text}"`);
  el.click();
};
const see = (text: string) => vi.waitFor(() => expect(document.body.textContent).toContain(text));
const openTab = (view: string) => click(`.tab[data-view="${view}"]`);

let codexReads = 0;

beforeAll(async () => {
  document.body.innerHTML = html.slice(html.indexOf("<body>") + 6, html.indexOf("<script"));
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
  Element.prototype.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.animate = vi.fn(() => ({}) as Animation);
  window.scrollTo = () => {};
  window.matchMedia = vi.fn(() => ({ matches: false }) as MediaQueryList);
  window.open = vi.fn();
  const readCodex = api.getUniverseCodex;
  api.getUniverseCodex = () => {
    codexReads += 1;
    return readCodex();
  };
  localStorage.setItem("spinjitzu_onboarding_v1_done", "true");
  await import("./main");
  await see("Pick up where you left off");
});

describe("every screen works on the real catalog", () => {
  it("loads the lore while idle, before Realms or Codex is opened", async () => {
    await vi.waitFor(() => expect(codexReads).toBe(1));
  });

  it("opens Episodes on the season you are watching", async () => {
    openTab("browse");
    await see("1 of 6 watched");
    expect(document.querySelectorAll(".episode-tile")).toHaveLength(6);
    expect(document.querySelectorAll(".season-chip")).toHaveLength(32);
  });

  it("sends a streaming-only episode straight to its own page", async () => {
    click(".season-chip", "DR1");
    await see("The Merge: Part 1");
    click(".episode-tile .btn", "Watch The Merge: Part 1 on Netflix");
    await vi.waitFor(() =>
      expect(window.open).toHaveBeenCalledWith("https://www.netflix.com/watch/81610718", "_blank", "noopener"),
    );
  });

  it("stays on the streaming hand-off when you mark the episode watched", async () => {
    await see("Now playing on Netflix");
    vi.mocked(window.open).mockClear();
    document.querySelector<HTMLElement>("#player-watched")!.focus();
    click("#player-dialog .btn", "Mark watched");
    await vi.waitFor(() => expect(document.querySelector('#player-dialog .btn[aria-pressed="true"]')).not.toBeNull());
    expect(document.activeElement!.textContent).toContain("Watched");
    expect(document.querySelector("#player-dialog")!.textContent).toContain("Now playing on Netflix");
    expect(document.querySelector(".stage-video")).toBeNull();
    expect(window.open).not.toHaveBeenCalled();
    click('#player-dialog .icon-btn', "Close");
  });

  it("starts on the main control and keeps it there when a key changes the episode", async () => {
    const title = () => document.querySelector("#player-dialog-title")!.textContent;
    const press = (key: string) =>
      document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    click("#player-dialog button", "Close");
    click(".season-chip", "VOS");
    await see("Curiosity");
    click(".cover-btn", "Curiosity");
    await vi.waitFor(() => expect(document.activeElement!.matches(".control-play")).toBe(true));
    press("n");
    await vi.waitFor(() => expect(title()).toBe("Balance"));
    expect(document.activeElement!.matches(".control-play")).toBe(true);
    const volume = () => Number(document.querySelector<HTMLInputElement>(".control-volume")!.value);
    const before = volume();
    press("ArrowDown");
    expect(volume()).toBe(before - 5);
    const inFullscreen = () => document.querySelector('[aria-label="Leave full screen"]') !== null;
    press("f");
    await vi.waitFor(() => expect(inFullscreen()).toBe(true));
    expect(press("Escape")).toBe(false);
    expect(inFullscreen()).toBe(false);
    expect(press("Escape")).toBe(true);
    press("?");
    expect(document.querySelector("#shortcuts-dialog")!.hasAttribute("open")).toBe(true);
    press("m");
    expect(volume()).toBe(before - 5);
    click("#shortcuts-dialog button", "Close");
    click("#player-dialog button", "Close");
    await vi.waitFor(() => expect(document.activeElement!.getAttribute("aria-label")).toContain("Balance"));
    click(".season-chip", "DR1");
    await see("The Merge: Part 1");
  });

  describe("the tornado entrance", () => {
    const calls: string[] = [];
    const slowChecks: (() => void)[] = [];
    let silent = false;
    let state = -1;
    let tell = (_: { data: number }) => {};
    const change = (data: number, name: string) => {
      calls.push(name);
      window.setTimeout(() => {
        state = data;
        tell({ data });
      });
    };
    class Player {
      constructor(_: HTMLElement, { events }: { events: { onReady: () => void; onStateChange: typeof tell } }) {
        tell = events.onStateChange;
        window.setTimeout(() => {
          events.onReady();
          if (!silent) change(1, "loaded");
        });
      }
      playVideo = () => change(1, "play");
      pauseVideo = () => change(2, "pause");
      getPlayerState = () => state;
      getCurrentTime = () => 0;
      getDuration = () => 258;
      setVolume() {}
      mute() {}
      unMute() {}
      destroy() {}
    }
    const playLabel = () => document.querySelector(".control-play")!.getAttribute("aria-label");
    const pressPlay = () => document.querySelector<HTMLElement>(".control-play")!.click();
    const settled = () => new Promise((done) => window.setTimeout(done, 60));

    beforeEach(async () => {
      calls.length = 0;
      state = -1;
      silent = false;
      const later = window.setTimeout;
      vi.spyOn(window, "setTimeout").mockImplementation(((run: () => void, ms?: number) => {
        if (ms === 12000) slowChecks.push(run);
        return later(run, ms);
      }) as typeof window.setTimeout);
      Object.assign(window, { YT: { Player, PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2 } } });
      click(".season-chip", "VOS");
      await vi.waitFor(() => click(".cover-btn", "Curiosity"));
    });

    afterEach(() => {
      vi.mocked(window.setTimeout).mockRestore();
      click("#player-dialog button", "Close");
      Object.assign(window, { YT: undefined });
    });

    it("holds the episode while the team joins, then starts it", async () => {
      await vi.waitFor(() => expect(calls).toEqual(["loaded", "pause"]));
      expect(document.querySelectorAll(".swarm .vortex:not(.creation)")).toHaveLength(8);
      expect(playLabel()).toBe("Pause");
      await vi.waitFor(() => expect(calls).toEqual(["loaded", "pause", "play"]), { timeout: 3500 });
      expect(document.querySelector(".stage-loading.is-gone .explosion")).not.toBeNull();
      await settled();
      expect(document.querySelector<HTMLElement>(".stage-shield")!.hidden).toBe(false);
    });

    it("only calls YouTube slow when the video never arrived", async () => {
      const slowCheck = () => slowChecks.at(-1)!();
      await vi.waitFor(() => expect(calls).toEqual(["loaded", "pause"]));
      pressPlay();
      slowCheck();
      expect(document.querySelector(".toast")?.textContent ?? "").not.toContain("slow to answer");
      await vi.waitFor(() => expect(document.querySelector(".stage-loading.is-gone")).not.toBeNull(), { timeout: 3500 });
      slowCheck();
      expect(document.querySelector(".toast")?.textContent ?? "").not.toContain("slow to answer");
      pressPlay();
      await settled();
      expect(calls).toEqual(["loaded", "pause", "play"]);
    });

    it("says so when YouTube never answers, and clears it once the video plays", async () => {
      silent = true;
      click("#player-dialog button", "Close");
      await vi.waitFor(() => click(".cover-btn", "Curiosity"));
      await settled();
      calls.length = 0;
      slowChecks.at(-1)!();
      expect(document.querySelector(".toast")!.textContent).toContain("slow to answer");
      silent = false;
      pressPlay();
      expect(calls).toEqual(["play"]);
      await settled();
      expect(document.querySelector(".toast")).toBeNull();
    });

    it("stays paused when you press pause before the episode shows", async () => {
      await vi.waitFor(() => expect(calls).toEqual(["loaded", "pause"]));
      pressPlay();
      expect(playLabel()).toBe("Play");
      await vi.waitFor(() => expect(document.querySelector(".stage-loading.is-gone")).not.toBeNull(), { timeout: 3500 });
      await settled();
      expect(calls).toEqual(["loaded", "pause"]);
      expect(playLabel()).toBe("Play");
      pressPlay();
      await settled();
      expect(calls.at(-1)).toBe("play");
      expect(playLabel()).toBe("Pause");
    });
  });

  it("starts straight away in calm mode", async () => {
    let plays = true;
    class Player {
      constructor(_: HTMLElement, { events }: { events: { onReady: () => void; onStateChange: (e: { data: number }) => void } }) {
        window.setTimeout(() => {
          events.onReady();
          events.onStateChange({ data: 1 });
        });
      }
      playVideo() {}
      pauseVideo() {
        plays = false;
      }
      getPlayerState = () => 1;
      getCurrentTime = () => 0;
      getDuration = () => 258;
      setVolume() {}
      mute() {}
      unMute() {}
      destroy() {}
    }
    vi.mocked(window.matchMedia).mockReturnValue({ matches: true } as MediaQueryList);
    Object.assign(window, { YT: { Player, PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2 } } });
    click(".season-chip", "VOS");
    await vi.waitFor(() => click(".cover-btn", "Curiosity"));
    await vi.waitFor(() => expect(document.querySelector(".stage-loading.is-gone")).not.toBeNull());
    expect(plays).toBe(true);
    click("#player-dialog button", "Close");
    Object.assign(window, { YT: undefined });
    vi.mocked(window.matchMedia).mockReturnValue({ matches: false } as MediaQueryList);
    click(".season-chip", "DR1");
    await see("The Merge: Part 1");
  });

  it("lets you change a link and go back to the built-in one", async () => {
    click(".episode-tile .icon-btn", "Edit links for The Merge: Part 1");
    await see("Opens in the browser");
    const url = document.querySelector<HTMLInputElement>('#links-dialog input[type="url"]')!;
    url.value = "https://www.netflix.com/watch/999";
    url.dispatchEvent(new Event("input"));
    click("#links-dialog .btn", "Save links");
    await see("Your links");
    click(".episode-tile .icon-btn", "Edit links for The Merge: Part 1");
    await see("Use built-in links");
    click("#links-dialog .btn", "Use built-in links");
    await vi.waitFor(() => expect(document.querySelector(".episode-tile")!.textContent).not.toContain("Your links"));
  });

  it("keeps keyboard focus where it was when the list redraws", async () => {
    const button = [...document.querySelectorAll<HTMLElement>(".check-btn")][1];
    const label = button.getAttribute("aria-label");
    button.focus();
    button.click();
    await vi.waitFor(() => expect(button.isConnected).toBe(false));
    expect(document.activeElement?.getAttribute("aria-label")).toBe(label);
  });

  it("celebrates when a whole season is finished", async () => {
    click(".season-chip", "EM");
    await see("0 of 3 watched");
    click(".btn", "Mark season watched");
    await see("Every episode watched!");
    expect(document.querySelector(".celebration strong")!.textContent).toBe("The Elemental Mechs");
  });

  it("draws the realms, the timeline and the hero web", async () => {
    openTab("mindmap");
    await vi.waitFor(() => expect(document.querySelectorAll(".portal")).toHaveLength(16));
    click(".segmented button", "Timeline");
    const stops = [...document.querySelectorAll<HTMLElement>("[data-stop]")].map((e) => e.dataset.stop);
    expect(stops).toHaveLength(32);
    expect(stops.indexOf("virtues")).toBe(stops.indexOf("the_island") + 1);
    click(".segmented button", "Hero web");
    expect(document.querySelectorAll(".web-node").length).toBeGreaterThan(3);
  });

  it("opens the toybox, a hero, the codex and settings", async () => {
    openTab("characters");
    await see("unlocked. Watching episodes");
    click(".toy-card-open", "Open Kai");
    await see("See all");
    click("#character-dialog .btn", "See all");
    await vi.waitFor(() => expect(document.querySelectorAll(".figure-grid .figure").length).toBeGreaterThan(40));
    click(".own-btn", "I own Kai");
    expect(document.querySelector(".score")!.textContent).toMatch(/^1 of \d+ collected/);
    openTab("codex");
    await see("Where Everything Came From");
    const search = document.querySelector<HTMLInputElement>(".codex-head .input-search")!;
    search.value = "scythe of quakes";
    search.dispatchEvent(new Event("input", { bubbles: true }));
    await see("Scythe of Quakes");
    click("#open-settings");
    click("#settings-dialog .switch");
    await new Promise((done) => window.setTimeout(done, 80));
    expect(document.querySelector<HTMLInputElement>(".codex-head .input-search")!.value).toBe("scythe of quakes");
    click("#settings-dialog button", "Close");
    click("#open-settings");
    await see("Open link library");
  });
  it("crossfades between tabs instead of replaying the entrance", async () => {
    const start = vi.fn((update: () => unknown) => {
      update();
      return { ready: Promise.resolve() };
    });
    Object.assign(document, { startViewTransition: start });
    openTab("home");
    openTab("browse");
    await see("The Merge: Part 1");
    expect(start).toHaveBeenCalledTimes(2);
    expect(document.querySelector(".is-entering")).toBeNull();
    delete (document as { startViewTransition?: unknown }).startViewTransition;
  });

  it("falls back to the original picture, then to the placeholder", async () => {
    openTab("characters");
    click(".segmented button, button", "Minifigures");
    await vi.waitFor(() => expect(document.querySelector(".figure-art img")).not.toBeNull());
    const image = document.querySelector<HTMLImageElement>(".figure-art img")!;
    const art = image.parentElement!;
    expect(image.getAttribute("src")).toMatch(/\/media\/thumbs\/sets\/.+\.jpg\/250x250p\.jpg$/);
    image.dispatchEvent(new Event("error"));
    expect(image.getAttribute("src")).toMatch(/\/media\/sets\/.+\.jpg$/);
    image.dispatchEvent(new Event("error"));
    expect(art.querySelector(".figure-missing")).not.toBeNull();
    click("button", "Heroes");
  });

  it("does not replay the entrance while you search", async () => {
    for (const [tab, label, expected] of [
      ["browse", "Search episodes and seasons", "Merge"],
      ["characters", "Search heroes, elements or voice actors", "Kai"],
    ]) {
      openTab(tab);
      await vi.waitFor(() => expect(document.querySelector(`input[aria-label="${label}"]`)).not.toBeNull());
      const input = document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
      input.value = expected;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await vi.waitFor(() => expect(document.querySelector(".is-entering")).toBeNull(), { timeout: 600 });
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
});

it("always finds a crest for a cover", () => {
  for (let i = 0; i < 500; i += 1) {
    expect(CRESTS).toContain(coverStyle({ id: `s-${i}`, title: `T${i}`, episode_number: i }).crest);
  }
});
