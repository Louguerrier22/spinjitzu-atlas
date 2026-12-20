import { getEraBanner, getSeasonBackdrop } from "./assets";
import { renderQuestMapView, type QuestMapData } from "./mindmap";
import type { Collection, EraSummary, RealmEntry, UniverseCodex } from "./types";

export function renderRealmsAndMapView(
  container: HTMLElement,
  codex: UniverseCodex,
  questData: QuestMapData,
  onSelectCollection: (collectionId: string) => void,
  onSelectCharacter: (characterId: string) => void,
): void {
  container.replaceChildren();

  let subMode: "realms" | "islands" = "realms";
  let selectedRealm: RealmEntry | null = codex.realms[0] ?? null;

  const switcher = document.createElement("div");
  switcher.className = "world-tab-bar";
  const bodyHost = document.createElement("div");
  bodyHost.style.display = "flex";
  bodyHost.style.flexDirection = "column";
  bodyHost.style.gap = "16px";

  function renderSwitcher(): void {
    switcher.replaceChildren();
    const b1 = document.createElement("button");
    b1.type = "button";
    b1.className = `game-btn ${subMode === "realms" ? "btn-green" : "btn-white"}`;
    b1.textContent = `The 16 Realms Atlas (${codex.realms.length})`;
    b1.addEventListener("click", () => {
      subMode = "realms";
      renderSwitcher();
      renderBody();
    });

    const b2 = document.createElement("button");
    b2.type = "button";
    b2.className = `game-btn ${subMode === "islands" ? "btn-blue" : "btn-white"}`;
    b2.textContent = "Season Quest Paths & Hero Web";
    b2.addEventListener("click", () => {
      subMode = "islands";
      renderSwitcher();
      renderBody();
    });

    switcher.append(b1, b2);
  }

  function renderBody(): void {
    bodyHost.replaceChildren();
    if (subMode === "islands") {
      renderQuestMapView(bodyHost, questData, onSelectCollection, onSelectCharacter);
      return;
    }

    const layout = document.createElement("div");
    layout.className = "quest-map-layout";

    const gridWrap = document.createElement("div");
    gridWrap.className = "island-board";

    const hdr = document.createElement("div");
    hdr.className = "island-board-header";
    const h = document.createElement("h2");
    h.className = "section-heading";
    h.textContent = "The Sixteen Realms of Ninjago";
    const sub = document.createElement("span");
    sub.className = "section-meta";
    sub.textContent = "Tap any realm to inspect its landmarks, inhabitants, and seasons";
    hdr.append(h, sub);

    const grid = document.createElement("div");
    grid.className = "island-path-grid";

    for (const realm of codex.realms) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `island-stop-card ${selectedRealm?.id === realm.id ? "is-selected" : ""}`;
      card.style.borderColor = selectedRealm?.id === realm.id ? "var(--brick-red)" : realm.accent;
      card.addEventListener("click", () => {
        selectedRealm = realm;
        renderBody();
      });

      const body = document.createElement("div");
      body.className = "island-stop-body";
      body.style.padding = "14px";

      const top = document.createElement("div");
      top.className = "section-header";
      const status = document.createElement("span");
      status.className =
        realm.status === "Destroyed"
          ? "brick-pill pill-red"
          : realm.status === "Rebuilding"
            ? "brick-pill pill-gold"
            : "brick-pill pill-green";
      status.textContent = realm.status;
      const eraTag = document.createElement("span");
      eraTag.className = "blister-va";
      eraTag.textContent = realm.era_group;
      top.append(status, eraTag);

      const title = document.createElement("strong");
      title.style.fontSize = "16px";
      title.textContent = realm.name;

      const inh = document.createElement("div");
      inh.className = "blister-va";
      inh.textContent = realm.inhabitants;

      body.append(top, title, inh);
      card.appendChild(body);
      grid.appendChild(card);
    }

    gridWrap.append(hdr, grid);

    // Docked Realm Lore Inspector
    const inspector = document.createElement("aside");
    inspector.className = "inspector-card";
    const r = selectedRealm;
    const iHdr = document.createElement("div");
    iHdr.className = "inspector-header";
    iHdr.textContent = r ? `${r.name.toUpperCase()}` : "REALM INSPECTOR";
    const iBody = document.createElement("div");
    iBody.className = "inspector-body";

    if (r) {
      const firstCol = questData.collections.find((c) => r.featured_collections.includes(c.id));
      const art = document.createElement("img");
      art.className = "inspector-art";
      art.src = firstCol ? getSeasonBackdrop(firstCol.id, firstCol.era_id) : getEraBanner("classic");
      art.alt = r.name;

      const pills = document.createElement("div");
      pills.className = "inline-actions";
      const p1 = document.createElement("span");
      p1.className = "brick-pill pill-blue";
      p1.textContent = r.era_group;
      const p2 = document.createElement("span");
      p2.className = r.status === "Destroyed" ? "brick-pill pill-red" : "brick-pill pill-green";
      p2.textContent = `Status: ${r.status}`;
      pills.append(p1, p2);

      const sum = document.createElement("p");
      sum.textContent = r.summary;

      const lm = document.createElement("div");
      lm.className = "section-meta";
      lm.textContent = `Landmarks: ${r.landmarks}`;

      const inh = document.createElement("div");
      inh.className = "section-meta";
      inh.textContent = `Inhabitants: ${r.inhabitants}`;

      iBody.append(art, pills, sum, lm, inh);

      if (r.featured_collections.length > 0) {
        const lbl = document.createElement("strong");
        lbl.textContent = "Featured Seasons:";
        iBody.appendChild(lbl);
        for (const cid of r.featured_collections) {
          const col = questData.collections.find((c) => c.id === cid);
          if (!col) continue;
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "game-btn btn-gold";
          btn.textContent = `${col.code} ${col.title}`;
          btn.addEventListener("click", () => onSelectCollection(col.id));
          iBody.appendChild(btn);
        }
      }
    }

    inspector.append(iHdr, iBody);
    layout.append(gridWrap, inspector);
    bodyHost.appendChild(layout);
  }

  renderSwitcher();
  renderBody();
  container.append(switcher, bodyHost);
}

export function renderCodexView(
  container: HTMLElement,
  codex: UniverseCodex,
  eras: EraSummary[],
  collections: Collection[],
  onSelectCollection: (collectionId: string) => void,
): void {
  container.replaceChildren();

  let tab: "artifacts" | "powers" | "factions" | "timeline" = "artifacts";
  let search = "";

  const topBar = document.createElement("div");
  topBar.className = "filter-box";

  const tabRow = document.createElement("div");
  tabRow.className = "world-tab-bar";

  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.className = "input";
  searchInput.placeholder = "Search artifacts, elemental powers, factions, or timeline...";
  searchInput.addEventListener("input", () => {
    search = searchInput.value.trim().toLowerCase();
    renderContent();
  });

  topBar.append(tabRow, searchInput);

  const contentHost = document.createElement("div");
  contentHost.style.display = "flex";
  contentHost.style.flexDirection = "column";
  contentHost.style.gap = "16px";

  function renderTabs(): void {
    tabRow.replaceChildren();
    const defs: [typeof tab, string, string][] = [
      ["artifacts", `Legendary Artifacts (${codex.artifacts.length})`, "btn-gold"],
      ["powers", `Elemental Powers (${codex.powers.length})`, "btn-blue"],
      ["factions", `Factions & Armies (${codex.factions.length})`, "btn-red"],
      ["timeline", `Master Timeline (${collections.length})`, "btn-purple"],
    ];
    for (const [id, label, cls] of defs) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `game-btn ${tab === id ? cls : "btn-white"}`;
      b.textContent = label;
      b.addEventListener("click", () => {
        tab = id;
        renderTabs();
        renderContent();
      });
      tabRow.appendChild(b);
    }
  }

  function renderContent(): void {
    contentHost.replaceChildren();

    if (tab === "artifacts") {
      const grid = document.createElement("div");
      grid.className = "episode-grid";
      const items = codex.artifacts.filter(
        (a) =>
          !search ||
          a.name.toLowerCase().includes(search) ||
          a.power.toLowerCase().includes(search) ||
          a.holder.toLowerCase().includes(search),
      );
      for (const a of items) {
        const card = document.createElement("article");
        card.className = "game-panel";
        const pills = document.createElement("div");
        pills.className = "inline-actions";
        const p1 = document.createElement("span");
        p1.className = "brick-pill pill-gold";
        p1.textContent = a.kind;
        const p2 = document.createElement("span");
        p2.className = "brick-pill pill-blue";
        p2.textContent = a.status;
        pills.append(p1, p2);

        const h = document.createElement("h3");
        h.className = "quest-card-title";
        h.textContent = a.name;

        const holder = document.createElement("div");
        holder.className = "section-meta";
        holder.textContent = `Wielder: ${a.holder}`;

        const desc = document.createElement("p");
        desc.style.margin = "0";
        desc.textContent = a.power;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "game-btn btn-white";
        btn.textContent = "Jump to Debut Season";
        btn.addEventListener("click", () => onSelectCollection(a.debut_collection));

        card.append(pills, h, holder, desc, btn);
        grid.appendChild(card);
      }
      contentHost.appendChild(grid);
      return;
    }

    if (tab === "powers") {
      const grid = document.createElement("div");
      grid.className = "episode-grid";
      const items = codex.powers.filter(
        (p) =>
          !search ||
          p.name.toLowerCase().includes(search) ||
          p.master.toLowerCase().includes(search) ||
          p.description.toLowerCase().includes(search),
      );
      for (const p of items) {
        const card = document.createElement("article");
        card.className = "game-panel";
        card.style.borderLeft = `8px solid ${p.color}`;
        const top = document.createElement("div");
        top.className = "section-header";
        const h = document.createElement("h3");
        h.className = "quest-card-title";
        h.textContent = p.name;
        const cat = document.createElement("span");
        cat.className = "brick-pill pill-gold";
        cat.textContent = p.category;
        top.append(h, cat);

        const master = document.createElement("div");
        master.className = "section-meta";
        master.textContent = `Master: ${p.master}`;

        const desc = document.createElement("p");
        desc.style.margin = "0";
        desc.textContent = p.description;

        card.append(top, master, desc);
        grid.appendChild(card);
      }
      contentHost.appendChild(grid);
      return;
    }

    if (tab === "factions") {
      const grid = document.createElement("div");
      grid.className = "episode-grid";
      const items = codex.factions.filter(
        (f) =>
          !search ||
          f.name.toLowerCase().includes(search) ||
          f.leader.toLowerCase().includes(search) ||
          f.summary.toLowerCase().includes(search),
      );
      for (const f of items) {
        const card = document.createElement("article");
        card.className = "game-panel";
        const pills = document.createElement("div");
        pills.className = "inline-actions";
        const p1 = document.createElement("span");
        p1.className = f.alignment.includes("Heroes") ? "brick-pill pill-green" : "brick-pill pill-red";
        p1.textContent = f.alignment;
        const p2 = document.createElement("span");
        p2.className = "brick-pill pill-blue";
        p2.textContent = f.active_eras;
        pills.append(p1, p2);

        const h = document.createElement("h3");
        h.className = "quest-card-title";
        h.textContent = f.name;

        const leader = document.createElement("div");
        leader.className = "section-meta";
        leader.textContent = `Leader: ${f.leader}`;

        const sum = document.createElement("p");
        sum.style.margin = "0";
        sum.textContent = f.summary;

        card.append(pills, h, leader, sum);
        grid.appendChild(card);
      }
      contentHost.appendChild(grid);
      return;
    }

    // Master Timeline grouped cleanly by Era
    let step = 1;
    for (const era of eras) {
      const eraCols = collections.filter(
        (c) =>
          c.era_id === era.id &&
          (!search ||
            c.title.toLowerCase().includes(search) ||
            c.code.toLowerCase().includes(search) ||
            c.synopsis.toLowerCase().includes(search)),
      );
      if (eraCols.length === 0) continue;

      const sec = document.createElement("section");
      sec.className = "timeline-era-section";

      const banner = document.createElement("div");
      banner.className = "timeline-era-banner";
      const bg = document.createElement("img");
      bg.src = getEraBanner(era.id);
      bg.alt = "";
      const bContent = document.createElement("div");
      bContent.className = "timeline-era-banner-content";
      const h = document.createElement("h2");
      h.className = "section-heading";
      h.style.color = "#FFFFFF";
      h.textContent = `${era.name} (${era.years})`;
      bContent.appendChild(h);
      const badge = document.createElement("span");
      badge.className = "brick-pill pill-gold";
      badge.style.position = "relative";
      badge.style.zIndex = "1";
      badge.textContent = `${era.watched_episodes} / ${era.total_episodes} Watched`;
      banner.append(bg, bContent, badge);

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
        const sPill = document.createElement("span");
        sPill.className = "brick-pill pill-gold";
        sPill.textContent = `#${step} · ${col.code} · ${col.release_year}`;
        const kPill = document.createElement("span");
        kPill.className = "brick-pill pill-blue";
        kPill.textContent = `${col.kind} · ${col.canon_status.replace("_", " ")}`;
        pills.append(sPill, kPill);

        const title = document.createElement("h3");
        title.className = "quest-card-title";
        title.textContent = col.title;

        const syn = document.createElement("div");
        syn.className = "section-meta";
        syn.textContent = col.synopsis;
        info.append(pills, title, syn);

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "game-btn btn-gold";
        btn.textContent = `${col.watched_episodes}/${col.total_episodes} Open`;
        btn.addEventListener("click", () => onSelectCollection(col.id));

        row.append(thumb, info, btn);
        track.appendChild(row);
        step += 1;
      }

      sec.append(banner, track);
      contentHost.appendChild(sec);
    }
  }

  renderTabs();
  renderContent();
  container.append(topBar, contentHost);
}
