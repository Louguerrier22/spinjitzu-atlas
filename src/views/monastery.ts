import { drawNinja, throwingStar, type Hero, type Pose } from "../ui/ninja";
import { CREATION, liveCanvas, TEAM } from "../ui/spinjitzu";
import { paint, type Effect } from "../ui/spinjitzuShader";

const STAGE = { left: 380, width: 740, height: 630 };
const TAU = Math.PI * 2;
const SCENE_FRAME_MS = 1000 / 40;

type Beat = [seconds: number, act: (t: number, time: number) => Pose];
type Brush = CanvasRenderingContext2D;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const arc = (t: number) => 4 * t * (1 - t);

const SLASH_SPEED = 1.15;
const SMASH_SPEED = 0.72;
const STAR_SECONDS = 1.7;
const GROUND = { terrace: 411, lawn: 473, porch: 385 };
const ZANE = { x: 578, target: 646 };

const stand = (x: number, y: number, face: 1 | -1) =>
  (_: number, time: number): Pose => ({ x, y, face, act: "idle", at: time * 0.45 + x });

const strike = (x: number, y: number, face: 1 | -1) => (): Pose => ({ x, y, face, act: "strike" });

const run = (from: number, to: number, y: number) =>
  (t: number, time: number): Pose => ({ x: mix(from, to, t), y, face: to > from ? 1 : -1, act: "run", at: time * 1.9 });

const leap = (from: [number, number], to: [number, number], height: number, turns = 0) =>
  (t: number): Pose => ({
    x: mix(from[0], to[0], t),
    y: mix(from[1], to[1], t) - arc(t) * height,
    ground: null,
    face: to[0] >= from[0] ? 1 : -1,
    turn: turns * TAU * smooth(t),
    act: "leap",
  });

const slash = (x: number, y: number, face: 1 | -1, offset: number) =>
  (_: number, time: number): Pose => {
    const at = (time * SLASH_SPEED + offset) % 1;
    const cut = at < 0.26 ? smooth(at / 0.26) : 1 - smooth((at - 0.26) / 0.74);
    return { x: x + face * cut * 7, y, face, act: "slash", at };
  };

const ROUTINES: Record<Hero, Beat[]> = {
  kai: [
    [6.4, slash(748, GROUND.lawn, 1, 0)],
    [0.7, leap([748, GROUND.lawn], [716, GROUND.lawn], 34)],
    [1.5, strike(716, GROUND.lawn, 1)],
    [0.5, run(716, 748, GROUND.lawn)],
  ],
  jay: [
    [6.4, slash(806, GROUND.lawn, -1, 0.5)],
    [0.9, leap([806, GROUND.lawn], [848, GROUND.lawn], 50, 1)],
    [1.2, strike(848, GROUND.lawn, -1)],
    [0.6, run(848, 806, GROUND.lawn)],
  ],
  zane: [[60, (_, time) => ({ x: ZANE.x, y: GROUND.lawn, act: "toss", at: time / STAR_SECONDS })]],
  cole: [[60, (_, time) => ({ x: 846, y: GROUND.terrace, act: "smash", at: time * SMASH_SPEED })]],
  nya: [
    [2.6, run(668, 800, 299)],
    [0.8, leap([800, 299], [846, 288], 34, 1)],
    [1.4, strike(846, 288, 1)],
    [1.1, run(846, 902, 297)],
    [1.2, stand(902, 297, 1)],
    [2, run(902, 800, 297)],
    [0.8, leap([800, 297], [752, 299], 30, -1)],
    [1.6, run(752, 668, 299)],
    [1, stand(668, 299, -1)],
  ],
  lloyd: [
    [1.3, run(596, 680, GROUND.terrace)],
    [0.4, () => ({ x: 680, y: GROUND.terrace, act: "crouch" })],
    [2.6, (t, time) => ({ x: mix(680, 742, smooth(t)), y: mix(GROUND.terrace, 106, smooth(t)), ground: null, act: "spin", at: time * 2.6 })],
    [3.4, strike(742, 112, 1)],
    [1.5, leap([742, 112], [596, GROUND.terrace], 46, -3)],
    [2.2, stand(596, GROUND.terrace, 1)],
  ],
  wu: [
    [6, stand(775, GROUND.porch, 1)],
    [2.4, (_, time) => ({ x: 775, y: GROUND.porch, act: "twirl", at: time * 1.2 })],
    [3, stand(775, GROUND.porch, -1)],
  ],
};

const AIRJITZU_BEAT = 2;
const DRAW_ORDER: Hero[] = ["nya", "lloyd", "wu", "cole", "zane", "kai", "jay"];

interface Box {
  x: number;
  foot: number;
  width: number;
  tall: number;
}

const BRICKS = ["#c4281c", "#0d69ac", "#f5cd2f", "#287f46", "#f2f3f2", "#6b327b", "#a0a5a9"];

interface Moment {
  pose: Pose;
  beat: number;
  t: number;
}

function momentOf(hero: Hero, time: number): Moment {
  const beats = ROUTINES[hero];
  let left = time % beats.reduce((sum, [seconds]) => sum + seconds, 0);
  for (const [beat, [seconds, act]] of beats.entries()) {
    if (left < seconds) return { pose: act(left / seconds, time), beat, t: left / seconds };
    left -= seconds;
  }
  return { pose: beats[0][1](0, time), beat: 0, t: 0 };
}

const dot = (ctx: Brush, x: number, y: number, size: number, color: string) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, TAU);
  ctx.fill();
};

function sparks(ctx: Brush, x: number, y: number, t: number, colors: string[]): void {
  if (t <= 0 || t >= 1) return;
  ctx.globalAlpha = 1 - t;
  for (let i = 0; i < 9; i += 1) {
    const angle = (i / 9) * TAU + 0.4;
    const reach = 4 + t * (12 + (i % 3) * 6);
    dot(ctx, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach + t * t * 8, 1.7 * (1 - t) + 0.4, colors[i % colors.length]);
  }
  ctx.globalAlpha = 1;
}

function brick(ctx: Brush, x: number, y: number, size: number, turn: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.fillStyle = color;
  ctx.strokeStyle = "rgb(20 16 34 / 0.55)";
  ctx.lineWidth = 0.8;
  for (const stud of [-0.5, 0.18]) {
    ctx.fillRect(size * stud, -size * 0.72, size * 0.34, size * 0.3);
    ctx.strokeRect(size * stud, -size * 0.72, size * 0.34, size * 0.3);
  }
  ctx.fillRect(-size * 0.7, -size * 0.45, size * 1.4, size * 0.9);
  ctx.strokeRect(-size * 0.7, -size * 0.45, size * 1.4, size * 0.9);
  ctx.fillStyle = "rgb(255 255 255 / 0.35)";
  ctx.fillRect(-size * 0.7, -size * 0.45, size * 1.4, size * 0.2);
  ctx.restore();
}

function targetPost(ctx: Brush, x: number, y: number): void {
  ctx.fillStyle = "#6f4524";
  ctx.fillRect(x - 1.8, y - 20, 3.6, 20);
  dot(ctx, x, y - 25, 10.6, "#3b2413");
  dot(ctx, x, y - 25, 8.2, "#f5ead2");
  dot(ctx, x, y - 25, 5.4, "#d9392b");
  dot(ctx, x, y - 25, 2.4, "#ffd23f");
}

function petals(ctx: Brush, time: number): void {
  for (let i = 0; i < 26; i += 1) {
    const pace = 0.035 + (i % 5) * 0.008;
    const t = (time * pace + i * 0.137) % 1;
    const from = i % 3 === 0 ? [600, 350] : i % 3 === 1 ? [470, 460] : [985, 345];
    const x = from[0] + ((i * 37) % 70) - 35 + t * 130 + Math.sin(time * 1.4 + i) * 9;
    const y = from[1] + ((i * 23) % 40) - 20 + t * 190;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 1.6 + i);
    ctx.globalAlpha = Math.min(1, arc(t) * 2);
    ctx.fillStyle = i % 2 ? "#ffb7d9" : "#ff8fc4";
    ctx.beginPath();
    ctx.ellipse(0, 0, 2.7, 1.5 * Math.abs(Math.cos(time * 2 + i)) + 0.4, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function monasteryScene(): HTMLCanvasElement {
  const patch = document.createElement("canvas").getContext("2d");

  const storm = (ctx: Brush, look: { effect: Effect; colors: string[] }, box: Box, time: number, scale: number, seed: number): boolean => {
    if (!patch) return true;
    patch.clearRect(0, 0, patch.canvas.width, patch.canvas.height);
    const size = { width: Math.ceil(box.width * scale), height: Math.ceil(box.tall * scale) };
    if (patch.canvas.width < size.width || patch.canvas.height < size.height) {
      patch.canvas.width = Math.max(patch.canvas.width, size.width);
      patch.canvas.height = Math.max(patch.canvas.height, size.height);
    }
    const settled = paint(patch, { ...look, ...size, time, seed });
    ctx.drawImage(patch.canvas, 0, 0, size.width, size.height, box.x - box.width / 2, box.foot - box.tall * 0.955, box.width, box.tall);
    return settled;
  };

  const creation = (ctx: Brush, time: number, scale: number): boolean => {
    const at = { x: 1006, foot: 356, width: 330, tall: 340 };
    const bricks = Array.from({ length: 26 }, (_, i) => {
      const rise = (i * 0.618 + time * (0.05 + (i % 4) * 0.012)) % 1;
      const turn = time * (3 - rise) + i * 2.4;
      const reach = 22 + rise * 100 + (i % 3) * 9;
      return {
        x: at.x + Math.cos(turn) * reach,
        y: at.foot - 10 - rise * at.tall * 0.74 + Math.sin(turn) * reach * 0.24,
        front: Math.sin(turn) > 0,
        size: 5 + (i % 3) * 1.8,
        turn: time * 2 + i,
        color: BRICKS[i % BRICKS.length],
        fade: Math.min(1, arc(rise) * 3),
      };
    });
    const drawBricks = (front: boolean) => {
      for (const b of bricks.filter((one) => one.front === front)) {
        ctx.globalAlpha = b.fade;
        brick(ctx, b.x, b.y, b.size * (front ? 1.15 : 0.8), b.turn, b.color);
      }
      ctx.globalAlpha = 1;
    };
    drawBricks(false);
    const settled = storm(ctx, { effect: "creation", colors: CREATION }, at, time, scale, 4);
    drawBricks(true);
    return settled;
  };

  const extras = (ctx: Brush, time: number) => {
    const clash = momentOf("kai", time).beat === 0 && momentOf("jay", time).beat === 0 ? (time * SLASH_SPEED) % 0.5 : 0;
    sparks(ctx, 777, 436, (clash - 0.2) / 0.28, ["#fff3b0", "#ffd23f", "#ffffff"]);
    const flight = ((time / STAR_SECONDS) % 1 - 0.16) / 0.2;
    if (flight > 0 && flight < 1) throwingStar(ctx, mix(ZANE.x + 20, ZANE.target - 3, flight), 443 - arc(flight) * 7, 5, time * 26);
    else if (flight >= 1 && flight < 3) throwingStar(ctx, ZANE.target - 2, 448, 5, 0.7);
    sparks(ctx, ZANE.target - 3, 448, (flight - 1) / 1.3, ["#dff3ff", "#8fd0ff"]);
    const blow = ((time * SMASH_SPEED) % 1 - 0.68) / 0.3;
    sparks(ctx, 888, 405, blow, ["#ff9a3d", "#c9b08c", "#8d7a62"]);
  };

  return liveCanvas("hero-stage", (ctx, time) => {
    const scale = ctx.canvas.width / STAGE.width;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(scale, 0, 0, scale, -STAGE.left * scale, 0);
    let settled = creation(ctx, time, scale);
    targetPost(ctx, ZANE.target, GROUND.lawn);
    for (let i = 0; i < 3; i += 1) brick(ctx, 886 + i * 8 - 6, GROUND.terrace - 3 - (i % 2) * 5, 6, 0, ["#8d7a62", "#a08c70", "#77664f"][i]);
    for (const hero of DRAW_ORDER) {
      const { pose, beat, t } = momentOf(hero, time);
      settled = drawNinja(ctx, hero, pose) && settled;
      if (hero === "lloyd" && beat === AIRJITZU_BEAT) {
        ctx.globalAlpha = Math.min(1, arc(t) * 5) * 0.92;
        storm(ctx, { effect: "tornado", colors: TEAM.lloyd }, { x: pose.x, foot: pose.y + 14, width: 130, tall: 128 }, time * 1.5, scale, 2);
        ctx.globalAlpha = 1;
      }
    }
    extras(ctx, time);
    petals(ctx, time);
    return settled;
  }, SCENE_FRAME_MS);
}
