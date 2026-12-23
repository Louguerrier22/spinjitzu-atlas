import type { VideoSource } from "../types";

const YT_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const API_URL = "https://www.youtube.com/iframe_api";
const API_TIMEOUT_MS = 12000;
export const PERMANENT_ERRORS = [2, 100, 101, 150];
export const UNSTARTED = -1;
export const CUED = 5;

export interface YoutubePlayer {
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  mute(): void;
  unMute(): void;
  setVolume(volume: number): void;
  destroy(): void;
}

interface YoutubeEvents {
  onReady: () => void;
  onStateChange: (event: { data: number }) => void;
  onError: (event: { data: number }) => void;
}

export interface YoutubeApi {
  Player: new (
    element: HTMLElement,
    options: { host: string; videoId: string; playerVars: Record<string, string | number>; events: YoutubeEvents },
  ) => YoutubePlayer;
  PlayerState: { ENDED: number; PLAYING: number; PAUSED: number };
}

declare global {
  interface Window {
    YT?: YoutubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface Segment {
  start: number;
  end: number;
  duration: number;
}

export function segmentOf(startSec: number, endSec: number | null, fallbackDurationSec: number): Segment {
  const start = Math.max(0, Math.floor(startSec));
  const end = endSec && endSec > start ? Math.floor(endSec) : start + Math.max(1, fallbackDurationSec);
  return { start, end, duration: Math.max(1, end - start) };
}

export function playableSources(sources: VideoSource[]): VideoSource[] {
  return sources.filter((s) => s.is_official && s.status === "available" && YT_ID_PATTERN.test(s.youtube_id));
}

let apiReady: Promise<YoutubeApi> | null = null;

export function loadYoutubeApi(): Promise<YoutubeApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiReady ??= new Promise<YoutubeApi>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      apiReady = null;
      script.remove();
      reject(new Error("YouTube could not be reached."));
    };
    const timer = window.setTimeout(fail, API_TIMEOUT_MS);
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timer);
      resolve(window.YT!);
    };
    script.src = API_URL;
    script.async = true;
    script.onerror = fail;
    document.head.append(script);
  });
  return apiReady;
}

export function mountYoutube(
  yt: YoutubeApi,
  mount: HTMLElement,
  source: VideoSource,
  startAt: number,
  events: YoutubeEvents,
): YoutubePlayer {
  return new yt.Player(mount, {
    host: "https://www.youtube-nocookie.com",
    videoId: source.youtube_id,
    playerVars: {
      controls: 0,
      disablekb: 1,
      fs: 0,
      rel: 0,
      iv_load_policy: 3,
      playsinline: 1,
      autoplay: 1,
      start: startAt,
      ...(source.end_sec && source.end_sec > source.start_sec ? { end: source.end_sec } : {}),
    },
    events,
  });
}
