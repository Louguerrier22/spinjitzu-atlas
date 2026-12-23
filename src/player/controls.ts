import { formatDuration } from "../format";
import { icon, type IconName } from "../icons";
import { fill, h, type Child } from "../ui/dom";
import { clampVolume, loadAudio, saveAudio, type AudioSettings } from "./audio";

export interface ControlHandlers {
  toggle: () => void;
  skip: (seconds: number) => void;
  seek: (position: number) => void;
  volume: (audio: AudioSettings) => void;
  fullscreen: () => void;
  help: () => void;
  previous: (() => void) | null;
  next: (() => void) | null;
}

export interface Controls {
  element: HTMLElement;
  setPlaying: (playing: boolean) => void;
  setTime: (position: number, duration: number) => void;
  setFullscreen: (enabled: boolean) => void;
  focus: () => void;
  changeVolume: (by: number) => void;
  toggleMute: () => void;
  announce: (message: string) => void;
}

interface ControlOptions {
  class?: string;
  badge?: Child;
  key?: string;
}

function control(name: IconName, label: string, onClick: (() => void) | null, extra: ControlOptions = {}) {
  const hint = (text: string) => (extra.key ? `${text} (${extra.key})` : text);
  const size = extra.class === "control-play" ? 28 : 24;
  const el = h(
    "button",
    {
      type: "button",
      class: `control ${extra.class ?? ""}`,
      "aria-label": label,
      title: hint(label),
      "aria-keyshortcuts": extra.key,
      disabled: onClick === null,
      on: { click: () => onClick?.() },
    },
    icon(name, size),
    extra.badge,
  );
  return {
    el,
    set: (next: IconName, nextLabel: string) => {
      fill(el, icon(next, size));
      el.setAttribute("aria-label", nextLabel);
      el.title = hint(nextLabel);
    },
  };
}

const ten = () => h("span", { class: "control-ten", "aria-hidden": "true" }, "10");

function slider(className: string, label: string, max: number, onInput: (value: number) => void): HTMLInputElement {
  const el = h("input", {
    type: "range",
    class: `slider ${className}`,
    min: "0",
    max: String(max),
    step: "1",
    "aria-label": label,
    on: { input: () => onInput(Number(el.value)) },
  });
  return el;
}

function setSlider(el: HTMLInputElement, value: number): void {
  el.value = String(value);
  el.style.setProperty("--progress", String(value / Number(el.max)));
}

export function createControls(title: string, handlers: ControlHandlers): Controls {
  const audio = loadAudio();
  let length = 1;
  const play = control("pause", "Pause", handlers.toggle, { class: "control-play", key: "K" });
  const full = control("fullscreen", "Full screen", handlers.fullscreen, { key: "F" });
  const keys = control("keyboard", "Keyboard shortcuts", handlers.help, { class: "control-keys", key: "?" });
  const now = h("strong", {});
  const total = h("span", {});
  const seek = slider("control-seek", `Position in ${title}`, 1, handlers.seek);
  const preview = h("span", { class: "seek-preview", "aria-hidden": "true" });
  const seekRow = h(
    "div",
    {
      class: "seek-row",
      on: {
        pointermove: (event) => {
          const box = seek.getBoundingClientRect();
          const at = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width));
          preview.textContent = formatDuration(at * length);
          seekRow.style.setProperty("--at", `${at * 100}%`);
        },
      },
    },
    seek,
    preview,
  );

  const live = h("span", { class: "sr-only", role: "status" });
  const setVolume = (value: number) => {
    audio.volume = clampVolume(value);
    audio.muted = audio.volume === 0;
    applyAudio();
  };
  const toggleMute = () => {
    audio.muted = !audio.muted;
    applyAudio();
  };
  const mute = control("volume", "Mute", toggleMute, { key: "M" });
  const volume = slider("control-volume", "Volume", 100, setVolume);
  volume.step = "5";
  const showAudio = () => {
    const silent = audio.muted || audio.volume === 0;
    mute.set(silent ? "mute" : "volume", silent ? "Unmute" : "Mute");
    setSlider(volume, silent ? 0 : audio.volume);
  };
  const applyAudio = () => {
    showAudio();
    saveAudio(audio);
    handlers.volume(audio);
    live.textContent = audio.muted ? "Muted" : `Volume ${audio.volume}%`;
  };
  showAudio();

  return {
    element: h(
      "div",
      { class: "controls" },
      seekRow,
      h(
        "div",
        { class: "deck" },
        h("div", { class: "control-time" }, now, total),
        h(
          "div",
          { class: "transport" },
          control("previous", "Previous episode", handlers.previous, { key: "P" }).el,
          control("rewind", "Back 10 seconds", () => handlers.skip(-10), { badge: ten(), key: "J" }).el,
          play.el,
          control("skip", "Forward 10 seconds", () => handlers.skip(10), { badge: ten(), key: "L" }).el,
          control("next", "Next episode", handlers.next, { key: "N" }).el,
        ),
        h("div", { class: "deck-end" }, h("div", { class: "volume" }, mute.el, volume), keys.el, full.el),
      ),
      live,
    ),
    changeVolume: (by) => setVolume((audio.muted ? 0 : audio.volume) + by),
    toggleMute,
    announce: (message) => {
      live.textContent = message;
    },
    focus: () => play.el.focus({ preventScroll: true }),
    setPlaying: (playing) => play.set(playing ? "pause" : "play", playing ? "Pause" : "Play"),
    setTime: (position, duration) => {
      const at = Math.max(0, Math.floor(position));
      length = duration;
      seek.max = String(duration);
      setSlider(seek, at);
      seek.setAttribute("aria-valuetext", `${formatDuration(at)} of ${formatDuration(duration)}`);
      now.textContent = formatDuration(at);
      total.textContent = formatDuration(duration);
    },
    setFullscreen: (enabled) =>
      full.set(enabled ? "windowed" : "fullscreen", enabled ? "Leave full screen" : "Full screen"),
  };
}
