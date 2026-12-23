const VERTEX = `
attribute vec2 corner;
varying vec2 uv;
void main() {
  uv = corner * 0.5 + 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const COMMON = `
precision highp float;
varying vec2 uv;
uniform float time;
uniform float aspect;
uniform float progress;
uniform float seed;
uniform int count;
uniform vec3 palette[8];
const float TAU = 6.2831853;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float ringNoise(vec2 p, float around) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float left = mod(cell.x, around);
  float right = mod(cell.x + 1.0, around);
  return mix(
    mix(hash(vec2(left, cell.y)), hash(vec2(right, cell.y)), f.x),
    mix(hash(vec2(left, cell.y + 1.0)), hash(vec2(right, cell.y + 1.0)), f.x),
    f.y
  );
}

float wind(vec2 p, float around) {
  return ringNoise(p, around) * 0.52
    + ringNoise(p * 2.0 + 7.1, around * 2.0) * 0.3
    + ringNoise(p * 4.0 + 3.7, around * 4.0) * 0.18;
}

vec3 colorAt(float turn) {
  float at = fract(turn) * float(count);
  vec3 from = palette[0];
  vec3 to = palette[0];
  for (int i = 0; i < 8; i++) {
    if (i >= count) break;
    if (float(i) <= at) {
      from = palette[i];
      to = palette[0];
    }
    if (float(i) == floor(at) + 1.0) to = palette[i];
  }
  vec3 color = mix(from, to, smoothstep(0.55, 1.0, fract(at)));
  return color * color * 1.25;
}

vec4 lit(vec3 glow) {
  vec3 color = 1.0 - exp(-glow);
  float cover = max(color.r, max(color.g, color.b));
  return vec4(color, cover);
}`;

const TORNADO = `${COMMON}
float mass = 0.0;

float axis(float height) {
  float bend = sin(time * 1.5 + seed + height * 3.4) * 0.07 + sin(time * 2.3 + seed * 2.0 + height * 7.0) * 0.02;
  return 0.5 + bend * (0.25 + height) * (1.0 - height * 0.45);
}

float radiusAt(float height) {
  float h = clamp(height, 0.0, 1.0);
  return 0.026 + 0.17 * h + 0.24 * h * h;
}

vec3 shell(float height, float size, float side, float layer) {
  vec2 gap = vec2(height * 7.0 - time * 2.2 + layer * 3.0, time * 0.9 + layer);
  float torn = mix(wind(gap, 64.0), wind(gap + vec2(0.0, 9.0), 64.0), smoothstep(-0.7, 0.7, (uv.x - axis(height)) / radiusAt(height)));
  float radius = radiusAt(height) * size * (0.84 + 0.34 * torn);
  float across = (uv.x - axis(height)) / radius;
  if (abs(across) >= 1.0) return vec3(0.0);
  float depth = sqrt(1.0 - across * across) * side;
  float h = height + depth * radius * aspect * 0.3;
  if (h <= 0.0 || h >= 1.0) return vec3(0.0);
  float around = atan(depth, across) / TAU;
  float spin = around + time * (1.5 - 0.7 * h) * (1.0 + layer * 0.25) + seed;
  float helix = h * (5.0 + layer * 1.5) - spin;
  float gust = wind(vec2(spin * 6.0, helix * 3.0 + h * 3.0 - time * 0.8), 6.0);
  float fine = wind(vec2(spin * 10.0 + 3.0, helix * 9.0 + h * 14.0 - time * 1.6), 10.0);
  float ribbon = 0.5 + 0.5 * cos(helix * TAU);
  float streak = pow(smoothstep(0.3, 1.0, ribbon * 0.5 + gust * 0.75), 2.6);
  float strand = pow(smoothstep(0.46, 0.86, fine), 2.0);
  float soft = 1.0 - pow(abs(across), 6.0);
  float rim = (0.6 + 0.7 * pow(abs(across), 3.0)) * soft;
  float ends = smoothstep(0.0, 0.05, h) * (1.0 - smoothstep(0.5, 0.98, h + (gust - 0.4) * 0.5));
  float front = side > 0.0 ? 1.0 : 0.4;
  vec3 color = colorAt(helix / float(count) + layer * 0.13);
  float heat = smoothstep(0.55, 1.0, streak) * (0.75 - 0.35 * h);
  vec3 body = color * (0.05 + strand * 0.55 + streak * 1.25);
  mass += (0.1 + strand * 0.4 + streak * 0.7) * soft * ends * front;
  float ember = smoothstep(0.02, 0.5, max(color.r, max(color.g, color.b)));
  return (body + vec3(1.0, 0.93, 0.78) * heat * ember) * 1.45 * rim * ends * front;
}

vec3 debris(float height) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 22; i++) {
    float id = float(i) + 1.0;
    float a = hash(vec2(id, 1.3 + seed));
    float b = hash(vec2(id, 7.9 + seed));
    float rise = fract(a + time * (0.16 + b * 0.2));
    float turn = a * TAU + time * (4.0 + b * 4.0);
    float reach = radiusAt(rise) * (1.08 + b * 0.5) + 0.02;
    vec2 spot = vec2(axis(rise) + cos(turn) * reach, rise + sin(turn) * reach * aspect * 0.24);
    vec2 away = (vec2(uv.x, height) - spot) * vec2(aspect, 1.0);
    float size = 0.0016 + b * 0.0026;
    sum += colorAt(b) * size * size / (dot(away, away) + size * size * 0.12) * sin(rise * 3.1416) * 0.55;
  }
  return sum;
}

void main() {
  float height = (uv.y - 0.04) / 0.86;
  vec3 glow = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    float layer = float(i);
    float size = 1.0 - layer * 0.2;
    glow += shell(height, size, -1.0, layer) * 0.6;
    glow += shell(height, size, 1.0, layer) * (1.0 - layer * 0.14);
  }
  float off = (uv.x - axis(height)) / (radiusAt(height) * 1.9 + 0.03);
  float inside = smoothstep(-0.04, 0.1, height) * (1.0 - smoothstep(0.5, 1.0, height));
  glow += colorAt(0.1) * exp(-off * off * 3.2) * 0.2 * inside;
  vec2 foot = (uv - vec2(axis(0.0), 0.045)) * vec2(aspect, 3.4);
  float dust = wind(vec2(atan(foot.y, foot.x) / TAU * 8.0 + time * 1.5, length(foot) * 16.0 - time * 3.0), 8.0);
  glow += colorAt(0.3) * exp(-length(foot) * 9.0) * dust * 1.5;
  glow += debris(height);
  vec2 edge = smoothstep(vec2(0.0), vec2(0.04), uv) * smoothstep(vec2(0.0), vec2(0.04), 1.0 - uv);
  vec4 light = lit(glow * edge.x * edge.y);
  gl_FragColor = vec4(light.rgb, max(light.a, (1.0 - exp(-mass * 2.6)) * 0.92 * edge.x * edge.y));
}`;

const CREATION = `${COMMON}
float bolt(vec2 p, float id) {
  float beat = time * 2.7 + id * 0.41;
  float turn = floor(beat);
  float life = fract(beat);
  if (life > 0.42) return 0.0;
  float pick = hash(vec2(turn, id + seed));
  float side = pick > 0.5 ? 1.0 : -1.0;
  float from = 0.25 + hash(vec2(turn + 3.0, id)) * 0.55;
  vec2 a = vec2(side * (0.05 + 0.26 * from), from);
  vec2 b = a + vec2(side * (0.16 + 0.16 * pick), (hash(vec2(id, turn + 9.0)) - 0.35) * 0.55);
  vec2 line = b - a;
  float t = clamp(dot(p - a, line) / dot(line, line), 0.0, 1.0);
  vec2 across = normalize(vec2(-line.y, line.x));
  float jag = (ringNoise(vec2(t * 7.0 + turn, id), 64.0) - 0.5) * 0.11 + (ringNoise(vec2(t * 21.0, turn), 64.0) - 0.5) * 0.035;
  float away = length(p - (a + line * t + across * jag * sin(t * 3.1416 + 0.25)));
  float blink = step(0.35, hash(vec2(floor(life * 26.0), id + turn)));
  return (0.0022 / (away + 0.0016) + 0.012 / (away + 0.05)) * blink * (1.0 - t * 0.5);
}

void main() {
  float height = (uv.y - 0.045) / 0.8;
  float sway = sin(time * 1.3 + height * 2.4) * 0.012 * height;
  float x = uv.x - 0.5 - sway;
  float h = clamp(height, 0.0, 1.15);
  float wide = 0.035 + 0.27 * pow(h, 0.86);
  float torn = ringNoise(vec2(height * 30.0 - time * 1.2, time * 4.0 + step(0.0, x) * 17.0), 256.0);
  float across = abs(x) / (wide * (0.86 + torn * 0.26));
  float lid = 1.0 - smoothstep(0.8, 1.06, height + across * across * 0.1);
  float inside = (1.0 - smoothstep(0.62, 1.08, across)) * smoothstep(-0.03, 0.03, height) * lid;
  float streak = ringNoise(vec2(height * 44.0 + x * 3.0, time * 7.0 + x * 5.0), 256.0);
  float strands = ringNoise(vec2(height * 17.0 - x * 6.0, time * 5.0 - x * 7.0), 256.0);
  vec3 white = vec3(1.0, 0.97, 0.86);
  vec3 gold = vec3(1.0, 0.68, 0.2);
  vec3 ember = vec3(1.0, 0.38, 0.1);
  vec3 tint = colorAt(height * 1.4 - time * 0.7 + x);
  vec3 rim = mix(mix(gold, ember, smoothstep(0.75, 1.1, across)), tint, 0.24);
  float heat = 1.0 - smoothstep(0.05, 0.9, across + (0.5 - strands) * 0.3);
  float bands = smoothstep(0.25, 0.8, strands) * 0.6 + smoothstep(0.35, 0.85, streak) * 0.4;
  vec3 hot = mix(vec3(1.0, 0.8, 0.42) * 2.3, white * 3.6, bands);
  vec3 glow = mix(rim * (0.7 + bands * 1.5), hot, heat * 0.92) * inside;

  float outside = max(across - 0.85, 0.0) * wide;
  glow += gold * exp(-outside * 13.0) * 0.5 * smoothstep(-0.1, 0.12, height) * (1.0 - smoothstep(0.85, 1.2, height));
  for (int i = 0; i < 5; i++) {
    float at = fract(float(i) * 0.2 + time * 0.16);
    float reach = (0.05 + 0.3 * pow(at, 0.86)) * 1.12;
    vec2 ring = vec2(x / reach, (height - at) / (reach * 0.3));
    float band = exp(-pow((length(ring) - 1.0) * 13.0, 2.0));
    float sweep = 0.45 + 0.55 * sin(atan(ring.y, ring.x) * 2.0 + time * 9.0 + float(i) * 2.0);
    glow += mix(gold, white, 0.5) * band * sweep * 1.25 * sin(at * 3.1416);
  }

  vec2 p = vec2(x, height);
  for (int i = 0; i < 3; i++) glow += vec3(0.72, 0.9, 1.0) * bolt(p, float(i) + 1.0);

  for (int i = 0; i < 36; i++) {
    float id = float(i) + 1.0;
    float a = hash(vec2(id, 3.1 + seed));
    float b = hash(vec2(id, 8.7 + seed));
    float t = fract(a + time * (0.35 + b * 0.5));
    vec2 spot = vec2((a - 0.5) * 2.0 * (0.05 + t * 0.4), b * 0.16 + t * (0.25 + b * 0.3) - t * t * 0.3);
    vec2 away = (p - spot) * vec2(aspect, 0.8);
    float size = 0.0024 + b * 0.0032;
    glow += white * size * size / (dot(away, away) + size * size * 0.15) * (1.0 - t) * 1.1;
  }

  vec2 cloud = (uv - vec2(0.5, 0.1)) * vec2(aspect, 1.0);
  float spread = length(cloud * vec2(1.0, 2.6));
  float puff = wind(vec2(atan(cloud.y, cloud.x) / TAU * 8.0 + time * 0.35, spread * 7.0 - time * 1.3), 8.0);
  float dust = smoothstep(0.55, 0.05, spread + (0.5 - puff) * 0.35) * smoothstep(0.25, 0.7, puff + 0.15);
  vec2 edge = smoothstep(vec2(0.0), vec2(0.05), uv) * smoothstep(vec2(0.0), vec2(0.05), 1.0 - uv);
  vec4 light = lit(glow);
  light.a = max(light.a, inside * 0.94);
  float haze = dust * 0.62 * (1.0 - light.a);
  gl_FragColor = vec4(light.rgb + vec3(0.93, 0.8, 0.58) * haze, light.a + haze) * edge.x * edge.y;
}`;

const BURST = `${COMMON}
void main() {
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 2.0;
  float reach = length(vec2(aspect, 1.0));
  float r = length(p) / reach;
  float out1 = 1.0 - pow(1.0 - progress, 3.0);
  float left = 1.0 - progress;
  float swirl = atan(p.y, p.x) / TAU + (1.0 - r) * 0.42 * (0.4 + progress);
  float front = out1 * 1.45;
  float behind = front - r;

  float ray = wind(vec2(swirl * 40.0, r * 2.4 - progress * 5.0), 40.0);
  float fine = wind(vec2(swirl * 96.0, r * 3.0 - progress * 9.0 + 4.0), 96.0);
  float streak = pow(smoothstep(0.42, 0.86, ray), 2.0) + pow(smoothstep(0.52, 0.9, fine), 3.0) * 0.8;
  float trail = smoothstep(0.0, 0.06, behind) * exp(-max(behind, 0.0) * (1.3 + progress * 2.4));
  float fire = wind(vec2(swirl * 12.0, r * 5.0 - progress * 7.0), 12.0);

  vec3 color = colorAt(swirl * 2.0 + fire * 0.18);
  vec3 glow = color * streak * trail * 3.2 * left;
  glow += mix(color, vec3(1.0, 0.86, 0.5), 0.5) * smoothstep(0.35, 0.9, fire) * trail * 1.5 * left * left;

  float ring = exp(-pow((r - front * 0.92) * (22.0 - progress * 9.0), 2.0));
  glow += mix(vec3(1.0, 0.95, 0.8), color, 0.45) * ring * 2.2 * left;
  float second = exp(-pow((r - out1 * 0.95) * 34.0, 2.0));
  glow += color * second * fine * 2.4 * left;

  float heart = exp(-r * (2.2 + progress * 9.0));
  glow += vec3(1.0, 0.82, 0.42) * heart * 3.4 * pow(left, 2.6);

  for (int i = 0; i < 40; i++) {
    float id = float(i) + 1.0;
    float a = hash(vec2(id, 2.1 + seed));
    float b = hash(vec2(id, 5.7 + seed));
    float far = out1 * (0.35 + b * 1.1) * reach;
    float turn = a * TAU + progress * 1.1;
    vec2 away = p - vec2(cos(turn), sin(turn)) * far;
    float size = (0.006 + b * 0.012) * (0.5 + progress * 2.2);
    glow += colorAt(a * 3.0) * size * size / (dot(away, away) + size * size * 0.2) * left * 0.9;
  }
  gl_FragColor = lit(glow);
}`;

export type Effect = "tornado" | "creation" | "burst";

export interface Shot {
  effect: Effect;
  colors: string[];
  width: number;
  height: number;
  time?: number;
  progress?: number;
  seed?: number;
}

const UNIFORMS = ["time", "aspect", "progress", "seed", "count", "palette"] as const;

interface Program {
  handle: WebGLProgram;
  spots: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null> | null;
  broken: boolean;
}

interface Renderer {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  parallel: { COMPLETION_STATUS_KHR: number } | null;
  programs: Record<Effect, Program>;
}

let renderer: Renderer | null | undefined;

function build(gl: WebGLRenderingContext, fragment: string): Program {
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "corner");
  gl.linkProgram(program);
  return { handle: program, spots: null, broken: false };
}

function isReady({ gl, parallel }: Renderer, program: Program): boolean {
  if (program.spots) return true;
  if (program.broken) return false;
  if (parallel && !gl.getProgramParameter(program.handle, parallel.COMPLETION_STATUS_KHR)) return false;
  if (!gl.getProgramParameter(program.handle, gl.LINK_STATUS)) {
    if (gl.isContextLost()) return false;
    console.error(gl.getProgramInfoLog(program.handle));
    program.broken = true;
    return false;
  }
  program.spots = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program.handle, name)])) as Program["spots"];
  return true;
}

function createRenderer(): Renderer | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  canvas.addEventListener("webglcontextlost", () => {
    renderer = undefined;
  });
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  return { canvas, gl, parallel, programs: { tornado: build(gl, TORNADO), creation: build(gl, CREATION), burst: build(gl, BURST) } };
}

export function rgb(color: string): [number, number, number] {
  const value = Number.parseInt(color.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

export function paint(target: CanvasRenderingContext2D, shot: Shot): boolean {
  if (renderer === undefined) renderer = createRenderer();
  if (!renderer) return true;
  const { canvas, gl, programs } = renderer;
  const { effect, colors, width, height, time = 0, progress = 0, seed = 0 } = shot;
  if (canvas.width < width || canvas.height < height) {
    canvas.width = Math.max(canvas.width, width);
    canvas.height = Math.max(canvas.height, height);
  }
  const program = programs[effect];
  if (!isReady(renderer, program)) return program.broken;
  const at = (name: (typeof UNIFORMS)[number]) => program.spots![name];
  gl.viewport(0, 0, width, height);
  gl.useProgram(program.handle);
  gl.uniform1f(at("time"), time);
  gl.uniform1f(at("aspect"), width / height);
  gl.uniform1f(at("progress"), progress);
  gl.uniform1f(at("seed"), seed);
  gl.uniform1i(at("count"), colors.length);
  gl.uniform3fv(at("palette"), new Float32Array(colors.flatMap(rgb)));
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  target.clearRect(0, 0, width, height);
  target.drawImage(canvas, 0, canvas.height - height, width, height, 0, 0, width, height);
  return true;
}
