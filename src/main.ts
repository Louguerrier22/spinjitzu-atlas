import { api } from "./api";
import { seasonQuery, type App, type ViewId } from "./app";
import { getNinjaRank } from "./assets";
import { icon, type IconName } from "./icons";
import { EpisodePlayer } from "./player/player";
import type { CharacterSummary, Collection, MindMapPayload, UniverseCodex } from "./types";
import { button, emptyState, isComplete } from "./ui/components";
import { fill, h } from "./ui/dom";
import { attempt, dismissToast, endEntrance, notify, playEntrance, prefersCalm } from "./ui/feedback";
import { celebrate } from "./ui/spinjitzu";
import { createBrowseView } from "./views/browse";
import { renderCodex } from "./views/codex";
import { renderHome } from "./views/home";
import { createLinkLibrary } from "./views/links";
import { createOnboarding, needsOnboarding } from "./views/onboarding";
import { renderRealms } from "./views/realms";
import { createSettings } from "./views/settings";
import { createCharacterDialog, createToyboxView } from "./views/toybox";

interface Lore {
  codex: UniverseCodex;
  map: MindMapPayload;
}

const host = document.getElementById("view")!;
const rankLabel = document.getElementById("rank")!;
const tabs = [...document.querySelectorAll<HTMLButtonElement>(".tab")];

let activeView: ViewId = "home";
let lore: Lore | null = null;
let lorePending: Promise<Lore> | null = null;
let switches = 0;

const app: App = {
  dashboard: null!,
  characters: [],
  query: seasonQuery("all"),
  show,
  openEpisode: async (id, options) => {
    await attempt(async () => player.open(await api.getEpisodeDetail(id, app.query.order_mode), options), "Could not open the episode");
  },
  openCharacter: async (id) => {
    await attempt(() => openCharacterDialog(id), "Could not open the character");
  },
  openCollection: (id) => {
    app.query = seasonQuery(id, app.query.order_mode);
    show("browse");
  },
  openFigures: (heroId) => {
    toybox.showFigures(heroId);
    show("characters");
  },
  openEra: (id) => {
    app.query = { ...seasonQuery("all", app.query.order_mode), era_id: id };
    show("browse");
  },
  editLinks: (id) => linkLibrary.editEpisode(id),
  openLinkLibrary: () => linkLibrary.openLibrary(),
  startWalkthrough: () => startOnboarding(),
  refresh,
};

const player = new EpisodePlayer(app);
const openCharacterDialog = createCharacterDialog(app);
const linkLibrary = createLinkLibrary(app);
const openSettings = createSettings(app);
const startOnboarding = createOnboarding(app);
const browse = createBrowseView(host, app);
const toybox = createToyboxView(host, app);

function loadLore(): Promise<Lore> {
  lorePending ??= Promise.all([api.getUniverseCodex(), api.getMindMap()]).then(
    ([codex, map]) => (lore = { codex, map }),
    (error: unknown) => {
      lorePending = null;
      throw error;
    },
  );
  return lorePending;
}

const views: Record<ViewId, () => unknown> = {
  home: () => renderHome(host, app),
  browse: () => browse.render(),
  characters: () => toybox.render(),
  mindmap: async () => {
    const { codex, map } = lore ?? (await loadLore());
    if (activeView === "mindmap") renderRealms(host, app, codex, map);
  },
  codex: async () => {
    const { codex } = lore ?? (await loadLore());
    if (activeView === "codex") renderCodex(host, app, codex);
  },
};

function show(view: ViewId): void {
  activeView = view;
  dismissToast();
  const turn = ++switches;
  const swap = async () => {
    if (turn !== switches) return;
    for (const tab of tabs) {
      if (tab.dataset.view === view) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    }
    host.dataset.view = view;
    const drawn = attempt(views[view], "Could not open this page");
    window.scrollTo(0, 0);
    if (document.activeElement === document.body) host.focus({ preventScroll: true });
    await drawn;
  };
  const reveal = () => {
    if (turn !== switches) return;
    if ("startViewTransition" in document && !prefersCalm()) {
      endEntrance(host);
      document.startViewTransition(swap).ready.catch(() => {});
    } else {
      swap();
      playEntrance(host);
    }
  };
  if (lore || (view !== "mindmap" && view !== "codex")) reveal();
  else attempt(async () => {
    await loadLore();
    reveal();
  }, "Could not open this page");
}

function announceUnlocks(before: CharacterSummary[], after: CharacterSummary[]): void {
  const previous = new Map(before.map((c) => [c.character.id, c]));
  const names = (list: CharacterSummary[]) => list.slice(0, 3).map((c) => c.character.name).join(", ");
  const unlocked = after.filter((c) => c.unlocked && previous.get(c.character.id)?.unlocked === false);
  const leveled = after.filter((c) => c.level > (previous.get(c.character.id)?.level ?? c.level) && !unlocked.includes(c));
  if (unlocked.length > 0) notify(`New in your toybox: ${names(unlocked)}`);
  else if (leveled.length > 0) notify(`Level up: ${names(leveled)}`);
}

function announceFinishedSeason(before: Collection[], after: Collection[]): void {
  const wasOpen = new Set(before.filter((c) => !isComplete(c)).map((c) => c.id));
  const finished = after.filter((c) => isComplete(c) && wasOpen.has(c.id));
  if (finished.length === 1) celebrate(finished[0].title, "Every episode watched!");
}

async function loadState(): Promise<void> {
  const [dashboard, characters] = await Promise.all([api.getDashboard(), api.listCharacters(null, null)]);
  announceUnlocks(app.characters, characters);
  announceFinishedSeason(app.dashboard?.collections ?? [], dashboard.collections);
  app.dashboard = dashboard;
  app.characters = characters;
  const rank = getNinjaRank(dashboard.watched_episodes);
  fill(rankLabel, icon("star", 16), h("strong", {}, rank.studCoins.toLocaleString()), h("span", {}, rank.title));
  document.body.classList.toggle("reduced-motion", dashboard.preferences.reduced_motion);
}

async function refresh(): Promise<void> {
  await loadState();
  if (activeView === "browse") await browse.refresh();
  else if (activeView === "characters") await toybox.refresh();
  else if (activeView !== "codex") await views[activeView]();
}

async function start(): Promise<void> {
  for (const slot of document.querySelectorAll<HTMLElement>("[data-icon]")) {
    fill(slot, icon(slot.dataset.icon as IconName, 20));
  }
  for (const tab of tabs) tab.addEventListener("click", () => show(tab.dataset.view as ViewId));
  document.getElementById("brand")!.addEventListener("click", () => show("home"));
  document.getElementById("open-settings")!.addEventListener("click", openSettings);
  try {
    await loadState();
  } catch (error) {
    fill(host, emptyState(`The atlas could not start. ${String(error)}`, button({ label: "Try again", tone: "gold", onClick: start })));
    return;
  }
  const { preferences, next_unwatched: next } = app.dashboard;
  app.query = seasonQuery(next?.collection_id ?? "all", preferences.order_mode);
  show("home");
  if (needsOnboarding()) startOnboarding();
  const whenIdle = window.requestIdleCallback ?? window.setTimeout;
  whenIdle(() => void loadLore().catch(() => {}));
}

start();
