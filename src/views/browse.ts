import { icon } from "../icons";
import { api } from "../api";
import type { App } from "../app";
import { shortEraName } from "../format";
import type { CatalogPage, Collection } from "../types";
import {
  actions,
  button,
  emptyState,
  isComplete,
  meta,
  progressBar,
  searchInput,
  seasonArt,
  segmented,
  select,
  skeletonGrid,
  staggered,
} from "../ui/components";
import { fill, h } from "../ui/dom";
import { attempt, burstStuds, endEntrance, playEntrance, prefersCalm } from "../ui/feedback";
import { episodeTile } from "./episodeCard";

const ALL_PAGE_SIZE = 12;
const SEASON_PAGE_SIZE = 50;

const STATUS_FILTERS = [
  ["all", "Any status"],
  ["unwatched", "To watch"],
  ["in_progress", "Started"],
  ["watched", "Watched"],
  ["available", "Plays in the app"],
  ["unavailable", "On streaming only"],
] as const;

const KIND_FILTERS = [
  ["all", "Any type"],
  ["season", "Seasons"],
  ["special", "Specials"],
  ["short", "Shorts"],
  ["miniseries", "Miniseries"],
] as const;

export function seasonMarkButtons(app: App, col: Collection): HTMLElement[] {
  const done = isComplete(col);
  return [
    button({
      label: done ? "Unmark season" : "Mark season watched",
      icon: done ? "undo" : "check",
      tone: done ? "plain" : "green",
      onClick: async (event) => {
        if (!done) burstStuds(event.currentTarget as Element);
        await api.setCollectionWatched(col.id, !done);
        await app.refresh();
      },
    }),
    button({
      label: "Mark this and earlier",
      onClick: async () => {
        await api.markWatchedUpToCollection(col.id);
        await app.refresh();
      },
    }),
  ];
}

export function createBrowseView(host: HTMLElement, app: App) {
  const results = h("div", { class: "stack-lg" });
  let request = 0;

  const isFiltered = () => {
    const { search, kind, watched_filter, collection_id, era_id } = app.query;
    return Boolean(search) || [kind, watched_filter, collection_id, era_id].some((v) => v !== "all");
  };

  const update = (change: Partial<App["query"]>, redrawToolbar = false, animate = true) => {
    Object.assign(app.query, { page: 1 }, change);
    if (redrawToolbar) render(animate);
    else load(animate);
  };

  const pickSeason = (id: string) => update({ collection_id: id }, true);

  function seasonChip(col: Collection): HTMLElement {
    const active = app.query.collection_id === col.id;
    return h(
      "button",
      {
        type: "button",
        class: `season-chip${isComplete(col) ? " is-done" : ""}`,
        "aria-pressed": String(active),
        tabindex: "-1",
        on: { click: () => pickSeason(active ? "all" : col.id) },
      },
      seasonArt(col),
      h("strong", {}, col.code),
      h("span", { class: "season-chip-title" }, col.title.replace(/^(Season \d+|Dragons Rising) ?[:—] /, "")),
      progressBar(col.watched_episodes, col.total_episodes, `${col.title} watched`),
    );
  }

  function seasonRail(shown: Collection[]): HTMLElement {
    const chips = shown.map(seasonChip);
    const settle = (chip: HTMLElement | undefined) => {
      for (const one of chips) one.tabIndex = one === chip ? 0 : -1;
    };
    settle(chips.find((chip) => chip.getAttribute("aria-pressed") === "true") ?? chips[0]);
    return h(
      "div",
      {
        class: "season-rail",
        role: "group",
        "aria-label": "Seasons and specials. Use the arrow keys to move.",
        on: {
          keydown: (event) => {
            const at = chips.indexOf(document.activeElement as HTMLElement);
            const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: chips.length - 1 }[event.key];
            const chip = to === undefined ? undefined : chips[to];
            if (at < 0 || !chip) return;
            event.preventDefault();
            settle(chip);
            chip.focus();
          },
        },
      },
      ...chips,
    );
  }

  const slide = (name: "back" | "forward", label: string, direction: 1 | -1) =>
    h(
      "button",
      {
        type: "button",
        class: "icon-btn season-slide",
        "aria-label": label,
        title: label,
        on: {
          click: () => {
            const rail = host.querySelector<HTMLElement>(".season-rail");
            rail?.scrollBy({ left: direction * rail.clientWidth * 0.8, behavior: prefersCalm() ? "auto" : "smooth" });
          },
        },
      },
      icon(name),
    );

  function toolbar(): HTMLElement {
    const { eras } = app.dashboard;
    const rank = app.query.order_mode === "release" ? "release_rank" : "chronological_rank";
    const collections = [...app.dashboard.collections].sort((a, b) => a[rank] - b[rank]);
    const shown = collections.filter((c) => app.query.era_id === "all" || c.era_id === app.query.era_id);
    return h(
      "div",
      { class: "toolbar" },
      h(
        "div",
        { class: "toolbar-row" },
        searchInput("Search episodes and seasons", app.query.search ?? "", (search) => {
          endEntrance(host);
          update(search ? { search, collection_id: "all", era_id: "all" } : { search }, Boolean(search) && isFiltered(), false);
        }),
        select("Status", STATUS_FILTERS, app.query.watched_filter ?? "all", (v) => update({ watched_filter: v })),
        select("Type", KIND_FILTERS, app.query.kind ?? "all", (v) => update({ kind: v })),
        segmented(
          "Order",
          [
            { id: "chronological", label: "Story order", icon: "codex" },
            { id: "release", label: "Release order", icon: "calendar" },
          ],
          app.query.order_mode,
          (order_mode) =>
            attempt(async () => {
              app.query.order_mode = order_mode;
              await api.updatePreferences({ ...app.dashboard.preferences, order_mode });
              await app.refresh();
            }),
        ),
      ),
      segmented(
        "Era",
        [{ id: "all", label: "All eras" }, ...eras.map((e) => ({ id: e.id, label: shortEraName(e) }))],
        app.query.era_id ?? "all",
        (era_id) => update({ era_id, collection_id: "all" }, true),
      ),
      shown.length > 0 && app.query.collection_id !== shown[0].id && button({
        label: app.query.era_id && app.query.era_id !== "all" ? "First season of this era" : "Go to the very first season",
        icon: "previous",
        small: true,
        onClick: () => {
          update({ collection_id: shown[0].id }, true);
          host.querySelector<HTMLElement>('.season-chip[aria-pressed="true"]')?.focus({ preventScroll: true });
        },
      }),
      h(
        "div",
        { class: "season-nav" },
        slide("back", "Earlier seasons", -1),
        seasonRail(shown),
        slide("forward", "Later seasons", 1),
      ),
    );
  }

  function resultsHeader(page: CatalogPage): HTMLElement {
    const season = app.dashboard.collections.find((c) => c.id === app.query.collection_id);
    return h(
      "div",
      { class: "row-between" },
      h(
        "div",
        {},
        season && h("h2", { class: "heading" }, season.title),
        meta(season ? `${season.watched_episodes} of ${season.total_episodes} watched` : `${page.total} episodes`),
      ),
      actions(
        ...(season ? seasonMarkButtons(app, season) : []),
        isFiltered() &&
          button({
            label: "Show everything",
            onClick: () => {
              update({ search: "", era_id: "all", collection_id: "all", kind: "all", watched_filter: "all" }, true);
              host.querySelector<HTMLElement>(".input-search")?.focus({ preventScroll: true });
            },
          }),
      ),
    );
  }

  function pager(page: CatalogPage): HTMLElement | false {
    const go = (to: number) => {
      app.query.page = to;
      load(true);
      host.scrollIntoView({ block: "start" });
    };
    return (
      page.total_pages > 1 &&
      h(
        "nav",
        { class: "pager", "aria-label": "Episode pages" },
        button({ label: "Previous", icon: "back", disabled: page.page <= 1, onClick: () => go(page.page - 1) }),
        meta(`Page ${page.page} of ${page.total_pages}`),
        button({ label: "Next", icon: "forward", disabled: page.page >= page.total_pages, onClick: () => go(page.page + 1) }),
      )
    );
  }

  async function load(animate = false): Promise<void> {
    const current = ++request;
    app.query.page_size = app.query.collection_id === "all" ? ALL_PAGE_SIZE : SEASON_PAGE_SIZE;
    if (!results.firstChild) fill(results, skeletonGrid("episode-grid", 6));
    await attempt(async () => {
      const page = await api.queryEpisodes(app.query);
      if (current !== request) return;
      fill(
        results,
        resultsHeader(page),
        page.items.length > 0
          ? h("div", { class: "episode-grid" }, ...page.items.map((ep, i) => staggered(episodeTile(app, ep), i)))
          : emptyState("No episodes match. Try a different word or show everything."),
        pager(page),
      );
      if (animate) playEntrance(results);
      else endEntrance(results);
    }, "Could not load episodes");
  }

  function render(animate = false): Promise<void> {
    const railScroll = host.querySelector(".season-rail")?.scrollLeft ?? 0;
    const searching = document.activeElement?.classList.contains("input-search");
    fill(host, toolbar(), results);
    const rail = host.querySelector<HTMLElement>(".season-rail");
    const active = rail?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (rail) rail.scrollLeft = active ? active.offsetLeft - rail.clientWidth / 2 + active.offsetWidth / 2 : railScroll;
    if (searching) {
      const input = host.querySelector<HTMLInputElement>(".input-search");
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length);
    }
    return load(animate);
  }

  function toolbarKeepingScroll(): HTMLElement {
    const left = host.querySelector(".season-rail")?.scrollLeft ?? 0;
    const bar = toolbar();
    requestAnimationFrame(() => {
      const rail = bar.querySelector(".season-rail");
      if (rail) rail.scrollLeft = left;
    });
    return bar;
  }

  const refresh = () => {
    fill(host, toolbarKeepingScroll(), results);
    return load();
  };

  return { render, refresh };
}
