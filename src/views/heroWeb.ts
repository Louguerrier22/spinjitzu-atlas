import type { App } from "../app";
import { shortHeroName } from "../format";
import type { CharacterSummary, MindMapPayload } from "../types";
import { button, inspector, meta, pill, portrait, revealInspector } from "../ui/components";
import { fill, h, svg } from "../ui/dom";

interface Relation {
  otherId: string;
  label: string;
}

let selectedId: string | null = null;

export function relationsOf(map: MindMapPayload, characterId: string): Relation[] {
  const self = `char:${characterId}`;
  return map.edges
    .filter((e) => e.kind === "character_relation" && (e.from === self || e.to === self))
    .map((e) => ({ otherId: (e.from === self ? e.to : e.from).replace("char:", ""), label: e.label }));
}

export function ringPosition(index: number, count: number, radius: number): { x: number; y: number } {
  const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
  return { x: 50 + Math.cos(angle) * radius, y: 50 + Math.sin(angle) * radius };
}

export function renderHeroWeb(host: HTMLElement, app: App, map: MindMapPayload): void {
  const byId = new Map(app.characters.map((c) => [c.character.id, c]));
  const linked = app.characters.filter((c) => relationsOf(map, c.character.id).length > 0);
  const selected = (selectedId && byId.get(selectedId)) || linked.find((c) => c.character.id === "lloyd") || linked[0];
  if (!selected) return;
  const relations = relationsOf(map, selected.character.id).filter((r) => byId.has(r.otherId));

  const select = (id: string) => {
    selectedId = id;
    renderHeroWeb(host, app, map);
    host.querySelector<HTMLElement>(`[data-hero="${id}"]`)?.focus({ preventScroll: true });
    revealInspector(host);
  };

  const node = (item: CharacterSummary, x: number, y: number, label?: string) =>
    h(
      "button",
      {
        type: "button",
        class: `web-node${label ? "" : " is-center"}${item.unlocked ? "" : " is-locked"}`,
        style: { left: `${x}%`, top: `${y}%`, "--accent": item.character.accent_color },
        data: { hero: item.character.id },
        on: { click: () => (label ? select(item.character.id) : app.openCharacter(item.character.id)) },
      },
      portrait(item.character, "fill"),
      h("strong", {}, shortHeroName(item.character.name)),
      label && h("span", { class: "web-label" }, label),
    );

  const spots = relations.map((relation, i) => ({ relation, ...ringPosition(i, relations.length, 36) }));

  fill(
    host,
    h(
      "div",
      { class: "with-inspector" },
      h(
        "div",
        { class: "stack" },
        h(
          "div",
          { class: "hero-web" },
          svg(
            "svg",
            { viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" },
            ...spots.map(({ x, y }) => svg("line", { x1: 50, y1: 50, x2: x, y2: y })),
          ),
          node(selected, 50, 50),
          ...spots.map(({ relation, x, y }) => node(byId.get(relation.otherId)!, x, y, relation.label)),
        ),
        h(
          "div",
          { class: "chips", role: "group", "aria-label": "Pick a character" },
          ...linked.map(({ character: ch }) =>
            h(
              "button",
              {
                type: "button",
                class: "chip",
                "aria-pressed": String(ch.id === selected.character.id),
                on: { click: () => select(ch.id) },
              },
              portrait(ch, "s"),
              h("span", {}, ch.name),
            ),
          ),
        ),
      ),
      inspector(
        selected.character.name,
        pill(selected.unlocked ? `Level ${selected.level}` : "Locked", selected.unlocked ? "green" : "gold"),
        h("p", {}, selected.character.bio),
        h(
          "ul",
          { class: "plain-list" },
          ...relations.map((r) =>
            h("li", {}, h("strong", {}, byId.get(r.otherId)!.character.name), h("span", { class: "meta" }, r.label)),
          ),
        ),
        meta(`Voice: ${selected.character.voice_actor}`),
        button({ label: "Open profile", tone: "gold", onClick: () => app.openCharacter(selected.character.id) }),
      ),
    ),
  );
}
