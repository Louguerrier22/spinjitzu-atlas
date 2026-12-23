import { loadAudio } from "./audio";
import { loadCry } from "./battleCry";

export interface EntranceTiming {
  charge: number;
  gathered: number;
  burst: number;
}

export interface EntranceSound {
  rush: (timing: EntranceTiming) => void;
  stop: () => void;
}

const LOUDNESS = 0.8;
const WIND_LEVEL = 0.32;
const RUSH_WIND_LEVEL = 0.9;
const FADE_SECONDS = 0.45;
const CLIPS = ["wind", "whoosh", "boom", "thunder", "sparkle", "shout"] as const;

const ENTRANCE_KEY = "spinjitzu_entrance_sound";
const silent: EntranceSound = { rush: () => {}, stop: () => {} };

type Clips = Record<(typeof CLIPS)[number], AudioBuffer>;

let context: AudioContext | null = null;
let clips: Clips | null = null;
let loading: Promise<void> | null = null;

export function preloadEntranceSound(): Promise<void> {
  if (typeof OfflineAudioContext === "undefined") return Promise.resolve();
  loading ??= Promise.all(
    CLIPS.map(async (name) => {
      const file = await fetch(`/assets/sounds/${name}.mp3`);
      return [name, await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await file.arrayBuffer())] as const;
    }),
  )
    .then((loaded) => {
      clips = Object.fromEntries(loaded) as Clips;
    })
    .catch(() => {
      loading = null;
    });
  return loading;
}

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

function gainInto(ctx: AudioContext, output: AudioNode, level: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.value = level;
  gain.connect(output);
  return gain;
}

function play(ctx: AudioContext, output: AudioNode, clip: AudioBuffer, at: number, level: number, rate = 1): void {
  const source = ctx.createBufferSource();
  source.buffer = clip;
  source.playbackRate.value = rate;
  source.connect(gainInto(ctx, output, level));
  source.start(at);
}

export function startEntranceSound(): EntranceSound {
  const { volume, muted } = loadAudio();
  if (muted || volume === 0 || !entranceSoundOn()) return silent;
  void preloadEntranceSound();
  const ctx = audioContext();
  if (!ctx || !clips) return silent;
  const sounds = clips;
  const limiter = ctx.createDynamicsCompressor();
  limiter.connect(ctx.destination);
  const master = gainInto(ctx, limiter, (volume / 100) * LOUDNESS);
  const wind = ctx.createBufferSource();
  wind.buffer = sounds.wind;
  wind.loop = true;
  const windLevel = gainInto(ctx, master, 0);
  wind.connect(windLevel);
  windLevel.gain.linearRampToValueAtTime(WIND_LEVEL, ctx.currentTime + 0.8);
  wind.start();
  let cry = sounds.shout;
  void loadCry(ctx).then((own) => {
    if (own) cry = own;
  });
  let stopped = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0, now + FADE_SECONDS);
    wind.stop(now + FADE_SECONDS);
    window.setTimeout(() => limiter.disconnect(), FADE_SECONDS * 1000 + 100);
  };

  const rush = ({ charge, gathered, burst }: EntranceTiming) => {
    const now = ctx.currentTime;
    const hit = now + gathered / 1000;
    const blast = now + burst / 1000;
    windLevel.gain.cancelScheduledValues(now);
    windLevel.gain.setValueAtTime(windLevel.gain.value, now);
    windLevel.gain.linearRampToValueAtTime(RUSH_WIND_LEVEL, blast);
    windLevel.gain.linearRampToValueAtTime(0, blast + 0.6);
    wind.playbackRate.linearRampToValueAtTime(1.7, blast);
    play(ctx, master, sounds.whoosh, now, 0.5);
    play(ctx, master, sounds.whoosh, now + charge / 1000 + 0.12, 0.9, 0.8);
    play(ctx, master, sounds.boom, hit, 0.8, 1.15);
    play(ctx, master, cry, hit, 1);
    play(ctx, master, sounds.thunder, blast, 0.75);
    play(ctx, master, sounds.boom, blast, 0.9, 0.85);
    play(ctx, master, sounds.sparkle, blast + 0.08, 0.6);
    window.setTimeout(stop, burst + 1800);
  };
  return { rush, stop };
}
