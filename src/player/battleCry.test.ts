import { describe, expect, it } from "vitest";
import { peakOf } from "./battleCry";

const clip = (...samples: number[]) => ({ numberOfChannels: 1, getChannelData: () => new Float32Array(samples) });

describe("battle cry", () => {
  it("tells a shout from a muted microphone", () => {
    expect(peakOf(clip(0, 0.001, -0.002))).toBeLessThan(0.03);
    expect(peakOf(clip(0.1, -0.8, 0.2))).toBeCloseTo(0.8);
    const oneSided = { numberOfChannels: 2, getChannelData: (side: number) => new Float32Array([side * 0.6]) };
    expect(peakOf(oneSided)).toBeCloseTo(0.6);
  });
});
