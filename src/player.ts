import { api, resolveLocalMediaSrc, toggleWindowFullscreen } from "./api";
import type { EpisodeDetail, Preferences } from "./types";

const YT_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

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
  onNavigateEpisode: (episodeId: string) => void;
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
    script.onerror = () => reject(new Error("Failed to load YouTube IFrame API"));
    document.head.appendChild(script);
  });
  return ytApiPromise;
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
  private countdownTimer: number | null = null;
  private activeVideoEl: HTMLVideoElement | null = null;
  private activeYtPlayer: YoutubePlayerInstance | null = null;
  private activeSegmentBounds: { start: number; end: number; duration: number } | null = null;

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
      toggleWindowFullscreen().catch(() => {});
    });

    this.dialog.addEventListener("close", () => {
      this.flushVideoProgress();
      this.cleanup();
    });
    this.btnUpNextCancel.addEventListener("click", () => this.cancelUpNext());
    this.btnUpNextNow.addEventListener("click", () => {
      const nextId = this.currentDetail?.next_episode_id;
      this.cancelUpNext();
      if (nextId) {
        this.callbacks.onNavigateEpisode(nextId);
      }
    });

    window.addEventListener("keydown", (e) => {
      if (!this.dialog.open) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleWindowFullscreen().catch(() => {});
      } else if (e.key === "n" || e.key === "N") {
        if (this.currentDetail?.next_episode_id) {
          e.preventDefault();
          this.callbacks.onNavigateEpisode(this.currentDetail.next_episode_id);
        }
      }
    });
  }

  open(detail: EpisodeDetail, preferences: Preferences): void {
    this.cleanup();
    this.currentDetail = detail;
    this.preferences = preferences;

    const ep = detail.episode;
    this.codeEl.textContent = ep.code;
    this.titleEl.textContent = `${ep.title} — ${ep.collection_title}`;

    this.renderStage(detail);
    this.renderDetails(detail);

    if (!this.dialog.open) {
      this.dialog.showModal();
    }
  }

  close(): void {
    this.flushVideoProgress();
    if (this.dialog.open) {
      this.dialog.close();
    }
    this.cleanup();
  }

  private cleanup(): void {
    if (this.saveTimer !== null) {
      window.clearInterval(this.saveTimer);
      this.saveTimer = null;
    }
    this.cancelUpNext();
    if (this.activeYtPlayer) {
      try {
        this.activeYtPlayer.destroy();
      } catch {
        // Ignore teardown errors when iframe is already detached
      }
      this.activeYtPlayer = null;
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
    this.upNextBar.hidden = true;
  }

  private startUpNextCountdown(): void {
    const nextId = this.currentDetail?.next_episode_id;
    if (!nextId || !this.preferences?.autoplay_next) return;
    this.cancelUpNext();
    let remaining = 5;
    this.upNextText.textContent = `Episode completed. Advancing to next episode in ${remaining}s…`;
    this.upNextBar.hidden = false;
    this.countdownTimer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        this.cancelUpNext();
        this.callbacks.onNavigateEpisode(nextId);
      } else {
        this.upNextText.textContent = `Episode completed. Advancing to next episode in ${remaining}s…`;
      }
    }, 1000);
  }

  private renderStage(detail: EpisodeDetail): void {
    const ep = detail.episode;
    this.stageEl.replaceChildren();

    // 1. Verified Official YouTube Source (English prioritized by backend)
    if (ep.primary_youtube_id && YT_ID_PATTERN.test(ep.primary_youtube_id)) {
      const bounds = computeSegmentBounds(ep.primary_start_sec, ep.primary_end_sec, ep.duration_sec);
      this.activeSegmentBounds = bounds;
      const resumeOffset = ep.watched ? 0 : Math.min(ep.position_sec, Math.max(0, bounds.duration - 10));
      const startAt = bounds.start + resumeOffset;

      const mount = document.createElement("div");
      mount.style.width = "100%";
      mount.style.height = "100%";
      this.stageEl.appendChild(mount);

      const videoId = ep.primary_youtube_id;
      const episodeId = ep.id;

      ensureYouTubeIframeApi()
        .then(() => {
          if (this.currentDetail?.episode.id !== episodeId || !window.YT?.Player) return;
          const playerVars: Record<string, string | number> = {
            rel: 0,
            modestbranding: 1,
            start: startAt,
          };
          if (ep.primary_end_sec && ep.primary_end_sec > bounds.start) {
            playerVars.end = ep.primary_end_sec;
          }
          const ytPlayer = new window.YT.Player(mount, {
            host: "https://www.youtube-nocookie.com",
            videoId,
            playerVars,
            events: {
              onStateChange: (ev) => {
                const states = window.YT?.PlayerState;
                if (!states) return;
                if (ev.data === states.PAUSED) {
                  this.flushVideoProgress();
                } else if (ev.data === states.ENDED) {
                  api
                    .saveWatchProgress(episodeId, bounds.duration, bounds.duration)
                    .then(() => {
                      this.callbacks.onProgressChanged();
                      this.startUpNextCountdown();
                    })
                    .catch(() => {});
                }
              },
            },
          });
          this.activeYtPlayer = ytPlayer;

          // Poll real YouTube playback time ONLY while actively playing
          this.saveTimer = window.setInterval(() => {
            const states = window.YT?.PlayerState;
            if (!states || !this.activeYtPlayer) return;
            if (this.activeYtPlayer.getPlayerState() !== states.PLAYING) return;
            const current = this.activeYtPlayer.getCurrentTime();
            if (!Number.isFinite(current)) return;
            const relPos = Math.max(0, Math.min(bounds.duration, Math.floor(current - bounds.start)));
            api
              .saveWatchProgress(episodeId, relPos, bounds.duration)
              .then((res) => {
                if (res.auto_marked_watched) {
                  this.callbacks.onProgressChanged();
                }
              })
              .catch(() => {});
            if (ep.primary_end_sec && current >= ep.primary_end_sec - 1) {
              this.startUpNextCountdown();
            }
          }, 5000);
        })
        .catch(() => {
          // Fallback to static official privacy-enhanced iframe without wall-clock progress guessing
          const embedUrl = buildOfficialYoutubeEmbedUrl(videoId, startAt, ep.primary_end_sec);
          if (!embedUrl || this.currentDetail?.episode.id !== episodeId) return;
          const iframe = document.createElement("iframe");
          iframe.src = embedUrl;
          iframe.title = `${ep.code} ${ep.title}`;
          iframe.allow =
            "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";
          iframe.allowFullscreen = true;
          this.stageEl.replaceChildren(iframe);
        });
      return;
    }

    // 2. Local User-Owned Media File (BYO legal offline copy)
    if (ep.local_file_path) {
      const video = document.createElement("video");
      video.controls = true;
      video.preload = "metadata";
      video.src = resolveLocalMediaSrc(ep.local_file_path);
      const bounds = computeSegmentBounds(0, null, ep.duration_sec);
      video.addEventListener("loadedmetadata", () => {
        if (!ep.watched && ep.position_sec > 0 && ep.position_sec < video.duration - 5) {
          video.currentTime = ep.position_sec;
        }
      });
      video.addEventListener("ended", () => {
        api
          .saveWatchProgress(ep.id, Math.floor(video.duration || bounds.duration), Math.floor(video.duration || bounds.duration))
          .then(() => {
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

    // 3. Honest Unavailable State (never invent fake YouTube sources)
    const box = document.createElement("div");
    box.className = "unavailable-stage";

    const badge = document.createElement("span");
    badge.className = "pill pill-danger";
    badge.textContent = ep.availability_status === "broken" ? "Official YouTube Link Broken" : "Unavailable on Official YouTube";

    const msg = document.createElement("p");
    msg.textContent = ep.availability_note;

    const linksRow = document.createElement("div");
    linksRow.className = "detail-row";
    for (const link of detail.official_links) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-primary";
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
    markBtn.className = "btn";
    markBtn.textContent = ep.watched ? "Mark as Unwatched" : "Mark as Watched (Watched Elsewhere)";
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

    const metaRow = document.createElement("div");
    metaRow.className = "detail-row";

    const pills: [string, string][] = [
      [`Chrono #${ep.chronological_order}`, "pill"],
      [`Release #${ep.release_order}`, "pill"],
      [ep.release_date, "pill"],
      [formatDuration(ep.duration_sec), "pill"],
      [ep.canon_status.replace("_", " "), "pill pill-info"],
      [ep.watched ? "Watched" : ep.position_sec > 0 ? `Resume ${formatDuration(ep.position_sec)}` : "Unwatched", ep.watched ? "pill pill-ok" : "pill pill-accent"],
    ];
    for (const [text, cls] of pills) {
      const span = document.createElement("span");
      span.className = cls;
      span.textContent = text;
      metaRow.appendChild(span);
    }

    const synopsis = document.createElement("p");
    synopsis.className = "hero-synopsis";
    synopsis.textContent = ep.synopsis;

    // Action row: Prev / Toggle Watched / Next
    const navRow = document.createElement("div");
    navRow.className = "detail-row";

    if (detail.prev_episode_id) {
      const prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.className = "btn";
      prevBtn.textContent = "Previous Episode";
      prevBtn.addEventListener("click", () => this.callbacks.onNavigateEpisode(detail.prev_episode_id!));
      navRow.appendChild(prevBtn);
    }

    const watchedBtn = document.createElement("button");
    watchedBtn.type = "button";
    watchedBtn.className = "btn";
    watchedBtn.textContent = ep.watched ? "Mark Unwatched" : "Mark Watched";
    watchedBtn.addEventListener("click", () => {
      api
        .setWatched(ep.id, !ep.watched)
        .then(() => {
          this.callbacks.onProgressChanged();
          this.callbacks.onNavigateEpisode(ep.id);
        })
        .catch((err) => this.callbacks.onNotice(String(err), true));
    });
    navRow.appendChild(watchedBtn);

    if (detail.next_episode_id) {
      const nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.className = "btn btn-primary";
      nextBtn.textContent = "Next Episode (N)";
      nextBtn.addEventListener("click", () => this.callbacks.onNavigateEpisode(detail.next_episode_id!));
      navRow.appendChild(nextBtn);
    }

    // Optional Local User-Owned Media File Linker
    const localForm = document.createElement("div");
    localForm.className = "surface-card";
    const localLabel = document.createElement("label");
    localLabel.setAttribute("for", "local-file-input");
    localLabel.textContent = "Optional: Link your own local video file for offline playback (stored locally only)";
    const localRow = document.createElement("div");
    localRow.className = "detail-row";
    const localInput = document.createElement("input");
    localInput.id = "local-file-input";
    localInput.type = "text";
    localInput.className = "input";
    localInput.placeholder = "e.g. D:\\Videos\\Ninjago\\S01E01.mp4";
    localInput.value = ep.local_file_path ?? "";
    const saveLocalBtn = document.createElement("button");
    saveLocalBtn.type = "button";
    saveLocalBtn.className = "btn";
    saveLocalBtn.textContent = "Save Local Path";
    saveLocalBtn.addEventListener("click", () => {
      const val = localInput.value.trim();
      api
        .setLocalFilePath(ep.id, val.length > 0 ? val : null)
        .then(() => {
          this.callbacks.onNotice(val ? "Local file linked for playback." : "Local file unlinked.");
          this.callbacks.onProgressChanged();
          this.callbacks.onNavigateEpisode(ep.id);
        })
        .catch((err) => this.callbacks.onNotice(String(err), true));
    });
    localRow.append(localInput, saveLocalBtn);
    localForm.append(localLabel, localRow);

    this.detailsEl.append(metaRow, synopsis, navRow, localForm);

    // Episode Characters, Voice Actors & LEGO Minifigures
    if (detail.cast.length > 0) {
      const castHeading = document.createElement("h3");
      castHeading.className = "section-title";
      castHeading.textContent = "Characters, Voice Actors & LEGO Minifigures";
      const castGrid = document.createElement("div");
      castGrid.className = "cast-grid";

      for (const member of detail.cast) {
        const ch = member.character;
        const card = document.createElement("div");
        card.className = "cast-card";

        const top = document.createElement("div");
        top.className = "ep-card-head";
        const nameWrap = document.createElement("div");
        nameWrap.className = "detail-row";
        const swatch = document.createElement("span");
        swatch.className = "cast-swatch";
        swatch.style.background = ch.accent_color;
        const nameBtn = document.createElement("button");
        nameBtn.type = "button";
        nameBtn.className = "btn btn-ghost";
        nameBtn.style.minHeight = "28px";
        nameBtn.style.padding = "2px 6px";
        nameBtn.textContent = ch.name;
        nameBtn.addEventListener("click", () => {
          this.close();
          this.callbacks.onSelectCharacter(ch.id);
        });
        nameWrap.append(swatch, nameBtn);

        const rolePill = document.createElement("span");
        rolePill.className = "pill pill-accent";
        rolePill.textContent = member.role;
        top.append(nameWrap, rolePill);

        const va = document.createElement("div");
        va.className = "ep-card-meta";
        va.textContent = `VA: ${ch.voice_actor} • Element: ${ch.element}`;

        card.append(top, va);

        if (member.minifigures.length > 0) {
          const fig = member.minifigures[0];
          const chip = document.createElement("div");
          chip.className = "minifig-chip";
          chip.textContent = `Minifig: ${fig.variant_name} (${fig.catalog_code} • ${fig.set_reference})`;
          card.appendChild(chip);
        }

        castGrid.appendChild(card);
      }

      this.detailsEl.append(castHeading, castGrid);
    }

    // Related Story Arcs & Timeline Connections
    if (detail.connections.length > 0) {
      const connHeading = document.createElement("h3");
      connHeading.className = "section-title";
      connHeading.textContent = "Related Story Arcs & Timeline Connections";
      const connList = document.createElement("div");
      connList.className = "connection-list";

      for (const c of detail.connections) {
        const item = document.createElement("div");
        item.className = "connection-item";
        const top = document.createElement("div");
        top.className = "detail-row";
        const rel = document.createElement("span");
        rel.className = "pill pill-info";
        rel.textContent = c.relation.replace(/_/g, " ");
        const jumpBtn = document.createElement("button");
        jumpBtn.type = "button";
        jumpBtn.className = "btn btn-ghost";
        jumpBtn.textContent = c.target_collection_title;
        jumpBtn.addEventListener("click", () => {
          this.close();
          this.callbacks.onSelectCollection(c.target_collection_id);
        });
        top.append(rel, jumpBtn);
        const desc = document.createElement("div");
        desc.className = "ep-card-meta";
        desc.textContent = c.summary;
        item.append(top, desc);
        connList.appendChild(item);
      }

      this.detailsEl.append(connHeading, connList);
    }
  }
}
