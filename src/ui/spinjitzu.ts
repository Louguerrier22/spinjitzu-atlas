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

export const GOLDEN = ["#fff3b0", "#fbbf24", "#f97316"];
export const ELEMENTS = ["#ff5a36", "#4cc3ff", "#ffe066", "#4ade80", "#c084fc"];

export function shades(color: string): string[] {
  return ["#fff7e0", color, color];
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

export function swarm(): HTMLElement {
  const slots = [...SWARM_SLOTS].sort(() => Math.random() - 0.5);
  return h(
    "div",
    { class: "swarm", "aria-hidden": "true" },
    ...[GOLDEN, ...ELEMENTS.map(shades)].map((colors, i) => {
      const height = 30 + Math.random() * 34;
      const tornado = vortex(colors);
      tornado.style.height = `${height}%`;
      tornado.style.left = `${slots[i] + Math.random() * 6 - 3}%`;
      tornado.style.top = `${Math.random() * (88 - height)}%`;
      tornado.style.setProperty("--drift", `${(Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 50)}px`);
      return tornado;
    }),
  );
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
