import { describe, expect, it } from "vitest";
import config from "../src-tauri/tauri.conf.json";

const args = config.app.windows[0].additionalBrowserArgs.split(" ");
const disabled = args.find((arg) => arg.startsWith("--disable-features="))!.split("=")[1].split(",");

describe("video drawing flags", () => {
  it("avoids stale frames without the renderer that crashes when the player changes size", () => {
    expect(args).toContain("--disable-direct-composition");
    expect(disabled).toContain("SkiaGraphite");
  });
});
