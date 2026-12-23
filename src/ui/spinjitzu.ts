import { h } from "./dom";
import { notify, prefersCalm } from "./feedback";

const TAU = Math.PI * 2;
const TURNS = 2.6;
const BANDS_PER_COLOR = 3;
const CURVE_POINTS = 16;
const SPIN_SPEED = 7.5;
const SPARKS = 26;
const MAX_PIXEL_RATIO = 1.5;
const FRAME_MS = 1000 / 60;
const WAIT_FOR_MOUNT_MS = 2000;
const SWARM_SLOTS = [8, 25, 42, 59, 76, 92];
const CELEBRATION_MS = 3200;
const ROAM_STOPS = 4;
const ROAM_MS = 6000;
const OUT_MS = 480;
const GATHER_MS = 640;
const CREATION_MS = 620;
const RUSH_MS = 480;
const ENTER_MS = OUT_MS + GATHER_MS + CREATION_MS + RUSH_MS;
const STREAKS = 90;
const STREAK_POINTS = 7;

export const EXPLOSION_MS = 900;

export const GOLDEN = ["#fff3b0", "#fbbf24", "#f97316"];
export const ELEMENTS = ["#ff5a36", "#4cc3ff", "#ffe066", "#4ade80", "#c084fc"];
const CREATION = [...ELEMENTS, GOLDEN[2]];

export function shades(color: string): string[] {
  return ["#fff7e0", color, color];
}

interface Streak {
  angle: number;
  speed: number;
  color: string;
  size: number;
}

interface Funnel {
  x: number;
  y: number;
  radius: number;
}

export function funnelAt(height: number, time: number, width: number, tall: number): Funnel {
  const sway = Math.sin(time * 1.7 + height * 4.2) * 0.05 * height + Math.sin(time * 0.9) * 0.02;
  return {
    x: width * (0.5 + sway),
    y: tall * (0.95 - 0.86 * height),
    radius: width * (0.035 + 0.38 * height ** 1.45),
  };
}

function drawGlow(ctx: CanvasRenderingContext2D, color: string, time: number, width: number, tall: number): void {
  const { x, y, radius } = funnelAt(0.62, time, width, tall);
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.1);
  glow.addColorStop(0, color);
  glow.addColorStop(1, "transparent");
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, tall);
}

function traceEdge(
  ctx: CanvasRenderingContext2D,
  angles: [from: number, to: number],
  heightOf: (angle: number) => number,
  time: number,
  width: number,
  tall: number,
): void {
  for (let i = 0; i <= CURVE_POINTS; i += 1) {
    const angle = angles[0] + ((angles[1] - angles[0]) * i) / CURVE_POINTS;
    const { x, y, radius } = funnelAt(Math.max(0, Math.min(1, heightOf(angle))), time, width, tall);
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius * 0.26);
  }
}

function drawBands(ctx: CanvasRenderingContext2D, colors: string[], time: number, width: number, tall: number, front: boolean): void {
  const bands = colors.length * BANDS_PER_COLOR;
  const climb = TURNS * TAU;
  const manyColors = colors.length > 3;
  const strength = manyColors ? 0.62 : 1;
  for (let band = 0; band < bands; band += 1) {
    const phase = time * SPIN_SPEED + (band / bands) * TAU;
    const heightOf = (angle: number) => (angle - phase) / climb;
    const thickness = 0.03 + ((band * 0.37) % 1) * 0.05;
    const color = colors[band % colors.length];
    for (let half = Math.floor(phase / Math.PI); half * Math.PI < phase + climb; half += 1) {
      if ((half % 2 === 0) !== front) continue;
      const from = Math.max(phase, half * Math.PI);
      const to = Math.min(phase + climb, (half + 1) * Math.PI);
      if (to - from < 0.05) continue;
      const height = heightOf((from + to) / 2);
      const { x, radius } = funnelAt(height, time, width, tall);
      const shine = ctx.createLinearGradient(x - radius, 0, x + radius, 0);
      shine.addColorStop(0, "transparent");
      shine.addColorStop(0.3, color);
      shine.addColorStop(0.55, front && !manyColors ? "#ffffff" : color);
      shine.addColorStop(0.75, color);
      shine.addColorStop(1, "transparent");
      ctx.globalAlpha = (front ? 0.78 : 0.28) * strength * Math.min(1, (1 - height) * 5, 0.35 + height * 3);
      ctx.fillStyle = shine;
      ctx.beginPath();
      const grow = thickness * (0.35 + height);
      traceEdge(ctx, [from, to], heightOf, time, width, tall);
      traceEdge(ctx, [to, from], (angle) => heightOf(angle) + grow * Math.sin(((angle - from) / (to - from)) * Math.PI), time, width, tall);
      ctx.fill();
    }
  }
}

function drawSparks(ctx: CanvasRenderingContext2D, colors: string[], time: number, width: number, tall: number): void {
  for (let i = 0; i < SPARKS; i += 1) {
    const seed = (i * 0.618) % 1;
    const height = (time * (0.22 + seed * 0.3) + seed) % 1;
    const { x, y, radius } = funnelAt(height, time, width, tall);
    const angle = time * (5 + seed * 3) + seed * TAU * 3;
    const reach = radius * (1.1 + seed * 0.35);
    ctx.globalAlpha = Math.sin(height * Math.PI) * 0.95;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * 0.26, width * (0.004 + seed * 0.008), 0, TAU);
    ctx.fill();
  }
}

export function vortex(colors: string[] = GOLDEN, className = ""): HTMLCanvasElement {
  const canvas = h("canvas", { class: `vortex ${className}`, "aria-hidden": "true" });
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
    if (visible && !covered && clientWidth > 0 && now - drawnAt > FRAME_MS - 2) {
      drawnAt = now;
      const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio);
      const width = Math.round(clientWidth * ratio);
      const tall = Math.round(clientHeight * ratio);
      if (canvas.width !== width || canvas.height !== tall) {
        canvas.width = width;
        canvas.height = tall;
      }
      ctx.clearRect(0, 0, width, tall);
      ctx.globalCompositeOperation = "lighter";
      const time = now / 1000;
      drawGlow(ctx, colors[colors.length - 1], time, width, tall);
      drawBands(ctx, colors, time, width, tall, false);
      drawBands(ctx, colors, time, width, tall, true);
      drawSparks(ctx, colors, time, width, tall);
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
  const tornadoes = [GOLDEN, ...ELEMENTS.map(shades)].map((colors, i) => {
    const tornado = vortex(colors);
    tornado.style.height = `${30 + Math.random() * 30}%`;
    return { tornado, roaming: roam(tornado, slots[i]) };
  });
  const element = h("div", { class: "swarm", "aria-hidden": "true" }, ...tornadoes.map(({ tornado }) => tornado));
  const enter = async () => {
    if (prefersCalm()) return;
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

function drawStreaks(ctx: CanvasRenderingContext2D, streaks: Streak[], progress: number, reach: number): void {
  ctx.lineCap = "round";
  for (const { angle, speed, color, size } of streaks) {
    ctx.beginPath();
    for (let i = 0; i <= STREAK_POINTS; i += 1) {
      const at = Math.max(0, progress - (i / STREAK_POINTS) * 0.16);
      const distance = reach * speed * (1 - (1 - at) ** 3);
      const turn = angle + at * 1.5;
      ctx.lineTo(Math.cos(turn) * distance, Math.sin(turn) * distance * 0.8);
    }
    ctx.globalAlpha = 1 - progress ** 2;
    ctx.strokeStyle = color;
    ctx.lineWidth = size * reach * (0.5 + progress * 2.4 * speed);
    ctx.stroke();
  }
}

function drawRings(ctx: CanvasRenderingContext2D, progress: number, reach: number): void {
  [...GOLDEN, ...ELEMENTS].forEach((color, i) => {
    const own = Math.max(0, progress - i * 0.04);
    ctx.beginPath();
    ctx.ellipse(0, 0, reach * 1.2 * own ** 0.6, reach * 0.8 * own ** 0.6, i * 0.35 + progress, 0, TAU * 0.7);
    ctx.globalAlpha = (1 - progress) * 0.9;
    ctx.strokeStyle = color;
    ctx.lineWidth = reach * 0.035 * (1 - progress);
    ctx.stroke();
  });
}

function drawFlash(ctx: CanvasRenderingContext2D, progress: number, reach: number): void {
  const flash = ctx.createRadialGradient(0, 0, 0, 0, 0, reach * (1.1 + progress));
  flash.addColorStop(0, GOLDEN[0]);
  flash.addColorStop(0.6, GOLDEN[1]);
  flash.addColorStop(1, "transparent");
  ctx.globalAlpha = (1 - progress) ** 2;
  ctx.fillStyle = flash;
  ctx.fillRect(-reach * 2, -reach * 2, reach * 4, reach * 4);
}

function explosion(): HTMLCanvasElement {
  const canvas = h("canvas", { class: "explosion", "aria-hidden": "true" });
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const colors = [...GOLDEN, ...ELEMENTS];
  const streaks = Array.from({ length: STREAKS }, (_, i) => ({
    angle: Math.random() * TAU,
    speed: 0.45 + Math.random() * 0.9,
    color: colors[i % colors.length],
    size: 0.006 + Math.random() * 0.018,
  }));
  const born = performance.now();
  const frame = (now: number) => {
    const progress = Math.max(0, (now - born) / EXPLOSION_MS);
    if (progress >= 1 || (progress > 0.1 && !canvas.isConnected)) return;
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    const reach = Math.hypot(canvas.width, canvas.height) / 2;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.globalCompositeOperation = "lighter";
    drawFlash(ctx, progress, reach);
    drawRings(ctx, progress, reach);
    drawStreaks(ctx, streaks, progress, reach);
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
