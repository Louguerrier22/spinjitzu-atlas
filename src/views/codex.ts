import type { App } from "../app";
import { portraitOf } from "../assets";
import { BIG_IDEAS, LORE_TREE_TIERS, type LoreNode } from "../data/lore";
import type { UniverseCodex } from "../types";
import { button, emptyState, inspector, meta, pill, revealInspector, searchInput, segmented } from "../ui/components";
import { fill, h, type Child } from "../ui/dom";
import { playEntrance } from "../ui/feedback";

type CodexTab = "tree" | "ideas" | "powers" | "gear";

const view = { tab: "tree" as CodexTab, nodeId: LORE_TREE_TIERS[0].nodes[0].id };

function nodeArt(node: LoreNode): HTMLElement {
  return h("img", {
    class: "portrait portrait-m",
    src: node.image ?? portraitOf(node.characterId ?? ""),
    alt: "",
    loading: "lazy",
  });
}

function loreCard(options: { title: string; detail: string; text: string; accent?: string; extra?: Child }): HTMLElement {
  return h(
    "article",
    { class: "panel lore-card", style: options.accent ? { "--accent": options.accent } : {} },
    h("h3", { class: "tile-title" }, options.title),
    meta(options.detail),
    h("p", {}, options.text),
    options.extra,
  );
}

export function renderCodex(host: HTMLElement, app: App, codex: UniverseCodex): void {
  const body = h("div", { class: "stack-lg" });
  let search = "";
  const matches = (...values: string[]) => values.some((v) => v.toLowerCase().includes(search));
  const searchBox = searchInput("Search powers, weapons or teams", "", (text) => {
    search = text.trim().toLowerCase();
    draw();
  });

  const grid = (cards: HTMLElement[]) =>
    cards.length > 0 ? h("div", { class: "lore-grid" }, ...cards) : emptyState("Nothing matches that search.");

  function drawTree(): void {
    const nodes = LORE_TREE_TIERS.flatMap((tier) => tier.nodes);
    const selected = nodes.find((n) => n.id === view.nodeId) ?? nodes[0];
    fill(
      body,
      h(
        "div",
        { class: "with-inspector" },
        h(
          "ol",
          { class: "lore-tree" },
          ...LORE_TREE_TIERS.map((tier) =>
            h(
              "li",
              {},
              h("h2", { class: "meta" }, tier.title),
              h(
                "div",
                { class: "lore-tree-row" },
                ...tier.nodes.map((node) =>
                  h(
                    "button",
                    {
                      type: "button",
                      class: "lore-node",
                      "aria-pressed": String(node === selected),
                      style: { "--accent": node.accent },
                      data: { node: node.id },
                      on: {
                        click: () => {
                          view.nodeId = node.id;
                          drawTree();
                          body.querySelector<HTMLElement>(`[data-node="${node.id}"]`)?.focus({ preventScroll: true });
                          revealInspector(body);
                        },
                      },
                    },
                    nodeArt(node),
                    h("span", { class: "list-row-text" }, h("strong", {}, node.label), h("span", { class: "meta" }, node.tag)),
                  ),
                ),
              ),
            ),
          ),
        ),
        inspector(
          selected.label,
          pill(selected.tag),
          h("p", { class: "lede" }, selected.summary),
          h("p", { class: "callout" }, h("strong", {}, "Why it matters: "), selected.why),
          selected.collectionId &&
            button({
              label: "Watch this story",
              icon: "play",
              tone: "gold",
              onClick: () => app.openCollection(selected.collectionId!),
            }),
          selected.characterId &&
            button({ label: "Open profile", onClick: () => app.openCharacter(selected.characterId!) }),
        ),
      ),
    );
  }

  function drawIdeas(): void {
    fill(
      body,
      h(
        "div",
        { class: "lore-grid" },
        ...BIG_IDEAS.map((idea) =>
          h(
            "article",
            { class: "panel lore-card", style: { "--accent": idea.accent } },
            h("img", { class: "art", src: idea.image, alt: "", loading: "lazy" }),
            pill(idea.badge),
            h("h3", { class: "heading" }, idea.title),
            h("p", {}, idea.answer),
            h("p", { class: "callout" }, idea.example),
            button({ label: "See it in the show", icon: "play", onClick: () => app.openCollection(idea.collectionId) }),
          ),
        ),
      ),
    );
  }

  function drawPowers(): void {
    const found = codex.powers.filter((p) => matches(p.name, p.master, p.description));
    fill(
      body,
      grid(
        found.map((p) => loreCard({ title: p.name, detail: `Used by ${p.master}`, text: p.description, accent: p.color })),
      ),
    );
  }

  function drawGear(): void {
    const artifacts = codex.artifacts.filter((a) => matches(a.name, a.power, a.holder));
    const factions = codex.factions.filter((f) => matches(f.name, f.leader, f.summary));
    fill(
      body,
      h("h2", { class: "heading" }, "Weapons and artifacts"),
      grid(
        artifacts.map((a) =>
          loreCard({
            title: a.name,
            detail: `Held by ${a.holder}`,
            text: a.power,
            extra: button({ label: "First season", small: true, onClick: () => app.openCollection(a.debut_collection) }),
          }),
        ),
      ),
      h("h2", { class: "heading" }, "Teams"),
      grid(
        factions.map((f) => {
          const good = f.alignment.includes("Heroes");
          return loreCard({
            title: f.name,
            detail: `Led by ${f.leader}`,
            text: f.summary,
            extra: pill(good ? "Heroes" : "Villains", good ? "green" : "red"),
          });
        }),
      ),
    );
  }

  const tabs: Record<CodexTab, () => void> = { tree: drawTree, ideas: drawIdeas, powers: drawPowers, gear: drawGear };

  function draw(): void {
    searchBox.hidden = view.tab === "tree" || view.tab === "ideas";
    tabs[view.tab]();
  }

  draw();
  fill(
    host,
    h(
      "div",
      { class: "toolbar-row" },
      segmented(
        "Codex section",
        [
          { id: "tree", label: "Story tree", icon: "tree" },
          { id: "ideas", label: "Big ideas", icon: "bulb" },
          { id: "powers", label: "Powers", icon: "bolt" },
          { id: "gear", label: "Gear and teams", icon: "sword" },
        ],
        view.tab,
        (tab) => {
          view.tab = tab;
          draw();
          playEntrance(body);
        },
      ),
      searchBox,
    ),
    body,
  );
}
