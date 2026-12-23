import type { App } from "../app";
import { portraitOf } from "../assets";
import { episodeLabel, searchCodex, SECTIONS, type CodexEntry, type CodexGroup, type CodexSection } from "../data/codex";
import { BIG_IDEAS, LORE_TREE_TIERS, type LoreNode } from "../data/lore";
import type { UniverseCodex } from "../types";
import { actions, button, emptyState, inspector, meta, pill, revealInspector, searchInput, segmented, type Segment } from "../ui/components";
import { fill, h, type Child } from "../ui/dom";
import { playEntrance, prefersCalm } from "../ui/feedback";
import { vortex } from "../ui/spinjitzu";

type CodexTab = "tree" | "ideas" | (typeof SECTIONS)[number]["id"];

const RESULT_LIMIT = 24;

const view = { tab: "tree" as CodexTab, nodeId: LORE_TREE_TIERS[0].nodes[0].id, spinId: "spin-kai" };

function nodeArt(node: LoreNode): HTMLElement {
  return h("img", {
    class: "portrait portrait-m",
    src: node.image ?? portraitOf(node.characterId ?? ""),
    alt: "",
    loading: "lazy",
  });
}

export function renderCodex(host: HTMLElement, app: App, _codex?: UniverseCodex): void {
  const body = h("div", { class: "stack-lg" });
  const count = h("p", { class: "meta codex-count", role: "status" });
  let query = "";
  let showAll = false;
  const searchBox = searchInput("Search the whole Codex", "", (text) => {
    query = text.trim();
    showAll = false;
    draw();
  });

  function entryActions(entry: CodexEntry): Child {
    const { episode, collectionId, characterId } = entry;
    if (!episode && !collectionId && !characterId) return null;
    let watch: HTMLButtonElement | null = null;
    if (episode) {
      watch = button({
        label: episodeLabel(episode),
        ariaLabel: `Watch ${episodeLabel(episode)}`,
        icon: "play",
        small: true,
        onClick: () => app.openEpisode(episode),
      });
      watch.dataset.episode = episode;
    }
    return actions(
      watch,
      collectionId &&
        button({ label: "See it in the show", icon: "play", small: true, onClick: () => app.openCollection(collectionId) }),
      characterId &&
        button({
          label: "Profile",
          ariaLabel: `Profile: ${entry.name}`,
          small: true,
          onClick: () => app.openCharacter(characterId),
        }),
    );
  }

  function entryFacts(entry: CodexEntry): Child {
    return (
      entry.facts &&
      h(
        "dl",
        { class: "codex-facts" },
        ...entry.facts.map(([label, value]) => h("div", {}, h("dt", {}, label), h("dd", {}, value))),
      )
    );
  }

  function entryCard(entry: CodexEntry, section?: string): HTMLElement {
    const portrait = entry.characterId && !entry.art;
    return h(
      "article",
      { class: "panel lore-card codex-card", style: entry.accent ? { "--accent": entry.accent } : {} },
      entry.art && h("img", { class: "art", src: entry.art, alt: "", loading: "lazy" }),
      section && pill(section),
      h(
        "div",
        { class: "codex-card-head" },
        portrait && h("img", { class: "portrait portrait-s", src: portraitOf(entry.characterId!), alt: "", loading: "lazy" }),
        h("div", {}, h("h3", { class: "tile-title", tabindex: "-1" }, entry.name), meta(entry.detail)),
      ),
      h("p", {}, entry.text),
      entryFacts(entry),
      entryActions(entry),
    );
  }

  function tornadoPicker(group: CodexGroup): HTMLElement {
    const stage = h("div", { class: "with-inspector codex-stage" });
    const selectedEntry = () => group.entries.find((e) => e.id === view.spinId) ?? group.entries[0];
    const draw = () => {
      const selected = selectedEntry();
      fill(
        stage,
        h(
          "div",
          { class: "codex-picker", role: "group", "aria-label": "Choose a tornado" },
          ...group.entries.map((entry) =>
            h(
              "button",
              {
                type: "button",
                class: "lore-node",
                "aria-pressed": String(entry === selected),
                style: { "--accent": entry.accent ?? "" },
                data: { spin: entry.id },
                on: {
                  click: () => {
                    view.spinId = entry.id;
                    draw();
                    stage.querySelector<HTMLElement>(`[data-spin="${entry.id}"]`)?.focus({ preventScroll: true });
                    revealInspector(stage);
                  },
                },
              },
              h("span", {
                class: "codex-swatch",
                "aria-hidden": "true",
                style: { "--from": entry.spin![0], "--to": entry.spin![entry.spin!.length - 1], "--mid": entry.spin![1] },
              }),
              h("span", { class: "list-row-text" }, h("strong", {}, entry.name), h("span", { class: "meta" }, entry.detail)),
            ),
          ),
        ),
        inspector(
          selected.name,
          h(
            "div",
            { class: selected.huge ? "codex-spin codex-spin-huge" : "codex-spin" },
            vortex(selected.spin, "", selected.huge ? "creation" : "tornado"),
          ),
          pill(selected.detail),
          h("p", { class: "lede" }, selected.text),
          entryFacts(selected),
          entryActions(selected),
        ),
      );
    };
    draw();
    return stage;
  }

  function groupBlock(section: CodexSection, group: CodexGroup, index: number): HTMLElement {
    const headingId = `codex-${section.id}-${index}`;
    const content =
      group.layout === "tornadoes"
        ? tornadoPicker(group)
        : group.layout === "steps"
          ? h("ol", { class: "codex-steps" }, ...group.entries.map((e) => h("li", {}, entryCard(e))))
          : h("div", { class: "lore-grid" }, ...group.entries.map((e) => entryCard(e)));
    return h(
      "section",
      { class: "stack", "aria-labelledby": headingId },
      h("h2", { class: "heading", id: headingId, tabindex: "-1" }, group.title),
      group.note && h("p", { class: "meta" }, group.note),
      content,
    );
  }

  function jumpTo(id: string): void {
    const heading = body.querySelector<HTMLElement>(`#${id}`);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ behavior: prefersCalm() ? "auto" : "smooth", block: "start" });
  }

  function drawSection(section: CodexSection): void {
    fill(
      body,
      section.groups.length > 1 &&
        h(
          "nav",
          { class: "codex-jump", "aria-label": `Parts of ${section.label}` },
          h("span", { class: "meta" }, "Jump to"),
          ...section.groups.map((group, index) =>
            button({ label: group.title, small: true, onClick: () => jumpTo(`codex-${section.id}-${index}`) }),
          ),
        ),
      ...section.groups.map((group, index) => groupBlock(section, group, index)),
    );
  }

  function drawResults(): void {
    const hits = searchCodex(query);
    const shown = showAll ? hits : hits.slice(0, RESULT_LIMIT);
    count.textContent = `${hits.length} ${hits.length === 1 ? "match" : "matches"} for “${query}”`;
    fill(
      body,
      hits.length === 0
        ? emptyState("Nothing matches that search. Try a name, a color or a weapon.")
        : h("div", { class: "lore-grid" }, ...shown.map((hit) => entryCard(hit.entry, hit.section))),
      shown.length < hits.length &&
        button({
          label: `Show all ${hits.length} matches`,
          onClick: () => {
            showAll = true;
            drawResults();
            body.querySelectorAll<HTMLElement>(".codex-card .tile-title")[RESULT_LIMIT]?.focus();
          },
        }),
    );
  }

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

  function markTab(): void {
    tabs.querySelectorAll("button").forEach((tab, i) => tab.setAttribute("aria-pressed", String(!query && tabIds[i] === view.tab)));
  }

  function draw(): void {
    markTab();
    if (query) return drawResults();
    count.textContent = "";
    const section = SECTIONS.find((s) => s.id === view.tab);
    if (section) return drawSection(section);
    if (view.tab === "ideas") return drawIdeas();
    drawTree();
  }

  const segments: Segment<CodexTab>[] = [
    { id: "tree", label: "Story tree", icon: "tree" },
    { id: "ideas", label: "Big ideas", icon: "bulb" },
    ...SECTIONS.map(({ id, label, icon }) => ({ id, label, icon })),
  ];
  const tabIds = segments.map((s) => s.id);
  const tabs = segmented<CodexTab>(
    "Codex section",
    segments,
    view.tab,
    (tab) => {
      view.tab = tab;
      query = "";
      searchBox.value = "";
      draw();
      playEntrance(body);
    },
  );
  tabs.classList.add("codex-tabs");

  draw();
  fill(host, h("div", { class: "codex-head" }, searchBox, tabs), count, body);
}
