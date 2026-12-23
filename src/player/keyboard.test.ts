// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { actionFor, placeOf } from "./keyboard";

describe("player keys", () => {
  it("plays, skips, changes volume, jumps and moves between episodes", () => {
    expect(actionFor(" ", "player")).toEqual({ do: "toggle" });
    expect(actionFor("K", "button")).toEqual({ do: "toggle" });
    expect(actionFor("ArrowLeft", "button")).toEqual({ do: "skip", by: -10 });
    expect(actionFor("l", "player")).toEqual({ do: "skip", by: 10 });
    expect(actionFor("ArrowUp", "button")).toEqual({ do: "volume", by: 5 });
    expect(actionFor("5", "player")).toEqual({ do: "jump", to: 0.5 });
    expect(actionFor("End", "player")).toEqual({ do: "jump", to: 1 });
    expect(["m", "f", "n", "p", "w", "?"].map((k) => actionFor(k, "player")?.do)).toEqual([
      "mute",
      "fullscreen",
      "next",
      "previous",
      "watched",
      "help",
    ]);
  });

  it("lets a focused button keep Space, and typing keep every key", () => {
    expect(actionFor(" ", "button")).toBeNull();
    for (const key of [" ", "k", "m", "5", "ArrowLeft", "?"]) expect(actionFor(key, "text")).toBeNull();
  });

  it("lets Space press buttons and links outside the video", () => {
    document.body.innerHTML = '<div id="deck"><button></button></div><button id="close"></button><p></p>';
    const deck = [document.querySelector("#deck")!];
    const place = (selector: string, immersive = false) => placeOf(document.querySelector(selector)!, deck, immersive);
    expect(place("#deck button")).toBe("button");
    expect(place("#close")).toBe("page-button");
    expect(place("p")).toBe("page");
    expect(place("p", true)).toBe("player");
    expect(actionFor(" ", place("#close"))).toBeNull();
    expect(actionFor("ArrowDown", place("#close"))).toBeNull();
    expect(actionFor("k", place("#close"))).toEqual({ do: "toggle" });
  });

  it("moves the time bar in both arrow directions and still takes letters", () => {
    expect(actionFor("ArrowRight", "seek")).toEqual({ do: "skip", by: 10 });
    expect(actionFor("ArrowUp", "seek")).toEqual({ do: "skip", by: 10 });
    expect(actionFor("ArrowDown", "seek")).toEqual({ do: "skip", by: -10 });
    expect(actionFor("m", "seek")).toEqual({ do: "mute" });
    expect(actionFor(" ", "seek")).toEqual({ do: "toggle" });
  });

  it("leaves arrows to the volume bar and to page scrolling", () => {
    expect(actionFor("ArrowRight", "volume")).toBeNull();
    expect(actionFor("f", "volume")).toEqual({ do: "fullscreen" });
    expect(actionFor("ArrowDown", "page")).toBeNull();
    expect(actionFor("Home", "page")).toBeNull();
    expect(actionFor("ArrowRight", "page")).toEqual({ do: "skip", by: 10 });
  });

  it("repeats only skipping and volume while a key is held", () => {
    expect(actionFor("ArrowRight", "player", true)).toEqual({ do: "skip", by: 10 });
    expect(actionFor("n", "player", true)).toBeNull();
    expect(actionFor(" ", "player", true)).toBeNull();
  });
});
