export type PlayerAction =
  | { do: "toggle" | "mute" | "fullscreen" | "next" | "previous" | "help" | "watched" }
  | { do: "skip" | "volume"; by: number }
  | { do: "jump"; to: number };

export type KeyPlace = "seek" | "volume" | "text" | "button" | "player" | "page" | "page-button";

export const SHORTCUTS: readonly (readonly [keys: string[], what: string])[] = [
  [["Space", "K"], "Play or pause"],
  [["←", "→"], "Back or forward 10 seconds"],
  [["J", "L"], "Back or forward 10 seconds"],
  [["↑", "↓"], "Volume up or down"],
  [["M"], "Mute or unmute"],
  [["0 to 9"], "Jump to a part of the episode: 5 is halfway"],
  [["Home", "End"], "Go to the start or the end"],
  [["N"], "Next episode"],
  [["P"], "Previous episode"],
  [["W"], "Mark as watched, or undo it"],
  [["F"], "Full screen on or off"],
  [["Esc"], "Cancel the next episode, leave full screen, or close"],
  [["?"], "Show these keys"],
];

const SKIP_SECONDS = 10;
const VOLUME_STEP = 5;

const LETTERS: Record<string, PlayerAction> = {
  k: { do: "toggle" },
  j: { do: "skip", by: -SKIP_SECONDS },
  l: { do: "skip", by: SKIP_SECONDS },
  m: { do: "mute" },
  f: { do: "fullscreen" },
  n: { do: "next" },
  p: { do: "previous" },
  w: { do: "watched" },
  "?": { do: "help" },
};

const ARROWS: Record<string, PlayerAction> = {
  arrowleft: { do: "skip", by: -SKIP_SECONDS },
  arrowright: { do: "skip", by: SKIP_SECONDS },
  arrowup: { do: "volume", by: VOLUME_STEP },
  arrowdown: { do: "volume", by: -VOLUME_STEP },
};

const ON_SEEK_BAR: Record<string, PlayerAction> = {
  ...ARROWS,
  arrowup: ARROWS.arrowright,
  arrowdown: ARROWS.arrowleft,
};

const MOVES_THE_PAGE = ["arrowup", "arrowdown", "home", "end"];

export function actionFor(rawKey: string, place: KeyPlace, repeated = false): PlayerAction | null {
  const key = rawKey.toLowerCase();
  if (place === "text") return null;
  if (key === " ") return place === "button" || place === "page-button" || repeated ? null : { do: "toggle" };
  if (place === "volume" && (key in ARROWS || key === "home" || key === "end")) return null;
  if ((place === "page" || place === "page-button") && MOVES_THE_PAGE.includes(key)) return null;
  if (key === "home") return { do: "jump", to: 0 };
  if (key === "end") return { do: "jump", to: 1 };
  if (/^\d$/.test(key)) return { do: "jump", to: Number(key) / 10 };
  const action = (place === "seek" ? ON_SEEK_BAR : ARROWS)[key] ?? LETTERS[key] ?? null;
  return repeated && action?.do !== "skip" && action?.do !== "volume" ? null : action;
}

export function placeOf(target: Element, player: Element[], immersive: boolean): KeyPlace {
  if (target.matches(".control-seek")) return "seek";
  if (target.matches(".control-volume")) return "volume";
  if (target.matches("input, textarea, select")) return "text";
  const inPlayer = immersive || player.some((part) => part.contains(target));
  if (target.matches("a, button, summary")) return inPlayer ? "button" : "page-button";
  return inPlayer ? "player" : "page";
}
