import { api, isTauriRuntime } from "./api";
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
  orderBadge: document.getElementById("order-badge")!,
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

async function openCharacter(characterId: string): Promise<void> {
  try {
    const detail = await api.getCharacterDetail(characterId);
    const ch = detail.character;
    els.charBadge.textContent = `${ch.element} • ${ch.faction}`;
    els.charTitle.textContent = `${ch.name} — ${ch.title}`;
    els.charBody.replaceChildren();

    const meta = document.createElement("div");
    meta.className = "detail-row";
    for (const [label, cls] of [
      [`Voice Actor: ${ch.voice_actor}`, "pill pill-accent"],
      [`First Appearance: ${ch.first_appearance}`, "pill pill-info"],
      [`${detail.minifigures.length} LEGO Minifigures`, "pill"],
    ]) {
      const span = document.createElement("span");
      span.className = cls;
      span.textContent = label;
      meta.appendChild(span);
    }

    const bio = document.createElement("p");
    bio.className = "hero-synopsis";
    bio.textContent = ch.bio;

    els.charBody.append(meta, bio);

    if (detail.minifigures.length > 0) {
      const figHead = document.createElement("h3");
      figHead.className = "section-title";
      figHead.textContent = "Official LEGO Minifigures";
      const figGrid = document.createElement("div");
      figGrid.className = "cast-grid";
      for (const fig of detail.minifigures) {
        const card = document.createElement("div");
        card.className = "cast-card";
        const top = document.createElement("div");
        top.className = "ep-card-head";
        const name = document.createElement("strong");
        name.textContent = fig.variant_name;
        const code = document.createElement("span");
        code.className = "pill pill-accent";
        code.textContent = `${fig.catalog_code} • ${fig.release_year}`;
        top.append(name, code);
        const setInfo = document.createElement("div");
        setInfo.className = "ep-card-meta";
        setInfo.textContent = `Set: ${fig.set_reference}`;
        const acc = document.createElement("div");
        acc.className = "ep-card-meta";
        acc.textContent = `Accessories: ${fig.accessories}`;
        card.append(top, setInfo, acc);
        figGrid.appendChild(card);
      }
      els.charBody.append(figHead, figGrid);
    }

    if (detail.relations.length > 0) {
      const relHead = document.createElement("h3");
      relHead.className = "section-title";
      relHead.textContent = "Character Connections";
      const relRow = document.createElement("div");
      relRow.className = "detail-row";
      for (const r of detail.relations) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn";
        btn.textContent = `${r.relation}: ${r.target_name}`;
        btn.addEventListener("click", () => openCharacter(r.target_id));
        relRow.appendChild(btn);
      }
      els.charBody.append(relHead, relRow);
    }

    if (detail.collections.length > 0) {
      const colHead = document.createElement("h3");
      colHead.className = "section-title";
      colHead.textContent = `Appears in ${detail.collections.length} Collections`;
      const colRow = document.createElement("div");
      colRow.className = "detail-row";
      for (const c of detail.collections.slice(0, 12)) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn btn-ghost";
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

function renderEpisodeCard(ep: EpisodeCard): HTMLElement {
  const card = document.createElement("article");
  card.className = "ep-card";

  const head = document.createElement("div");
  head.className = "ep-card-head";

  const codePill = document.createElement("span");
  codePill.className = "pill pill-accent";
  codePill.textContent = ep.code;

  const statusPill = document.createElement("span");
  if (ep.watched) {
    statusPill.className = "pill pill-ok";
    statusPill.textContent = "Watched";
  } else if (ep.availability_status === "available") {
    statusPill.className = "pill pill-info";
    statusPill.textContent = ep.is_compilation ? "Official YT (Split)" : "Official YT";
  } else if (ep.availability_status === "local_only") {
    statusPill.className = "pill pill-info";
    statusPill.textContent = "Local File";
  } else if (ep.availability_status === "broken") {
    statusPill.className = "pill pill-danger";
    statusPill.textContent = "Link Broken";
  } else {
    statusPill.className = "pill pill-danger";
    statusPill.textContent = "Unavailable";
  }
  head.append(codePill, statusPill);

  const title = document.createElement("h3");
  title.className = "ep-card-title";
  title.textContent = ep.title;

  const meta = document.createElement("div");
  meta.className = "ep-card-meta";
  const rank = state.query.order_mode === "chronological" ? `Chrono #${ep.chronological_order}` : `Release #${ep.release_order}`;
  meta.textContent = `${ep.collection_title} • ${rank} • ${formatDuration(ep.duration_sec)}`;

  card.append(head, title, meta);

  if (ep.position_sec > 0 && !ep.watched) {
    const track = document.createElement("div");
    track.className = "progress-track";
    const fill = document.createElement("div");
    fill.className = "progress-fill";
    const pct = Math.min(100, Math.round((ep.position_sec / Math.max(1, ep.duration_sec)) * 100));
    fill.style.width = `${pct}%`;
    track.appendChild(fill);
    card.appendChild(track);
  }

  const actions = document.createElement("div");
  actions.className = "ep-card-actions";

  const playBtn = document.createElement("button");
  playBtn.type = "button";
  playBtn.className = "btn btn-primary";
  playBtn.textContent =
    ep.position_sec > 0 && !ep.watched
      ? `Resume ${formatDuration(ep.position_sec)}`
      : ep.availability_status === "available" || ep.availability_status === "local_only"
        ? "Watch"
        : "Details";
  playBtn.addEventListener("click", () => openEpisode(ep.id));

  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = "btn";
  toggleBtn.textContent = ep.watched ? "Unwatch" : "Mark Watched";
  toggleBtn.addEventListener("click", async () => {
    try {
      await api.setWatched(ep.id, !ep.watched);
      await refreshDashboard();
      if (state.view === "browse") await loadCatalog();
    } catch (err) {
      showNotice(String(err), true);
    }
  });

  actions.append(playBtn, toggleBtn);
  card.appendChild(actions);
  return card;
}

function renderHome(): void {
  const dash = state.dashboard;
  const container = els.views.home;
  container.replaceChildren();
  if (!dash) return;

  // Hero Spotlight: Continue Watching #1 or Next Unwatched
  const spotlight = dash.continue_watching[0] ?? dash.next_unwatched;
  const hero = document.createElement("section");
  hero.className = "hero-card";

  if (spotlight) {
    const isResume = spotlight.position_sec > 0 && !spotlight.watched;
    const eyebrow = document.createElement("div");
    eyebrow.className = "hero-eyebrow";
    eyebrow.textContent = isResume ? "Continue Watching" : "Next Unwatched Episode";

    const title = document.createElement("h2");
    title.className = "hero-title";
    title.textContent = `${spotlight.code} — ${spotlight.title}`;

    const meta = document.createElement("div");
    meta.className = "ep-card-meta";
    meta.textContent = `${spotlight.collection_title} • ${spotlight.era_name} • ${spotlight.release_date} • ${formatDuration(spotlight.duration_sec)}`;

    const syn = document.createElement("p");
    syn.className = "hero-synopsis";
    syn.textContent = spotlight.synopsis;

    const actions = document.createElement("div");
    actions.className = "hero-actions";

    const primaryBtn = document.createElement("button");
    primaryBtn.type = "button";
    primaryBtn.className = "btn btn-primary";
    primaryBtn.textContent = isResume ? `Resume from ${formatDuration(spotlight.position_sec)}` : "Open Episode";
    primaryBtn.addEventListener("click", () => openEpisode(spotlight.id));

    const browseBtn = document.createElement("button");
    browseBtn.type = "button";
    browseBtn.className = "btn";
    browseBtn.textContent = "Browse Full Catalog";
    browseBtn.addEventListener("click", () => switchView("browse"));

    actions.append(primaryBtn, browseBtn);
    hero.append(eyebrow, title, meta, syn, actions);
  } else {
    const doneTitle = document.createElement("h2");
    doneTitle.className = "hero-title";
    doneTitle.textContent = "All Ninjago Episodes Completed!";
    const doneSub = document.createElement("p");
    doneSub.className = "hero-synopsis";
    doneSub.textContent = `You have tracked all ${dash.total_episodes} episodes across every era.`;
    hero.append(doneTitle, doneSub);
  }
  container.appendChild(hero);

  // Continue Watching Row
  if (dash.continue_watching.length > 0) {
    const cwHead = document.createElement("div");
    cwHead.className = "section-head";
    const cwTitle = document.createElement("h2");
    cwTitle.className = "section-title";
    cwTitle.textContent = "Continue Watching";
    cwHead.appendChild(cwTitle);

    const cwGrid = document.createElement("div");
    cwGrid.className = "card-grid";
    for (const ep of dash.continue_watching) {
      cwGrid.appendChild(renderEpisodeCard(ep));
    }
    container.append(cwHead, cwGrid);
  }

  // Eras Progress Grid
  const eraHead = document.createElement("div");
  eraHead.className = "section-head";
  const eraTitle = document.createElement("h2");
  eraTitle.className = "section-title";
  eraTitle.textContent = "Ninjago Universe Eras";
  const eraStats = document.createElement("span");
  eraStats.className = "ep-card-meta";
  eraStats.textContent = `${dash.watched_episodes} / ${dash.total_episodes} watched • ${dash.available_episodes} playable`;
  eraHead.append(eraTitle, eraStats);

  const eraGrid = document.createElement("div");
  eraGrid.className = "era-grid";
  for (const era of dash.eras) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "era-card";
    card.addEventListener("click", () => {
      state.query.era_id = era.id;
      state.query.collection_id = "all";
      state.query.page = 1;
      switchView("browse");
    });

    const top = document.createElement("div");
    top.className = "ep-card-head";
    const years = document.createElement("span");
    years.className = "pill pill-accent";
    years.textContent = era.years;
    const count = document.createElement("span");
    count.className = "ep-card-meta";
    count.textContent = `${era.watched_episodes}/${era.total_episodes}`;
    top.append(years, count);

    const name = document.createElement("strong");
    name.textContent = era.name;

    const desc = document.createElement("div");
    desc.className = "ep-card-meta";
    desc.textContent = era.description;

    const track = document.createElement("div");
    track.className = "progress-track";
    const fill = document.createElement("div");
    const pct = era.total_episodes > 0 ? Math.round((era.watched_episodes / era.total_episodes) * 100) : 0;
    fill.className = pct === 100 ? "progress-fill is-done" : "progress-fill";
    fill.style.width = `${pct}%`;
    track.appendChild(fill);

    card.append(top, name, desc, track);
    eraGrid.appendChild(card);
  }
  container.append(eraHead, eraGrid);
}

function renderBrowse(): void {
  const dash = state.dashboard;
  const page = state.catalogPage;
  const container = els.views.browse;
  container.replaceChildren();
  if (!dash) return;

  const filterBar = document.createElement("div");
  filterBar.className = "filter-bar";

  // Search
  const searchField = document.createElement("div");
  searchField.className = "field";
  const searchLabel = document.createElement("label");
  searchLabel.setAttribute("for", "filter-search");
  searchLabel.textContent = "Search episodes, codes, seasons";
  const searchInput = document.createElement("input");
  searchInput.id = "filter-search";
  searchInput.type = "search";
  searchInput.className = "input";
  searchInput.placeholder = "e.g. Green Ninja, S05E01, Merge...";
  searchInput.value = state.query.search ?? "";
  searchInput.addEventListener("input", () => {
    state.query.search = searchInput.value;
    state.query.page = 1;
    if (state.searchDebounce !== null) window.clearTimeout(state.searchDebounce);
    state.searchDebounce = window.setTimeout(() => loadCatalog(), 160);
  });
  searchField.append(searchLabel, searchInput);

  // Era filter
  const eraField = document.createElement("div");
  eraField.className = "field";
  const eraLabel = document.createElement("label");
  eraLabel.setAttribute("for", "filter-era");
  eraLabel.textContent = "Era";
  const eraSelect = document.createElement("select");
  eraSelect.id = "filter-era";
  eraSelect.className = "select";
  eraSelect.add(new Option("All Eras", "all"));
  for (const e of dash.eras) {
    eraSelect.add(new Option(e.name, e.id));
  }
  eraSelect.value = state.query.era_id ?? "all";
  eraSelect.addEventListener("change", () => {
    state.query.era_id = eraSelect.value;
    state.query.collection_id = "all";
    state.query.page = 1;
    loadCatalog();
  });
  eraField.append(eraLabel, eraSelect);

  // Collection filter
  const colField = document.createElement("div");
  colField.className = "field";
  const colLabel = document.createElement("label");
  colLabel.setAttribute("for", "filter-col");
  colLabel.textContent = "Season / Special";
  const colSelect = document.createElement("select");
  colSelect.id = "filter-col";
  colSelect.className = "select";
  colSelect.add(new Option("All Collections", "all"));
  for (const c of dash.collections) {
    if (state.query.era_id && state.query.era_id !== "all" && c.era_id !== state.query.era_id) continue;
    colSelect.add(new Option(`${c.code} — ${c.title}`, c.id));
  }
  colSelect.value = state.query.collection_id ?? "all";
  colSelect.addEventListener("change", () => {
    state.query.collection_id = colSelect.value;
    state.query.page = 1;
    loadCatalog();
  });
  colField.append(colLabel, colSelect);

  // Format filter
  const kindField = document.createElement("div");
  kindField.className = "field";
  const kindLabel = document.createElement("label");
  kindLabel.setAttribute("for", "filter-kind");
  kindLabel.textContent = "Format";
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
  kindField.append(kindLabel, kindSelect);

  // Watched / availability filter
  const statusField = document.createElement("div");
  statusField.className = "field";
  const statusLabel = document.createElement("label");
  statusLabel.setAttribute("for", "filter-status");
  statusLabel.textContent = "Status";
  const statusSelect = document.createElement("select");
  statusSelect.id = "filter-status";
  statusSelect.className = "select";
  for (const [label, val] of [
    ["All Episodes", "all"],
    ["Unwatched", "unwatched"],
    ["In Progress", "in_progress"],
    ["Watched", "watched"],
    ["Playable Now", "available"],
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
  statusField.append(statusLabel, statusSelect);

  filterBar.append(searchField, eraField, colField, kindField, statusField);
  container.appendChild(filterBar);

  if (!page) return;

  const summaryRow = document.createElement("div");
  summaryRow.className = "section-head";
  const countText = document.createElement("span");
  countText.className = "ep-card-meta";
  countText.textContent = `Showing ${page.items.length} of ${page.total} matching episodes (Page ${page.page} of ${page.total_pages})`;
  summaryRow.appendChild(countText);

  if (state.query.collection_id && state.query.collection_id !== "all") {
    const batchRow = document.createElement("div");
    batchRow.className = "detail-row";
    const markColBtn = document.createElement("button");
    markColBtn.type = "button";
    markColBtn.className = "btn";
    markColBtn.textContent = "Mark Collection Watched";
    markColBtn.addEventListener("click", async () => {
      await api.setCollectionWatched(state.query.collection_id!, true);
      await refreshDashboard();
      await loadCatalog();
    });
    batchRow.appendChild(markColBtn);
    summaryRow.appendChild(batchRow);
  }
  container.appendChild(summaryRow);

  if (page.items.length === 0) {
    const empty = document.createElement("div");
    empty.className = "surface-card";
    const msg = document.createElement("p");
    msg.textContent = "No episodes match the current filters.";
    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "btn";
    resetBtn.textContent = "Clear Filters";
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
    grid.className = "card-grid";
    for (const ep of page.items) {
      grid.appendChild(renderEpisodeCard(ep));
    }
    container.appendChild(grid);
  }

  // Bounded keyboard-accessible pagination
  const pagBar = document.createElement("div");
  pagBar.className = "pagination-bar";
  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "btn";
  prevBtn.textContent = "Previous Page";
  prevBtn.disabled = page.page <= 1;
  prevBtn.addEventListener("click", () => {
    state.query.page = Math.max(1, page.page - 1);
    loadCatalog();
  });

  const info = document.createElement("span");
  info.textContent = `Page ${page.page} of ${page.total_pages} (${page.total} total)`;

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "btn";
  nextBtn.textContent = "Next Page";
  nextBtn.disabled = page.page >= page.total_pages;
  nextBtn.addEventListener("click", () => {
    state.query.page = Math.min(page.total_pages, page.page + 1);
    loadCatalog();
  });

  pagBar.append(prevBtn, info, nextBtn);
  container.appendChild(pagBar);
}

function renderArcs(): void {
  const dash = state.dashboard;
  const container = els.views.arcs;
  container.replaceChildren();
  if (!dash) return;

  const intro = document.createElement("p");
  intro.className = "hero-synopsis";
  intro.textContent =
    "Complete Ninjago universe collections ordered by your active timeline mode. Select any season, special, short series, or miniseries to inspect its episodes and story-arc connections.";
  container.appendChild(intro);

  const grid = document.createElement("div");
  grid.className = "card-grid";
  for (const col of dash.collections) {
    const card = document.createElement("article");
    card.className = "ep-card";
    const head = document.createElement("div");
    head.className = "ep-card-head";
    const code = document.createElement("span");
    code.className = "pill pill-accent";
    code.textContent = `${col.code} • ${col.release_year}`;
    const kind = document.createElement("span");
    kind.className = "pill pill-info";
    kind.textContent = `${col.kind} • ${col.canon_status.replace("_", " ")}`;
    head.append(code, kind);

    const title = document.createElement("h3");
    title.className = "ep-card-title";
    title.textContent = col.title;

    const syn = document.createElement("p");
    syn.className = "ep-card-meta";
    syn.textContent = col.synopsis;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn";
    btn.textContent = "View Episodes";
    btn.addEventListener("click", () => {
      state.query.collection_id = col.id;
      state.query.era_id = "all";
      state.query.page = 1;
      switchView("browse");
    });

    card.append(head, title, syn, btn);
    grid.appendChild(card);
  }
  container.appendChild(grid);
}

function renderImportAndHealth(): void {
  const dash = state.dashboard;
  const container = els.views.import;
  container.replaceChildren();
  if (!dash) return;

  // Catalog Health & Daily Verification
  const healthCard = document.createElement("section");
  healthCard.className = "surface-card";
  const hTitle = document.createElement("h2");
  hTitle.className = "section-title";
  hTitle.textContent = "Catalog Updates & Official YouTube Link Verification";
  const hMeta = document.createElement("p");
  hMeta.className = "ep-card-meta";
  hMeta.textContent = `Last verified: ${dash.last_verified_at ?? "Never"} • Playable episodes: ${dash.available_episodes}/${dash.total_episodes}`;
  const runBtn = document.createElement("button");
  runBtn.type = "button";
  runBtn.className = "btn btn-primary";
  runBtn.textContent = "Run Verification & Sync Now";
  const healthOut = document.createElement("div");
  healthOut.className = "ep-card-meta";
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
      runBtn.textContent = "Run Verification & Sync Now";
    }
  });
  healthCard.append(hTitle, hMeta, runBtn, healthOut);

  // Ninjago Timeline Importer
  const impCard = document.createElement("section");
  impCard.className = "surface-card";
  const iTitle = document.createElement("h2");
  iTitle.className = "section-title";
  iTitle.textContent = "Import from Ninjago Timeline Site (JSON, localStorage, CSV, or HTTPS URL)";
  const iDesc = document.createElement("p");
  iDesc.className = "ep-card-meta";
  iDesc.textContent =
    "Paste exported JSON, browser localStorage data, or CSV (code,watched,position_sec). Only official YouTube channels are accepted if video sources are included.";

  const urlRow = document.createElement("div");
  urlRow.className = "detail-row";
  const urlInput = document.createElement("input");
  urlInput.type = "url";
  urlInput.className = "input";
  urlInput.placeholder = "https://example.com/ninjago-timeline-export.json";
  const urlBtn = document.createElement("button");
  urlBtn.type = "button";
  urlBtn.className = "btn";
  urlBtn.textContent = "Import from URL";
  urlRow.append(urlInput, urlBtn);

  const area = document.createElement("textarea");
  area.className = "textarea";
  area.placeholder = '{"watched": ["PE01", "S01E01", "S01E02"]} or CSV rows: S01E01,true,1320';

  const impActions = document.createElement("div");
  impActions.className = "detail-row";
  const impBtn = document.createElement("button");
  impBtn.type = "button";
  impBtn.className = "btn btn-primary";
  impBtn.textContent = "Import Pasted Data";
  const expBtn = document.createElement("button");
  expBtn.type = "button";
  expBtn.className = "btn";
  expBtn.textContent = "Export Progress JSON";
  impActions.append(impBtn, expBtn);

  const impOut = document.createElement("div");
  impOut.className = "ep-card-meta";

  impBtn.addEventListener("click", async () => {
    try {
      const report = await api.importTimelineText(area.value);
      impOut.textContent = `Imported (${report.format_detected}): ${report.episodes_matched} matched, ${report.progress_updated} progress updated, ${report.sources_added} official sources added, ${report.unmatched_entries} unmatched.`;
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
      impOut.textContent = "Exported current SQLite watch progress into the box above.";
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
  card.className = "surface-card";

  const makeToggle = (label: string, checked: boolean, onChange: (val: boolean) => void) => {
    const row = document.createElement("label");
    row.className = "switch-row";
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
    makeToggle("Run daily automatic catalog update & broken-link check", prefs.auto_daily_check, (v) => {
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
  feedLabel.textContent = "Optional Remote Official Catalog Feed URL (HTTPS JSON)";
  const feedInput = document.createElement("input");
  feedInput.id = "remote-catalog-url";
  feedInput.type = "url";
  feedInput.className = "input";
  feedInput.placeholder = "https://...";
  feedInput.value = prefs.remote_catalog_url;
  feedField.append(feedLabel, feedInput);

  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = "btn btn-primary";
  saveBtn.textContent = "Save Preferences";
  saveBtn.addEventListener("click", async () => {
    prefs.remote_catalog_url = feedInput.value.trim();
    try {
      const updated = await api.updatePreferences(prefs);
      document.body.classList.toggle("reduced-motion", updated.reduced_motion);
      showNotice("Preferences saved to SQLite.");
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
  els.orderBadge.textContent = isChrono ? "Story Chronology" : "Release Order";
  els.btnChrono.classList.toggle("is-active", isChrono);
  els.btnChrono.setAttribute("aria-pressed", String(isChrono));
  els.btnRelease.classList.toggle("is-active", !isChrono);
  els.btnRelease.setAttribute("aria-pressed", String(!isChrono));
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
  bar.className = "mindmap-toolbar";

  const search = document.createElement("input");
  search.type = "search";
  search.className = "input mindmap-search";
  search.placeholder = "Search character, element, or voice actor...";
  search.value = state.charSearch;
  search.addEventListener("input", () => {
    state.charSearch = search.value;
    if (state.searchDebounce !== null) window.clearTimeout(state.searchDebounce);
    state.searchDebounce = window.setTimeout(() => loadCharacters(), 150);
  });

  const faction = document.createElement("select");
  faction.className = "select";
  faction.style.maxWidth = "220px";
  for (const [label, val] of [
    ["All Factions", "all"],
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
  grid.className = "card-grid";
  for (const item of state.characters) {
    const ch = item.character;
    const card = document.createElement("article");
    card.className = "ep-card";

    const head = document.createElement("div");
    head.className = "ep-card-head";
    const left = document.createElement("div");
    left.className = "detail-row";
    const swatch = document.createElement("span");
    swatch.className = "cast-swatch";
    swatch.style.background = ch.accent_color;
    const name = document.createElement("strong");
    name.textContent = ch.name;
    left.append(swatch, name);

    const elem = document.createElement("span");
    elem.className = "pill pill-accent";
    elem.textContent = ch.element;
    head.append(left, elem);

    const subtitle = document.createElement("div");
    subtitle.className = "ep-card-meta";
    subtitle.textContent = `${ch.title} • ${ch.faction}`;

    const va = document.createElement("div");
    va.className = "ep-card-meta";
    va.textContent = `Voice Actor: ${ch.voice_actor}`;

    const counts = document.createElement("div");
    counts.className = "ep-card-meta";
    counts.textContent = `${item.minifigure_count} LEGO minifigures • ${item.collection_count} collections`;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-primary";
    btn.textContent = "Inspect Bio & Minifigures";
    btn.addEventListener("click", () => openCharacter(ch.id));

    card.append(head, subtitle, va, counts, btn);
    grid.appendChild(card);
  }
  container.appendChild(grid);
}

function switchView(view: ViewId): void {
  state.view = view;
  clearNotice();
  const titles: Record<ViewId, string> = {
    home: "Home",
    browse: "Catalog",
    mindmap: "Universe Mind Map",
    characters: "Characters, Voice Actors & Minifigures",
    arcs: "Timeline Arcs",
    import: "Import & Health",
    settings: "Settings",
  };
  els.pageTitle.textContent = titles[view];

  document.querySelectorAll<HTMLButtonElement>(".nav-btn").forEach((btn) => {
    const active = btn.dataset.view === view;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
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
  document.querySelectorAll<HTMLButtonElement>(".nav-btn").forEach((btn) => {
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
  bindGlobalEvents();
  if (!isTauriRuntime()) {
    showNotice("Preview mode: start with `npm run tauri dev` to connect to the native Rust SQLite engine.");
    return;
  }
  await refreshDashboard();
  if (state.dashboard) {
    state.query.order_mode = state.dashboard.preferences.order_mode;
    updateOrderUi();
  }
  renderHome();
}

init();
