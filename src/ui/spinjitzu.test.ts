import { describe, expect, it } from "vitest";
import { ELEMENTS, GOLDEN, shades } from "./spinjitzu";
import { rgb } from "./spinjitzuShader";

describe("Spinjitzu tornado", () => {
  it("turns every colour it uses into a light the graphics card can draw", () => {
    expect(rgb("#ff8000")).toEqual([1, 128 / 255, 0]);
    for (const color of [...GOLDEN, ...ELEMENTS.flatMap(shades)]) {
      expect(rgb(color).every((part) => part >= 0 && part <= 1)).toBe(true);
    }
  });
});
