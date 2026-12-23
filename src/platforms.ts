import { h } from "./ui/dom";

interface Platform {
  name: string;
  short: string;
  color: string;
  ink: string;
}

const PLATFORMS: Record<string, Platform> = {
  youtube: { name: "YouTube", short: "YT", color: "#cc0000", ink: "#ffffff" },
  netflix: { name: "Netflix", short: "N", color: "#141414", ink: "#ff5a62" },
  tubi: { name: "Tubi", short: "tubi", color: "#4b1d8f", ink: "#ffe14d" },
  peacock: { name: "Peacock", short: "P", color: "#14213d", ink: "#ffd166" },
  prime: { name: "Prime Video", short: "prime", color: "#0b5cab", ink: "#ffffff" },
  apple: { name: "Apple TV", short: "tv", color: "#1c1c1e", ink: "#ffffff" },
  pluto: { name: "Pluto TV", short: "pluto", color: "#2b2300", ink: "#ffe600" },
  crave: { name: "Crave", short: "crave", color: "#00516b", ink: "#ffffff" },
  roku: { name: "The Roku Channel", short: "roku", color: "#5c1a99", ink: "#ffffff" },
  itvx: { name: "ITVX", short: "itv", color: "#0b2e38", ink: "#d8f34e" },
  file: { name: "your own file", short: "file", color: "#15803d", ink: "#ffffff" },
  lego: { name: "LEGO.com", short: "LEGO", color: "#ffcf00", ink: "#231811" },
};

const UNKNOWN: Platform = { name: "Streaming", short: "TV", color: "#334155", ink: "#ffffff" };

export function platformOf(key: string): Platform {
  return PLATFORMS[key] ?? UNKNOWN;
}

export function platformMark(key: string): HTMLElement {
  const platform = platformOf(key);
  return h(
    "span",
    {
      class: "platform-mark",
      title: platform.name,
      style: { background: platform.color, color: platform.ink },
    },
    h("span", { "aria-hidden": "true" }, platform.short),
    h("span", { class: "sr-only" }, platform.name),
  );
}

export function platformMarks(keys: string[]): HTMLElement {
  return h("span", { class: "platform-marks" }, ...keys.map(platformMark));
}
