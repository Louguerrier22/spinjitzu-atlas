import { api, isTauriRuntime } from "./api";
import {
  getCharacterPortrait,
  getEraBanner,
  getEraBrickTheme,
  getMinifigUnlockLevel,
  getNinjaRank,
  getOwnedMinifigs,
  getSeasonBackdrop,
  HERO_MONASTERY_ART,
  toggleOwnedMinifig,
} from "./assets";
import { buildEpisodeCover } from "./covers";
import { createIcon, type IconName } from "./icons";
import { renderQuestMapView } from "./mindmap";
import { EpisodePlayer, formatDuration } from "./player";
import type {
  CatalogPage,
  CatalogQuery,
  CharacterSummary,
  DashboardPayload,
  EpisodeCard,
  MindMapPayload,
  OrderMode,
} from "./types";

type ViewId = "home" | "browse" | "mindmap" | "characters" | "arcs" | "import" | "settings";

const state = {
  view: "home" as ViewId,
  dashboard: null as DashboardPayload | null,
  mindMap: null as MindMapPayload | null,
  characters: [] as CharacterSummary[],
  charSearch: "",
  charFaction: "all",
  timelineKindFilter: "all",
  showLockedPreview: false,
  query: {
    search: "",
    era_id: "all",
    collection_id: "all",
    kind: "all",
    watched_filter: "all",
    order_mode: "chronological" as OrderMode,
    page: 1,
    page_size: 12,
  } as CatalogQuery,
  catalogPage: null as CatalogPage | null,
  searchDebounce: null as number | null,
};

const els = {
  pageTitle: document.getElementById("page-title")!,
  pageHeadRow: document.getElementById("page-head-row")!,
  railProgress: document.getElementById("rail-progress")!,
  statusBanner: document.getElementById("status-banner")!,
  btnChrono: document.getElementById("btn-order-chrono") as HTMLButtonElement,
  btnRelease: document.getElementById("btn-order-release") as HTMLButtonElement,
  charDialog: document.getElementById("character-dialog") as HTMLDialogElement,
  charBadge: document.getElementById("char-dialog-badge")!,
  charTitle: document.getElementById("char-dialog-title")!,
  charBody: document.getElementById("character-dialog-body")!,
  views: {
    home: document.getElementById("view-home")!,
    browse: document.getElementById("view-browse")!,
    mindmap: document.getElementById("view-mindmap")!,
    characters: document.getElementById("view-characters")!,
    arcs: document.getElementById("view-arcs")!,
    import: document.getElementById("view-import")!,
    settings: document.getElementById("view-settings")!,
  },
};

function showNotice(message: string, isError = false): void {
  els.statusBanner.textContent = message;
  els.statusBanner.classList.toggle("is-error", isError);
  els.statusBanner.hidden = false;
}

function clearNotice(): void {
  els.statusBanner.hidden = true;
}

function mountNavIcons(): void {
  document.querySelectorAll<HTMLElement>("[data-icon]").forEach((slot) => {
    const name = slot.dataset.icon as IconName | undefined;
    if (name) {
      slot.replaceChildren(createIcon(name, 16));
    }
  });
}

const player = new EpisodePlayer({
  onProgressChanged: () => {
    refreshAfterWatchChange();
  },
  onNavigateEpisode: (episodeId) => openEpisode(episodeId),
  onSelectCollection: (collectionId) => {
    state.query.collection_id = collectionId;
    state.query.era_id = "all";
    state.query.page = 1;
    switchView("browse");
  },
  onSelectCharacter: (characterId) => openCharacter(characterId),
  onNotice: showNotice,
});

async function openEpisode(episodeId: string): Promise<void> {
  try {
    const detail = await api.getEpisodeDetail(episodeId, state.query.order_mode);
    const prefs = state.dashboard?.preferences ?? {
      order_mode: state.query.order_mode,
      autoplay_next: true,
      auto_daily_check: true,
      reduced_motion: false,
      remote_catalog_url: "",
      preferred_language: "en",
    };
    player.open(detail, prefs);
  } catch (err) {
    showNotice(`Could not open episode: ${String(err)}`, true);
  }
}

async function openCharacter(characterId: string): Promise<void> {
  try {
    const detail = await api.getCharacterDetail(characterId);
    const ch = detail.character;
    const owned = getOwnedMinifigs();

    els.charBadge.textContent = `${ch.element} · ${ch.faction}`;
    els.charTitle.textContent = `${ch.name} (${ch.title})`;
    els.charBody.replaceChildren();

    const topGrid = document.createElement("div");
    topGrid.className = "theater-columns";

    const portraitWrap = document.createElement("div");
    portraitWrap.className = "game-panel";
    const img = document.createElement("img");
    img.src = getCharacterPortrait(ch.id, ch.faction, ch.element);
    img.alt = ch.name;
    img.style.width = "100%";
    img.style.aspectRatio = "1 / 1";
    img.style.objectFit = "cover";
    img.style.borderRadius = "12px";
    img.style.border = "3px solid #3A2618";
    portraitWrap.appendChild(img);

    const bioWrap = document.createElement("div");
    bioWrap.className = "game-panel";
    const vaPill = document.createElement("span");
    vaPill.className = "brick-pill pill-blue";
    vaPill.textContent = `Voice Actor: ${ch.voice_actor}`;
    const firstPill = document.createElement("span");
    firstPill.className = "brick-pill pill-gold";
    firstPill.textContent = `First Seen: ${ch.first_appearance}`;
    const pillRow = document.createElement("div");
    pillRow.className = "inline-actions";
    pillRow.append(vaPill, firstPill);

    const bio = document.createElement("p");
    bio.textContent = ch.bio;

    bioWrap.append(pillRow, bio);

    if (detail.relations.length > 0) {
      const relHead = document.createElement("h3");
      relHead.className = "section-heading";
      relHead.textContent = "Allies & Rivals";
      const relRow = document.createElement("div");
      relRow.className = "inline-actions";
      for (const r of detail.relations) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "game-btn btn-white";
        btn.textContent = `${r.relation}: ${r.target_name}`;
        btn.addEventListener("click", () => openCharacter(r.target_id));
        relRow.appendChild(btn);
      }
      bioWrap.append(relHead, relRow);
    }

    topGrid.append(bioWrap, portraitWrap);
    els.charBody.appendChild(topGrid);

    // Interactive LEGO Minifigure Collector Shelf for this character (auto-unlocks by level!)
    if (detail.minifigures.length > 0) {
      const figHead = document.createElement("h3");
      figHead.className = "section-heading";
      figHead.textContent = detail.unlocked
        ? `LEGO Minifigures (LVL ${detail.level} · ${detail.watched_appearances} episodes watched)`
        : `LEGO Minifigures (Watch ${ch.first_appearance} to unlock ${ch.name}!)`;
      const figGrid = document.createElement("div");
      figGrid.className = "minifig-card-grid";

      detail.minifigures.forEach((fig, idx) => {
        const reqLevel = getMinifigUnlockLevel(idx);
        const unlockedByProgress = detail.level >= reqLevel;
        const isOwned = owned.has(fig.id);
        const card = document.createElement("div");
        card.className = unlockedByProgress ? "blister-card" : "blister-card is-locked";
        const body = document.createElement("div");
        body.className = "blister-body";
        const code = document.createElement("span");
        code.className = unlockedByProgress ? "brick-pill pill-green" : "brick-pill pill-gold";
        code.textContent = unlockedByProgress
          ? `UNLOCKED · ${fig.catalog_code}`
          : `Unlocks at LVL ${reqLevel}`;
        const title = document.createElement("h4");
        title.className = "blister-name";
        title.textContent = fig.variant_name;
        const setInfo = document.createElement("div");
        setInfo.className = "blister-va";
        setInfo.textContent = `Set: ${fig.set_reference} (${fig.release_year})`;
        const acc = document.createElement("div");
        acc.className = "blister-va";
        acc.textContent = `Gear: ${fig.accessories}`;

        const ownBtn = document.createElement("button");
        ownBtn.type = "button";
        ownBtn.className = isOwned ? "game-btn btn-green" : "game-btn btn-gold";
        ownBtn.textContent = isOwned ? "OWNED IRL ★" : "Mark Owned IRL";
        ownBtn.addEventListener("click", () => {
          const nowOwned = toggleOwnedMinifig(fig.id);
          ownBtn.className = nowOwned ? "game-btn btn-green" : "game-btn btn-gold";
          ownBtn.textContent = nowOwned ? "OWNED IRL ★" : "Mark Owned IRL";
          if (state.view === "characters") renderCharacters();
        });

        body.append(code, title, setInfo, acc, ownBtn);
        card.appendChild(body);
        figGrid.appendChild(card);
      });

      els.charBody.append(figHead, figGrid);
    }

    if (detail.collections.length > 0) {
      const colHead = document.createElement("h3");
      colHead.className = "section-heading";
      colHead.textContent = `Featured in ${detail.collections.length} Seasons & Specials`;
      const colRow = document.createElement("div");
      colRow.className = "inline-actions";
      for (const c of detail.collections.slice(0, 12)) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "game-btn btn-white";
        btn.textContent = `${c.code} ${c.title}`;
        btn.addEventListener("click", () => {
          els.charDialog.close();
          state.query.collection_id = c.id;
          state.query.era_id = "all";
          state.query.page = 1;
          switchView("browse");
        });
        colRow.appendChild(btn);
      }
      els.charBody.append(colHead, colRow);
    }

    if (!els.charDialog.open) {
      els.charDialog.showModal();
    }
  } catch (err) {
    showNotice(`Could not load character: ${String(err)}`, true);
  }
}

function renderBlisterCard(item: CharacterSummary): HTMLElement {
  const ch = item.character;
  const owned = getOwnedMinifigs();
  const isRevealed = item.unlocked || state.showLockedPreview;
  const card = document.createElement("article");
  card.className = isRevealed ? "blister-card" : "blister-card is-locked";

  const portraitBtn = document.createElement("button");
  portraitBtn.type = "button";
  portraitBtn.className = "blister-portrait-btn";
  portraitBtn.setAttribute("aria-label", `Inspect ${ch.name}`);
  portraitBtn.addEventListener("click", () => openCharacter(ch.id));

  const img = document.createElement("img");
  img.src = getCharacterPortrait(ch.id, ch.faction, ch.element);
  img.alt = ch.name;
  img.loading = "lazy";

  const elemRibbon = document.createElement("span");
  elemRibbon.className = "blister-element-ribbon";
  elemRibbon.textContent = ch.element;

  const levelBadge = document.createElement("span");
  levelBadge.className = item.unlocked ? "level-ribbon" : "level-ribbon is-locked-badge";
  levelBadge.textContent = item.unlocked ? `LVL ${item.level}` : "LOCKED";

  portraitBtn.append(img, elemRibbon, levelBadge);

  const body = document.createElement("div");
  body.className = "blister-body";

  const name = document.createElement("h3");
  name.className = "blister-name";
  name.textContent = ch.name;

  const va = document.createElement("div");
  va.className = "blister-va";
  va.textContent = item.unlocked
    ? `VA: ${ch.voice_actor.split("/")[0].trim()}`
    : `Unlock: Watch ${ch.first_appearance.split("—")[0].trim()}`;

  const xpTrack = document.createElement("div");
  xpTrack.className = "xp-track";
  xpTrack.style.height = "8px";
  const xpFill = document.createElement("div");
  xpFill.className = item.unlocked ? "xp-fill is-done" : "xp-fill";
  const xpPct = item.unlocked
    ? Math.max(15, Math.round((item.xp_in_level / Math.max(1, item.xp_for_next)) * 100))
    : 0;
  xpFill.style.width = `${xpPct}%`;
  xpTrack.appendChild(xpFill);

  const figCount = document.createElement("div");
  figCount.className = "blister-va";
  figCount.textContent = item.unlocked
    ? `${item.watched_appearances} eps · ${item.minifigure_count} minifigs`
    : `${item.minifigure_count} minifigs to unlock`;

  const actions = document.createElement("div");
  actions.className = "blister-actions";

  const inspectBtn = document.createElement("button");
  inspectBtn.type = "button";
  inspectBtn.className = "game-btn btn-gold";
  inspectBtn.textContent = "Inspect";
  inspectBtn.addEventListener("click", () => openCharacter(ch.id));

  const isStarred = owned.has(`char:${ch.id}`);
  const favBtn = document.createElement("button");
  favBtn.type = "button";
  favBtn.className = isStarred ? "game-btn btn-green" : "game-btn btn-white";
  favBtn.textContent = isStarred ? "Owned ★" : "Collect";
  favBtn.addEventListener("click", () => {
    const now = toggleOwnedMinifig(`char:${ch.id}`);
    favBtn.className = now ? "game-btn btn-green" : "game-btn btn-white";
    favBtn.textContent = now ? "Owned ★" : "Collect";
  });

  actions.append(inspectBtn, favBtn);
  body.append(name, va, xpTrack, figCount, actions);
  card.append(portraitBtn, body);
  return card;
}

function renderQuestCard(ep: EpisodeCard): HTMLElement {
  const card = document.createElement("article");
  card.className = ep.watched ? "quest-card is-watched" : "quest-card";

  const thumbBtn = document.createElement("button");
  thumbBtn.type = "button";
  thumbBtn.className = "quest-thumb-btn";
  thumbBtn.setAttribute("aria-label", `Open ${ep.code} ${ep.title}`);
  thumbBtn.addEventListener("click", () => openEpisode(ep.id));
  thumbBtn.appendChild(buildEpisodeCover(ep, formatDuration(ep.duration_sec)));

  const body = document.createElement("div");
  body.className = "quest-card-body";

  const topLine = document.createElement("div");
  topLine.className = "section-header";
  const statusPill = document.createElement("span");
  if (ep.watched) {
    statusPill.className = "brick-pill pill-green";
    statusPill.textContent = "WATCHED ★";
  } else if (ep.availability_status === "available") {
    statusPill.className = "brick-pill pill-blue";
    statusPill.textContent = ep.is_compilation ? "Official YT (Split)" : "Official YT";
  } else if (ep.availability_status === "local_only") {
    statusPill.className = "brick-pill pill-blue";
    statusPill.textContent = "Local Video";
  } else {
    statusPill.className = "brick-pill pill-red";
    statusPill.textContent = "Not on YT";
  }
  const rankSpan = document.createElement("span");
  rankSpan.className = "section-meta";
  rankSpan.textContent =
    state.query.order_mode === "chronological" ? `Story #${ep.chronological_order}` : `Release #${ep.release_order}`;
  topLine.append(statusPill, rankSpan);

  const title = document.createElement("h3");
  title.className = "quest-card-title";
  title.textContent = ep.title;

  const sub = document.createElement("div");
  sub.className = "section-meta";
  sub.textContent = ep.collection_title;

  const actions = document.createElement("div");
  actions.className = "quest-card-actions";

  const playBtn = document.createElement("button");
  playBtn.type = "button";
  playBtn.className = "game-btn btn-gold";
  playBtn.style.flex = "1";
  playBtn.textContent =
    ep.position_sec > 0 && !ep.watched
      ? `Resume ${formatDuration(ep.position_sec)}`
      : ep.availability_status === "available" || ep.availability_status === "local_only"
        ? "Play Quest!"
        : "Open Quest";
  playBtn.addEventListener("click", () => openEpisode(ep.id));

  const watchBtn = document.createElement("button");
  watchBtn.type = "button";
  watchBtn.className = ep.watched ? "game-btn btn-white" : "game-btn btn-green";
  watchBtn.textContent = ep.watched ? "Undo" : "Done ★";
  watchBtn.addEventListener("click", async () => {
    try {
      await api.setWatched(ep.id, !ep.watched);
      await refreshAfterWatchChange();
    } catch (err) {
      showNotice(String(err), true);
    }
  });

  actions.append(playBtn, watchBtn);
  body.append(topLine, title, sub, actions);
  card.append(thumbBtn, body);
  return card;
}

function renderHome(): void {
  const dash = state.dashboard;
  const container = els.views.home;
  container.replaceChildren();
  if (!dash) return;

  const rank = getNinjaRank(dash.watched_episodes);
  const spotlight = dash.continue_watching[0] ?? dash.next_unwatched;

  // 1. Big Sunlit Monastery Hero Banner (Concept 1)
  const hero = document.createElement("section");
  hero.className = "monastery-hero";

  const bgImg = document.createElement("img");
  bgImg.className = "monastery-hero-bg";
  bgImg.src = HERO_MONASTERY_ART;
  bgImg.alt = "";

  const scrim = document.createElement("div");
  scrim.className = "monastery-hero-scrim";

  const content = document.createElement("div");
  content.className = "monastery-hero-content";

  if (spotlight) {
    const isResume = spotlight.position_sec > 0 && !spotlight.watched;
    const kicker = document.createElement("div");
    kicker.className = "hero-kicker";
    kicker.textContent = isResume ? "CONTINUE YOUR ADVENTURE!" : `NEXT QUEST · ${rank.title.toUpperCase()}`;

    const title = document.createElement("h2");
    title.className = "hero-title";
    title.textContent = `${spotlight.code}: ${spotlight.title}`;

    const sub = document.createElement("p");
    sub.className = "hero-sub";
    sub.textContent = `${spotlight.collection_title} · ${formatDuration(spotlight.duration_sec)} — ${spotlight.synopsis}`;

    const pct = dash.total_episodes > 0 ? Math.round((dash.watched_episodes / dash.total_episodes) * 100) : 0;
    const xpTrack = document.createElement("div");
    xpTrack.className = "xp-track";
    const xpFill = document.createElement("div");
    xpFill.className = pct === 100 ? "xp-fill is-done" : "xp-fill";
    xpFill.style.width = `${Math.max(4, pct)}%`;
    xpTrack.appendChild(xpFill);

    const actions = document.createElement("div");
    actions.className = "inline-actions";

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "game-btn btn-gold";
    playBtn.append(
      createIcon("play", 16),
      document.createTextNode(isResume ? `RESUME ${formatDuration(spotlight.position_sec)}` : "PLAY NEXT QUEST"),
    );
    playBtn.addEventListener("click", () => openEpisode(spotlight.id));

    const mapBtn = document.createElement("button");
    mapBtn.type = "button";
    mapBtn.className = "game-btn btn-blue";
    mapBtn.textContent = "OPEN QUEST MAP";
    mapBtn.addEventListener("click", () => switchView("mindmap"));

    const toyBtn = document.createElement("button");
    toyBtn.type = "button";
    toyBtn.className = "game-btn btn-green";
    toyBtn.textContent = "MINIFIG TOYBOX";
    toyBtn.addEventListener("click", () => switchView("characters"));

    actions.append(playBtn, mapBtn, toyBtn);
    content.append(kicker, title, sub, xpTrack, actions);
  } else {
    const title = document.createElement("h2");
    title.className = "hero-title";
    title.textContent = "GRAND MASTER OF SPINJITZU!";
    const sub = document.createElement("p");
    sub.className = "hero-sub";
    sub.textContent = `You completed all ${dash.total_episodes} Ninjago adventures and earned ${rank.studCoins.toLocaleString()} Stud Coins!`;
    content.append(title, sub);
  }

  hero.append(bgImg, scrim, content);
  container.appendChild(hero);

  // 2. Era Adventure Worlds (Concept 1 — 4 illustrated brick-bordered worlds)
  const eraHead = document.createElement("div");
  eraHead.className = "section-header";
  const eraTitle = document.createElement("h2");
  eraTitle.className = "section-heading";
  eraTitle.textContent = "Era Adventure Worlds";
  const eraMeta = document.createElement("span");
  eraMeta.className = "section-meta";
  eraMeta.textContent = `${dash.watched_episodes} / ${dash.total_episodes} Quests Done`;
  eraHead.append(eraTitle, eraMeta);

  const eraGrid = document.createElement("div");
  eraGrid.className = "era-worlds-grid";
  for (const era of dash.eras) {
    const pct = era.total_episodes > 0 ? Math.round((era.watched_episodes / era.total_episodes) * 100) : 0;
    const card = document.createElement("button");
    card.type = "button";
    card.className = `era-world-card ${getEraBrickTheme(era.id)}`;
    card.addEventListener("click", () => {
      state.query.era_id = era.id;
      state.query.collection_id = "all";
      state.query.page = 1;
      switchView("browse");
    });

    const art = document.createElement("div");
    art.className = "era-world-art";
    const img = document.createElement("img");
    img.src = getEraBanner(era.id);
    img.alt = era.name;
    img.loading = "lazy";
    art.appendChild(img);

    const foot = document.createElement("div");
    foot.className = "era-world-footer";
    const top = document.createElement("div");
    top.className = "era-world-top";
    const name = document.createElement("span");
    name.className = "era-world-name";
    name.textContent = era.name.split("—")[0].trim();
    const pill = document.createElement("span");
    pill.className = pct === 100 ? "brick-pill pill-green" : "brick-pill pill-gold";
    pill.textContent = pct > 0 ? `${pct}% DONE` : era.years;
    top.append(name, pill);

    const track = document.createElement("div");
    track.className = "xp-track";
    const fill = document.createElement("div");
    fill.className = pct === 100 ? "xp-fill is-done" : "xp-fill";
    fill.style.width = `${pct}%`;
    track.appendChild(fill);

    foot.append(top, track);
    card.append(art, foot);
    eraGrid.appendChild(card);
  }
  container.append(eraHead, eraGrid);

  // 3. Interactive Minifigure Collector Shelf on Home (Concept 1 & 2)
  if (state.characters.length > 0) {
    const shelf = document.createElement("section");
    shelf.className = "toybox-shelf";

    const sHead = document.createElement("div");
    sHead.className = "section-header";
    const sTitle = document.createElement("h2");
    sTitle.className = "section-heading";
    sTitle.textContent = "Minifigure Collector Shelf";
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "game-btn btn-gold";
    allBtn.textContent = `Open Full Toybox (${state.characters.length})`;
    allBtn.addEventListener("click", () => switchView("characters"));
    sHead.append(sTitle, allBtn);

    const grid = document.createElement("div");
    grid.className = "minifig-card-grid";
    const featuredIds = ["kai", "jay", "lloyd", "zane", "cole", "nya", "wu", "riyu"];
    const featured = featuredIds
      .map((id) => state.characters.find((c) => c.character.id === id))
      .filter((c): c is CharacterSummary => Boolean(c));
    for (const item of (featured.length > 0 ? featured : state.characters.slice(0, 6))) {
      grid.appendChild(renderBlisterCard(item));
    }

    shelf.append(sHead, grid);
    container.appendChild(shelf);
  }
}

function renderBrowse(): void {
  const dash = state.dashboard;
  const page = state.catalogPage;
  const container = els.views.browse;
  container.replaceChildren();
  if (!dash) return;

  const filterBox = document.createElement("div");
  filterBox.className = "filter-box";
  const grid = document.createElement("div");
  grid.className = "filter-grid";

  const wrap = (id: string, labelText: string, el: HTMLElement) => {
    const f = document.createElement("div");
    f.className = "field";
    const l = document.createElement("label");
    l.setAttribute("for", id);
    l.textContent = labelText;
    f.append(l, el);
    return f;
  };

  const searchInput = document.createElement("input");
  searchInput.id = "filter-search";
  searchInput.type = "search";
  searchInput.className = "input";
  searchInput.placeholder = "Search episodes, ninjas, seasons...";
  searchInput.value = state.query.search ?? "";
  searchInput.addEventListener("input", () => {
    state.query.search = searchInput.value;
    state.query.page = 1;
    if (state.searchDebounce !== null) window.clearTimeout(state.searchDebounce);
    state.searchDebounce = window.setTimeout(() => loadCatalog(), 160);
  });

  const eraSelect = document.createElement("select");
  eraSelect.id = "filter-era";
  eraSelect.className = "select";
  eraSelect.add(new Option("All Worlds", "all"));
  for (const e of dash.eras) eraSelect.add(new Option(e.name, e.id));
  eraSelect.value = state.query.era_id ?? "all";
  eraSelect.addEventListener("change", () => {
    state.query.era_id = eraSelect.value;
    state.query.collection_id = "all";
    state.query.page = 1;
    loadCatalog();
  });

  const colSelect = document.createElement("select");
  colSelect.id = "filter-col";
  colSelect.className = "select";
  colSelect.add(new Option("All Seasons & Specials", "all"));
  for (const c of dash.collections) {
    if (state.query.era_id && state.query.era_id !== "all" && c.era_id !== state.query.era_id) continue;
    colSelect.add(new Option(`${c.code} ${c.title}`, c.id));
  }
  colSelect.value = state.query.collection_id ?? "all";
  colSelect.addEventListener("change", () => {
    state.query.collection_id = colSelect.value;
    state.query.page = 1;
    loadCatalog();
  });

  const kindSelect = document.createElement("select");
  kindSelect.id = "filter-kind";
  kindSelect.className = "select";
  for (const [label, val] of [
    ["All Formats", "all"],
    ["Seasons", "season"],
    ["Specials", "special"],
    ["Shorts", "short"],
    ["Miniseries", "miniseries"],
  ]) {
    kindSelect.add(new Option(label, val));
  }
  kindSelect.value = state.query.kind ?? "all";
  kindSelect.addEventListener("change", () => {
    state.query.kind = kindSelect.value;
    state.query.page = 1;
    loadCatalog();
  });

  const statusSelect = document.createElement("select");
  statusSelect.id = "filter-status";
  statusSelect.className = "select";
  for (const [label, val] of [
    ["All Quests", "all"],
    ["Unwatched", "unwatched"],
    ["In Progress", "in_progress"],
    ["Watched ★", "watched"],
    ["Playable Now", "available"],
    ["Not on YT", "unavailable"],
  ]) {
    statusSelect.add(new Option(label, val));
  }
  statusSelect.value = state.query.watched_filter ?? "all";
  statusSelect.addEventListener("change", () => {
    state.query.watched_filter = statusSelect.value;
    state.query.page = 1;
    loadCatalog();
  });

  grid.append(
    wrap("filter-search", "Search", searchInput),
    wrap("filter-era", "World", eraSelect),
    wrap("filter-col", "Season", colSelect),
    wrap("filter-kind", "Type", kindSelect),
    wrap("filter-status", "Status", statusSelect),
  );
  filterBox.appendChild(grid);
  container.appendChild(filterBox);

  if (!page) return;

  const bar = document.createElement("div");
  bar.className = "section-header";
  const count = document.createElement("span");
  count.className = "section-meta";
  count.textContent = `Showing ${page.items.length} of ${page.total} episodes · Page ${page.page} of ${page.total_pages}`;
  bar.appendChild(count);

  if (state.query.collection_id && state.query.collection_id !== "all") {
    const markBtn = document.createElement("button");
    markBtn.type = "button";
    markBtn.className = "game-btn btn-green";
    markBtn.textContent = "Mark Whole Season Watched ★";
    markBtn.addEventListener("click", async () => {
      await api.setCollectionWatched(state.query.collection_id!, true);
      await refreshAfterWatchChange();
    });
    bar.appendChild(markBtn);
  }
  container.appendChild(bar);

  if (page.items.length === 0) {
    const empty = document.createElement("div");
    empty.className = "game-panel";
    const msg = document.createElement("p");
    msg.textContent = "No episodes match those filters yet!";
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "game-btn btn-gold";
    reset.textContent = "Reset Filters";
    reset.addEventListener("click", () => {
      state.query.search = "";
      state.query.era_id = "all";
      state.query.collection_id = "all";
      state.query.kind = "all";
      state.query.watched_filter = "all";
      state.query.page = 1;
      loadCatalog();
    });
    empty.append(msg, reset);
    container.appendChild(empty);
  } else {
    const epGrid = document.createElement("div");
    epGrid.className = "episode-grid";
    for (const ep of page.items) epGrid.appendChild(renderQuestCard(ep));
    container.appendChild(epGrid);
  }

  const pag = document.createElement("div");
  pag.className = "pagination-bar";
  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "game-btn btn-white";
  prevBtn.textContent = "Previous Page";
  prevBtn.disabled = page.page <= 1;
  prevBtn.addEventListener("click", () => {
    state.query.page = Math.max(1, page.page - 1);
    loadCatalog();
  });
  const info = document.createElement("span");
  info.className = "section-meta";
  info.textContent = `Page ${page.page} of ${page.total_pages}`;
  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "game-btn btn-gold";
  nextBtn.textContent = "Next Page";
  nextBtn.disabled = page.page >= page.total_pages;
  nextBtn.addEventListener("click", () => {
    state.query.page = Math.min(page.total_pages, page.page + 1);
    loadCatalog();
  });
  pag.append(prevBtn, info, nextBtn);
  container.appendChild(pag);
}

async function loadMindMap(): Promise<void> {
  try {
    const [payload, characters] = await Promise.all([
      api.getMindMap(),
      state.characters.length > 0 ? Promise.resolve(state.characters) : api.listCharacters(null, null),
    ]);
    state.mindMap = payload;
    state.characters = characters;
    renderQuestMapView(
      els.views.mindmap,
      {
        payload,
        eras: state.dashboard?.eras ?? [],
        collections: state.dashboard?.collections ?? [],
        characters: state.characters,
      },
      (collectionId) => {
        state.query.collection_id = collectionId;
        state.query.era_id = "all";
        state.query.page = 1;
        switchView("browse");
      },
      (characterId) => openCharacter(characterId),
    );
  } catch (err) {
    showNotice(`Failed to load Quest Map: ${String(err)}`, true);
  }
}

async function loadCharacters(): Promise<void> {
  try {
    state.characters = await api.listCharacters(
      state.charSearch.trim() || null,
      state.charFaction === "all" ? null : state.charFaction,
    );
    if (state.view === "characters") renderCharacters();
    if (state.view === "home") renderHome();
  } catch (err) {
    showNotice(`Failed to load Toybox: ${String(err)}`, true);
  }
}

function renderCharacters(): void {
  const container = els.views.characters;
  container.replaceChildren();

  const bar = document.createElement("div");
  bar.className = "filter-box";
  const row = document.createElement("div");
  row.className = "inline-actions";

  const search = document.createElement("input");
  search.type = "search";
  search.className = "input";
  search.style.flex = "1";
  search.style.minWidth = "220px";
  search.placeholder = "Search hero, villain, element, or voice actor...";
  search.value = state.charSearch;
  search.addEventListener("input", () => {
    state.charSearch = search.value;
    if (state.searchDebounce !== null) window.clearTimeout(state.searchDebounce);
    state.searchDebounce = window.setTimeout(() => loadCharacters(), 150);
  });

  for (const [label, val, cls] of [
    ["All", "all", "btn-gold"],
    ["Ninja Team", "ninja", "btn-red"],
    ["Dragons Rising", "dragons rising", "btn-blue"],
    ["Monastery", "monastery", "btn-green"],
    ["Villains", "villain", "btn-white"],
  ] as const) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `game-btn ${state.charFaction === val ? cls : "btn-white"}`;
    b.textContent = label;
    b.addEventListener("click", () => {
      state.charFaction = val;
      loadCharacters();
    });
    row.appendChild(b);
  }

  const previewToggle = document.createElement("button");
  previewToggle.type = "button";
  previewToggle.className = state.showLockedPreview ? "game-btn btn-purple" : "game-btn btn-white";
  previewToggle.textContent = state.showLockedPreview ? "Peek Mode: ON" : "Peek Locked Art";
  previewToggle.addEventListener("click", () => {
    state.showLockedPreview = !state.showLockedPreview;
    renderCharacters();
  });
  row.appendChild(previewToggle);

  bar.append(search, row);
  container.appendChild(bar);

  const unlockedCount = state.characters.filter((c) => c.unlocked).length;
  const stats = document.createElement("div");
  stats.className = "section-header";
  const sLeft = document.createElement("span");
  sLeft.className = "section-meta";
  sLeft.textContent = `${unlockedCount} / ${state.characters.length} Characters Unlocked — Watch episodes to unlock new heroes & level them up!`;
  stats.appendChild(sLeft);
  container.appendChild(stats);

  const shelf = document.createElement("div");
  shelf.className = "toybox-shelf";
  const grid = document.createElement("div");
  grid.className = "minifig-card-grid";
  for (const item of state.characters) {
    grid.appendChild(renderBlisterCard(item));
  }
  shelf.appendChild(grid);
  container.appendChild(shelf);
}

function renderArcs(): void {
  const dash = state.dashboard;
  const container = els.views.arcs;
  container.replaceChildren();
  if (!dash) return;

  // Format filter bar for clean Timeline organization
  const filterRow = document.createElement("div");
  filterRow.className = "world-tab-bar";
  for (const [label, val, cls] of [
    ["All Timeline Entries", "all", "btn-gold"],
    ["Main Seasons", "season", "btn-red"],
    ["Specials & Miniseries", "special_mini", "btn-blue"],
    ["Shorts", "short", "btn-green"],
  ] as const) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `game-btn ${state.timelineKindFilter === val ? cls : "btn-white"}`;
    btn.textContent = label;
    btn.addEventListener("click", () => {
      state.timelineKindFilter = val;
      renderArcs();
    });
    filterRow.appendChild(btn);
  }
  container.appendChild(filterRow);

  let stepCounter = 1;
  for (const era of dash.eras) {
    const eraCols = dash.collections.filter((col) => {
      if (col.era_id !== era.id) return false;
      if (state.timelineKindFilter === "season") return col.kind === "season";
      if (state.timelineKindFilter === "special_mini") {
        return col.kind === "special" || col.kind === "miniseries";
      }
      if (state.timelineKindFilter === "short") return col.kind === "short";
      return true;
    });
    if (eraCols.length === 0) continue;

    const section = document.createElement("section");
    section.className = "timeline-era-section";

    const banner = document.createElement("div");
    banner.className = "timeline-era-banner";
    const bg = document.createElement("img");
    bg.src = getEraBanner(era.id);
    bg.alt = "";
    const content = document.createElement("div");
    content.className = "timeline-era-banner-content";
    const h = document.createElement("h2");
    h.className = "section-heading";
    h.style.color = "#FFFFFF";
    h.textContent = `${era.name} (${era.years})`;
    const desc = document.createElement("div");
    desc.style.fontSize = "13px";
    desc.style.color = "#FEF3C7";
    desc.textContent = era.description;
    content.append(h, desc);

    const progBadge = document.createElement("span");
    progBadge.className = "brick-pill pill-gold";
    progBadge.style.position = "relative";
    progBadge.style.zIndex = "1";
    progBadge.textContent = `${era.watched_episodes} / ${era.total_episodes} Watched`;
    banner.append(bg, content, progBadge);

    const track = document.createElement("div");
    track.className = "timeline-track";

    for (const col of eraCols) {
      const row = document.createElement("div");
      row.className = "timeline-row";

      const thumb = document.createElement("img");
      thumb.className = "timeline-row-thumb";
      thumb.src = getSeasonBackdrop(col.id, col.era_id);
      thumb.alt = col.title;
      thumb.loading = "lazy";

      const info = document.createElement("div");
      info.style.display = "flex";
      info.style.flexDirection = "column";
      info.style.gap = "4px";

      const pills = document.createElement("div");
      pills.className = "inline-actions";
      const step = document.createElement("span");
      step.className = "brick-pill pill-gold";
      step.textContent = `#${stepCounter} · ${col.code} · ${col.release_year}`;
      const kind = document.createElement("span");
      kind.className = "brick-pill pill-blue";
      kind.textContent = `${col.kind} · ${col.canon_status.replace("_", " ")}`;
      const done = col.total_episodes > 0 && col.watched_episodes >= col.total_episodes;
      const count = document.createElement("span");
      count.className = done ? "brick-pill pill-green" : "brick-pill pill-gold";
      count.textContent = done ? "CLEARED ★" : `${col.watched_episodes}/${col.total_episodes} eps`;
      pills.append(step, kind, count);

      const title = document.createElement("h3");
      title.className = "quest-card-title";
      title.textContent = col.title;

      const syn = document.createElement("div");
      syn.className = "section-meta";
      syn.textContent = col.synopsis;
      info.append(pills, title, syn);

      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "game-btn btn-gold";
      openBtn.textContent = "Open Chapter";
      openBtn.addEventListener("click", () => {
        state.query.collection_id = col.id;
        state.query.era_id = "all";
        state.query.page = 1;
        switchView("browse");
      });

      row.append(thumb, info, openBtn);
      track.appendChild(row);
      stepCounter += 1;
    }

    section.append(banner, track);
    container.appendChild(section);
  }
}

async function refreshAfterWatchChange(): Promise<void> {
  const prevMap = new Map(state.characters.map((c) => [c.character.id, c]));
  await Promise.all([refreshDashboard(), loadCharacters()]);
  if (state.view === "browse") await loadCatalog();
  if (state.view === "mindmap") await loadMindMap();

  const newlyUnlocked: string[] = [];
  const leveledUp: string[] = [];
  for (const item of state.characters) {
    const prev = prevMap.get(item.character.id);
    if (!prev) continue;
    if (!prev.unlocked && item.unlocked) {
      newlyUnlocked.push(item.character.name);
    } else if (item.level > prev.level) {
      leveledUp.push(`${item.character.name} (LVL ${item.level})`);
    }
  }
  const parts: string[] = [];
  if (newlyUnlocked.length > 0) parts.push(`★ UNLOCKED: ${newlyUnlocked.slice(0, 4).join(", ")}`);
  if (leveledUp.length > 0) parts.push(`⬆ LEVEL UP: ${leveledUp.slice(0, 4).join(", ")}`);
  if (parts.length > 0) {
    showNotice(parts.join("  •  "));
  }
}

function renderImportAndHealth(): void {
  const dash = state.dashboard;
  const container = els.views.import;
  container.replaceChildren();
  if (!dash) return;

  const healthCard = document.createElement("section");
  healthCard.className = "game-panel";
  const hTitle = document.createElement("h2");
  hTitle.className = "section-heading";
  hTitle.textContent = "Daily Catalog Sync & Official YouTube Checker";
  const hMeta = document.createElement("p");
  hMeta.className = "section-meta";
  hMeta.textContent = `Last checked: ${dash.last_verified_at ?? "Never"} · Playable episodes: ${dash.available_episodes} of ${dash.total_episodes}`;
  const runBtn = document.createElement("button");
  runBtn.type = "button";
  runBtn.className = "game-btn btn-gold";
  runBtn.textContent = "Check Official Links Now";
  const healthOut = document.createElement("div");
  healthOut.className = "section-meta";
  runBtn.addEventListener("click", async () => {
    runBtn.disabled = true;
    runBtn.textContent = "Checking official sources…";
    try {
      const report = await api.runCatalogMaintenance();
      healthOut.textContent = `Checked ${report.checked_sources} sources (${report.healthy_sources} healthy, ${report.broken_sources} broken), synced ${report.catalog_updated_count} updates. ${report.notes.join(" ")}`;
      await refreshDashboard();
    } catch (err) {
      showNotice(String(err), true);
    } finally {
      runBtn.disabled = false;
      runBtn.textContent = "Check Official Links Now";
    }
  });
  healthCard.append(hTitle, hMeta, runBtn, healthOut);

  const impCard = document.createElement("section");
  impCard.className = "game-panel";
  const iTitle = document.createElement("h2");
  iTitle.className = "section-heading";
  iTitle.textContent = "Import Progress from Ninjago Timeline";
  const iDesc = document.createElement("p");
  iDesc.className = "section-meta";
  iDesc.textContent = "Paste JSON, localStorage map, CSV rows, or load from an HTTPS URL.";

  const urlRow = document.createElement("div");
  urlRow.className = "inline-actions";
  const urlInput = document.createElement("input");
  urlInput.type = "url";
  urlInput.className = "input";
  urlInput.style.flex = "1";
  urlInput.placeholder = "https://example.com/ninjago-timeline.json";
  const urlBtn = document.createElement("button");
  urlBtn.type = "button";
  urlBtn.className = "game-btn btn-blue";
  urlBtn.textContent = "Import URL";
  urlRow.append(urlInput, urlBtn);

  const area = document.createElement("textarea");
  area.className = "textarea";
  area.placeholder = '{"watched": ["PE01", "S01E01"]} or CSV: S01E01,true,1320';

  const impActions = document.createElement("div");
  impActions.className = "inline-actions";
  const impBtn = document.createElement("button");
  impBtn.type = "button";
  impBtn.className = "game-btn btn-green";
  impBtn.textContent = "Import Data";
  const expBtn = document.createElement("button");
  expBtn.type = "button";
  expBtn.className = "game-btn btn-white";
  expBtn.textContent = "Export Backup JSON";
  impActions.append(impBtn, expBtn);

  const impOut = document.createElement("div");
  impOut.className = "section-meta";

  impBtn.addEventListener("click", async () => {
    try {
      const report = await api.importTimelineText(area.value);
      impOut.textContent = `Imported (${report.format_detected}): ${report.episodes_matched} matched, ${report.progress_updated} updated, ${report.sources_added} official sources added.`;
      await refreshDashboard();
    } catch (err) {
      showNotice(String(err), true);
    }
  });

  urlBtn.addEventListener("click", async () => {
    try {
      const report = await api.importTimelineUrl(urlInput.value);
      impOut.textContent = `Imported URL (${report.format_detected}): ${report.episodes_matched} matched, ${report.progress_updated} updated.`;
      await refreshDashboard();
    } catch (err) {
      showNotice(String(err), true);
    }
  });

  expBtn.addEventListener("click", async () => {
    try {
      const json = await api.exportProgressJson();
      area.value = json;
      impOut.textContent = "Watch history exported above";
    } catch (err) {
      showNotice(String(err), true);
    }
  });

  impCard.append(iTitle, iDesc, urlRow, area, impActions, impOut);
  container.append(healthCard, impCard);
}

function renderSettings(): void {
  const dash = state.dashboard;
  const container = els.views.settings;
  container.replaceChildren();
  if (!dash) return;

  const prefs = { ...dash.preferences };
  const card = document.createElement("section");
  card.className = "game-panel";

  const makeToggle = (label: string, checked: boolean, onChange: (val: boolean) => void) => {
    const row = document.createElement("label");
    row.className = "setting-row";
    const span = document.createElement("span");
    span.textContent = label;
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = checked;
    input.addEventListener("change", () => onChange(input.checked));
    row.append(span, input);
    return row;
  };

  card.append(
    makeToggle("Auto-play next episode when a quest finishes", prefs.autoplay_next, (v) => {
      prefs.autoplay_next = v;
    }),
    makeToggle("Run daily automatic official YouTube link check", prefs.auto_daily_check, (v) => {
      prefs.auto_daily_check = v;
    }),
    makeToggle("Reduce UI animations", prefs.reduced_motion, (v) => {
      prefs.reduced_motion = v;
    }),
  );

  const feedField = document.createElement("div");
  feedField.className = "field";
  const feedLabel = document.createElement("label");
  feedLabel.setAttribute("for", "remote-catalog-url");
  feedLabel.textContent = "Optional Remote Official Catalog Feed URL (HTTPS JSON)";
  const feedInput = document.createElement("input");
  feedInput.id = "remote-catalog-url";
  feedInput.type = "url";
  feedInput.className = "input";
  feedInput.placeholder = "https://";
  feedInput.value = prefs.remote_catalog_url;
  feedField.append(feedLabel, feedInput);

  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = "game-btn btn-gold";
  saveBtn.textContent = "Save Settings";
  saveBtn.addEventListener("click", async () => {
    prefs.remote_catalog_url = feedInput.value.trim();
    try {
      const updated = await api.updatePreferences(prefs);
      document.body.classList.toggle("reduced-motion", updated.reduced_motion);
      showNotice("Settings saved!");
      await refreshDashboard();
    } catch (err) {
      showNotice(String(err), true);
    }
  });

  card.append(feedField, saveBtn);
  container.appendChild(card);
}

async function loadCatalog(): Promise<void> {
  try {
    state.catalogPage = await api.queryEpisodes(state.query);
    renderBrowse();
  } catch (err) {
    showNotice(`Failed to load episodes: ${String(err)}`, true);
  }
}

async function refreshDashboard(): Promise<void> {
  try {
    const dash = await api.getDashboard();
    state.dashboard = dash;
    document.body.classList.toggle("reduced-motion", dash.preferences.reduced_motion);
    const rank = getNinjaRank(dash.watched_episodes);
    els.railProgress.textContent = `★ ${rank.studCoins.toLocaleString()} Studs · ${rank.title}`;
    if (state.view === "home") renderHome();
    if (state.view === "arcs") renderArcs();
    if (state.view === "import") renderImportAndHealth();
    if (state.view === "settings") renderSettings();
  } catch (err) {
    showNotice(`Failed to load hub: ${String(err)}`, true);
  }
}

function updateOrderUi(): void {
  const isChrono = state.query.order_mode === "chronological";
  els.btnChrono.classList.toggle("is-active", isChrono);
  els.btnChrono.setAttribute("aria-pressed", String(isChrono));
  els.btnRelease.classList.toggle("is-active", !isChrono);
  els.btnRelease.setAttribute("aria-pressed", String(!isChrono));
}

function switchView(view: ViewId): void {
  state.view = view;
  clearNotice();
  const titles: Record<ViewId, string> = {
    home: "Adventure Hub",
    browse: "All Episodes & Quests",
    mindmap: "Ninjago Quest Map",
    characters: "Minifigure Toybox & Voices",
    arcs: "Timeline Chapters",
    import: "Sync & Import",
    settings: "Settings",
  };
  els.pageTitle.textContent = titles[view];
  els.pageHeadRow.hidden = view === "home";

  document.querySelectorAll<HTMLButtonElement>(".brick-tab").forEach((btn) => {
    const active = btn.dataset.view === view;
    btn.classList.toggle("is-active", active);
    if (active) {
      btn.setAttribute("aria-current", "page");
    } else {
      btn.removeAttribute("aria-current");
    }
  });

  (Object.keys(els.views) as ViewId[]).forEach((key) => {
    els.views[key].hidden = key !== view;
  });

  if (view === "home") renderHome();
  if (view === "browse") loadCatalog();
  if (view === "mindmap") loadMindMap();
  if (view === "characters") loadCharacters();
  if (view === "arcs") renderArcs();
  if (view === "import") renderImportAndHealth();
  if (view === "settings") renderSettings();
}

function bindGlobalEvents(): void {
  document.getElementById("btn-brand-home")?.addEventListener("click", () => switchView("home"));
  document.querySelectorAll<HTMLButtonElement>(".brick-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.view as ViewId | undefined;
      if (target) switchView(target);
    });
  });

  const setOrder = async (mode: OrderMode) => {
    state.query.order_mode = mode;
    state.query.page = 1;
    updateOrderUi();
    if (state.dashboard) {
      await api
        .updatePreferences({ ...state.dashboard.preferences, order_mode: mode })
        .catch(() => {});
    }
    await refreshDashboard();
    if (state.view === "browse") await loadCatalog();
  };

  els.btnChrono.addEventListener("click", () => setOrder("chronological"));
  els.btnRelease.addEventListener("click", () => setOrder("release"));
  document.getElementById("btn-close-character")?.addEventListener("click", () => {
    if (els.charDialog.open) els.charDialog.close();
  });
}

async function init(): Promise<void> {
  mountNavIcons();
  bindGlobalEvents();
  if (!isTauriRuntime()) {
    showNotice("Browser preview mode — run `npm run tauri dev` for live SQLite persistence");
  }
  await Promise.all([refreshDashboard(), loadCharacters()]);
  if (state.dashboard) {
    state.query.order_mode = state.dashboard.preferences.order_mode;
    updateOrderUi();
  }
  switchView("home");
}

init();
