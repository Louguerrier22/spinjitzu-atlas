import { loadAudio } from "./audio";
import { loadCry } from "./battleCry";

export interface EntranceTiming {
  gathered: number;
  burst: number;
}

export interface EntranceSound {
  rush: (timing: EntranceTiming) => void;
  stop: () => void;
}

const LOUDNESS = 0.55;
const WIND_LEVEL = 0.16;
const CRY_LEAD_IN = 0.06;
const FADE_SECONDS = 0.45;

const ENTRANCE_KEY = "spinjitzu_entrance_sound";
const silent: EntranceSound = { rush: () => {}, stop: () => {} };

let context: AudioContext | null = null;
let noise: AudioBuffer | null = null;

export function entranceSoundOn(): boolean {
  return localStorage.getItem(ENTRANCE_KEY) !== "off";
}

export function setEntranceSound(on: boolean): void {
  localStorage.setItem(ENTRANCE_KEY, on ? "on" : "off");
}

export function audioContext(): AudioContext | null {
  if (typeof AudioContext === "undefined") return null;
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
}

function noiseOf(ctx: AudioContext): AudioBuffer {
  if (noise) return noise;
  noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  let last = 0;
  for (let i = 0; i < samples.length; i += 1) {
    last = last * 0.86 + (Math.random() * 2 - 1) * 0.14;
    samples[i] = last * 3.2;
  }
  return noise;
}

function gainInto(ctx: AudioContext, output: AudioNode, level: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.value = level;
  gain.connect(output);
  return gain;
}

function startWind(ctx: AudioContext, output: AudioNode) {
  const source = ctx.createBufferSource();
  source.buffer = noiseOf(ctx);
  source.loop = true;
  const tone = ctx.createBiquadFilter();
  tone.type = "bandpass";
  tone.frequency.value = 340;
  tone.Q.value = 1.1;
  const spin = ctx.createOscillator();
  spin.frequency.value = 1.3;
  const swing = ctx.createGain();
  swing.gain.value = 130;
  spin.connect(swing).connect(tone.frequency);
  const level = gainInto(ctx, output, 0);
  source.connect(tone).connect(level);
  level.gain.linearRampToValueAtTime(WIND_LEVEL, ctx.currentTime + 0.8);
  source.start();
  spin.start();
  return { source, spin, tone, level };
}

function boom(ctx: AudioContext, output: AudioNode, at: number): void {
  const drop = ctx.createOscillator();
  drop.frequency.setValueAtTime(130, at);
  drop.frequency.exponentialRampToValueAtTime(30, at + 0.9);
  const body = gainInto(ctx, output, 0);
  body.gain.setValueAtTime(0.0001, at);
  body.gain.exponentialRampToValueAtTime(0.95, at + 0.015);
  body.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
  drop.connect(body);
  drop.start(at);
  drop.stop(at + 1.5);

  const blast = ctx.createBufferSource();
  blast.buffer = noiseOf(ctx);
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.setValueAtTime(5200, at);
  tone.frequency.exponentialRampToValueAtTime(180, at + 1.2);
  const air = gainInto(ctx, output, 0);
  air.gain.setValueAtTime(0.0001, at);
  air.gain.exponentialRampToValueAtTime(0.8, at + 0.02);
  air.gain.exponentialRampToValueAtTime(0.0001, at + 1.5);
  blast.connect(tone).connect(air);
  blast.start(at);
  blast.stop(at + 1.6);
}

function shout(ctx: AudioContext, output: AudioNode, cry: AudioBuffer, at: number): void {
  const voice = ctx.createBufferSource();
  voice.buffer = cry;
  const level = gainInto(ctx, output, 0);
  const end = at + cry.duration;
  level.gain.setValueAtTime(0, at);
  level.gain.linearRampToValueAtTime(1.1, at + CRY_LEAD_IN);
  level.gain.setValueAtTime(1.1, Math.max(at + CRY_LEAD_IN, end - 0.18));
  level.gain.linearRampToValueAtTime(0, end);
  voice.connect(level);
  voice.start(at);
}

export function startEntranceSound(): EntranceSound {
  const { volume, muted } = loadAudio();
  if (muted || volume === 0 || !entranceSoundOn()) return silent;
  const ctx = audioContext();
  if (!ctx) return silent;
  const limiter = ctx.createDynamicsCompressor();
  limiter.connect(ctx.destination);
  const master = gainInto(ctx, limiter, (volume / 100) * LOUDNESS);
  const wind = startWind(ctx, master);
  let cry: AudioBuffer | null = null;
  void loadCry(ctx).then((loaded) => {
    cry = loaded;
  });
  let stopped = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0, now + FADE_SECONDS);
    wind.source.stop(now + FADE_SECONDS);
    wind.spin.stop(now + FADE_SECONDS);
    window.setTimeout(() => limiter.disconnect(), FADE_SECONDS * 1000 + 100);
  };

  const rush = ({ gathered, burst }: EntranceTiming) => {
    const now = ctx.currentTime;
    const blast = now + burst / 1000;
    wind.level.gain.cancelScheduledValues(now);
    wind.level.gain.setValueAtTime(wind.level.gain.value, now);
    wind.level.gain.linearRampToValueAtTime(0.75, blast - 0.05);
    wind.level.gain.linearRampToValueAtTime(0, blast + 0.5);
    wind.tone.frequency.exponentialRampToValueAtTime(1500, blast);
    wind.spin.frequency.linearRampToValueAtTime(9, blast);
    boom(ctx, master, blast);
    if (cry) shout(ctx, master, cry, now + gathered / 1000);
    window.setTimeout(stop, burst + 1700);
  };
  return { rush, stop };
}
