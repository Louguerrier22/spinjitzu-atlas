import { formatDuration } from "../format";
import { icon, type IconName } from "../icons";
import { fill, h } from "../ui/dom";
import { clampVolume, loadAudio, saveAudio, type AudioSettings } from "./audio";

export interface ControlHandlers {
  toggle: () => void;
  skip: (seconds: number) => void;
  seek: (position: number) => void;
  volume: (audio: AudioSettings) => void;
  fullscreen: () => void;
}

export interface Controls {
  element: HTMLElement;
  setPlaying: (playing: boolean) => void;
  setTime: (position: number, duration: number) => void;
  setFullscreen: (enabled: boolean) => void;
}

function control(name: IconName, label: string, onClick: () => void) {
  const el = h("button", { type: "button", class: "control", "aria-label": label, title: label, on: { click: onClick } }, icon(name, 20));
  return {
    el,
    set: (next: IconName, nextLabel: string) => {
      fill(el, icon(next, 20));
      el.setAttribute("aria-label", nextLabel);
      el.title = nextLabel;
    },
  };
}

export function createControls(title: string, handlers: ControlHandlers): Controls {
  const audio = loadAudio();
  const play = control("pause", "Pause", handlers.toggle);
  const full = control("fullscreen", "Full screen (F)", handlers.fullscreen);
  const time = h("span", { class: "control-time" });
  const slider = h("input", {
    type: "range",
    class: "control-seek",
    min: "0",
    step: "1",
    "aria-label": `Position in ${title}`,
    on: { input: () => handlers.seek(Number(slider.value)) },
  });

  const applyAudio = () => {
    const silent = audio.muted || audio.volume === 0;
    mute.set(silent ? "mute" : "volume", silent ? "Unmute" : "Mute");
    saveAudio(audio);
    handlers.volume(audio);
  };
  const mute = control("volume", "Mute", () => {
    audio.muted = !audio.muted;
    applyAudio();
  });
  if (audio.muted || audio.volume === 0) mute.set("mute", "Unmute");
  const volume = h("input", {
    type: "range",
    class: "control-volume",
    min: "0",
    max: "100",
    value: String(audio.volume),
    "aria-label": "Volume",
    on: {
      input: () => {
        audio.volume = clampVolume(Number(volume.value));
        audio.muted = audio.volume === 0;
        applyAudio();
      },
    },
  });

  return {
    element: h(
      "div",
      { class: "controls" },
      play.el,
      control("rewind", "Back 10 seconds", () => handlers.skip(-10)).el,
      control("skip", "Forward 10 seconds", () => handlers.skip(10)).el,
      time,
      slider,
      mute.el,
      volume,
      full.el,
    ),
    setPlaying: (playing) => play.set(playing ? "pause" : "play", playing ? "Pause" : "Play"),
    setTime: (position, duration) => {
      const at = Math.max(0, Math.floor(position));
      slider.max = String(duration);
      slider.value = String(at);
      slider.style.setProperty("--progress", String(at / duration));
      slider.setAttribute("aria-valuetext", `${formatDuration(at)} of ${formatDuration(duration)}`);
      time.textContent = `${formatDuration(at)} / ${formatDuration(duration)}`;
    },
    setFullscreen: (enabled) =>
      full.set(enabled ? "windowed" : "fullscreen", enabled ? "Leave full screen (F)" : "Full screen (F)"),
  };
}
