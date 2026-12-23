import { api } from "../api";
import { seasonQuery, type App } from "../app";
import { HERO_MONASTERY_ART } from "../assets";
import { shortEraName } from "../format";
import { icon, type IconName } from "../icons";
import { loadAudio, saveAudio } from "../player/audio";
import type { Collection, Preferences } from "../types";
import { button, createDialog, field, isComplete, meta, panel, segmented, toggleRow } from "../ui/components";
import { fill, h } from "../ui/dom";
import { notify } from "../ui/feedback";
import { servicePicker } from "./servicePicker";

const DONE_KEY = "spinjitzu_onboarding_v1_done";
const STEPS = ["Welcome", "Your progress", "How you watch"];

const HIGHLIGHTS: [IconName, string, string][] = [
  ["play", "Watch", "Most episodes play right here. The rest open on the right page of Netflix or Tubi."],
  ["realms", "Explore", "Travel the 16 realms, or follow the whole story on one timeline."],
  ["toybox", "Collect", "Heroes unlock and level up as you watch."],
];

type ProgressChoice = "keep" | "spot" | "seasons";

export function needsOnboarding(): boolean {
  try {
    return localStorage.getItem(DONE_KEY) !== "true";
  } catch {
    return false;
  }
}

function markDone(): void {
  try {
    localStorage.setItem(DONE_KEY, "true");
  } catch {
    return;
  }
}

export function createOnboarding(app: App) {
  const shell = createDialog("onboarding-dialog", { tone: "red" });
  shell.dialog.addEventListener("close", markDone);

  return (): void => {
    const { dashboard } = app;
    const seasons = [...dashboard.collections].sort((a, b) => a.chronological_rank - b.chronological_rank);
    const checked = new Set(seasons.filter(isComplete).map((c) => c.id));
    const initiallyChecked = new Set(checked);
    const prefs: Preferences = { ...dashboard.preferences };
    const audio = loadAudio();
    let step = 0;
    let choice: ProgressChoice = "keep";
    let seasonId = dashboard.next_unwatched?.collection_id ?? seasons[0].id;
    let episodeId = "";

    const seasonsByEra = dashboard.eras.map((era) => ({ era, own: seasons.filter((c) => c.era_id === era.id) }));

    function navigation(nextLabel: string, onNext: () => unknown): HTMLElement {
      return h(
        "div",
        { class: "row-between dialog-foot" },
        step > 0
          ? button({ label: "Back", icon: "back", onClick: () => go(step - 1) })
          : button({ label: "Skip the tour", onClick: () => shell.close() }),
        button({ label: nextLabel, tone: "gold", icon: "forward", busyLabel: "Saving…", onClick: onNext }),
      );
    }

    function welcome(): (HTMLElement | false)[] {
      return [
        h(
          "div",
          { class: "hero hero-small" },
          h("img", { class: "hero-art", src: HERO_MONASTERY_ART, alt: "" }),
          h("div", { class: "hero-content" }, h("p", { class: "hero-title" }, `All ${dashboard.total_episodes} Ninjago episodes, in order`)),
        ),
        h(
          "div",
          { class: "highlights" },
          ...HIGHLIGHTS.map(([name, title, text]) =>
            h("div", { class: "highlight" }, icon(name, 28), h("strong", {}, title), meta(text)),
          ),
        ),
        navigation("Set up my progress", () => go(1)),
      ];
    }

    function spotPicker(): HTMLElement {
      const episodes = h("select", { class: "input", on: { change: () => (episodeId = episodes.value) } });
      const load = async () => {
        episodeId = "";
        const wanted = seasonId;
        const { items } = await api.queryEpisodes(seasonQuery(wanted));
        if (wanted !== seasonId) return;
        fill(episodes, ...items.map((ep) => h("option", { value: ep.id }, `${ep.episode_number}. ${ep.title}`)));
        const next = dashboard.next_unwatched;
        episodeId = next?.collection_id === wanted ? next.id : items[0].id;
        episodes.value = episodeId;
      };
      const season = h(
        "select",
        {
          class: "input",
          on: {
            change: () => {
              seasonId = season.value;
              load().catch((e) => notify(String(e), true));
            },
          },
        },
        ...seasonsByEra.map(({ era, own }) =>
          h("optgroup", { label: shortEraName(era) }, ...own.map((c) => h("option", { value: c.id }, c.title))),
        ),
      );
      season.value = seasonId;
      load().catch((e) => notify(String(e), true));
      return panel(
        null,
        {},
        field("spot-season", "Season", season),
        field("spot-episode", "Episode you want to watch next", episodes),
        h("p", { class: "callout" }, "Everything before this episode becomes watched. This episode and everything after it becomes not watched."),
      );
    }

    function seasonCheck(col: Collection): HTMLElement {
      const input = h("input", {
        type: "checkbox",
        checked: checked.has(col.id),
        on: { change: () => (input.checked ? checked.add(col.id) : checked.delete(col.id)) },
      });
      return h("label", { class: "check-row" }, input, h("span", {}, col.title));
    }

    function seasonPicker(): HTMLElement {
      return h(
        "div",
        { class: "stack" },
        ...seasonsByEra.map(({ era, own }) => {
          const list = h("div", { class: "check-grid" }, ...own.map(seasonCheck));
          return panel(
            shortEraName(era),
            {
              action: button({
                label: "Select all",
                small: true,
                onClick: () => {
                  own.forEach((c) => checked.add(c.id));
                  fill(list, ...own.map(seasonCheck));
                },
              }),
            },
            list,
          );
        }),
      );
    }

    function progress(): (HTMLElement | false)[] {
      const picker = h("div", {});
      const draw = () =>
        fill(picker, choice === "spot" ? spotPicker() : choice === "seasons" ? seasonPicker() : meta(keepText));
      const watched = dashboard.watched_episodes;
      const keepText =
        watched > 0
          ? `Your ${watched} watched episodes stay as they are.`
          : "You will start at the very first episode, Way of the Ninja.";
      draw();
      return [
        segmented(
          "Where are you in the show?",
          [
            { id: "keep", label: watched > 0 ? "Keep my progress" : "I am new here" },
            { id: "spot", label: "Pick my spot" },
            { id: "seasons", label: "Pick watched seasons" },
          ],
          choice,
          (id) => {
            choice = id;
            draw();
          },
        ),
        picker,
        navigation("Next", () => {
          if (choice === "spot" && !episodeId) throw new Error("Pick an episode first.");
          go(2);
        }),
      ];
    }

    function style(): (HTMLElement | false)[] {
      const services = panel(
        "Where do you like to watch?",
        {},
        servicePicker(prefs.preferred_services, (keys) => (prefs.preferred_services = keys)),
      );
      const volume = h("input", {
        type: "range",
        min: "0",
        max: "100",
        value: String(audio.volume),
        "aria-label": "Starting volume",
        on: { input: () => (audio.volume = Number(volume.value)) },
      });
      return [
        services,
        panel(
          null,
          {},
          h(
            "div",
            { class: "setting-row" },
            h("span", {}, "Episode order"),
            segmented(
              "Episode order",
              [
                { id: "chronological", label: "Story (best)", icon: "codex" },
                { id: "release", label: "Release", icon: "calendar" },
              ],
              prefs.order_mode,
              (mode) => (prefs.order_mode = mode),
            ),
          ),
          toggleRow("Play the next episode automatically", prefs.autoplay_next, (on) => (prefs.autoplay_next = on)),
          toggleRow("Calm mode (less animation)", prefs.reduced_motion, (on) => (prefs.reduced_motion = on)),
          h("div", { class: "setting-row" }, h("span", {}, "Starting volume"), volume),
        ),
        navigation("Start watching", finish),
      ];
    }

    async function finish(): Promise<void> {
      saveAudio({ volume: audio.volume, muted: audio.volume === 0 });
      await api.updatePreferences(prefs);
      app.query.order_mode = prefs.order_mode;
      if (choice === "spot") await api.markWatchedBeforeEpisode(episodeId);
      if (choice === "seasons") {
        for (const { id } of seasons) {
          if (checked.has(id) !== initiallyChecked.has(id)) await api.setCollectionWatched(id, checked.has(id));
        }
      }
      shell.close();
      await app.refresh();
      app.query = seasonQuery(app.dashboard.next_unwatched?.collection_id ?? "all", prefs.order_mode);
      app.show("home");
      notify("You are all set. Welcome to Spinjitzu Atlas!");
    }

    function go(to: number): void {
      step = to;
      shell.setTitle(STEPS[step], `Step ${step + 1} of ${STEPS.length}`);
      fill(shell.body, ...[welcome, progress, style][step]());
      shell.open();
    }

    go(0);
  };
}
