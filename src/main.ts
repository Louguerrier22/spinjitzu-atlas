import { api, isTauriRuntime } from "./api";
import { createEraArtPlate, createIcon, type IconName } from "./icons";
import { renderMindMapView } from "./mindmap";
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
      slot.replaceChildren(createIcon(name, 17));
    }
  });
}

const player = new EpisodePlayer({
  onProgressChanged: () => {
    refreshDashboard().then(() => {
      if (state.view === "browse") loadCatalog();
    });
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
    showNotice(`Unable to open episode: ${String(err)}`, true);
  }
}

async function openCharacter(characterId: string): Promise<void> {
  try {
    const detail = await api.getCharacterDetail(characterId);
    const ch = detail.character;
    els.charBadge.textContent = `${ch.element} · ${ch.faction}`;
    els.charTitle.textContent = `${ch.name} (${ch.title})`;
    els.charBody.replaceChildren();

    const meta = document.createElement("div");
    meta.className = "section-meta";
    meta.textContent = `Voice actor: ${ch.voice_actor} · First appearance: ${ch.first_appearance}`;

    const bio = document.createElement("p");
    bio.className = "hero-synopsis";
    bio.textContent = ch.bio;

    els.charBody.append(meta, bio);

    if (detail.minifigures.length > 0) {
      const figHead = document.createElement("h3");
      figHead.className = "section-heading";
      figHead.textContent = `Official LEGO minifigures (${detail.minifigures.length})`;
      const figList = document.createElement("div");
      figList.className = "minifig-list";
      for (const fig of detail.minifigures) {
        const row = document.createElement("div");
        row.className = "minifig-row";
        const top = document.createElement("div");
        top.className = "episode-top-line";
        const name = document.createElement("strong");
        name.textContent = fig.variant_name;
        const code = document.createElement("span");
        code.className = "code-tag";
        code.textContent = `${fig.catalog_code} · ${fig.release_year}`;
        top.append(name, code);
        const setInfo = document.createElement("div");
        setInfo.className = "section-meta";
        setInfo.textContent = `Set ${fig.set_reference} · ${fig.accessories}`;
        row.append(top, setInfo);
        figList.appendChild(row);
      }
      els.charBody.append(figHead, figList);
    }

    if (detail.relations.length > 0) {
      const relHead = document.createElement("h3");
      relHead.className = "section-heading";
      relHead.textContent = "Connections";
      const relRow = document.createElement("div");
      relRow.className = "inline-actions";
      for (const r of detail.relations) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-subtle";
        btn.textContent = `${r.relation}: ${r.target_name}`;
        btn.addEventListener("click", () => openCharacter(r.target_id));
        relRow.appendChild(btn);
      }
      els.charBody.append(relHead, relRow);
    }

    if (detail.collections.length > 0) {
      const colHead = document.createElement("h3");
      colHead.className = "section-heading";
      colHead.textContent = `Appearances (${detail.collections.length} collections)`;
      const colRow = document.createElement("div");
      colRow.className = "inline-actions";
      for (const c of detail.collections.slice(0, 12)) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-subtle";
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
    showNotice(`Unable to load character: ${String(err)}`, true);
  }
}

function renderEpisodeTile(ep: EpisodeCard): HTMLElement {
  const tile = document.createElement("article");
  tile.className = "episode-tile";

  const frameBtn = document.createElement("button");
  frameBtn.type = "button";
  frameBtn.className = "episode-frame";
  frameBtn.setAttribute("aria-label", `Open ${ep.code} ${ep.title}`);
  frameBtn.addEventListener("click", () => openEpisode(ep.id));

  if (ep.primary_youtube_id) {
    const img = document.createElement("img");
    img.className = "thumb-img";
    img.loading = "lazy";
    img.alt = "";
    img.src = `https://i.ytimg.com/vi/${ep.primary_youtube_id}/hqdefault.jpg`;
    frameBtn.appendChild(img);
  } else {
    frameBtn.appendChild(createEraArtPlate(ep.era_id, ep.code, ep.title));
  }

  const stamp = document.createElement("span");
  stamp.className = "duration-stamp";
  stamp.textContent = formatDuration(ep.duration_sec);
  frameBtn.appendChild(stamp);

  if (ep.position_sec > 0 || ep.watched) {
    const rail = document.createElement("div");
    rail.className = "progress-rail is-overlay";
    const bar = document.createElement("div");
    bar.className = ep.watched ? "progress-bar is-done" : "progress-bar";
    const pct = ep.watched ? 100 : Math.min(100, Math.round((ep.position_sec / Math.max(1, ep.duration_sec)) * 100));
    bar.style.width = `${pct}%`;
    rail.appendChild(bar);
    frameBtn.appendChild(rail);
  }

  const body = document.createElement("div");
  body.className = "episode-body";

  const topLine = document.createElement("div");
  topLine.className = "episode-top-line";
  const code = document.createElement("span");
  code.className = "code-tag";
  code.textContent = ep.code;

  const status = document.createElement("span");
  if (ep.watched) {
    status.className = "status-label is-watched";
    status.textContent = "Watched";
  } else if (ep.availability_status === "available") {
    status.className = "status-label is-official";
    status.textContent = ep.is_compilation ? "Official YT (split)" : "Official YT";
  } else if (ep.availability_status === "local_only") {
    status.className = "status-label is-official";
    status.textContent = "Local file";
  } else if (ep.availability_status === "broken") {
    status.className = "status-label is-unavailable";
    status.textContent = "Link broken";
  } else {
    status.className = "status-label is-unavailable";
    status.textContent = "Unavailable";
  }
  topLine.append(code, status);

  const title = document.createElement("h3");
  title.className = "episode-title";
  title.textContent = ep.title;

  const rank =
    state.query.order_mode === "chronological"
      ? `Chronology #${ep.chronological_order}`
      : `Release #${ep.release_order}`;
  const sub = document.createElement("div");
  sub.className = "episode-sub";
  sub.textContent = `${ep.collection_title} · ${rank}`;

  const foot = document.createElement("div");
  foot.className = "episode-foot";

  const primaryBtn = document.createElement("button");
  primaryBtn.type = "button";
  primaryBtn.className = "btn-gold";
  primaryBtn.textContent =
    ep.position_sec > 0 && !ep.watched
      ? `Resume ${formatDuration(ep.position_sec)}`
      : ep.availability_status === "available" || ep.availability_status === "local_only"
        ? "Watch"
        : "Details";
  primaryBtn.addEventListener("click", () => openEpisode(ep.id));

  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = "btn-subtle";
  toggleBtn.textContent = ep.watched ? "Unwatch" : "Mark watched";
  toggleBtn.addEventListener("click", async () => {
    try {
      await api.setWatched(ep.id, !ep.watched);
      await refreshDashboard();
      if (state.view === "browse") await loadCatalog();
    } catch (err) {
      showNotice(String(err), true);
    }
  });

  foot.append(primaryBtn, toggleBtn);
  body.append(topLine, title, sub, foot);
  tile.append(frameBtn, body);
  return tile;
}

function renderHome(): void {
  const dash = state.dashboard;
  const container = els.views.home;
  container.replaceChildren();
  if (!dash) return;

  const spotlight = dash.continue_watching[0] ?? dash.next_unwatched;
  const hero = document.createElement("section");
  hero.className = "cinema-hero";

  const copy = document.createElement("div");
  copy.className = "hero-copy";

  if (spotlight) {
    const isResume = spotlight.position_sec > 0 && !spotlight.watched;
    const ctx = document.createElement("div");
    ctx.className = "hero-context";
    ctx.textContent = isResume ? "Continue watching" : "Next in your timeline";

    const headline = document.createElement("h2");
    headline.className = "hero-headline";
    headline.textContent = `${spotlight.code} ${spotlight.title}`;

    const meta = document.createElement("div");
    meta.className = "hero-meta";
    meta.textContent = `${spotlight.collection_title} · ${spotlight.release_date} · ${formatDuration(spotlight.duration_sec)}`;

    const syn = document.createElement("p");
    syn.className = "hero-synopsis";
    syn.textContent = spotlight.synopsis;

    const actions = document.createElement("div");
    actions.className = "inline-actions";

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "btn-gold";
    playBtn.append(
      createIcon("play", 15),
      document.createTextNode(isResume ? `Resume from ${formatDuration(spotlight.position_sec)}` : "Open episode"),
    );
    playBtn.addEventListener("click", () => openEpisode(spotlight.id));

    const mapBtn = document.createElement("button");
    mapBtn.type = "button";
    mapBtn.className = "btn-subtle";
    mapBtn.textContent = "Explore mind map";
    mapBtn.addEventListener("click", () => switchView("mindmap"));

    actions.append(playBtn, mapBtn);
    copy.append(ctx, headline, meta, syn, actions);

    const visual = document.createElement("div");
    visual.className = "hero-visual";
    if (spotlight.primary_youtube_id) {
      const img = document.createElement("img");
      img.className = "thumb-img";
      img.alt = "";
      img.src = `https://i.ytimg.com/vi/${spotlight.primary_youtube_id}/hqdefault.jpg`;
      visual.appendChild(img);
    } else {
      visual.appendChild(createEraArtPlate(spotlight.era_id, spotlight.code, spotlight.title));
    }
    if (spotlight.position_sec > 0 && !spotlight.watched) {
      const rail = document.createElement("div");
      rail.className = "progress-rail is-overlay";
      const bar = document.createElement("div");
      bar.className = "progress-bar";
      bar.style.width = `${Math.min(100, Math.round((spotlight.position_sec / Math.max(1, spotlight.duration_sec)) * 100))}%`;
      rail.appendChild(bar);
      visual.appendChild(rail);
    }
    hero.append(copy, visual);
  } else {
    const headline = document.createElement("h2");
    headline.className = "hero-headline";
    headline.textContent = "Universe archive complete";
    const syn = document.createElement("p");
    syn.className = "hero-synopsis";
    syn.textContent = `All ${dash.total_episodes} episodes are marked watched across four Ninjago eras.`;
    copy.append(headline, syn);
    hero.appendChild(copy);
  }
  container.appendChild(hero);

  if (dash.continue_watching.length > 0) {
    const bar = document.createElement("div");
    bar.className = "section-bar";
    const h = document.createElement("h2");
    h.className = "section-heading";
    h.textContent = "Continue watching";
    bar.appendChild(h);

    const grid = document.createElement("div");
    grid.className = "poster-grid";
    for (const ep of dash.continue_watching) {
      grid.appendChild(renderEpisodeTile(ep));
    }
    container.append(bar, grid);
  }

  // Era Chronicle Ledger (editorial chapter rows)
  const eraBar = document.createElement("div");
  eraBar.className = "section-bar";
  const eraH = document.createElement("h2");
  eraH.className = "section-heading";
  eraH.textContent = "Chronicle eras";
  const eraStats = document.createElement("span");
  eraStats.className = "section-meta";
  eraStats.textContent = `${dash.watched_episodes} of ${dash.total_episodes} watched · ${dash.available_episodes} playable`;
  eraBar.append(eraH, eraStats);

  const ledger = document.createElement("div");
  ledger.className = "era-ledger";
  for (const era of dash.eras) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "era-row";
    row.addEventListener("click", () => {
      state.query.era_id = era.id;
      state.query.collection_id = "all";
      state.query.page = 1;
      switchView("browse");
    });

    const years = document.createElement("span");
    years.className = "code-tag";
    years.textContent = era.years;

    const title = document.createElement("span");
    title.className = "era-row-title";
    title.textContent = era.name;

    const desc = document.createElement("span");
    desc.className = "era-row-desc";
    desc.textContent = era.description;

    const stats = document.createElement("div");
    stats.className = "era-row-stats";
    const pct = era.total_episodes > 0 ? Math.round((era.watched_episodes / era.total_episodes) * 100) : 0;
    const count = document.createElement("span");
    count.className = "section-meta";
    count.textContent = `${era.watched_episodes} / ${era.total_episodes} (${pct}%)`;
    const rail = document.createElement("div");
    rail.className = "progress-rail";
    const fill = document.createElement("div");
    fill.className = pct === 100 ? "progress-bar is-done" : "progress-bar";
    fill.style.width = `${pct}%`;
    rail.appendChild(fill);
    stats.append(count, rail);

    row.append(years, title, desc, stats);
    ledger.appendChild(row);
  }
  container.append(eraBar, ledger);
}

function renderBrowse(): void {
  const dash = state.dashboard;
  const page = state.catalogPage;
  const container = els.views.browse;
  container.replaceChildren();
  if (!dash) return;

  const ribbon = document.createElement("div");
  ribbon.className = "filter-ribbon";

  const makeField = (id: string, labelText: string, control: HTMLElement) => {
    const wrap = document.createElement("div");
    wrap.className = "field";
    const lbl = document.createElement("label");
    lbl.setAttribute("for", id);
    lbl.textContent = labelText;
    wrap.append(lbl, control);
    return wrap;
  };

  const searchInput = document.createElement("input");
  searchInput.id = "filter-search";
  searchInput.type = "search";
  searchInput.className = "input";
  searchInput.placeholder = "Search";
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
  eraSelect.add(new Option("All eras", "all"));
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
  colSelect.add(new Option("All collections", "all"));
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
    ["All formats", "all"],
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
    ["All episodes", "all"],
    ["Unwatched", "unwatched"],
    ["In progress", "in_progress"],
    ["Watched", "watched"],
    ["Playable now", "available"],
    ["Unavailable", "unavailable"],
  ]) {
    statusSelect.add(new Option(label, val));
  }
  statusSelect.value = state.query.watched_filter ?? "all";
  statusSelect.addEventListener("change", () => {
    state.query.watched_filter = statusSelect.value;
    state.query.page = 1;
    loadCatalog();
  });

  ribbon.append(
    makeField("filter-search", "Search episodes", searchInput),
    makeField("filter-era", "Era", eraSelect),
    makeField("filter-col", "Collection", colSelect),
    makeField("filter-kind", "Format", kindSelect),
    makeField("filter-status", "Status", statusSelect),
  );
  container.appendChild(ribbon);

  if (!page) return;

  const summary = document.createElement("div");
  summary.className = "section-bar";
  const count = document.createElement("span");
  count.className = "section-meta";
  count.textContent = `Showing ${page.items.length} of ${page.total} episodes · Page ${page.page} of ${page.total_pages}`;
  summary.appendChild(count);

  if (state.query.collection_id && state.query.collection_id !== "all") {
    const markBtn = document.createElement("button");
    markBtn.type = "button";
    markBtn.className = "btn-subtle";
    markBtn.textContent = "Mark collection watched";
    markBtn.addEventListener("click", async () => {
      await api.setCollectionWatched(state.query.collection_id!, true);
      await refreshDashboard();
      await loadCatalog();
    });
    summary.appendChild(markBtn);
  }
  container.appendChild(summary);

  if (page.items.length === 0) {
    const empty = document.createElement("div");
    empty.className = "panel-surface";
    const msg = document.createElement("p");
    msg.className = "section-meta";
    msg.textContent = "No episodes match the active filters.";
    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "btn-subtle";
    resetBtn.textContent = "Clear filters";
    resetBtn.addEventListener("click", () => {
      state.query.search = "";
      state.query.era_id = "all";
      state.query.collection_id = "all";
      state.query.kind = "all";
      state.query.watched_filter = "all";
      state.query.page = 1;
      loadCatalog();
    });
    empty.append(msg, resetBtn);
    container.appendChild(empty);
  } else {
    const grid = document.createElement("div");
    grid.className = "poster-grid";
    for (const ep of page.items) grid.appendChild(renderEpisodeTile(ep));
    container.appendChild(grid);
  }

  const pag = document.createElement("div");
  pag.className = "pagination-bar";
  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "btn-subtle";
  prevBtn.textContent = "Previous";
  prevBtn.disabled = page.page <= 1;
  prevBtn.addEventListener("click", () => {
    state.query.page = Math.max(1, page.page - 1);
    loadCatalog();
  });
  const info = document.createElement("span");
  info.textContent = `Page ${page.page} of ${page.total_pages}`;
  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "btn-subtle";
  nextBtn.textContent = "Next";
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
    state.mindMap = await api.getMindMap();
    renderMindMapView(
      els.views.mindmap,
      state.mindMap,
      (collectionId) => {
        state.query.collection_id = collectionId;
        state.query.era_id = "all";
        state.query.page = 1;
        switchView("browse");
      },
      (characterId) => openCharacter(characterId),
    );
  } catch (err) {
    showNotice(`Failed to load mind map: ${String(err)}`, true);
  }
}

async function loadCharacters(): Promise<void> {
  try {
    state.characters = await api.listCharacters(
      state.charSearch.trim() || null,
      state.charFaction === "all" ? null : state.charFaction,
    );
    renderCharacters();
  } catch (err) {
    showNotice(`Failed to load characters: ${String(err)}`, true);
  }
}

function renderCharacters(): void {
  const container = els.views.characters;
  container.replaceChildren();

  const bar = document.createElement("div");
  bar.className = "mindmap-controls";

  const search = document.createElement("input");
  search.type = "search";
  search.className = "input mindmap-search";
  search.placeholder = "Search character, element, or voice actor";
  search.setAttribute("aria-label", "Search characters");
  search.value = state.charSearch;
  search.addEventListener("input", () => {
    state.charSearch = search.value;
    if (state.searchDebounce !== null) window.clearTimeout(state.searchDebounce);
    state.searchDebounce = window.setTimeout(() => loadCharacters(), 150);
  });

  const faction = document.createElement("select");
  faction.className = "select";
  faction.style.maxWidth = "220px";
  faction.setAttribute("aria-label", "Filter faction");
  for (const [label, val] of [
    ["All factions", "all"],
    ["Ninja Team", "ninja"],
    ["Dragons Rising", "dragons rising"],
    ["Monastery", "monastery"],
    ["Villains", "villain"],
  ]) {
    faction.add(new Option(label, val));
  }
  faction.value = state.charFaction;
  faction.addEventListener("change", () => {
    state.charFaction = faction.value;
    loadCharacters();
  });

  bar.append(search, faction);
  container.appendChild(bar);

  const grid = document.createElement("div");
  grid.className = "roster-grid";
  for (const item of state.characters) {
    const ch = item.character;
    const card = document.createElement("article");
    card.className = "character-card";

    const top = document.createElement("div");
    top.className = "episode-top-line";
    const left = document.createElement("div");
    left.className = "inline-actions";
    const dot = document.createElement("span");
    dot.className = "element-dot";
    dot.style.background = ch.accent_color;
    const name = document.createElement("strong");
    name.textContent = ch.name;
    left.append(dot, name);

    const elem = document.createElement("span");
    elem.className = "code-tag";
    elem.textContent = ch.element;
    top.append(left, elem);

    const sub = document.createElement("div");
    sub.className = "section-meta";
    sub.textContent = `${ch.title} · ${ch.faction}`;

    const va = document.createElement("div");
    va.className = "section-meta";
    va.textContent = `Voice actor: ${ch.voice_actor}`;

    const counts = document.createElement("div");
    counts.className = "status-label";
    counts.textContent = `${item.minifigure_count} LEGO minifigures · ${item.collection_count} collections`;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-subtle";
    btn.textContent = "Open dossier";
    btn.addEventListener("click", () => openCharacter(ch.id));

    card.append(top, sub, va, counts, btn);
    grid.appendChild(card);
  }
  container.appendChild(grid);
}

function renderArcs(): void {
  const dash = state.dashboard;
  const container = els.views.arcs;
  container.replaceChildren();
  if (!dash) return;

  const ledger = document.createElement("div");
  ledger.className = "era-ledger";
  for (const col of dash.collections) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "era-row";
    row.addEventListener("click", () => {
      state.query.collection_id = col.id;
      state.query.era_id = "all";
      state.query.page = 1;
      switchView("browse");
    });

    const code = document.createElement("span");
    code.className = "code-tag";
    code.textContent = `${col.code} · ${col.release_year}`;

    const title = document.createElement("span");
    title.className = "era-row-title";
    title.textContent = col.title;

    const syn = document.createElement("span");
    syn.className = "era-row-desc";
    syn.textContent = col.synopsis;

    const meta = document.createElement("span");
    meta.className = "status-label";
    meta.textContent = `${col.kind} · ${col.canon_status.replace("_", " ")}`;

    row.append(code, title, syn, meta);
    ledger.appendChild(row);
  }
  container.appendChild(ledger);
}

function renderImportAndHealth(): void {
  const dash = state.dashboard;
  const container = els.views.import;
  container.replaceChildren();
  if (!dash) return;

  const healthCard = document.createElement("section");
  healthCard.className = "panel-surface";
  const hTitle = document.createElement("h2");
  hTitle.className = "section-heading";
  hTitle.textContent = "Catalog updates & official YouTube verification";
  const hMeta = document.createElement("p");
  hMeta.className = "section-meta";
  hMeta.textContent = `Last verified: ${dash.last_verified_at ?? "Never"} · Playable episodes: ${dash.available_episodes} of ${dash.total_episodes}`;
  const runBtn = document.createElement("button");
  runBtn.type = "button";
  runBtn.className = "btn-gold";
  runBtn.textContent = "Run verification & sync";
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
      runBtn.textContent = "Run verification & sync";
    }
  });
  healthCard.append(hTitle, hMeta, runBtn, healthOut);

  const impCard = document.createElement("section");
  impCard.className = "panel-surface";
  const iTitle = document.createElement("h2");
  iTitle.className = "section-heading";
  iTitle.textContent = "Import from Ninjago Timeline (JSON, localStorage, CSV, or HTTPS URL)";
  const iDesc = document.createElement("p");
  iDesc.className = "section-meta";
  iDesc.textContent =
    "Paste exported JSON, localStorage map, or CSV rows. Only official YouTube channels are accepted if video sources are included.";

  const urlRow = document.createElement("div");
  urlRow.className = "inline-actions";
  const urlInput = document.createElement("input");
  urlInput.type = "url";
  urlInput.className = "input";
  urlInput.style.flex = "1";
  urlInput.placeholder = "https://example.com/ninjago-timeline.json";
  const urlBtn = document.createElement("button");
  urlBtn.type = "button";
  urlBtn.className = "btn-subtle";
  urlBtn.textContent = "Import URL";
  urlRow.append(urlInput, urlBtn);

  const area = document.createElement("textarea");
  area.className = "textarea";
  area.placeholder = '{"watched": ["PE01", "S01E01"]} or CSV: S01E01,true,1320';

  const impActions = document.createElement("div");
  impActions.className = "inline-actions";
  const impBtn = document.createElement("button");
  impBtn.type = "button";
  impBtn.className = "btn-gold";
  impBtn.textContent = "Import data";
  const expBtn = document.createElement("button");
  expBtn.type = "button";
  expBtn.className = "btn-subtle";
  expBtn.textContent = "Export progress JSON";
  impActions.append(impBtn, expBtn);

  const impOut = document.createElement("div");
  impOut.className = "section-meta";

  impBtn.addEventListener("click", async () => {
    try {
      const report = await api.importTimelineText(area.value);
      impOut.textContent = `Imported (${report.format_detected}): ${report.episodes_matched} matched, ${report.progress_updated} updated, ${report.sources_added} official sources added, ${report.unmatched_entries} unmatched.`;
      await refreshDashboard();
    } catch (err) {
      showNotice(String(err), true);
    }
  });

  urlBtn.addEventListener("click", async () => {
    try {
      const report = await api.importTimelineUrl(urlInput.value);
      impOut.textContent = `Imported URL (${report.format_detected}): ${report.episodes_matched} matched, ${report.progress_updated} updated, ${report.sources_added} official sources added.`;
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
  card.className = "panel-surface";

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
    makeToggle("Auto-advance to next episode when finished", prefs.autoplay_next, (v) => {
      prefs.autoplay_next = v;
    }),
    makeToggle("Run daily automatic catalog update and broken-link check", prefs.auto_daily_check, (v) => {
      prefs.auto_daily_check = v;
    }),
    makeToggle("Reduce UI motion", prefs.reduced_motion, (v) => {
      prefs.reduced_motion = v;
    }),
  );

  const feedField = document.createElement("div");
  feedField.className = "field";
  const feedLabel = document.createElement("label");
  feedLabel.setAttribute("for", "remote-catalog-url");
  feedLabel.textContent = "Optional remote official catalog feed URL (HTTPS JSON)";
  const feedInput = document.createElement("input");
  feedInput.id = "remote-catalog-url";
  feedInput.type = "url";
  feedInput.className = "input";
  feedInput.placeholder = "https://";
  feedInput.value = prefs.remote_catalog_url;
  feedField.append(feedLabel, feedInput);

  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = "btn-gold";
  saveBtn.textContent = "Save preferences";
  saveBtn.addEventListener("click", async () => {
    prefs.remote_catalog_url = feedInput.value.trim();
    try {
      const updated = await api.updatePreferences(prefs);
      document.body.classList.toggle("reduced-motion", updated.reduced_motion);
      showNotice("Preferences saved");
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
    showNotice(`Failed to query catalog: ${String(err)}`, true);
  }
}

async function refreshDashboard(): Promise<void> {
  try {
    const dash = await api.getDashboard();
    state.dashboard = dash;
    document.body.classList.toggle("reduced-motion", dash.preferences.reduced_motion);
    els.railProgress.textContent = `${dash.watched_episodes} / ${dash.total_episodes} watched`;
    if (state.view === "home") renderHome();
    if (state.view === "arcs") renderArcs();
    if (state.view === "import") renderImportAndHealth();
    if (state.view === "settings") renderSettings();
  } catch (err) {
    showNotice(`Failed to load dashboard: ${String(err)}`, true);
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
    home: "Home",
    browse: "Catalog",
    mindmap: "Universe Mind Map",
    characters: "Characters & Minifigures",
    arcs: "Timeline Arcs",
    import: "Import & Health",
    settings: "Settings",
  };
  els.pageTitle.textContent = titles[view];

  document.querySelectorAll<HTMLButtonElement>(".rail-link").forEach((btn) => {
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
  document.querySelectorAll<HTMLButtonElement>(".rail-link").forEach((btn) => {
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
    showNotice("Browser preview: launch with `npm run tauri dev` for live SQLite persistence");
  }
  await refreshDashboard();
  if (state.dashboard) {
    state.query.order_mode = state.dashboard.preferences.order_mode;
    updateOrderUi();
  }
  renderHome();
}

init();
