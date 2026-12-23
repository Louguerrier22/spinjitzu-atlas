import { api, resolveLocalMediaSrc, setWindowFullscreen } from "../api";
import type { App, WatchOptions } from "../app";
import { formatDuration } from "../format";
import { platformMark, platformOf } from "../platforms";
import { IN_APP, opensInBrowser, OWN_FILE, serviceFor, watchPlaces } from "../services";
import type { EpisodeDetail, StreamLink, VideoSource } from "../types";
import { button, createDialog, meta, type DialogShell } from "../ui/components";
import { fill, h } from "../ui/dom";
import { attempt, dismissToast, notify, prefersCalm } from "../ui/feedback";
import { openStream } from "../views/episodeCard";
import { ENTRANCE, EXPLOSION_MS, swarm } from "../ui/spinjitzu";
import { loadAudio } from "./audio";
import { createControls, type Controls } from "./controls";
import { episodeDetails, streamButton } from "./details";
import { preloadEntranceSound, startEntranceSound, type EntranceSound } from "./entranceSound";
import { actionFor, placeOf, SHORTCUTS, type PlayerAction } from "./keyboard";
import { CUED, UNSTARTED, PERMANENT_ERRORS, loadYoutubeApi, mountYoutube, playableSources, segmentOf, type Segment, type YoutubeApi, type YoutubePlayer } from "./youtube";

const COUNTDOWN_SECONDS = 5;
const SAVE_EVERY_TICKS = 5;
const EARLY_START_SECONDS = 20;
const HIDE_CONTROLS_MS = 2600;
const WAKE_GUARD_MS = 350;
const AUTOPLAY_GRACE_MS = 4000;
const LOADING_LIMIT_MS = 12000;
const RETRY_MS = 2500;
const SOUND_PRELOAD_MS = 1500;
const SOUND_FADE_STEPS = 12;
const SOUND_FADE_STEP_MS = 90;

export function inClosingCredits(position: number, duration: number): boolean {
  if (!Number.isFinite(duration) || duration < 600) return false;
  const credits = duration < 1200 ? 15 : 20;
  return position >= duration - credits + 2 && position < duration;
}

export class EpisodePlayer {
  private app: App;
  private shell: DialogShell;
  private stage = h("div", { class: "stage" });
  private help: DialogShell;
  private entrance: EntranceSound | null = null;
  private curtain: { stayPaused: boolean } | null = null;
  private controlsHost = h("div", {});
  private details = h("div", { class: "dialog-body" });
  private upNextBar: HTMLElement;
  private upNextText = h("span", { "aria-live": "polite" });
  private btnUpNextCancel: HTMLButtonElement;
  private btnUpNextNow: HTMLButtonElement;

  private currentDetail: EpisodeDetail | null = null;
  private source: VideoSource | null = null;
  private segment: Segment | null = null;
  private yt: YoutubePlayer | null = null;
  private video: HTMLVideoElement | null = null;
  private controls: Controls | null = null;
  private ticker: number | null = null;
  private countdownTimer: number | null = null;
  private switcher = h("div", { class: "switcher", role: "group", "aria-label": "Where to watch" });
  private service: string | null = null;
  private switchedTo: string | null = null;
  private launched = false;
  private session = 0;
  private started = false;
  private stuck = false;
  private arrived = false;
  private saveFailed = false;
  private advancing = false;
  private paused = false;
  private credits = false;
  private stayHere = false;
  private isFullscreen = false;
  private idleTimer = 0;

  constructor(app: App) {
    this.app = app;
    this.shell = createDialog("player-dialog", { actions: [this.switcher] });
    this.btnUpNextNow = button({ label: "Next episode", icon: "forward", tone: "gold", onClick: () => this.advanceToNextEpisode() });
    this.btnUpNextCancel = button({
      label: "Stay here",
      onClick: () => this.stay(),
    });
    this.upNextBar = h("div", { class: "up-next", hidden: true }, this.upNextText, this.btnUpNextCancel, this.btnUpNextNow);
    this.shell.body.replaceWith(this.stage, this.controlsHost, this.details);

    this.help = createDialog("shortcuts-dialog");
    this.help.setTitle("Keyboard shortcuts");
    fill(
      this.help.body,
      h(
        "dl",
        { class: "shortcuts" },
        ...SHORTCUTS.map(([keys, what]) =>
          h("div", {}, h("dt", {}, ...keys.map((key) => h("kbd", { class: /[←→↑↓]/.test(key) ? "is-arrow" : "" }, key))), h("dd", {}, what)),
        ),
      ),
    );

    this.help.dialog.addEventListener("close", () => this.focusMainControl());

    this.shell.dialog.addEventListener("cancel", (event) => {
      if (this.stepBack()) event.preventDefault();
    });
    this.shell.dialog.addEventListener("close", () => {
      this.setFullscreen(false);
      this.teardown();
      this.switchedTo = null;
      void this.app.refresh().then(() => this.returnFocus());
    });
    for (const type of ["pointermove", "pointerdown", "pointerup", "keydown", "focusin"] as const) {
      this.shell.dialog.addEventListener(type, () => this.wake());
    }
    window.addEventListener("keydown", (event) => this.onKey(event));
    window.addEventListener("resize", () => this.measureBar());
    window.setTimeout(() => void preloadEntranceSound(), SOUND_PRELOAD_MS);
  }

  open(detail: EpisodeDetail, options: WatchOptions = {}): void {
    if (this.stuck) dismissToast();
    this.teardown();
    this.currentDetail = detail;
    const preferred = this.app.dashboard.preferences.preferred_services;
    this.service =
      options.service ?? serviceFor(detail.episode, this.switchedTo ? [this.switchedTo, ...preferred] : preferred);
    this.launched = options.launch ?? false;
    this.stayHere = false;
    this.paused = false;
    this.credits = false;
    this.shell.setTitle(detail.episode.title, detail.episode.code);
    this.shell.open();
    this.showStage(detail);
    this.renderDetails(detail);
    this.focusMainControl();
    const opened = detail.official_links.find((l) => l.key === this.service);
    if (this.launched && opened) attempt(() => openStream(opened), `Could not open ${opened.provider}`);
  }

  private focusMainControl(): void {
    if (this.controls) this.controls.focus();
    else this.stage.querySelector<HTMLElement>(".btn-gold, button")?.focus({ preventScroll: true });
  }

  private returnFocus(): void {
    if (this.shell.dialog.open || (document.activeElement && document.activeElement !== document.body)) return;
    const card = document.querySelector<HTMLElement>(`main [data-episode="${this.currentDetail?.episode.id}"]`);
    (card ?? document.querySelector<HTMLElement>("main"))?.focus({ preventScroll: !card });
  }

  private keepFocus(): void {
    if (!this.shell.dialog.contains(document.activeElement)) this.focusMainControl();
  }

  private stepBack(): boolean {
    if (this.countdownTimer !== null) this.stay();
    else if (this.isFullscreen) this.setFullscreen(false);
    else return false;
    return true;
  }

  private stay(): void {
    const leavesFocusBehind = this.upNextBar.contains(document.activeElement);
    this.stayHere = true;
    this.cancelUpNext();
    this.refreshUpNext();
    if (leavesFocusBehind) this.focusMainControl();
  }

  private showStage(detail: EpisodeDetail): void {
    this.drawSwitcher(detail);
    const link = detail.official_links.find((l) => l.key === this.service);
    if (link && opensInBrowser(detail.episode, this.service)) {
      this.showHandoff(link, this.launched);
    } else if (this.service === OWN_FILE && detail.episode.local_file_path) {
      this.playLocal(detail.episode.local_file_path);
    } else {
      this.playFrom(playableSources(detail.sources));
    }
  }

  private drawSwitcher(detail: EpisodeDetail): void {
    const keys = watchPlaces(detail.episode);
    fill(
      this.switcher,
      ...keys.map((key) =>
        h(
          "button",
          {
            type: "button",
            "aria-pressed": String(key === this.service),
            "aria-label": `Watch on ${platformOf(key).name}`,
            title: `Watch on ${platformOf(key).name}`,
            on: {
              click: () => {
                if (key === this.service) return;
                this.switchedTo = key;
                this.open(this.currentDetail!, { service: key });
              },
            },
          },
          platformMark(key),
        ),
      ),
    );
    this.switcher.hidden = keys.length === 0;
  }

  private showHandoff(link: StreamLink, launched: boolean): void {
    const detail = this.currentDetail!;
    const canPlayHere = playableSources(detail.sources).length > 0;
    const finished = async () => {
      if (detail.next_episode_id) {
        await this.advanceToNextEpisode();
        return;
      }
      await api.setWatched(detail.episode.id, true);
      this.close();
    };
    fill(
      this.stage,
      h(
        "div",
        { class: "elsewhere" },
        h("h3", { class: "heading" }, launched ? `Now playing on ${link.provider}` : `Watch on ${link.provider}`),
        meta(
          launched
            ? "It opened in your browser. Come back here when the episode is over."
            : "This opens the exact episode in your browser. You may need to be signed in there.",
        ),
        link.note && meta(link.note),
        h(
          "div",
          { class: "actions" },
          button({
            label: launched ? "Open it again" : `Open ${link.provider}`,
            icon: "external",
            tone: launched ? "plain" : "gold",
            onClick: () => this.open(this.currentDetail!, { service: link.key, launch: true }),
          }),
          launched &&
            button({
              label: detail.next_episode_id ? "Finished, next episode" : "Finished",
              icon: "check",
              tone: "gold",
              onClick: finished,
            }),
          canPlayHere &&
            button({
              label: "Play here with YouTube",
              icon: "play",
              onClick: () => {
                this.switchedTo = IN_APP;
                this.open(this.currentDetail!, { service: IN_APP });
              },
            }),
        ),
      ),
    );
  }

  close(): void {
    this.shell.close();
  }

  private renderDetails(detail: EpisodeDetail): void {
    fill(
      this.details,
      ...episodeDetails(this.app, detail, this.controls !== null, {
        close: () => this.close(),
        next: () => this.advanceToNextEpisode(),
        reload: () => this.reloadDetails(detail.episode.id),
      }),
    );
  }

  private async reloadDetails(episodeId: string): Promise<void> {
    const fresh = await api.getEpisodeDetail(episodeId, this.app.query.order_mode);
    const before = this.currentDetail?.episode;
    if (before?.id !== episodeId) return;
    if (before.local_file_path !== fresh.episode.local_file_path) {
      this.open(fresh);
      return;
    }
    this.currentDetail = fresh;
    if (!this.source && !this.video) this.showStage(fresh);
    this.renderDetails(fresh);
  }

  private playFrom(sources: VideoSource[]): void {
    const episode = this.currentDetail!.episode;
    const [source, ...fallbacks] = sources;
    if (source) this.playYoutube(source, fallbacks);
    else if (episode.local_file_path) this.playLocal(episode.local_file_path);
    else this.showWatchElsewhere();
  }

  private playYoutube(source: VideoSource, fallbacks: VideoSource[], isRetry = false): void {
    const { episode } = this.currentDetail!;
    this.source = source;
    this.segment = segmentOf(source.start_sec, source.end_sec, episode.duration_sec);
    const session = this.session;
    const resumeAt = episode.watched ? 0 : Math.min(episode.position_sec, Math.max(0, this.segment.duration - 10));

    const mount = h("div", {});
    const tornadoes = swarm();
    this.entrance = startEntranceSound();
    const loading = h("div", { class: "stage-loading" }, tornadoes.element, h("strong", {}, "Ninja, go!"));
    const shield = h("button", {
      type: "button",
      class: "stage-shield",
      hidden: true,
      tabindex: "-1",
      "aria-hidden": "true",
      on: { click: () => this.toggle() },
    });
    fill(
      this.stage,
      h("div", { class: "stage-video" }, mount),
      shield,
      loading,
      this.upNextBar,
    );
    let stage: "loading" | "entering" | "open" = "loading";
    const revealVideo = () => {
      if (stage === "open") return;
      if (stage === "loading") this.entrance?.stop();
      stage = "open";
      loading.classList.add("is-gone");
      window.setTimeout(() => loading.remove(), EXPLOSION_MS);
    };
    const makeEntrance = async (yt: YoutubeApi, player: YoutubePlayer) => {
      if (prefersCalm()) {
        revealVideo();
        showPlaying(player);
        return;
      }
      stage = "entering";
      const curtain = { stayPaused: false };
      this.curtain = curtain;
      player.pauseVideo();
      this.entrance?.rush(ENTRANCE);
      loading.classList.add("is-entering");
      await tornadoes.enter();
      if (session !== this.session) return;
      this.curtain = null;
      revealVideo();
      if (curtain.stayPaused) {
        showPaused();
        return;
      }
      this.fadeInSound(player, session);
      if (player.getPlayerState() === yt.PlayerState.PLAYING) showPlaying(player);
      else player.playVideo();
    };
    const showPlaying = (player: YoutubePlayer) => {
      this.started = true;
      if (this.ticker === null) this.startTicker(session, finish);
      this.useRealDuration(source, player);
      this.setPaused(false);
      shield.hidden = false;
      if (document.activeElement?.localName === "iframe") this.controls?.focus();
      this.controls?.setPlaying(true);
    };
    const showPaused = () => {
      if (document.activeElement === shield) this.controls?.focus();
      shield.hidden = true;
      this.setPaused(true);
      this.controls?.setPlaying(false);
    };
    this.showControls(resumeAt, this.segment.duration);

    const switchTo = (sources: VideoSource[]) => {
      if (session !== this.session) return;
      this.teardown();
      this.playFrom(sources);
      this.keepFocus();
    };
    const finish = async () => {
      if (session !== this.session || !this.segment || this.ticker === null) return;
      this.stopTicker();
      this.started = false;
      this.yt?.pauseVideo();
      const { duration } = this.segment;
      await attempt(() => api.saveWatchProgress(episode.id, duration, duration), "Could not save progress");
      if (session !== this.session) return;
      await this.app.refresh();
      this.startUpNextCountdown();
    };

    loadYoutubeApi()
      .then((yt) => {
        if (session !== this.session) return;
        const player = mountYoutube(yt, mount, source, this.segment!.start + resumeAt, {
          onReady: () => {
            if (session !== this.session) return;
            this.yt = player;
            this.applyAudio();
            window.setTimeout(() => {
              const waiting = player.getPlayerState() === UNSTARTED || player.getPlayerState() === CUED;
              if (session !== this.session || stage !== "loading" || !waiting) return;
              revealVideo();
              showPaused();
            }, AUTOPLAY_GRACE_MS);
          },
          onError: ({ data }) => {
            if (session !== this.session) return;
            const canRetry = !isRetry && !PERMANENT_ERRORS.includes(data);
            if (!canRetry) switchTo(fallbacks);
            else {
              this.teardown();
              this.playYoutube(source, fallbacks, true);
              this.keepFocus();
            }
          },
          onStateChange: ({ data }) => {
            if (session !== this.session) return;
            if (data === yt.PlayerState.PLAYING) this.videoArrived();
            if (stage === "entering") return;
            if (data === yt.PlayerState.PLAYING) {
              if (stage === "loading") makeEntrance(yt, player);
              else showPlaying(player);
            } else if (data === yt.PlayerState.PAUSED) {
              showPaused();
              this.saveProgress();
            } else if (data === yt.PlayerState.ENDED) {
              finish();
            }
          },
        });
        this.startTicker(session, finish);
        window.setTimeout(() => {
          if (session !== this.session || this.arrived) return;
          revealVideo();
          showPaused();
          this.stuck = true;
          notify("YouTube is slow to answer. Press Play to try again.", true);
        }, LOADING_LIMIT_MS);
      })
      .catch(() => switchTo([]));
  }

  private showControls(position: number, duration: number): void {
    const { episode, prev_episode_id: previousId, next_episode_id: nextId } = this.currentDetail!;
    this.controls = createControls(episode.title, {
      toggle: () => this.toggle(),
      skip: (seconds) => this.seekTo(this.position() + seconds),
      seek: (target) => this.seekTo(target),
      volume: () => this.applyAudio(),
      fullscreen: () => this.setFullscreen(!this.isFullscreen),
      help: () => this.help.open(),
      previous: previousId ? () => void this.app.openEpisode(previousId) : null,
      next: nextId ? () => void attempt(() => this.advanceToNextEpisode()) : null,
    });
    this.controls.setTime(position, duration);
    this.controls.setFullscreen(this.isFullscreen);
    fill(this.controlsHost, this.controls.element);
    this.measureBar();
  }

  private useRealDuration(source: VideoSource, player: YoutubePlayer): void {
    if (source.end_sec) return;
    const length = Math.floor(player.getDuration());
    if (length > source.start_sec) this.segment = segmentOf(source.start_sec, length, length);
  }

  private startTicker(session: number, finish: () => void): void {
    let ticks = 0;
    let corrected = false;
    this.ticker = window.setInterval(() => {
      if (session !== this.session || !this.yt || !this.segment) return;
      if (this.yt.getPlayerState() !== window.YT?.PlayerState.PLAYING) return;
      const { start, end, duration } = this.segment;
      const current = this.yt.getCurrentTime();
      if (!Number.isFinite(current)) return;
      if (!corrected && this.source?.is_compilation && current < start - EARLY_START_SECONDS) {
        corrected = true;
        this.yt.seekTo(start, true);
        return;
      }
      const position = this.position();
      this.controls?.setTime(position, duration);
      this.updateCreditPrompt(position, duration);
      ticks += 1;
      if (ticks % SAVE_EVERY_TICKS === 0) this.saveProgress();
      if (this.source?.end_sec && current >= end - 1) finish();
    }, 1000);
  }

  private stopTicker(): void {
    if (this.ticker !== null) window.clearInterval(this.ticker);
    this.ticker = null;
  }

  private playLocal(path: string): void {
    const { episode } = this.currentDetail!;
    const session = this.session;
    const video = h("video", {
      autoplay: true,
      preload: "metadata",
      src: resolveLocalMediaSrc(path),
      on: {
        click: () => this.toggle(),
        loadedmetadata: () => {
          if (!episode.watched && episode.position_sec < video.duration - 5) video.currentTime = episode.position_sec;
          this.controls?.setTime(this.position(), this.length());
        },
        pause: () => {
          if (session !== this.session) return;
          this.setPaused(true);
          this.controls?.setPlaying(false);
          this.saveProgress();
        },
        play: () => {
          if (session !== this.session) return;
          this.started = true;
          this.setPaused(false);
          this.controls?.setPlaying(true);
        },
        timeupdate: () => {
          if (session !== this.session || video.ended) return;
          this.controls?.setTime(this.position(), this.length());
          this.updateCreditPrompt(video.currentTime, video.duration);
        },
        ended: () =>
          attempt(async () => {
            if (session !== this.session) return;
            this.started = false;
            const duration = Math.floor(video.duration);
            await api.saveWatchProgress(episode.id, duration, duration);
            await this.app.refresh();
            this.startUpNextCountdown();
          }),
      },
    });
    this.video = video;
    this.applyAudio();
    fill(this.stage, video, this.upNextBar);
    this.showControls(episode.watched ? 0 : episode.position_sec, episode.duration_sec);
    this.controls?.setPlaying(false);
    this.ticker = window.setInterval(() => this.saveProgress(), SAVE_EVERY_TICKS * 1000);
  }

  private showWatchElsewhere(): void {
    const { episode, official_links: links, sources } = this.currentDetail!;
    const blocked = sources.length > 0;
    fill(
      this.stage,
      h(
        "div",
        { class: "elsewhere" },
        h("h3", { class: "heading" }, blocked ? "YouTube will not play this one here" : "This one is on streaming"),
        meta(
          links.length > 0
            ? "These buttons open this exact episode in your browser. Some services need an account or are not in every country."
            : "Nobody has added a link for this episode yet. You can add one yourself.",
        ),
        h("div", { class: "streams" }, ...links.map(streamButton)),
        links.length === 0 &&
          button({
            label: "Add a link",
            icon: "plus",
            tone: "gold",
            onClick: () => {
              this.close();
              return this.app.editLinks(episode.id);
            },
          }),
        blocked && button({ label: "Try YouTube again", icon: "undo", onClick: () => this.open(this.currentDetail!) }),
      ),
    );
  }

  private position(): number {
    if (this.yt && this.segment) {
      const relative = this.yt.getCurrentTime() - this.segment.start;
      return Math.max(0, Math.min(this.segment.duration, Math.floor(relative)));
    }
    return Math.floor(this.video?.currentTime ?? 0);
  }

  private length(): number {
    if (this.segment) return this.segment.duration;
    return Math.floor(this.video?.duration || this.currentDetail!.episode.duration_sec);
  }

  private seekTo(position: number): void {
    const target = Math.max(0, Math.min(this.length() - 2, position));
    if (this.yt && this.segment) this.yt.seekTo(this.segment.start + target, true);
    else if (this.video) this.video.currentTime = target;
    else return;
    this.controls?.setTime(target, this.length());
    this.updateCreditPrompt(target, this.length());
  }

  private videoArrived(): void {
    this.arrived = true;
    if (!this.stuck) return;
    this.stuck = false;
    dismissToast();
  }

  private tryAgain(): void {
    const session = this.session;
    this.controls?.setPlaying(true);
    this.yt?.playVideo();
    window.setTimeout(
      () => {
        if (session === this.session && !this.arrived) this.open(this.currentDetail!, { service: this.service ?? undefined });
      },
      this.yt ? RETRY_MS : 0,
    );
  }

  private toggle(): void {
    if (this.stuck) {
      this.tryAgain();
      return;
    }
    if (this.curtain) {
      this.curtain.stayPaused = !this.curtain.stayPaused;
      this.controls?.setPlaying(!this.curtain.stayPaused);
      return;
    }
    if (this.video) {
      if (this.video.paused) attempt(() => this.video?.play(), "This video file could not play");
      else this.video.pause();
      return;
    }
    if (!this.yt) return;
    if (this.yt.getPlayerState() === window.YT?.PlayerState.PLAYING) this.yt.pauseVideo();
    else this.yt.playVideo();
  }

  private fadeInSound(player: YoutubePlayer, session: number): void {
    let step = 0;
    player.setVolume(0);
    const timer = window.setInterval(() => {
      step += 1;
      if (session !== this.session || step >= SOUND_FADE_STEPS) window.clearInterval(timer);
      if (session === this.session) player.setVolume((loadAudio().volume * step) / SOUND_FADE_STEPS);
    }, SOUND_FADE_STEP_MS);
  }

  private applyAudio(): void {
    const { volume, muted } = loadAudio();
    if (muted) this.entrance?.stop();
    if (this.video) {
      this.video.volume = volume / 100;
      this.video.muted = muted;
    }
    this.yt?.setVolume(volume);
    if (muted) this.yt?.mute();
    else this.yt?.unMute();
  }

  private saveProgress(): void {
    const episode = this.currentDetail?.episode;
    if (!episode || !this.started) return;
    api
      .saveWatchProgress(episode.id, this.position(), this.length())
      .then((result) => {
        episode.position_sec = result.position_sec;
        if (result.auto_marked_watched) return this.app.refresh();
      })
      .catch(() => {
        if (!this.saveFailed) notify("Your place in this episode is not being saved.", true);
        this.saveFailed = true;
      });
  }

  private async advanceToNextEpisode(): Promise<void> {
    const detail = this.currentDetail;
    const nextId = detail?.next_episode_id;
    if (!detail || !nextId || this.advancing) return;
    this.advancing = true;
    if (this.countdownTimer === null) this.saveProgress();
    this.cancelUpNext();
    try {
      if (!detail.episode.watched) await api.setWatched(detail.episode.id, true);
      await this.app.openEpisode(nextId, { launch: opensInBrowser(detail.episode, this.service) });
    } finally {
      this.advancing = false;
      this.refreshUpNext();
    }
  }

  private wake(): void {
    window.clearTimeout(this.idleTimer);
    const { classList } = this.shell.dialog;
    if (classList.contains("is-idle")) {
      classList.replace("is-idle", "is-waking");
      window.setTimeout(() => classList.remove("is-waking"), WAKE_GUARD_MS);
    }
    if (!this.isFullscreen || this.paused) return;
    this.idleTimer = window.setTimeout(() => this.shell.dialog.classList.add("is-idle"), HIDE_CONTROLS_MS);
  }

  private setPaused(paused: boolean): void {
    this.paused = paused;
    this.wake();
    if (!paused && this.countdownTimer !== null) this.cancelUpNext();
    this.refreshUpNext();
  }

  private updateCreditPrompt(position: number, duration: number): void {
    this.credits = inClosingCredits(position, duration);
    this.refreshUpNext();
  }

  private refreshUpNext(): void {
    const counting = this.countdownTimer !== null;
    const wanted = counting || this.credits;
    this.btnUpNextCancel.hidden = !counting;
    this.upNextBar.hidden = this.advancing || !this.currentDetail?.next_episode_id || !wanted;
  }

  private startUpNextCountdown(): void {
    const { autoplay_next: autoplay } = this.app.dashboard.preferences;
    if (this.advancing || this.stayHere || !this.currentDetail?.next_episode_id || !autoplay) return;
    this.cancelUpNext();
    let remaining = COUNTDOWN_SECONDS;
    const show = () => {
      this.upNextText.textContent = `Next episode in ${remaining}`;
      this.btnUpNextNow.style.setProperty("--count", String(1 - (remaining - 1) / COUNTDOWN_SECONDS));
    };
    show();
    this.btnUpNextNow.classList.add("is-counting");
    this.countdownTimer = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) show();
      else attempt(() => this.advanceToNextEpisode());
    }, 1000);
    this.refreshUpNext();
  }

  private cancelUpNext(): void {
    if (this.countdownTimer !== null) window.clearInterval(this.countdownTimer);
    this.countdownTimer = null;
    this.upNextText.textContent = "";
    this.btnUpNextNow.classList.remove("is-counting");
    this.btnUpNextNow.style.removeProperty("--count");
    this.btnUpNextCancel.hidden = true;
    this.upNextBar.hidden = true;
  }

  private measureBar(): void {
    if (this.isFullscreen) this.shell.dialog.style.setProperty("--bar", `${this.controlsHost.firstElementChild?.clientHeight ?? 0}px`);
  }

  private setFullscreen(enabled: boolean): void {
    if (enabled === this.isFullscreen) return;
    this.isFullscreen = enabled;
    this.shell.dialog.classList.toggle("is-fullscreen", enabled);
    this.controls?.setFullscreen(enabled);
    this.measureBar();
    this.wake();
    setWindowFullscreen(enabled).catch(() => undefined);
  }

  private onKey(event: KeyboardEvent): void {
    if (!this.shell.dialog.open || this.help.dialog.open || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Escape") {
      if (event.repeat || this.stepBack()) event.preventDefault();
      return;
    }
    const place = placeOf(event.target as Element, [this.stage, this.controlsHost], this.isFullscreen);
    const action = actionFor(event.key, place, event.repeat);
    if (!action || !this.perform(action)) return;
    event.preventDefault();
    this.wake();
  }

  private perform(action: PlayerAction): boolean {
    const { next_episode_id: nextId, prev_episode_id: previousId } = this.currentDetail!;
    if (action.do === "help") this.help.open();
    else if (action.do === "watched") this.details.querySelector<HTMLElement>("#player-watched")?.click();
    else if (action.do === "next" && nextId) attempt(() => this.advanceToNextEpisode());
    else if (action.do === "previous" && previousId) this.app.openEpisode(previousId);
    else if (!this.controls) return false;
    else if (action.do === "toggle") this.toggle();
    else if (action.do === "mute") this.controls.toggleMute();
    else if (action.do === "fullscreen") this.setFullscreen(!this.isFullscreen);
    else if (action.do === "volume") this.controls.changeVolume(action.by);
    else if (action.do === "skip") this.moveTo(this.position() + action.by);
    else if (action.do === "jump") this.moveTo(action.to * this.length());
    return true;
  }

  private moveTo(position: number): void {
    this.seekTo(position);
    const at = Math.max(0, Math.min(this.length() - 2, position));
    this.controls?.announce(`${formatDuration(at)} of ${formatDuration(this.length())}`);
  }

  private teardown(): void {
    this.saveProgress();
    this.session += 1;
    this.started = false;
    this.stuck = false;
    this.arrived = false;
    this.stopTicker();
    this.cancelUpNext();
    this.entrance?.stop();
    this.entrance = null;
    this.curtain = null;
    this.yt?.destroy();
    this.yt = null;
    this.video?.pause();
    this.video = null;
    this.source = null;
    this.segment = null;
    this.controls = null;
    fill(this.stage);
    fill(this.controlsHost);
  }
}
