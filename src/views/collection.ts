import type { App } from "../app";
import { icon } from "../icons";
import {
  countOwned,
  figureThumbnail,
  filterFigures,
  loadMinifigures,
  OTHERS,
  ownedFigures,
  toggleOwned,
  type FigureFilter,
  type Minifigure,
  type MinifigureCollection,
} from "../minifigures";
import { button, emptyState, meta, progressBar, searchInput, segmented, select } from "../ui/components";
import { fill, h } from "../ui/dom";
import { attempt, burstStuds } from "../ui/feedback";

const PAGE_SIZE = 48;
const everything: FigureFilter = { text: "", hero: "all", owned: "all" };

export function figureCard(all: MinifigureCollection, figure: Minifigure, onToggle?: () => void): HTMLElement {
  const [first, ...others] = figure.sets;
  const placeholder = () => h("span", { class: "figure-missing" }, icon("toybox", 48));
  const image =
    figure.image &&
    h("img", {
      src: figureThumbnail(figure.image),
      alt: "",
      loading: "lazy",
      decoding: "async",
      on: {
        error: () => {
          if (!image) return;
          if (image.getAttribute("src") !== figure.image) image.setAttribute("src", figure.image!);
          else image.replaceWith(placeholder());
        },
      },
    });
  const own = h(
    "button",
    {
      type: "button",
      class: "own-btn",
      "aria-pressed": String(ownedFigures().has(figure.id)),
      "aria-label": `I own ${figure.name}`,
      title: "I own it",
      on: {
        click: () => {
          const owned = toggleOwned(figure.id);
          own.setAttribute("aria-pressed", String(owned));
          if (owned) burstStuds(own);
          onToggle?.();
        },
      },
    },
    icon("star", 20),
  );
  return h(
    "article",
    { class: "figure" },
    h("div", { class: "figure-art" }, image || placeholder(), own),
    h("h3", { class: "tile-title" }, figure.name),
    h(
      "p",
      { class: "meta", title: figure.sets.map((num) => `${num.replace(/-1$/, "")} ${all.sets[num]}`).join("\n") },
      `${figure.year} · ${all.sets[first]}${others.length > 0 ? ` and ${others.length} more` : ""}`,
    ),
  );
}

export function createCollectionView(app: App) {
  const host = h("div", { class: "stack-lg" });
  let filter: FigureFilter = { ...everything };

  async function draw(): Promise<void> {
    const all = await loadMinifigures();
    const score = h("div", { class: "score" });
    const grid = h("div", { class: "figure-grid" });
    const foot = h("div", { class: "pager pager-center" });
    let shown = 0;
    let matches: Minifigure[] = [];

    const drawScore = () => {
      const scope = filter.hero === "all" ? all.figures : filterFigures(all, { ...everything, hero: filter.hero }, new Set());
      const owned = countOwned(scope, ownedFigures());
      fill(
        score,
        h("strong", {}, `${owned.toLocaleString()} of ${scope.length.toLocaleString()} collected`),
        progressBar(owned, scope.length, "Minifigures collected"),
      );
    };
    const more = () => {
      const cards = matches.slice(shown, shown + PAGE_SIZE).map((f) => figureCard(all, f, drawScore));
      const continuing = foot.contains(document.activeElement);
      grid.append(...cards);
      if (continuing) cards[0]?.querySelector<HTMLElement>(".own-btn")?.focus();
      shown = Math.min(matches.length, shown + PAGE_SIZE);
      fill(
        foot,
        shown < matches.length
          ? button({ label: `Show more (${(matches.length - shown).toLocaleString()} left)`, onClick: more })
          : meta(`${matches.length.toLocaleString()} ${matches.length === 1 ? "minifigure" : "minifigures"}`),
      );
    };
    const apply = (change: Partial<FigureFilter>) => {
      filter = { ...filter, ...change };
      matches = filterFigures(all, filter, ownedFigures());
      shown = 0;
      fill(grid);
      drawScore();
      if (matches.length > 0) more();
      else fill(foot, emptyState("No minifigure matches. Try fewer words or another hero."));
    };

    const heroes = app.characters
      .map((c) => c.character)
      .filter((ch) => all.figures.some((f) => f.hero === ch.id))
      .map((ch) => [ch.id, ch.name] as const);
    fill(
      host,
      h(
        "div",
        { class: "toolbar-row" },
        searchInput("Search by name, set, number or year", filter.text, (text) => apply({ text })),
        select("Hero", [["all", "Everyone"], ...heroes, [OTHERS, "Villains, villagers and more"]], filter.hero, (hero) => apply({ hero })),
        segmented(
          "Collection",
          [
            { id: "all", label: "All" },
            { id: "owned", label: "Mine", icon: "star" },
            { id: "missing", label: "Missing" },
          ],
          filter.owned,
          (owned) => apply({ owned }),
        ),
      ),
      score,
      grid,
      foot,
      meta(
        `Minifigure data and pictures: Rebrickable, ${all.updated_at}. `,
        "Includes sets, polybags and The LEGO Ninjago Movie.",
      ),
    );
    apply({});
  }

  return {
    host,
    render: () => attempt(draw, "Could not open the minifigures"),
    showHero: (hero: string) => {
      filter = { ...everything, hero };
    },
  };
}
