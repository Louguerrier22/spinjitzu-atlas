import { svg } from "./ui/dom";

const STROKES = {
  home: "M3 10.5L12 3l9 7.5M5 9.5V20h14V9.5M9.5 20v-6h5v6",
  episodes: "M4 5h16v11H4zM10 8.2v4.6l4-2.3zM8 20h8",
  realms: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  toybox: "M8 3h8v3H8zM6.5 6h11v7h-11zM9.5 9v1M14.5 9v1M5 13h14v8H5z",
  codex: "M4 5c3-1 6-.6 8 1c2-1.6 5-2 8-1v14c-3-1-6-.6-8 1c-2-1.6-5-2-8-1zM12 6v14",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5",
  check: "M5 12.5l4.5 4.5L19 7.5",
  undo: "M4 9h10a5 5 0 0 1 0 10H8M8 5L4 9l4 4",
  close: "M6 6l12 12M18 6L6 18",
  search: "M11 18a7 7 0 1 0 0-14a7 7 0 0 0 0 14zM20 20l-4-4",
  external: "M14 5h5v5M10 14L19 5M19 14v5H5V5h5",
  edit: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3",
  link: "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
  plus: "M12 5v14M5 12h14",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
  back: "M19 12H5M11 6l-6 6l6 6",
  forward: "M5 12h14M13 6l6 6l-6 6",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  tree: "M12 21V9M12 14l-5-4M12 12l5-4M12 9a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM5.5 11a2 2 0 1 0 0-4a2 2 0 0 0 0 4zM18.5 9a2 2 0 1 0 0-4a2 2 0 0 0 0 4z",
  web: "M12 14a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5zM5 7a2 2 0 1 0 0-4a2 2 0 0 0 0 4zM19 7a2 2 0 1 0 0-4a2 2 0 0 0 0 4zM12 22a2 2 0 1 0 0-4a2 2 0 0 0 0 4zM6.5 6.5L10 10M17.5 6.5L14 10M12 14v4",
  merge: "M12 3v5M12 16v5M3 12h5M16 12h5M9 5l3 3l3-3M9 19l3-3l3 3M5 9l3 3l-3 3M19 9l-3 3l3 3",
  leaf: "M5 19c0-9 5-14 15-14c0 10-5 15-13 13M5 21c1-5 4-8 9-10",
  target: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8a4 4 0 0 0 0 8z",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  bulb: "M9 18h6M10 21h4M8.5 15a6 6 0 1 1 7 0v1.5h-7z",
  sword: "M14 4h6v6L9 18l-3-3zM4 15l5 5M4 20l3-3",
  flame: "M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.6 1 2.2 2 2.5C10.5 9 11 6 12 3Z",
  pin: "M12 21s6.5-6.2 6.5-11a6.5 6.5 0 0 0-13 0c0 4.8 6.5 11 6.5 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  skull: "M5 11a7 7 0 0 1 14 0c0 2.5-1 4-2.5 5v3h-9v-3C6 15 5 13.5 5 11ZM8.5 11H10M14 11h1.5M10.5 19v-2M13.5 19v-2",
  wing: "M3 17c3-1 4-3 5-6 2-5 6-7 13-7-2 2-2.5 3.5-2.5 5.5-2 0-3 .8-3.5 2.5-2-.2-3 .6-3.5 2.5-3-.5-5 2-8.5 2.5Z",
  tornado: "M4 5h16M6 9h12M8.500 13H16M10.500 17h4M12 21h1",
  keyboard: "M3 7h18v11H3zM7 11h.01M11 11h.01M15 11h.01M18 11h.01M8 14.5h8",
  volume: "M4 9.5v5h4l5 4v-13l-5 4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11",
  mute: "M4 9.5v5h4l5 4v-13l-5 4zM17 10l4 4M21 10l-4 4",
  fullscreen: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  windowed: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5",
  rewind: "M12 4a8.5 8.5 0 1 1-8.3 6.7M12 4L8.5 1.2M12 4L8.5 6.8",
  skip: "M12 4a8.5 8.5 0 1 0 8.3 6.7M12 4l3.5-2.8M12 4l3.5 2.8",
} as const;

const SOLIDS = {
  previous: "M6 5h2.5v14H6zM19 5v14L9.5 12z",
  next: "M15.5 5H18v14h-2.5zM5 5v14l9.5-7z",
  play: "M7 4.5v15l12.5-7.5z",
  pause: "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z",
  bolt: "M13 2L4 14h6l-1 8l10-13h-7z",
  star: "M12 2.5l2.9 6.1l6.6.9l-4.8 4.6l1.2 6.6L12 17.5l-5.9 3.2l1.2-6.6L2.5 9.5l6.6-.9z",
} as const;

export type IconName = keyof typeof STROKES | keyof typeof SOLIDS;

export function icon(name: IconName, size = 18): SVGElement {
  const solid = name in SOLIDS;
  return svg(
    "svg",
    {
      viewBox: "0 0 24 24",
      width: size,
      height: size,
      class: "icon",
      fill: solid ? "currentColor" : "none",
      stroke: "currentColor",
      "stroke-width": solid ? 1 : 2,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    },
    svg("path", { d: solid ? SOLIDS[name as keyof typeof SOLIDS] : STROKES[name as keyof typeof STROKES] }),
  );
}
