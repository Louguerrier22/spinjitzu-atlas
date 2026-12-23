import { api } from "../api";
import type { App } from "../app";
import { countOwned, loadMinifigures, ownedFigures } from "../minifigures";
import type { CharacterSummary } from "../types";
import {
  actions,
  button,
  createDialog,
  emptyState,
  meta,
  panel,
  portrait,
  progressBar,
  searchInput,
  segmented,
  staggered,
} from "../ui/components";
import { fill, h } from "../ui/dom";
import { attempt, endEntrance, playEntrance, prefersCalm } from "../ui/feedback";
import { createCollectionView, figureCard } from "./collection";
import { shades, spinIn, vortex } from "../ui/spinjitzu";

const FIGURES_IN_PROFILE = 6;

const FACTIONS = [
  { id: "all", label: "Everyone" },
  { id: "ninja", label: "Ninja" },
  { id: "dragons rising", label: "Dragons Rising" },
  { id: "monastery", label: "Monastery" },
  { id: "villain", label: "Villains" },
] as const;

function characterCard(app: App, item: CharacterSummary): HTMLElement {
  const { character: ch, unlocked } = item;
  return h(
    "article",
    { class: `toy-card${unlocked ? "" : " is-locked"}` },
    h(
      "button",
      {
        type: "button",
        class: "toy-card-open",
        "aria-label": unlocked ? `Open ${ch.name}` : `${ch.name}, locked`,
        on: {
          click: () => app.openCharacter(ch.id),
          pointerenter: (event) => {
            if (event.pointerType !== "touch" && !prefersCalm()) {
              (event.currentTarget as Element).append(vortex(shades(ch.accent_color), "toy-vortex"));
            }
          },
          pointerleave: (event) => {
            (event.currentTarget as Element).querySelectorAll(".toy-vortex").forEach((v) => v.remove());
          },
        },
      },
      portrait(ch, "fill"),
      h("span", { class: "level" }, unlocked ? `Lv ${item.level}` : "Locked"),
    ),
    h(
      "div",
      { class: "toy-card-body" },
      h("h3", { class: "tile-title" }, ch.name),
      meta(unlocked ? `${ch.element === "None" ? ch.faction : ch.element} · ${item.watched_appearances} episodes` : `Unlocks in ${ch.first_appearance.split("—")[0].trim()}`),
      unlocked && progressBar(item.xp_in_level, item.xp_for_next, "Progress to next level"),
    ),
  );
}

export function createToyboxView(host: HTMLElement, app: App) {
  const shelf = h("div", { class: "stack-lg" });
  let text = "";
  let faction: (typeof FACTIONS)[number]["id"] = "all";

  const load = () =>
    attempt(async () => {
      const items = await api.listCharacters(text || null, faction === "all" ? null : faction);
      const unlocked = items.filter((c) => c.unlocked).length;
      fill(
        shelf,
        meta(`${unlocked} of ${items.length} unlocked. Watching episodes unlocks heroes and levels them up.`),
        items.length > 0
          ? h("div", { class: "toy-grid" }, ...items.map((item, i) => staggered(characterCard(app, item), i)))
          : emptyState("Nobody matches that search."),
      );
    }, "Could not open the toybox");

  const toolbar = h(
    "div",
    { class: "toolbar" },
    h(
      "div",
      { class: "toolbar-row" },
      searchInput("Search heroes, elements or voice actors", "", (value) => {
        text = value.trim();
        endEntrance(host);
        load();
      }),
      segmented("Team", FACTIONS, faction, (id) => {
        faction = id;
        load();
      }),
    ),
  );

  const collection = createCollectionView(app);
  let tab: "heroes" | "figures" = "heroes";

  const render = () => {
    const body = tab === "heroes" ? h("div", { class: "stack-lg" }, toolbar, shelf) : collection.host;
    fill(
      host,
      segmented(
        "Toybox",
        [
          { id: "heroes", label: "Heroes", icon: "toybox" },
          { id: "figures", label: "Minifigures", icon: "star" },
        ],
        tab,
        (id) => {
          tab = id;
          render();
          playEntrance(body);
        },
      ),
      body,
    );
    return tab === "heroes" ? load() : collection.render();
  };

  return {
    render,
    refresh: async () => {
      if (tab === "heroes") await load();
    },
    showFigures: (hero: string) => {
      tab = "figures";
      collection.showHero(hero);
    },
  };
}

export function createCharacterDialog(app: App) {
  const shell = createDialog("character-dialog", { tone: "red" });
  return async (characterId: string): Promise<void> => {
    const detail = await api.getCharacterDetail(characterId);
    const ch = detail.character;
    const all = await loadMinifigures();
    const figures = all.figures.filter((f) => f.hero === ch.id);
    const owned = h("p", { class: "meta", role: "status" });
    const drawOwned = () => fill(owned, `${countOwned(figures, ownedFigures())} of ${figures.length} in your collection`);
    drawOwned();
    shell.setTitle(ch.name, detail.unlocked ? `Level ${detail.level}` : "Locked");
    fill(
      shell.body,
      h(
        "div",
        { class: "character-intro" },
        spinIn(portrait(ch, "fill"), ch.accent_color),
        h(
          "div",
          { class: "stack" },
          h("p", { class: "lede" }, ch.title),
          h("p", {}, ch.bio),
          h(
            "dl",
            { class: "facts" },
            ...[
              ["Element", ch.element],
              ["Team", ch.faction],
              ["Voice", ch.voice_actor],
              ["First seen", ch.first_appearance],
            ].map(([term, value]) => h("div", {}, h("dt", {}, term), h("dd", {}, value))),
          ),
          detail.relations.length > 0 && h("h3", { class: "heading" }, "Allies and rivals"),
          h(
            "div",
            { class: "chips" },
            ...detail.relations.map((r) =>
              h(
                "button",
                { type: "button", class: "chip", on: { click: () => app.openCharacter(r.target_id) } },
                portrait({ id: r.target_id, name: r.target_name }, "s"),
                h("span", {}, h("strong", {}, r.target_name), h("span", { class: "meta" }, r.relation)),
              ),
            ),
          ),
        ),
      ),
      figures.length > 0 &&
        panel(
          "LEGO minifigures",
          {
            action: button({
              label: `See all ${figures.length}`,
              small: true,
              onClick: () => {
                shell.close();
                app.openFigures(ch.id);
              },
            }),
          },
          owned,
          h("div", { class: "figure-grid" }, ...figures.filter((f) => f.image).slice(-FIGURES_IN_PROFILE).reverse().map((f) => figureCard(all, f, drawOwned))),
        ),
      detail.collections.length > 0 &&
        panel(
          "Where to see them",
          {},
          actions(
            ...detail.collections.map((c) =>
              button({
                label: c.title,
                small: true,
                onClick: () => {
                  shell.close();
                  app.openCollection(c.id);
                },
              }),
            ),
          ),
        ),
    );
    shell.open();
  };
}
