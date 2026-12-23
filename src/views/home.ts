import { api } from "../api";
import type { App } from "../app";
import { eraBanner, eraTone, getNinjaRank, HERO_MONASTERY_ART } from "../assets";
import { formatDuration, shortEraName, shortHeroName } from "../format";
import { platformMarks } from "../platforms";
import type { CharacterSummary, EpisodeCard, EraSummary } from "../types";
import { actions, button, meta, panel, portrait, progressBar } from "../ui/components";
import { fill, h } from "../ui/dom";
import { attempt } from "../ui/feedback";
import { episodeRow, watchButton } from "./episodeCard";
import { monasteryScene } from "./monastery";

const UP_NEXT_COUNT = 5;

function hero(app: App, spotlight: EpisodeCard | null): HTMLElement {
  const { dashboard } = app;
  const rank = getNinjaRank(dashboard.watched_episodes);
  const content = spotlight
    ? [
        h("p", { class: "hero-kicker" }, spotlight.position_sec > 0 ? "Pick up where you left off" : "Your next episode"),
        h("h1", { class: "hero-title" }, spotlight.title),
        h(
          "div",
          { class: "hero-meta" },
          h("span", {}, `${spotlight.collection_title} · Episode ${spotlight.episode_number} · ${formatDuration(spotlight.duration_sec)}`),
          platformMarks(spotlight.platforms),
        ),
        h("p", { class: "hero-text" }, spotlight.synopsis),
        actions(
          watchButton(app, spotlight),
          button({ label: "Episode details", onClick: () => app.openEpisode(spotlight.id) }),
        ),
      ]
    : [
        h("h1", { class: "hero-title" }, "You finished all of Ninjago!"),
        h("p", { class: "hero-text" }, `${dashboard.total_episodes} episodes watched. You are a ${rank.title}.`),
      ];
  return h(
    "section",
    { class: "hero" },
    h(
      "div",
      { class: "hero-view", "aria-hidden": "true" },
      h(
        "div",
        { class: "hero-scene" },
        h("img", { src: HERO_MONASTERY_ART, alt: "", fetchpriority: "high" }),
        monasteryScene(),
      ),
    ),
    h("div", { class: "hero-content" }, ...content),
  );
}

function upNext(app: App, spotlight: EpisodeCard | null): HTMLElement {
  const list = h("div", { class: "stack" });
  attempt(async () => {
    const page = await api.queryEpisodes({
      search: "",
      era_id: "all",
      collection_id: "all",
      kind: "all",
      watched_filter: "unwatched",
      order_mode: app.query.order_mode,
      page: 1,
      page_size: UP_NEXT_COUNT + 1,
    });
    const started = app.dashboard.continue_watching.filter((ep) => ep.id !== spotlight?.id);
    const seen = new Set([spotlight?.id, ...started.map((ep) => ep.id)]);
    const queue = [...started, ...page.items.filter((ep) => !seen.has(ep.id))].slice(0, UP_NEXT_COUNT);
    fill(list, ...(queue.length > 0 ? queue.map((ep) => episodeRow(app, ep)) : [meta("Nothing left in the queue.")]));
  }, "Could not load your queue");
  return panel(
    "Up next",
    { action: button({ label: "All episodes", small: true, onClick: () => app.show("browse") }) },
    list,
  );
}

function squadMember(app: App, item: CharacterSummary): HTMLElement {
  return h(
    "button",
    {
      type: "button",
      class: "squad-member",
      "aria-label": `${item.character.name}, level ${item.level}`,
      on: { click: () => app.openCharacter(item.character.id) },
    },
    portrait(item.character, "fill"),
    h("span", { class: "level" }, `Lv ${item.level}`),
    h("strong", {}, shortHeroName(item.character.name)),
  );
}

function squad(app: App): HTMLElement {
  const unlocked = app.characters.filter((c) => c.unlocked);
  const next = app.characters.find((c) => !c.unlocked);
  return panel(
    "Your ninja squad",
    { action: button({ label: "Toybox", small: true, onClick: () => app.show("characters") }) },
    unlocked.length > 0
      ? h("div", { class: "squad" }, ...unlocked.slice(0, 6).map((item) => squadMember(app, item)))
      : meta("Watch your first episode to unlock Kai, Jay, Zane, Cole and Nya."),
    next &&
      h(
        "div",
        { class: "next-unlock" },
        h("span", { class: "is-silhouette" }, portrait(next.character, "s")),
        meta("Next hero: watch ", h("strong", {}, next.character.first_appearance.split("—")[0].trim())),
      ),
  );
}

function eraCard(app: App, era: EraSummary): HTMLElement {
  return h(
    "button",
    { type: "button", class: `era-card tone-${eraTone(era.id)}`, on: { click: () => app.openEra(era.id) } },
    h("img", { src: eraBanner(era.id), alt: "", loading: "lazy" }),
    h(
      "span",
      { class: "era-card-body" },
      h("strong", {}, shortEraName(era)),
      h("span", { class: "meta" }, `${era.years} · ${era.watched_episodes} of ${era.total_episodes} watched`),
      progressBar(era.watched_episodes, era.total_episodes, `${shortEraName(era)} progress`),
    ),
  );
}

export function renderHome(host: HTMLElement, app: App): void {
  const spotlight = app.dashboard.continue_watching[0] ?? app.dashboard.next_unwatched;
  fill(
    host,
    hero(app, spotlight),
    h("div", { class: "columns" }, upNext(app, spotlight), squad(app)),
    h("h2", { class: "heading" }, "The four eras"),
    h("div", { class: "era-grid" }, ...app.dashboard.eras.map((era) => eraCard(app, era))),
  );
}
