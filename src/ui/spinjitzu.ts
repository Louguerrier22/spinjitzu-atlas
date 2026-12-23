import { h } from "./dom";
import { notify, prefersCalm } from "./feedback";
import { paint } from "./spinjitzuShader";

const TAU = Math.PI * 2;
const MAX_BURST_WIDTH = 1600;
const MAX_PIXEL_RATIO = 1.5;
const FRAME_MS = 1000 / 60;
const WAIT_FOR_MOUNT_MS = 2000;
const SWARM_SLOTS = [7, 19, 31, 44, 56, 69, 81, 93];
const CELEBRATION_MS = 3200;
const ROAM_STOPS = 4;
const ROAM_MS = 6000;
const OUT_MS = 480;
const GATHER_MS = 640;
const CREATION_MS = 620;
const RUSH_MS = 480;
const ENTER_MS = OUT_MS + GATHER_MS + CREATION_MS + RUSH_MS;

export const EXPLOSION_MS = 1100;
export const ENTRANCE = { gathered: OUT_MS + GATHER_MS, burst: ENTER_MS };

export const GOLDEN = ["#fff3b0", "#fbbf24", "#f97316"];
export const ELEMENTS = ["#ff5a36", "#4cc3ff", "#ffe066", "#4ade80", "#c084fc"];

const TEAM: Record<string, string[]> = {
  kai: ["#ff3b1f", "#ff6a2b", "#ffc46b"],
  jay: ["#2f7bff", "#5db0ff", "#e8f6ff"],
  nya: ["#0fb8b0", "#38e0d0", "#1c8fb8"],
  zane: ["#ffffff", "#d3ecff", "#a9d2ee"],
  cole: ["#2a2623", "#141110", "#8f857c", "#1a1614", "#0f0d0c", "#d9731f"],
  lloyd: ["#22c55e", "#7dff8a", "#15a34a"],
  wu: ["#ffd23f", "#fff0a8", "#f5a315"],
  garmadon: ["#8b3dff", "#c78bff", "#5b1fc9"],
};
const CREATION = ["#ff3b1f", "#ffd23f", "#22c55e", "#38e0d0", "#2f7bff", "#8b3dff", "#ffffff"];

export function shades(color: string): string[] {
  return ["#fff7e0", color, color];
}

export function vortex(colors: string[] = GOLDEN, className = ""): HTMLCanvasElement {
  const canvas = h("canvas", { class: `vortex ${className}`, "aria-hidden": "true" });
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const born = performance.now();
  const seed = Math.random() * 10;
  let visible = true;
  let mounted = false;
  let drawnAt = 0;

  const watcher =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
        });
  watcher?.observe(canvas);

  const frame = (now: number) => {
    if (canvas.isConnected) mounted = true;
    else if (mounted || now - born > WAIT_FOR_MOUNT_MS) {
      watcher?.disconnect();
      return;
    }
    const { clientWidth, clientHeight } = canvas;
    const dialog = document.querySelector("dialog[open]");
    const covered = dialog !== null && !dialog.contains(canvas);
    if (visible && !covered && clientWidth > 0 && now - drawnAt > FRAME_MS - 2) {
      drawnAt = now;
      const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio);
      const width = Math.round(clientWidth * ratio);
      const tall = Math.round(clientHeight * ratio);
      if (canvas.width !== width || canvas.height !== tall) {
        canvas.width = width;
        canvas.height = tall;
      }
      paint(ctx, { effect: "tornado", colors, width, height: tall, time: now / 1000, seed });
      if (prefersCalm()) return;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return canvas;
}

export interface Swarm {
  element: HTMLElement;
  enter: () => Promise<void>;
}

const wander = (reach: number) => (Math.random() * 2 - 1) * reach;
const place = (x: number, y: number) => `calc(-50% + ${x.toFixed(1)}cqw) calc(-50% + ${y.toFixed(1)}cqh)`;

function roam(tornado: HTMLElement, slot: number): Animation | undefined {
  const home = place(slot - 50, wander(26));
  const stops = Array.from({ length: ROAM_STOPS }, () => place(wander(44), wander(28)));
  tornado.style.translate = home;
  if (prefersCalm()) return undefined;
  return tornado.animate?.(
    [home, ...stops, home].map((translate) => ({ translate, easing: "ease-in-out" })),
    { duration: ROAM_MS + Math.random() * ROAM_MS, iterations: Infinity },
  );
}

function joinCreation(tornado: HTMLElement, index: number, count: number): void {
  const angle = (index / count) * TAU - Math.PI / 2;
  const orbit = (turn: number, reach: number) => place(Math.cos(angle + turn) * 47 * reach, Math.sin(angle + turn) * 42 * reach);
  const gather = (part: number) => (OUT_MS + GATHER_MS * part) / ENTER_MS;
  tornado.animate?.(
    [
      { easing: "cubic-bezier(0.3, 0, 0.2, 1)" },
      { translate: orbit(0, 1), scale: 0.85, offset: gather(0), easing: "ease-in" },
      { translate: orbit(0.9, 0.72), scale: 1, offset: gather(0.4), easing: "linear" },
      { translate: orbit(2, 0.38), scale: 1.25, opacity: 1, offset: gather(0.72), easing: "ease-out" },
      { translate: orbit(3.2, 0), scale: 1.6, opacity: 0, offset: gather(1) },
      { translate: orbit(3.2, 0), scale: 1.6, opacity: 0 },
    ],
    { duration: ENTER_MS, fill: "forwards" },
  );
}

function tornadoOfCreation(): HTMLElement {
  const tornado = vortex(CREATION, "creation");
  tornado.style.translate = place(0, 0);
  const at = (ms: number) => ms / ENTER_MS;
  tornado.animate?.(
    [
      { scale: 0.3, opacity: 0, offset: 0 },
      { scale: 0.3, opacity: 0, offset: at(OUT_MS + GATHER_MS * 0.6), easing: "cubic-bezier(0.2, 0.9, 0.3, 1.15)" },
      { scale: 1, opacity: 1, offset: at(OUT_MS + GATHER_MS * 1.25), easing: "linear" },
      { scale: 1.12, opacity: 1, offset: at(ENTER_MS - RUSH_MS), easing: "cubic-bezier(0.7, 0, 0.95, 0.5)" },
      { scale: 9, opacity: 1, offset: 1 },
    ],
    { duration: ENTER_MS, fill: "both" },
  );
  return tornado;
}

export function swarm(): Swarm {
  const slots = [...SWARM_SLOTS].sort(() => Math.random() - 0.5);
  const tornadoes = Object.values(TEAM).map((colors, i) => {
    const tornado = vortex(colors);
    tornado.style.height = `${30 + Math.random() * 30}%`;
    return { tornado, roaming: roam(tornado, slots[i]) };
  });
  const element = h("div", { class: "swarm", "aria-hidden": "true" }, ...tornadoes.map(({ tornado }) => tornado));
  const enter = async () => {
    tornadoes.forEach(({ tornado, roaming }, i) => {
      roaming?.commitStyles?.();
      roaming?.cancel?.();
      joinCreation(tornado, i, tornadoes.length);
    });
    element.append(tornadoOfCreation());
    await new Promise((done) => window.setTimeout(done, ENTER_MS));
    element.replaceChildren(explosion());
  };
  return { element, enter };
}

function explosion(): HTMLCanvasElement {
  const canvas = h("canvas", { class: "explosion", "aria-hidden": "true" });
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const seed = Math.random() * 10;
  const born = performance.now();
  const frame = (now: number) => {
    const progress = Math.max(0, (now - born) / EXPLOSION_MS);
    if (progress >= 1 || (progress > 0.1 && !canvas.isConnected)) return;
    const shrink = Math.min(1, MAX_BURST_WIDTH / canvas.clientWidth);
    const width = Math.round(canvas.clientWidth * shrink);
    const height = Math.round(canvas.clientHeight * shrink);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    paint(ctx, { effect: "burst", colors: CREATION, width, height, progress, seed });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return canvas;
}

function passing(el: HTMLElement, lifeMs: number): void {
  if (prefersCalm()) return;
  (document.querySelector("dialog[open]") ?? document.body).append(el);
  window.setTimeout(() => el.remove(), lifeMs);
}

export function spinFrom(origin: Element, colors: string[] = GOLDEN): void {
  const box = origin.getBoundingClientRect();
  const spin = h("span", {
    class: "spin-burst",
    style: { left: `${box.left + box.width / 2}px`, top: `${box.top + box.height / 2}px` },
  });
  spin.append(vortex(colors));
  passing(spin, 900);
}

export function spinIn(portrait: HTMLElement, color: string): HTMLElement {
  if (prefersCalm()) return h("div", { class: "spin-in" }, portrait);
  const tornado = vortex(shades(color));
  tornado.addEventListener("animationend", () => tornado.remove());
  return h("div", { class: "spin-in" }, portrait, tornado);
}

export function celebrate(title: string, detail: string): void {
  if (prefersCalm()) {
    notify(`${title}: ${detail}`);
    return;
  }
  const party = h(
    "div",
    { class: "celebration", role: "status" },
    vortex(ELEMENTS),
    h("strong", {}, title),
    h("span", {}, detail),
  );
  passing(party, CELEBRATION_MS);
  window.setTimeout(() => party.classList.add("is-leaving"), CELEBRATION_MS - 450);
}
