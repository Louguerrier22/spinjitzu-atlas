import frames from "../data/ninjaSprites.json";

type Frame = [x: number, y: number, width: number, height: number, left: number, top: number];
type Sheet = Record<string, Record<string, Frame[]>>;

export type Hero = keyof typeof frames;
export type Action = "idle" | "run" | "slash" | "smash" | "toss" | "strike" | "leap" | "crouch" | "spin" | "twirl";

export interface Pose {
  x: number;
  y: number;
  act: Action;
  at?: number;
  face?: 1 | -1;
  turn?: number;
  ground?: number | null;
}

const SHEET_URL = "/assets/hero/ninjas.webp";
const FIGURE_SCALE = 0.44;
const MIDDLE = 46;

let sheet: HTMLImageElement | null = null;

function frameOf(hero: Hero, act: Action, at: number): Frame {
  const strip = (frames as unknown as Sheet)[hero][act];
  if (!strip) throw new Error(`${hero} has no ${act}`);
  return strip[Math.floor((((at % 1) + 1) % 1) * strip.length)];
}

export function drawNinja(ctx: CanvasRenderingContext2D, hero: Hero, pose: Pose): boolean {
  if (!sheet) {
    sheet = new Image();
    sheet.decoding = "async";
    sheet.src = SHEET_URL;
  }
  const { x, y, act, at = 0, face = 1, turn = 0, ground = y } = pose;
  if (!sheet.complete) return false;
  if (sheet.naturalWidth === 0) return true;
  if (ground !== null) {
    const lift = Math.max(0, Math.min(1, (ground - y) / 60));
    ctx.fillStyle = `rgb(12 16 34 / ${0.36 * (1 - lift)})`;
    ctx.beginPath();
    ctx.ellipse(x, ground, 14 * (1 - lift * 0.5), 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const [sx, sy, width, height, left, top] = frameOf(hero, act, at);
  ctx.save();
  ctx.translate(x, y + 2);
  ctx.scale(-face * FIGURE_SCALE, FIGURE_SCALE);
  if (turn) {
    ctx.translate(0, -MIDDLE);
    ctx.rotate(-turn);
    ctx.translate(0, MIDDLE);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(sheet, sx, sy, width, height, left, top, width, height);
  ctx.restore();
  return true;
}

export function throwingStar(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, turn: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const reach = i % 2 === 0 ? size : size * 0.3;
    ctx.lineTo(Math.cos((i * Math.PI) / 3) * reach, Math.sin((i * Math.PI) / 3) * reach);
  }
  ctx.closePath();
  ctx.fillStyle = "#e4ebf2";
  ctx.strokeStyle = "#5d6b7a";
  ctx.lineWidth = 0.8;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
