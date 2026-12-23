// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { createControls, type ControlHandlers } from "./controls";

const handlers = (change: Partial<ControlHandlers> = {}): ControlHandlers => ({
  toggle: vi.fn(),
  skip: vi.fn(),
  seek: vi.fn(),
  volume: vi.fn(),
  fullscreen: vi.fn(),
  previous: null,
  next: vi.fn(),
  ...change,
});
const find = (host: HTMLElement, label: string) => host.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!;

describe("player controls", () => {
  it("shows the time and fills the seek bar", () => {
    const { element, setTime } = createControls("Home", handlers());
    setTime(330, 1320);
    expect(element.querySelector(".control-time")!.textContent).toBe("5:3022:00");
    const seek = find(element, "Position in Home");
    expect(seek.style.getPropertyValue("--progress")).toBe("0.25");
    expect(seek.getAttribute("aria-valuetext")).toBe("5:30 of 22:00");
  });

  it("disables Previous on the first episode and runs every button", () => {
    const h = handlers();
    const { element, setPlaying } = createControls("Home", h);
    expect(find(element, "Previous episode").disabled).toBe(true);
    find(element, "Next episode (N)").click();
    find(element, "Back 10 seconds").click();
    find(element, "Forward 10 seconds").click();
    setPlaying(false);
    find(element, "Play").click();
    expect(h.next).toHaveBeenCalledOnce();
    expect(vi.mocked(h.skip).mock.calls).toEqual([[-10], [10]]);
    expect(h.toggle).toHaveBeenCalledOnce();
  });
});
