import { describe, expect, it } from "vitest";
import { opensInBrowser, serviceFor, togglePreferred } from "./services";

const everywhere = { platforms: ["youtube", "netflix", "tubi"], availability_status: "available" };
const streamingOnly = { platforms: ["netflix", "youtube"], availability_status: "unavailable" };
const nowhere = { platforms: [], availability_status: "unavailable" };

describe("choosing where to watch", () => {
  it("plays in the app until you pick a service", () => {
    expect(serviceFor(everywhere, [])).toBe("youtube");
    expect(opensInBrowser(everywhere, "youtube")).toBe(false);
  });

  it("follows your order and falls back to YouTube", () => {
    expect(serviceFor(everywhere, ["tubi", "netflix"])).toBe("tubi");
    expect(serviceFor({ ...everywhere, platforms: ["youtube"] }, ["netflix"])).toBe("youtube");
  });

  it("opens the browser when an episode cannot play in the app", () => {
    expect(serviceFor(streamingOnly, [])).toBe("netflix");
    expect(opensInBrowser(streamingOnly, "netflix")).toBe(true);
    expect(opensInBrowser(streamingOnly, "youtube")).toBe(true);
    expect(serviceFor(nowhere, ["netflix"])).toBeNull();
  });

  it("keeps the order you tap services in", () => {
    expect(togglePreferred(togglePreferred([], "tubi"), "netflix")).toEqual(["tubi", "netflix"]);
    expect(togglePreferred(["tubi", "netflix"], "tubi")).toEqual(["netflix"]);
  });
});
