import { api, resolveLocalMediaSrc, setWindowFullscreen } from "./api";
import { getCharacterPortrait } from "./assets";
import type { EpisodeDetail, Preferences } from "./types";

const YT_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const VOLUME_STORAGE_KEY = "spinjitzu_player_volume";
const MUTED_STORAGE_KEY = "spinjitzu_player_muted";

export interface SavedAudioSettings {
  volume: number;
  muted: boolean;
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 80;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function loadSavedAudioSettings(): SavedAudioSettings {
  try {
    if (typeof localStorage === "undefined") return { volume: 80, muted: false };
    const rawVol = localStorage.getItem(VOLUME_STORAGE_KEY);
    const rawMuted = localStorage.getItem(MUTED_STORAGE_KEY);
    const volume = rawVol !== null ? clampVolume(Number(rawVol)) : 80;
    const muted = rawMuted === "true";
    return { volume, muted };
  } catch {
    return { volume: 80, muted: false };
  }
}

export function saveAudioSettings(volume: number, muted: boolean): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(VOLUME_STORAGE_KEY, String(clampVolume(volume)));
    localStorage.setItem(MUTED_STORAGE_KEY, String(muted));
  } catch {
    // Ignore storage errors
  }
}

export function formatDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function computeSegmentBounds(
  startSec: number,
  endSec: number | null,
  fallbackDurationSec: number,
): { start: number; end: number; duration: number } {
  const start = Math.max(0, Math.floor(startSec));
  const end = endSec && endSec > start ? Math.floor(endSec) : start + Math.max(1, fallbackDurationSec);
  return { start, end, duration: Math.max(1, end - start) };
}

export function buildOfficialYoutubeEmbedUrl(
  youtubeId: string,
  startSec: number,
  endSec: number | null,
): string | null {
  if (!YT_ID_PATTERN.test(youtubeId)) {
    return null;
  }
  const params = new URLSearchParams({
    enablejsapi: "1",
    rel: "0",
    modestbranding: "1",
    start: String(Math.max(0, Math.floor(startSec))),
  });
  if (endSec && endSec > startSec) {
    params.set("end", String(Math.floor(endSec)));
  }
  return `https://www.youtube-nocookie.com/embed/${youtubeId}?${params.toString()}`;
}

export interface PlayerCallbacks {
  onProgressChanged: () => void;
  onNavigateEpisode: (episodeId: string) => Promise<void>;
  onSelectCollection: (collectionId: string) => void;
  onSelectCharacter: (characterId: string) => void;
  onNotice: (message: string, isError?: boolean) => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement,
        options: {
          host?: string;
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (event: { data: number }) => void;
          };
        },
      ) => YoutubePlayerInstance;
      PlayerState: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YoutubePlayerInstance {
  getCurrentTime(): number;
  getPlayerState(): number;
  playVideo?(): void;
  pauseVideo?(): void;
  seekTo?(seconds: number, allowSeekAhead?: boolean): void;
  mute?(): void;
  unMute?(): void;
  isMuted?(): boolean;
  setVolume?(volume: number): void;
  getVolume?(): number;
  destroy(): void;
}

let ytApiPromise: Promise<void> | null = null;

function ensureYouTubeIframeApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("No window"));
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise<void>((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      ytApiPromise = null;
      reject(new Error("Failed to load YouTube IFrame API"));
    };
    document.head.appendChild(script);
  });
  return ytApiPromise;
}

export function inClosingCredits(position: number, duration: number): boolean {
  if (!Number.isFinite(duration) || duration < 600) return false;
  const credits = duration < 1200 ? 15 : 20;
  return position >= duration - credits + 2 && position < duration;
}

export class EpisodePlayer {
  private dialog: HTMLDialogElement;
  private codeEl: HTMLElement;
  private titleEl: HTMLElement;
  private stageEl: HTMLElement;
  private detailsEl: HTMLElement;
  private upNextBar: HTMLElement;
  private upNextText: HTMLElement;
  private btnUpNextNow: HTMLButtonElement;
  private btnUpNextCancel: HTMLButtonElement;
  private callbacks: PlayerCallbacks;

  private currentDetail: EpisodeDetail | null = null;
  private preferences: Preferences | null = null;
  private saveTimer: number | null = null;
  private advancing = false;
  private hovering = false;
  private paused = false;
  private credits = false;
  private stayHere = false;
  private countdownTimer: number | null = null;
  private activeVideoEl: HTMLVideoElement | null = null;
  private activeYtPlayer: YoutubePlayerInstance | null = null;
  private activeSegmentBounds: { start: number; end: number; duration: number } | null = null;
  private nativeChapterBarEl: HTMLElement | null = null;
  private renderNonce = 0;
  private isVideoFullscreen = false;

  constructor(callbacks: PlayerCallbacks) {
    this.callbacks = callbacks;
    this.dialog = document.getElementById("player-dialog") as HTMLDialogElement;
    this.codeEl = document.getElementById("player-code")!;
    this.titleEl = document.getElementById("player-title")!;
    this.stageEl = document.getElementById("player-stage")!;
    this.detailsEl = document.getElementById("player-details")!;
    this.upNextBar = document.getElementById("up-next-bar")!;
    this.upNextText = document.getElementById("up-next-text")!;
    this.btnUpNextNow = document.getElementById("btn-up-next-now") as HTMLButtonElement;
    this.btnUpNextCancel = document.getElementById("btn-up-next-cancel") as HTMLButtonElement;

    document.getElementById("btn-close-player")?.addEventListener("click", () => this.close());
    document.getElementById("btn-fullscreen")?.addEventListener("click", () => {
      this.setVideoFullscreen(!this.isVideoFullscreen);
    });

    this.dialog.addEventListener("cancel", (e) => {
      if (this.isVideoFullscreen) {
        e.preventDefault();
        this.setVideoFullscreen(false);
      }
    });

    this.dialog.addEventListener("close", () => {
      this.setVideoFullscreen(false);
      this.flushVideoProgress();
      this.cleanup();
    });
    const updateHover = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      this.hovering = event.type === "pointerenter";
      this.refreshUpNext();
    };
    this.stageEl.addEventListener("pointerenter", updateHover);
    this.stageEl.addEventListener("pointerleave", updateHover);
    this.btnUpNextCancel.addEventListener("click", () => {
      this.stayHere = true;
      this.cancelUpNext();
      this.refreshUpNext();
    });
    this.btnUpNextNow.addEventListener("click", () => {
      this.advanceToNextEpisode();
    });

    window.addEventListener("keydown", (e) => {
      if (!this.dialog.open) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        this.setVideoFullscreen(!this.isVideoFullscreen);
      } else if (e.key === "Escape" && this.isVideoFullscreen) {
        e.preventDefault();
        this.setVideoFullscreen(false);
      } else if (e.key === " " || e.key === "k" || e.key === "K") {
        if (e.key === " " && e.target instanceof HTMLButtonElement) return;
        if (this.activeYtPlayer) {
          e.preventDefault();
          this.toggleYtPlayPause();
        }
      } else if (e.key === "ArrowLeft" && this.activeYtPlayer && this.activeSegmentBounds) {
        e.preventDefault();
        try {
          const cur = this.activeYtPlayer.getCurrentTime?.();
          if (typeof cur === "number" && Number.isFinite(cur)) {
            this.activeYtPlayer.seekTo?.(Math.max(this.activeSegmentBounds.start, cur - 10), true);
          }
        } catch {
          // Player not ready yet
        }
      } else if (e.key === "ArrowRight" && this.activeYtPlayer && this.activeSegmentBounds) {
        e.preventDefault();
        try {
          const cur = this.activeYtPlayer.getCurrentTime?.();
          if (typeof cur === "number" && Number.isFinite(cur)) {
            this.activeYtPlayer.seekTo?.(Math.min(this.activeSegmentBounds.end - 2, cur + 10), true);
          }
        } catch {
          // Player not ready yet
        }
      } else if (e.key === "n" || e.key === "N") {
        if (this.currentDetail?.next_episode_id) {
          e.preventDefault();
          this.advanceToNextEpisode();
        }
      }
    });
  }

  private async advanceToNextEpisode(): Promise<void> {
    const detail = this.currentDetail;
    const nextId = detail?.next_episode_id;
    if (!detail || !nextId || this.advancing) return;
    this.advancing = true;
    const prompted = !this.upNextBar.hidden;
    if (prompted && this.countdownTimer === null) this.flushVideoProgress();
    this.cancelUpNext();
    const currentEp = detail.episode;
    if (!currentEp.watched) {
      currentEp.watched = true;
      api
        .setWatched(currentEp.id, true)
        .then(() => {
          this.callbacks.onProgressChanged();
        })
        .catch(() => {});
    }
    try {
      await this.callbacks.onNavigateEpisode(nextId);
    } finally {
      this.advancing = false;
      this.refreshUpNext();
    }
  }

  private setVideoFullscreen(enabled: boolean): void {
    this.isVideoFullscreen = enabled;
    this.dialog.classList.toggle("is-video-fullscreen", enabled);
    const fsBtn = this.nativeChapterBarEl?.querySelector<HTMLButtonElement>("[data-fs-btn]");
    if (fsBtn) {
      fsBtn.textContent = enabled ? "⤢ Exit Fullscreen" : "⛶ Fullscreen";
    }
    setWindowFullscreen(enabled).catch(() => {});
  }

  private toggleYtPlayPause(): void {
    const states = window.YT?.PlayerState;
    if (!this.activeYtPlayer || !states) return;
    try {
      if (this.activeYtPlayer.getPlayerState?.() === states.PLAYING) {
        this.activeYtPlayer.pauseVideo?.();
      } else {
        this.activeYtPlayer.playVideo?.();
      }
    } catch {
      // Player not ready yet
    }
  }

  open(detail: EpisodeDetail, preferences: Preferences): void {
    this.cleanup();
    this.currentDetail = detail;
    this.preferences = preferences;

    const ep = detail.episode;
    this.codeEl.textContent = ep.code;
    this.titleEl.textContent = `${ep.title} (${ep.collection_title})`;

    this.stayHere = false;
    this.paused = false;
    this.credits = false;
    this.hovering = false;
    this.renderStage(detail);
    if (this.activeSegmentBounds || this.activeVideoEl) this.stageEl.appendChild(this.upNextBar);
    this.renderDetails(detail);

    if (!this.dialog.open) {
      this.dialog.showModal();
    }
  }

  close(): void {
    if (this.dialog.open) {
      this.dialog.close();
    } else {
      this.flushVideoProgress();
      this.cleanup();
    }
  }

  private cleanup(): void {
    this.renderNonce += 1;
    if (this.saveTimer !== null) {
      window.clearInterval(this.saveTimer);
      this.saveTimer = null;
    }
    this.cancelUpNext();
    if (this.activeYtPlayer) {
      try {
        this.activeYtPlayer.destroy();
      } catch {
        // Ignore teardown errors
      }
      this.activeYtPlayer = null;
    }
    if (this.nativeChapterBarEl) {
      this.nativeChapterBarEl.remove();
      this.nativeChapterBarEl = null;
    }
    this.activeSegmentBounds = null;
    this.activeVideoEl = null;
    this.stageEl.replaceChildren();
  }

  private cancelUpNext(): void {
    if (this.countdownTimer !== null) {
      window.clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    this.btnUpNextCancel.hidden = true;
    this.upNextText.textContent = "";
    this.upNextBar.hidden = true;
  }

  private updateCreditPrompt(position: number, duration: number): void {
    this.credits = inClosingCredits(position, duration);
    this.refreshUpNext();
  }

  private refreshUpNext(): void {
    const counting = this.countdownTimer !== null;
    this.btnUpNextCancel.hidden = !counting;
    this.upNextBar.hidden = this.advancing || !this.currentDetail?.next_episode_id ||
      !(counting || this.hovering || this.paused || this.credits);
  }

  private setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused && this.countdownTimer !== null) this.cancelUpNext();
    this.refreshUpNext();
  }

  private startUpNextCountdown(): void {
    const nextId = this.currentDetail?.next_episode_id;
    if (this.advancing || this.stayHere || !nextId || !this.preferences?.autoplay_next) return;
    this.cancelUpNext();
    let remaining = 5;
    this.upNextText.textContent = `Next episode in ${remaining}s`;
    this.countdownTimer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        this.advanceToNextEpisode();
      } else {
        this.upNextText.textContent = `Next episode in ${remaining}s`;
      }
    }, 1000);
    this.refreshUpNext();
  }

  private renderStage(detail: EpisodeDetail): void {
    const ep = detail.episode;
    this.stageEl.replaceChildren();

    if (ep.primary_youtube_id && YT_ID_PATTERN.test(ep.primary_youtube_id)) {
      const bounds = computeSegmentBounds(ep.primary_start_sec, ep.primary_end_sec, ep.duration_sec);
      this.activeSegmentBounds = bounds;
      const resumeOffset = ep.watched ? 0 : Math.min(ep.position_sec, Math.max(0, bounds.duration - 10));
      const startAt = bounds.start + resumeOffset;

      const mountWrap = document.createElement("div");
      mountWrap.className = "yt-shield-wrap";
      const mount = document.createElement("div");
      mount.style.width = "100%";
      mount.style.height = "100%";
      mountWrap.appendChild(mount);

      // Transparent interaction shield: stops hover from showing YouTube chrome; click toggles Play/Pause!
      const clickShield = document.createElement("button");
      clickShield.type = "button";
      clickShield.className = "yt-click-shield";
      clickShield.setAttribute("aria-label", "Play or pause episode");
      clickShield.addEventListener("click", () => this.toggleYtPlayPause());

      // Clean native Pause Curtain (covers YouTube's pause/related overlay completely!)
      const pauseCurtain = document.createElement("div");
      pauseCurtain.className = "native-pause-curtain";
      pauseCurtain.hidden = true;
      const pauseTitle = document.createElement("div");
      pauseTitle.className = "native-pause-title";
      pauseTitle.textContent = ep.title;
      const pauseSub = document.createElement("div");
      pauseSub.className = "native-pause-sub";
      pauseSub.textContent = ep.collection_title;
      const resumeBtn = document.createElement("button");
      resumeBtn.type = "button";
      resumeBtn.className = "game-btn btn-gold";
      resumeBtn.textContent = "▶ Resume Episode";
      resumeBtn.addEventListener("click", () => {
        pauseCurtain.hidden = true;
        this.activeYtPlayer?.playVideo?.();
      });
      pauseCurtain.append(pauseTitle, pauseSub, resumeBtn);

      this.stageEl.append(mountWrap, clickShield, pauseCurtain);

      // Full Native App Control Deck below the video stage (zero YouTube controls needed!)
      const nativeBar = document.createElement("div");
      nativeBar.className = "native-chapter-bar";

      const playPauseBtn = document.createElement("button");
      playPauseBtn.type = "button";
      playPauseBtn.className = "native-ctrl-btn";
      playPauseBtn.setAttribute("aria-label", "Play or pause");
      playPauseBtn.textContent = "⏸";
      playPauseBtn.addEventListener("click", () => this.toggleYtPlayPause());

      const back10Btn = document.createElement("button");
      back10Btn.type = "button";
      back10Btn.className = "native-ctrl-btn";
      back10Btn.setAttribute("aria-label", "Rewind 10 seconds");
      back10Btn.textContent = "⏪ 10s";
      back10Btn.addEventListener("click", () => {
        try {
          if (!this.activeYtPlayer?.seekTo) return;
          const cur = this.activeYtPlayer.getCurrentTime?.();
          if (typeof cur === "number" && Number.isFinite(cur)) {
            const target = Math.max(bounds.start, cur - 10);
            this.activeYtPlayer.seekTo(target, true);
            const rel = Math.max(0, Math.floor(target - bounds.start));
            timeLabel.textContent = `${formatDuration(rel)} / ${formatDuration(bounds.duration)}`;
            slider.value = String(rel);
          }
        } catch {
          // Player not ready yet
        }
      });

      const fwd10Btn = document.createElement("button");
      fwd10Btn.type = "button";
      fwd10Btn.className = "native-ctrl-btn";
      fwd10Btn.setAttribute("aria-label", "Forward 10 seconds");
      fwd10Btn.textContent = "10s ⏩";
      fwd10Btn.addEventListener("click", () => {
        try {
          if (!this.activeYtPlayer?.seekTo) return;
          const cur = this.activeYtPlayer.getCurrentTime?.();
          if (typeof cur === "number" && Number.isFinite(cur)) {
            const target = Math.min(bounds.end - 2, cur + 10);
            this.activeYtPlayer.seekTo(target, true);
            const rel = Math.max(0, Math.floor(target - bounds.start));
            timeLabel.textContent = `${formatDuration(rel)} / ${formatDuration(bounds.duration)}`;
            slider.value = String(rel);
          }
        } catch {
          // Player not ready yet
        }
      });

      const timeLabel = document.createElement("span");
      timeLabel.className = "native-chapter-time";
      timeLabel.textContent = `${formatDuration(resumeOffset)} / ${formatDuration(bounds.duration)}`;

      const slider = document.createElement("input");
      slider.type = "range";
      slider.className = "native-chapter-slider";
      slider.min = "0";
      slider.max = String(Math.max(1, bounds.duration));
      slider.value = String(resumeOffset);
      slider.setAttribute("aria-label", `Episode timeline for ${ep.title}`);
      slider.addEventListener("input", () => {
        const rel = Number(slider.value) || 0;
        timeLabel.textContent = `${formatDuration(rel)} / ${formatDuration(bounds.duration)}`;
        this.updateCreditPrompt(rel, bounds.duration);
        if (this.activeYtPlayer?.seekTo) {
          this.activeYtPlayer.seekTo(bounds.start + rel, true);
        }
      });

      const savedAudio = loadSavedAudioSettings();
      let currentVolume = savedAudio.volume;
      let isMuted = savedAudio.muted;

      const muteBtn = document.createElement("button");
      muteBtn.type = "button";
      muteBtn.className = "native-ctrl-btn";
      muteBtn.setAttribute("aria-label", "Mute or unmute");
      muteBtn.textContent = isMuted || currentVolume === 0 ? "🔇" : "🔊";
      muteBtn.addEventListener("click", () => {
        isMuted = !isMuted;
        saveAudioSettings(currentVolume, isMuted);
        if (isMuted) {
          this.activeYtPlayer?.mute?.();
          muteBtn.textContent = "🔇";
        } else {
          this.activeYtPlayer?.unMute?.();
          this.activeYtPlayer?.setVolume?.(currentVolume);
          muteBtn.textContent = currentVolume === 0 ? "🔇" : "🔊";
        }
      });

      const volSlider = document.createElement("input");
      volSlider.type = "range";
      volSlider.className = "native-vol-slider";
      volSlider.min = "0";
      volSlider.max = "100";
      volSlider.value = String(currentVolume);
      volSlider.setAttribute("aria-label", "Volume");
      volSlider.addEventListener("input", () => {
        currentVolume = clampVolume(Number(volSlider.value));
        isMuted = currentVolume === 0;
        saveAudioSettings(currentVolume, isMuted);
        if (isMuted) {
          this.activeYtPlayer?.mute?.();
        } else {
          this.activeYtPlayer?.unMute?.();
          this.activeYtPlayer?.setVolume?.(currentVolume);
        }
        muteBtn.textContent = isMuted ? "🔇" : "🔊";
      });

      const fsBtn = document.createElement("button");
      fsBtn.type = "button";
      fsBtn.className = "native-ctrl-btn";
      fsBtn.dataset.fsBtn = "1";
      fsBtn.setAttribute("aria-label", "Toggle video fullscreen");
      fsBtn.textContent = this.isVideoFullscreen ? "⤢ Exit Fullscreen" : "⛶ Fullscreen";
      fsBtn.addEventListener("click", () => {
        this.setVideoFullscreen(!this.isVideoFullscreen);
      });

      nativeBar.append(playPauseBtn, back10Btn, fwd10Btn, timeLabel, slider, muteBtn, volSlider, fsBtn);
      this.stageEl.insertAdjacentElement("afterend", nativeBar);
      this.nativeChapterBarEl = nativeBar;

      const videoId = ep.primary_youtube_id;
      const episodeId = ep.id;
      const nonce = this.renderNonce;
      let chapterCompleted = false;

      const markChapterDoneOnce = () => {
        if (chapterCompleted || nonce !== this.renderNonce) return;
        chapterCompleted = true;
        if (this.saveTimer !== null) {
          window.clearInterval(this.saveTimer);
          this.saveTimer = null;
        }
        try {
          this.activeYtPlayer?.pauseVideo?.();
        } catch {
          // Ignore pause errors
        }
        pauseCurtain.hidden = false;
        playPauseBtn.textContent = "▶";
        api
          .saveWatchProgress(episodeId, bounds.duration, bounds.duration)
          .then(() => {
            if (nonce !== this.renderNonce) return;
            this.callbacks.onProgressChanged();
            this.startUpNextCountdown();
          })
          .catch(() => {});
      };

      ensureYouTubeIframeApi()
        .then(() => {
          if (nonce !== this.renderNonce || !this.dialog.open || !window.YT?.Player) return;
          const playerVars: Record<string, string | number> = {
            controls: 0,
            disablekb: 1,
            fs: 0,
            rel: 0,
            modestbranding: 1,
            iv_load_policy: 3,
            playsinline: 1,
            autoplay: 1,
            start: startAt,
          };
          if (ep.primary_end_sec && ep.primary_end_sec > bounds.start) {
            playerVars.end = ep.primary_end_sec;
          }
          let tickCount = 0;
          const ytPlayer = new window.YT.Player(mount, {
            host: "https://www.youtube-nocookie.com",
            videoId,
            playerVars,
            events: {
              onReady: () => {
                if (nonce !== this.renderNonce) return;
                try {
                  ytPlayer.setVolume?.(currentVolume);
                  if (isMuted) {
                    ytPlayer.mute?.();
                  } else {
                    ytPlayer.unMute?.();
                  }
                } catch {
                  // Ignore readiness errors
                }
              },
              onStateChange: (ev) => {
                if (nonce !== this.renderNonce) return;
                const states = window.YT?.PlayerState;
                if (!states) return;
                if (ev.data === states.PLAYING) {
                  this.setPaused(false);
                  pauseCurtain.hidden = true;
                  playPauseBtn.textContent = "⏸";
                } else if (ev.data === states.PAUSED) {
                  this.setPaused(true);
                  pauseCurtain.hidden = false;
                  playPauseBtn.textContent = "▶";
                  this.flushVideoProgress();
                } else if (ev.data === states.ENDED) {
                  markChapterDoneOnce();
                }
              },
            },
          });
          this.activeYtPlayer = ytPlayer;

          this.saveTimer = window.setInterval(() => {
            if (nonce !== this.renderNonce || chapterCompleted) return;
            const states = window.YT?.PlayerState;
            if (!states || !this.activeYtPlayer) return;
            let stateVal: number;
            let current: number;
            try {
              if (
                typeof this.activeYtPlayer.getPlayerState !== "function" ||
                typeof this.activeYtPlayer.getCurrentTime !== "function"
              ) {
                return;
              }
              stateVal = this.activeYtPlayer.getPlayerState();
              if (stateVal !== states.PLAYING) return;
              current = this.activeYtPlayer.getCurrentTime();
            } catch {
              return;
            }
            if (!Number.isFinite(current)) return;

            // Keep split episodes strictly inside their own chapter bounds
            if (ep.is_compilation && current < bounds.start - 2 && this.activeYtPlayer.seekTo) {
              this.activeYtPlayer.seekTo(bounds.start, true);
              return;
            }
            if (ep.is_compilation && ep.primary_end_sec && current > ep.primary_end_sec + 3 && this.activeYtPlayer.seekTo) {
              this.activeYtPlayer.seekTo(Math.max(bounds.start, ep.primary_end_sec - 5), true);
              return;
            }

            const relPos = Math.max(0, Math.min(bounds.duration, Math.floor(current - bounds.start)));
            timeLabel.textContent = `${formatDuration(relPos)} / ${formatDuration(bounds.duration)}`;
            slider.value = String(relPos);
            this.updateCreditPrompt(relPos, bounds.duration);

            tickCount += 1;
            if (tickCount % 5 === 0) {
              api
                .saveWatchProgress(episodeId, relPos, bounds.duration)
                .then((res) => {
                  if (res.auto_marked_watched) {
                    this.callbacks.onProgressChanged();
                  }
                })
                .catch(() => {});
            }
            if (ep.primary_end_sec && current >= ep.primary_end_sec - 1) {
              markChapterDoneOnce();
            }
          }, 1000);
        })
        .catch(() => {
          if (nonce !== this.renderNonce || !this.dialog.open) return;
          if (this.nativeChapterBarEl) {
            this.nativeChapterBarEl.remove();
            this.nativeChapterBarEl = null;
          }
          const embedUrl = buildOfficialYoutubeEmbedUrl(videoId, startAt, ep.primary_end_sec);
          if (!embedUrl) return;
          const iframe = document.createElement("iframe");
          iframe.src = embedUrl;
          iframe.title = `${ep.code} ${ep.title}`;
          iframe.allow =
            "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";
          iframe.allowFullscreen = true;
          this.stageEl.replaceChildren(iframe, this.upNextBar);
        });
      return;
    }

    if (ep.local_file_path) {
      const video = document.createElement("video");
      video.controls = true;
      video.preload = "metadata";
      video.src = resolveLocalMediaSrc(ep.local_file_path);
      const savedAudio = loadSavedAudioSettings();
      video.volume = savedAudio.volume / 100;
      video.muted = savedAudio.muted;
      video.addEventListener("volumechange", () => {
        saveAudioSettings(Math.round(video.volume * 100), video.muted);
      });
      const bounds = computeSegmentBounds(0, null, ep.duration_sec);
      video.addEventListener("loadedmetadata", () => {
        if (!ep.watched && ep.position_sec > 0 && ep.position_sec < video.duration - 5) {
          video.currentTime = ep.position_sec;
        }
      });
      const nonce = this.renderNonce;
      video.addEventListener("pause", () => {
        if (nonce === this.renderNonce) this.setPaused(true);
      });
      video.addEventListener("play", () => {
        if (nonce === this.renderNonce) this.setPaused(false);
      });
      video.addEventListener("timeupdate", () => {
        if (nonce === this.renderNonce && !video.ended) {
          this.updateCreditPrompt(video.currentTime, video.duration);
        }
      });
      video.addEventListener("ended", () => {
        if (nonce !== this.renderNonce) return;
        api
          .saveWatchProgress(
            ep.id,
            Math.floor(video.duration || bounds.duration),
            Math.floor(video.duration || bounds.duration),
          )
          .then(() => {
            if (nonce !== this.renderNonce) return;
            this.callbacks.onProgressChanged();
            this.startUpNextCountdown();
          })
          .catch(() => {});
      });
      this.activeVideoEl = video;
      this.stageEl.appendChild(video);
      this.saveTimer = window.setInterval(() => this.flushVideoProgress(), 5000);
      return;
    }

    const box = document.createElement("div");
    box.className = "unavailable-stage-card";

    const badge = document.createElement("span");
    badge.className = "brick-pill pill-blue";
    badge.textContent =
      ep.availability_status === "broken"
        ? "Video Link Needs Refresh"
        : "Watch on Official Streaming";

    const msg = document.createElement("p");
    msg.className = "section-meta";
    msg.textContent =
      "LEGO hasn't posted this full episode free on YouTube yet — you can watch it on Netflix, Tubi, or LEGO.com, or link your own video file below!";

    const linksRow = document.createElement("div");
    linksRow.className = "inline-actions";
    for (const link of detail.official_links) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "game-btn btn-gold";
      btn.textContent = `Watch on ${link.provider}`;
      btn.addEventListener("click", () => {
        api.openOfficialSource(link.url).catch((err) => {
          this.callbacks.onNotice(String(err), true);
        });
      });
      linksRow.appendChild(btn);
    }

    const markBtn = document.createElement("button");
    markBtn.type = "button";
    markBtn.className = "game-btn btn-green";
    markBtn.textContent = ep.watched ? "Mark Unwatched" : "I Watched It Elsewhere (+100 Studs!)";
    markBtn.addEventListener("click", () => {
      api
        .setWatched(ep.id, !ep.watched)
        .then(() => {
          this.callbacks.onProgressChanged();
          this.callbacks.onNavigateEpisode(ep.id);
        })
        .catch((err) => this.callbacks.onNotice(String(err), true));
    });

    box.append(badge, msg, linksRow, markBtn);
    this.stageEl.appendChild(box);
  }

  private flushVideoProgress(): void {
    const ep = this.currentDetail?.episode;
    if (!ep) return;
    if (this.activeYtPlayer && this.activeSegmentBounds) {
      try {
        const current = this.activeYtPlayer.getCurrentTime();
        if (Number.isFinite(current)) {
          const rel = Math.max(
            0,
            Math.min(this.activeSegmentBounds.duration, Math.floor(current - this.activeSegmentBounds.start)),
          );
          api.saveWatchProgress(ep.id, rel, this.activeSegmentBounds.duration).catch(() => {});
        }
      } catch {
        // Ignore if YT player is not ready yet
      }
      return;
    }
    const video = this.activeVideoEl;
    if (!video || Number.isNaN(video.currentTime)) return;
    const dur = Number.isFinite(video.duration) && video.duration > 0 ? Math.floor(video.duration) : ep.duration_sec;
    api
      .saveWatchProgress(ep.id, Math.floor(video.currentTime), dur)
      .then((res) => {
        if (res.auto_marked_watched) {
          this.callbacks.onProgressChanged();
        }
      })
      .catch(() => {});
  }

  private renderDetails(detail: EpisodeDetail): void {
    const ep = detail.episode;
    this.detailsEl.replaceChildren();

    const columns = document.createElement("div");
    columns.className = "theater-columns";

    const left = document.createElement("div");
    left.className = "game-panel";

    const meta = document.createElement("div");
    meta.className = "section-meta";
    meta.textContent = `Story #${ep.chronological_order} · Release #${ep.release_order} · ${ep.release_date} · ${formatDuration(ep.duration_sec)}`;

    const synopsis = document.createElement("p");
    synopsis.textContent = ep.synopsis;

    const navRow = document.createElement("div");
    navRow.className = "inline-actions";

    if (detail.prev_episode_id) {
      const prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.className = "game-btn btn-white";
      prevBtn.textContent = "Previous";
      prevBtn.addEventListener("click", () => this.callbacks.onNavigateEpisode(detail.prev_episode_id!));
      navRow.appendChild(prevBtn);
    }

    const watchedBtn = document.createElement("button");
    watchedBtn.type = "button";
    watchedBtn.className = ep.watched ? "game-btn btn-white" : "game-btn btn-green";
    watchedBtn.textContent = ep.watched ? "Watched ★ (Undo)" : "Mark Watched (+100 Studs)";
    watchedBtn.addEventListener("click", () => {
      const nextWatched = !ep.watched;
      api
        .setWatched(ep.id, nextWatched)
        .then(() => {
          ep.watched = nextWatched;
          watchedBtn.className = ep.watched ? "game-btn btn-white" : "game-btn btn-green";
          watchedBtn.textContent = ep.watched ? "Watched ★ (Undo)" : "Mark Watched (+100 Studs)";
          this.callbacks.onProgressChanged();
        })
        .catch((err) => this.callbacks.onNotice(String(err), true));
    });
    navRow.appendChild(watchedBtn);

    if (detail.next_episode_id) {
      const nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.className = "game-btn btn-gold";
      nextBtn.textContent = "Next Episode (N)";
      nextBtn.addEventListener("click", () => this.advanceToNextEpisode());
      navRow.appendChild(nextBtn);
    }

    const localField = document.createElement("div");
    localField.className = "field";
    const localLabel = document.createElement("label");
    localLabel.setAttribute("for", "local-file-input");
    localLabel.textContent = "Optional local video file (offline playback)";
    const localRow = document.createElement("div");
    localRow.className = "inline-actions";
    const localInput = document.createElement("input");
    localInput.id = "local-file-input";
    localInput.type = "text";
    localInput.className = "input";
    localInput.style.flex = "1";
    localInput.placeholder = "Path inside Videos, Documents, or Downloads";
    localInput.value = ep.local_file_path ?? "";
    const saveLocalBtn = document.createElement("button");
    saveLocalBtn.type = "button";
    saveLocalBtn.className = "game-btn btn-blue";
    saveLocalBtn.textContent = "Save File";
    saveLocalBtn.addEventListener("click", () => {
      const val = localInput.value.trim();
      api
        .setLocalFilePath(ep.id, val.length > 0 ? val : null)
        .then(() => {
          this.callbacks.onNotice(val ? "Local video linked!" : "Local video unlinked");
          this.callbacks.onProgressChanged();
          this.callbacks.onNavigateEpisode(ep.id);
        })
        .catch((err) => this.callbacks.onNotice(String(err), true));
    });
    localRow.append(localInput, saveLocalBtn);
    localField.append(localLabel, localRow);

    left.append(meta, synopsis, navRow, localField);

    if (detail.connections.length > 0) {
      const connHeading = document.createElement("h3");
      connHeading.className = "section-heading";
      connHeading.textContent = "Connected Story Arcs";
      left.appendChild(connHeading);

      for (const c of detail.connections) {
        const row = document.createElement("div");
        row.className = "inline-actions";
        const targetBtn = document.createElement("button");
        targetBtn.type = "button";
        targetBtn.className = "game-btn btn-white";
        targetBtn.textContent = c.target_collection_title;
        targetBtn.addEventListener("click", () => {
          this.close();
          this.callbacks.onSelectCollection(c.target_collection_id);
        });
        const desc = document.createElement("span");
        desc.className = "section-meta";
        desc.textContent = c.summary;
        row.append(targetBtn, desc);
        left.appendChild(row);
      }
    }

    // Right column: Illustrated Cast Toybox with real Minifigure Portraits & Voice Actors!
    const right = document.createElement("aside");
    right.className = "game-panel";

    const castHead = document.createElement("h3");
    castHead.className = "section-heading";
    castHead.textContent = "Episode Cast, Voices & Minifigs";
    right.appendChild(castHead);

    for (const member of detail.cast) {
      const ch = member.character;
      const card = document.createElement("div");
      card.className = "cast-mini-card";

      const avatar = document.createElement("img");
      avatar.className = "cast-mini-avatar";
      avatar.src = getCharacterPortrait(ch.id, ch.faction, ch.element);
      avatar.alt = ch.name;

      const info = document.createElement("div");
      info.style.flex = "1";
      info.style.minWidth = "0";

      const nameRow = document.createElement("div");
      nameRow.className = "inline-actions";
      const nameBtn = document.createElement("button");
      nameBtn.type = "button";
      nameBtn.className = "game-btn btn-gold";
      nameBtn.style.minHeight = "30px";
      nameBtn.style.padding = "2px 10px";
      nameBtn.style.fontSize = "12.5px";
      nameBtn.textContent = ch.name;
      nameBtn.addEventListener("click", () => {
        this.close();
        this.callbacks.onSelectCharacter(ch.id);
      });
      const role = document.createElement("span");
      role.className = "brick-pill pill-blue";
      role.textContent = member.role;
      nameRow.append(nameBtn, role);

      const va = document.createElement("div");
      va.className = "blister-va";
      va.textContent = `Voice: ${ch.voice_actor}`;

      info.append(nameRow, va);

      if (member.minifigures.length > 0) {
        const fig = member.minifigures[0];
        const figLine = document.createElement("div");
        figLine.className = "blister-va";
        figLine.textContent = `Minifig: ${fig.variant_name} (${fig.catalog_code} · ${fig.set_reference})`;
        info.appendChild(figLine);
      }

      card.append(avatar, info);
      right.appendChild(card);
    }

    columns.append(left, right);
    this.detailsEl.appendChild(columns);
  }
}
