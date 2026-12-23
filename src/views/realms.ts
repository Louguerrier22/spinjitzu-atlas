import { api } from "../api";
import { seasonQuery, type App } from "../app";
import { seasonBackdrop } from "../assets";
import { BONUS_ISLANDS, PORTALS, REALM_CHARACTERS, STORYLINE_HOPS, type PortalPlace } from "../data/realms";
import { icon } from "../icons";
import type { Collection, EpisodeCard, MindMapPayload, RealmEntry, UniverseCodex } from "../types";
import { actions, button, isComplete, meta, panel, pill, portrait, segmented, toggleRow } from "../ui/components";
import { fill, h, svg } from "../ui/dom";
import { attempt, playEntrance } from "../ui/feedback";
import { seasonMarkButtons } from "./browse";
import { renderHeroWeb } from "./heroWeb";
import { renderTimeline } from "./timeline";

type MapMode = "portals" | "timeline" | "heroes";

const FALLBACK_PLACE: PortalPlace = { x: 50, y: 50, mx: 50, my: 50, order: 99 };
const MERGE_ART = "/assets/codex/the-merge.jpg";

const view = {
  mode: "portals" as MapMode,
  merged: false,
  bonus: true,
  realmId: null as string | null,
};

function placeStyle(from: PortalPlace, offset = { dx: 0, dy: 0 }): Record<string, string | number> {
  const within = (value: number) => Math.max(8, Math.min(92, value));
  return {
    "--x": within(from.x + offset.dx),
    "--y": within(from.y + offset.dy),
    "--dx": from.mx - from.x,
    "--dy": from.my - from.y,
  };
}

export function renderRealms(host: HTMLElement, app: App, codex: UniverseCodex, map: MindMapPayload): void {
  const collections = new Map(app.dashboard.collections.map((c) => [c.id, c]));
  const body = h("div", { class: "stack-lg" });

  const featured = (realm: RealmEntry) =>
    realm.featured_collections.map((id) => collections.get(id)).filter((c): c is Collection => Boolean(c));

  const realmArt = (realm: RealmEntry) => {
    const [first] = featured(realm);
    return first ? seasonBackdrop(first.id, first.era_id) : MERGE_ART;
  };

  function openRealm(realmId: string | null): void {
    view.realmId = realmId;
    draw();
    playEntrance(body);
    body.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  }

  function drawSky(): void {
    const places = (id: string) => PORTALS[id] ?? FALLBACK_PLACE;
    const lines = STORYLINE_HOPS.map(([a, b]) => ({ a: places(a), b: places(b), line: svg("line") }));
    const placeLines = () => {
      for (const { a, b, line } of lines) {
        line.setAttribute("x1", String(view.merged ? a.mx : a.x));
        line.setAttribute("y1", String(view.merged ? a.my : a.y));
        line.setAttribute("x2", String(view.merged ? b.mx : b.x));
        line.setAttribute("y2", String(view.merged ? b.my : b.y));
      }
    };
    placeLines();

    const portals = [...codex.realms]
      .sort((a, b) => places(a.id).order - places(b.id).order)
      .map((realm) => {
        const own = featured(realm);
        const done = own.length > 0 && own.every(isComplete);
        return h(
          "button",
          {
            type: "button",
            class: `portal${done ? " is-done" : ""}`,
            style: { ...placeStyle(places(realm.id)), "--accent": realm.accent },
            on: { click: () => openRealm(realm.id) },
          },
          h(
            "span",
            { class: "portal-orb" },
            h("img", { src: realmArt(realm), alt: "" }),
            h("span", { class: "portal-order" }, done ? icon("check", 14) : places(realm.id).order),
          ),
          h("span", { class: "portal-name" }, realm.name.replace(/^(The|Kingdom of|Realm of) /i, "")),
        );
      });

    const islands = BONUS_ISLANDS.filter((b) => collections.has(b.collectionId)).map((b) =>
      h(
        "button",
        {
          type: "button",
          class: "bonus-island",
          style: placeStyle(places(b.realmId), b),
          title: collections.get(b.collectionId)!.title,
          on: { click: () => app.openCollection(b.collectionId) },
        },
        icon("leaf", 14),
        b.label,
      ),
    );

    const sky = h(
      "div",
      { class: "sky" },
      h("span", { class: "merge-ring", "aria-hidden": "true" }),
      svg("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" }, ...lines.map((l) => l.line)),
      ...portals,
      ...islands,
    );
    const sync = () => {
      sky.classList.toggle("is-merged", view.merged);
      sky.classList.toggle("no-bonus", !view.bonus);
      placeLines();
    };
    sync();

    const mergeButton = button({
      label: "The Merge",
      icon: "merge",
      tone: "purple",
      pressed: view.merged,
      onClick: () => {
        view.merged = !view.merged;
        mergeButton.setAttribute("aria-pressed", String(view.merged));
        sync();
      },
    });

    fill(
      body,
      h(
        "div",
        { class: "toolbar" },
        h(
          "div",
          { class: "toolbar-row" },
          mergeButton,
          toggleRow("Show side quests", view.bonus, (on) => {
            view.bonus = on;
            sync();
          }),
          meta("Follow the golden path from 1 to 16. Pick a portal to go inside."),
        ),
      ),
      sky,
    );
  }

  function episodeStone(ep: EpisodeCard, isNext: boolean): HTMLElement {
    return h(
      "button",
      {
        type: "button",
        class: `stone${ep.watched ? " is-done" : ""}${isNext ? " is-next" : ""}`,
        on: { click: () => app.openEpisode(ep.id) },
      },
      h("span", { class: "step" }, ep.watched ? icon("check", 14) : ep.episode_number),
      h("span", {}, ep.title),
    );
  }

  function trail(col: Collection, bonus: boolean): HTMLElement {
    const stones = h("div", { class: "stones" }, meta("Loading episodes"));
    attempt(async () => {
      const { items } = await api.queryEpisodes(seasonQuery(col.id));
      const next = items.find((ep) => !ep.watched);
      fill(stones, ...items.map((ep) => episodeStone(ep, ep === next)));
    }, `Could not load ${col.title}`);
    return panel(
      col.title,
      {
        class: bonus ? "is-bonus" : "",
        action: actions(
          bonus && pill("Side quest", "green"),
          ...seasonMarkButtons(app, col).slice(0, 1),
          button({ label: "Open season", onClick: () => app.openCollection(col.id) }),
        ),
      },
      stones,
    );
  }

  function drawRealm(realm: RealmEntry): void {
    const own = featured(realm);
    const bonus = BONUS_ISLANDS.filter((b) => view.bonus && b.realmId === realm.id)
      .map((b) => collections.get(b.collectionId))
      .filter((c): c is Collection => c !== undefined && !own.includes(c));
    const locals = (REALM_CHARACTERS[realm.id] ?? [])
      .map((id) => app.characters.find((c) => c.character.id === id))
      .filter((c) => c !== undefined);
    fill(
      body,
      button({ label: "All 16 realms", icon: "back", onClick: () => openRealm(null) }),
      h(
        "header",
        { class: "realm-banner", style: { "--accent": realm.accent } },
        h("img", { src: realmArt(realm), alt: "" }),
        h("div", {}, h("h2", { class: "hero-title" }, realm.name), h("p", {}, realm.summary)),
        pill(realm.status),
      ),
      panel(
        "Who you meet here",
        {},
        h(
          "div",
          { class: "chips" },
          ...locals.map(({ character: ch }) =>
            h(
              "button",
              { type: "button", class: "chip", on: { click: () => app.openCharacter(ch.id) } },
              portrait(ch, "s"),
              h("span", {}, ch.name),
            ),
          ),
        ),
      ),
      ...own.map((col) => trail(col, false)),
      ...bonus.map((col) => trail(col, true)),
    );
  }

  function draw(): void {
    if (view.mode === "timeline") return renderTimeline(body, app);
    if (view.mode === "heroes") return renderHeroWeb(body, app, map);
    const realm = codex.realms.find((r) => r.id === view.realmId);
    return realm ? drawRealm(realm) : drawSky();
  }

  draw();
  fill(
    host,
    segmented(
      "Map view",
      [
        { id: "portals", label: "16 realms", icon: "realms" },
        { id: "timeline", label: "Timeline", icon: "tree" },
        { id: "heroes", label: "Hero web", icon: "web" },
      ],
      view.mode,
      (mode) => {
        view.mode = mode;
        draw();
        playEntrance(body);
      },
    ),
    body,
  );
}
