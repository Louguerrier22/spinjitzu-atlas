import { describe, expect, it } from "vitest";
import { funnelAt } from "./spinjitzu";

describe("Spinjitzu tornado", () => {
  it("widens from tip to top and stays inside its canvas", () => {
    for (let time = 0; time < 20; time += 0.7) {
      const tip = funnelAt(0, time, 100, 100);
      const top = funnelAt(1, time, 100, 100);
      expect(top.radius).toBeGreaterThan(tip.radius * 5);
      expect(top.y).toBeLessThan(tip.y);
      expect(top.x - top.radius).toBeGreaterThanOrEqual(0);
      expect(top.x + top.radius).toBeLessThanOrEqual(100);
    }
  });
});
