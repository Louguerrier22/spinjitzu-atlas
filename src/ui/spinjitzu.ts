import { h } from "./dom";
import { notify, prefersCalm } from "./feedback";
import { paint, type Effect } from "./spinjitzuShader";

const TAU = Math.PI * 2;
const MAX_BURST_WIDTH = 1600;
const MAX_PIXEL_RATIO = 1.5;
const FRAME_MS = 1000 / 60;
const WAIT_FOR_MOUNT_MS = 2000;
const SWARM_SLOTS = [7, 19, 31, 44, 56, 69, 81, 93];
const CELEBRATION_MS = 3200;
const OUT_MS = 520;
const CHARGE_MS = 620;
const CREATION_MS = 460;
const RUSH_MS = 420;
const IMPACT_MS = 520;
const BOUNCE = 0.9;

export const EXPLOSION_MS = 1100;
export const ENTRANCE = { charge: OUT_MS, gathered: OUT_MS + CHARGE_MS, burst: OUT_MS + CHARGE_MS + CREATION_MS + RUSH_MS };

export const GOLDEN = ["#fff3b0", "#fbbf24", "#f97316"];
export const ELEMENTS = ["#ff5a36", "#4cc3ff", "#ffe066", "#4ade80", "#c084fc"];

export const TEAM = {
  kai: ["#ff3b1f", "#ff6a2b", "#ffc46b"],
  jay: ["#2f7bff", "#5db0ff", "#e8f6ff"],
  nya: ["#0fb8b0", "#38e0d0", "#1c8fb8"],
  zane: ["#ffffff", "#d3ecff", "#a9d2ee"],
  cole: ["#2a2623", "#141110", "#8f857c", "#1a1614", "#0f0d0c", "#d9731f"],
  lloyd: ["#22c55e", "#7dff8a", "#15a34a"],
  wu: ["#ffd23f", "#fff0a8", "#f5a315"],
  garmadon: ["#8b3dff", "#c78bff", "#5b1fc9"],
};
export const CREATION = ["#ffd23f", "#ffffff", "#ff7a2f", "#ffe9a8", "#5db0ff", "#ffd23f", "#7dff8a"];

export function shades(color: string): string[] {
  return ["#fff7e0", color, color];
}

export function liveCanvas(className: string, draw: (ctx: CanvasRenderingContext2D, time: number) => boolean | void, frameMs = FRAME_MS): HTMLCanvasElement {
  const canvas = h("canvas", { class: className, "aria-hidden": "true" });
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const born = performance.now();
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
    if (visible && !covered && clientWidth > 0 && now - drawnAt > frameMs - 2) {
      drawnAt = now;
      const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio);
      const width = Math.round(clientWidth * ratio);
      const height = Math.round(clientHeight * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const drawn = draw(ctx, now / 1000) !== false;
      if (drawn && prefersCalm()) {
        watcher?.disconnect();
        return;
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return canvas;
}

export function vortex(colors: string[] = GOLDEN, className = "", effect: Effect = "tornado"): HTMLCanvasElement {
  const seed = Math.random() * 10;
  return liveCanvas(`vortex ${className}`, (ctx, time) => {
    const { width, height } = ctx.canvas;
    return paint(ctx, { effect, colors, width, height, time, seed });
  });
}

export interface Swarm {
  element: HTMLElement;
  enter: () => Promise<void>;
}

interface Racer {
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  goal: { x: number; y: number; until: number };
  tilt: number;
  scale: number;
  depth: number;
  hit: number;
  start: { x: number; y: number; tilt: number; scale: number };
}

const between = (low: number, high: number) => low + Math.random() * (high - low);
const blend = (from: number, to: number, t: number) => from + (to - from) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
const nearestTurn = (from: number, to: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

function bounce(a: Racer, b: Racer, reach: number): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const apart = Math.hypot(dx, dy) || 1;
  const space = reach * (a.scale + b.scale);
  if (apart >= space) return;
  const nx = dx / apart;
  const ny = dy / apart;
  const push = (space - apart) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return;
  const kick = closing * BOUNCE;
  a.vx -= nx * kick;
  a.vy -= ny * kick;
  b.vx += nx * kick;
  b.vy += ny * kick;
  a.hit = 1;
  b.hit = 1;
}

function drive(racer: Racer, now: number, step: number, width: number, height: number): void {
  const { goal } = racer;
  if (now > goal.until || Math.hypot(goal.x - racer.x, goal.y - racer.y) < width * 0.05) {
    racer.goal = { x: between(-0.42, 0.42) * width, y: between(-0.26, 0.28) * height, until: now + between(1.1, 2.2) };
  }
  const away = Math.hypot(goal.x - racer.x, goal.y - racer.y) || 1;
  const pull = width * 0.95;
  racer.vx += ((goal.x - racer.x) / away) * pull * step;
  racer.vy += ((goal.y - racer.y) / away) * pull * 0.6 * step;
  const speed = Math.hypot(racer.vx, racer.vy);
  const limit = width * 0.42;
  if (speed > limit) {
    racer.vx *= limit / speed;
    racer.vy *= limit / speed;
  }
  racer.x += racer.vx * step;
  racer.y += racer.vy * step;
  if (Math.abs(racer.x) > width * 0.46) {
    racer.x = Math.sign(racer.x) * width * 0.46;
    racer.vx *= -BOUNCE;
  }
  if (Math.abs(racer.y) > height * 0.36) {
    racer.y = Math.sign(racer.y) * height * 0.36;
    racer.vy *= -BOUNCE;
  }
  racer.scale = 0.92 + (racer.y / height) * 0.75 + Math.sin(now * 1.1 + racer.depth) * 0.07;
  const lean = Math.max(-0.72, Math.min(0.72, (racer.vx / limit) * 0.72));
  racer.tilt += (lean - racer.tilt) * Math.min(1, step * 9);
  racer.hit = Math.max(0, racer.hit - step * 4);
}

function charge(racer: Racer, elapsed: number, angle: number, width: number, height: number): void {
  const edge = { x: Math.cos(angle) * width * 0.44, y: Math.sin(angle) * height * 0.4 };
  const aim = Math.atan2(edge.x, -edge.y);
  if (elapsed < OUT_MS) {
    const t = ease(elapsed / OUT_MS);
    racer.x = blend(racer.start.x, edge.x, t);
    racer.y = blend(racer.start.y, edge.y, t);
    racer.tilt = blend(racer.start.tilt, nearestTurn(racer.start.tilt, aim), t ** 1.6);
    racer.scale = blend(racer.start.scale, 0.72, t);
    return;
  }
  const t = Math.min(1, (elapsed - OUT_MS) / CHARGE_MS);
  const rush = t < 0.2 ? -0.1 * Math.sin((t / 0.2) * Math.PI) : ((t - 0.2) / 0.8) ** 2.3;
  racer.tilt = nearestTurn(racer.start.tilt, aim);
  racer.scale = blend(0.72, 2.5, Math.max(0, rush) ** 1.2);
  const stopAt = (racer.canvas.offsetHeight * racer.scale * 0.4) / Math.hypot(edge.x, edge.y);
  const left = blend(1, stopAt, rush);
  racer.x = edge.x * left;
  racer.y = edge.y * left;
}

function erupt(): HTMLElement {
  const tornado = vortex(CREATION, "creation", "creation");
  tornado.style.translate = "-50% -50%";
  tornado.animate?.(
    [
      { scale: 0.9, opacity: 0, easing: "cubic-bezier(0.1, 0.9, 0.3, 1)" },
      { scale: 1.75, opacity: 1, offset: 0.24, easing: "ease-in-out" },
      { scale: 1.9, opacity: 1, offset: CREATION_MS / (CREATION_MS + RUSH_MS), easing: "cubic-bezier(0.7, 0, 0.95, 0.5)" },
      { scale: 10, opacity: 1 },
    ],
    { duration: CREATION_MS + RUSH_MS, fill: "both" },
  );
  return tornado;
}

const wait = (ms: number) => new Promise((done) => window.setTimeout(done, ms));

export function swarm(): Swarm {
  const slots = [...SWARM_SLOTS].sort(() => Math.random() - 0.5);
  const racers: Racer[] = Object.values(TEAM).map((colors, i) => {
    const canvas = vortex(colors);
    canvas.style.height = `${between(34, 46)}%`;
    canvas.style.translate = `calc(-50% + ${slots[i] - 50}cqw) calc(-50% + ${between(-22, 22)}cqh)`;
    return {
      canvas,
      x: Number.NaN,
      y: 0,
      vx: 0,
      vy: 0,
      goal: { x: 0, y: 0, until: 0 },
      tilt: 0,
      scale: 1,
      depth: Math.random() * TAU,
      hit: 0,
      start: { x: 0, y: 0, tilt: 0, scale: 1 },
    };
  });
  const element = h("div", { class: "swarm", "aria-hidden": "true" }, ...racers.map(({ canvas }) => canvas));
  let chargedAt = 0;
  let crashed = false;
  let before = performance.now();
  let mounted = false;

  const frame = (ms: number) => {
    if (element.isConnected) mounted = true;
    if (crashed || (mounted && !element.isConnected)) return;
    const step = Math.min(0.04, (ms - before) / 1000);
    before = ms;
    const { clientWidth: width, clientHeight: height } = element;
    if (width > 0) {
      for (const [i, racer] of racers.entries()) {
        if (Number.isNaN(racer.x)) {
          racer.x = ((slots[i] - 50) / 100) * width;
          racer.y = between(-0.22, 0.22) * height;
        }
        if (chargedAt) charge(racer, ms - chargedAt, (i / racers.length) * TAU - Math.PI / 2, width, height);
        else drive(racer, ms / 1000, step, width, height);
      }
      if (!chargedAt) {
        const reach = height * 0.095;
        racers.forEach((a, i) => racers.slice(i + 1).forEach((b) => bounce(a, b, reach)));
      }
      for (const { canvas, x, y, tilt, scale, hit } of racers) {
        const squash = hit * 0.22 * Math.sin(hit * 9);
        canvas.style.translate = `calc(-50% + ${x.toFixed(1)}px) calc(-50% + ${y.toFixed(1)}px)`;
        canvas.style.rotate = `${tilt.toFixed(3)}rad`;
        canvas.style.scale = `${(scale * (1 + squash)).toFixed(3)} ${(scale * (1 - squash)).toFixed(3)}`;
        canvas.style.zIndex = String(Math.round(scale * 100));
      }
    }
    requestAnimationFrame(frame);
  };
  if (!prefersCalm()) requestAnimationFrame(frame);

  const enter = async () => {
    for (const racer of racers) {
      const { x, y, tilt, scale } = racer;
      racer.start = { x: Number.isNaN(x) ? 0 : x, y, tilt, scale };
    }
    chargedAt = performance.now();
    await wait(OUT_MS + CHARGE_MS);
    crashed = true;
    element.classList.add("is-hit");
    element.append(erupt(), explosion(IMPACT_MS));
    racers.forEach(({ canvas }) => canvas.classList.add("is-spent"));
    await wait(CREATION_MS + RUSH_MS);
    element.replaceChildren(explosion(EXPLOSION_MS));
  };
  return { element, enter };
}

function explosion(lasts: number): HTMLCanvasElement {
  const canvas = h("canvas", { class: "explosion", "aria-hidden": "true" });
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const seed = Math.random() * 10;
  const born = performance.now();
  const frame = (now: number) => {
    const progress = Math.max(0, (now - born) / lasts);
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
    { class: `celebration${document.querySelector("dialog[open]") ? " is-small" : ""}`, role: "status" },
    vortex(ELEMENTS),
    h("strong", {}, title),
    h("span", {}, detail),
  );
  passing(party, CELEBRATION_MS);
  window.setTimeout(() => party.classList.add("is-leaving"), CELEBRATION_MS - 450);
}
