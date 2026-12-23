import { eraBanner, seasonBackdrop } from "../assets";
import type { App } from "../app";
import { isMainStory, SIDE_QUESTS, WHAT_COMES_NEXT } from "../data/timeline";
import { shortEraName } from "../format";
import { icon } from "../icons";
import type { Collection, EraSummary, OrderMode } from "../types";
import {
  actions,
  button,
  inspector,
  isComplete,
  meta,
  pill,
  progressBar,
  revealInspector,
  seasonArt,
  segmented,
  toggleRow,
} from "../ui/components";
import { fill, h } from "../ui/dom";
import { prefersCalm } from "../ui/feedback";
import { seasonMarkButtons } from "./browse";

const view = {
  showSideQuests: true,
  order: "chronological" as OrderMode,
  selectedId: null as string | null,
  collapsed: new Set<string>(),
};

export function renderTimeline(host: HTMLElement, app: App): void {
  const { eras, collections } = app.dashboard;
  const rank = (c: Collection) => (view.order === "chronological" ? c.chronological_rank : c.release_rank);
  const ordered = [...collections].sort((a, b) => rank(a) - rank(b));
  const main = ordered.filter(isMainStory);
  const nextUp = main.find((c) => !isComplete(c)) ?? main[0];
  const selected = ordered.find((c) => c.id === view.selectedId) ?? nextUp;
  const redraw = () => renderTimeline(host, app);

  const parentOf = (c: Collection) => {
    const quest = SIDE_QUESTS[c.id];
    return (view.order === "release" && quest?.releaseParentId) || quest?.parentId || main[0]?.id;
  };

  const choose = (col: Collection) => {
    view.selectedId = col.id;
    redraw();
    host.querySelector<HTMLElement>(`[data-stop="${col.id}"]`)?.focus({ preventScroll: true });
    revealInspector(host);
  };

  function stop(col: Collection, step: number): HTMLElement {
    const done = isComplete(col);
    const isNext = col === nextUp && !done;
    const sides = ordered.filter((c) => !isMainStory(c) && parentOf(c) === col.id);
    return h(
      "li",
      { class: "stop" },
      h(
        "button",
        {
          type: "button",
          class: `stop-main${done ? " is-done" : ""}${isNext ? " is-next" : ""}`,
          "aria-pressed": String(col === selected),
          data: { stop: col.id },
          on: { click: () => choose(col) },
        },
        h("span", { class: "step" }, done ? icon("check", 16) : step),
        seasonArt(col, "stop-art"),
        h(
          "span",
          { class: "list-row-text" },
          h("strong", {}, col.title),
          h("span", { class: "meta" }, `${col.release_year} · ${col.watched_episodes} of ${col.total_episodes} watched`),
        ),
        isNext && pill("Next up", "gold"),
      ),
      view.showSideQuests &&
        sides.length > 0 &&
        h(
          "div",
          { class: "side-quests" },
          ...sides.map((side) =>
            h(
              "button",
              {
                type: "button",
                class: `side-quest${SIDE_QUESTS[side.id]?.canon ? " is-canon" : ""}`,
                "aria-pressed": String(side === selected),
                data: { stop: side.id },
                on: { click: () => choose(side) },
              },
              icon(isComplete(side) ? "check" : SIDE_QUESTS[side.id]?.canon ? "link" : "leaf", 16),
              h("span", {}, side.title),
              h("span", { class: "meta" }, `${side.watched_episodes}/${side.total_episodes}`),
            ),
          ),
        ),
    );
  }

  function eraSection(era: EraSummary): HTMLElement | false {
    const own = main.filter((c) => c.era_id === era.id);
    if (own.length === 0) return false;
    return h(
      "details",
      {
        class: "era-section",
        open: !view.collapsed.has(era.id),
        on: {
          toggle: (event) => {
            if ((event.target as HTMLDetailsElement).open) view.collapsed.delete(era.id);
            else view.collapsed.add(era.id);
          },
        },
      },
      h(
        "summary",
        { style: { "--art": `url("${eraBanner(era.id)}")` } },
        h("strong", {}, shortEraName(era)),
        h("span", {}, era.years),
        pill(`${era.watched_episodes} of ${era.total_episodes}`),
      ),
      h("ol", { class: "stops" }, ...own.map((col) => stop(col, main.indexOf(col) + 1))),
    );
  }

  function details(col: Collection): HTMLElement {
    const quest = SIDE_QUESTS[col.id];
    const next = WHAT_COMES_NEXT[col.id];
    return inspector(
      col.title,
      h("img", { class: "art", src: seasonBackdrop(col.id, col.era_id), alt: "" }),
      h(
        "div",
        { class: "chips" },
        pill(isMainStory(col) ? "Main story" : (quest?.label ?? "Optional"), isMainStory(col) ? "gold" : quest?.canon ? "blue" : "green"),
        pill(`${col.release_year} · ${col.total_episodes} episodes`, "blue"),
      ),
      h("p", {}, quest?.hook ?? col.synopsis),
      progressBar(col.watched_episodes, col.total_episodes, `${col.title} watched`),
      meta(`${col.watched_episodes} of ${col.total_episodes} watched`),
      button({ label: "Watch episodes", icon: "play", tone: "gold", onClick: () => app.openCollection(col.id) }),
      ...seasonMarkButtons(app, col),
      next && h("p", { class: "callout" }, h("strong", {}, "What comes next: "), next),
    );
  }

  fill(
    host,
    h(
      "div",
      { class: "toolbar" },
      h(
        "div",
        { class: "toolbar-row" },
        segmented(
          "Timeline order",
          [
            { id: "chronological", label: "Story order", icon: "codex" },
            { id: "release", label: "Release order", icon: "calendar" },
          ],
          view.order,
          (order) => {
            view.order = order;
            redraw();
          },
        ),
        toggleRow("Show side quests", view.showSideQuests, (on) => {
          view.showSideQuests = on;
          redraw();
        }),
        actions(
          button({
            label: "Jump to next up",
            icon: "target",
            onClick: () => {
              view.collapsed.delete(nextUp.era_id);
              choose(nextUp);
              host
                .querySelector(`[data-stop="${nextUp.id}"]`)
                ?.scrollIntoView({ behavior: prefersCalm() ? "auto" : "smooth", block: "center" });
            },
          }),
        ),
      ),
    ),
    h("div", { class: "with-inspector" }, h("div", { class: "stack" }, ...eras.map(eraSection)), selected && details(selected)),
  );
}
