import { getCharacterPortrait, getSeasonBackdrop, HERO_MONASTERY_ART } from "./assets";
import type { CharacterSummary, Collection, EraSummary, MindMapEdge, MindMapNode, MindMapPayload } from "./types";

export type MindMapMode = "timeline" | "characters";

interface PositionedNode {
  node: MindMapNode;
  x: number;
  y: number;
  r: number;
}

/**
 * Pure layout helper kept exported for unit tests and the Character Web view.
 */
export function computeMindMapLayout(
  payload: MindMapPayload,
  mode: MindMapMode,
): { nodes: PositionedNode[]; edges: MindMapEdge[] } {
  const positioned: PositionedNode[] = [];

  if (mode === "timeline") {
    const root = payload.nodes.find((n) => n.kind === "root");
    const eras = payload.nodes.filter((n) => n.kind === "era");
    const cols = payload.nodes.filter((n) => n.kind === "collection");

    if (root) positioned.push({ node: root, x: 560, y: 74, r: 34 });
    eras.forEach((era, idx) => {
      const ex = 155 + idx * 270;
      positioned.push({ node: era, x: ex, y: 198, r: 26 });
      cols
        .filter((c) => c.group === era.ref_id)
        .forEach((col, cIdx) => {
          positioned.push({
            node: col,
            x: ex + (cIdx % 2 === 0 ? -56 : 56),
            y: 308 + cIdx * 74,
            r: 19,
          });
        });
    });

    const nodeIds = new Set(positioned.map((p) => p.node.id));
    const edges = payload.edges.filter((e) => nodeIds.has(e.from) && nodeIds.has(e.to));
    return { nodes: positioned, edges };
  }

  const chars = payload.nodes.filter((n) => n.kind === "character");
  const centerX = 560;
  const centerY = 390;
  const inner = chars.filter((c) => c.group === "Ninja" || c.group === "Monastery");
  const outer = chars.filter((c) => c.group !== "Ninja" && c.group !== "Monastery");

  inner.forEach((ch, idx) => {
    const angle = (idx / Math.max(1, inner.length)) * Math.PI * 2 - Math.PI / 2;
    positioned.push({
      node: ch,
      x: Math.round(centerX + Math.cos(angle) * 165),
      y: Math.round(centerY + Math.sin(angle) * 145),
      r: 24,
    });
  });

  outer.forEach((ch, idx) => {
    const angle = (idx / Math.max(1, outer.length)) * Math.PI * 2 - Math.PI / 2;
    positioned.push({
      node: ch,
      x: Math.round(centerX + Math.cos(angle) * 340),
      y: Math.round(centerY + Math.sin(angle) * 290),
      r: 20,
    });
  });

  const nodeIds = new Set(positioned.map((p) => p.node.id));
  const edges = payload.edges.filter(
    (e) => e.kind === "character_relation" && nodeIds.has(e.from) && nodeIds.has(e.to),
  );
  return { nodes: positioned, edges };
}

export interface QuestMapData {
  payload: MindMapPayload;
  eras: EraSummary[];
  collections: Collection[];
  characters: CharacterSummary[];
}

/**
 * Reworked spacious, kid-friendly Quest Map:
 * - Pick any of the 4 Era Worlds (or Hero & Villain Connections) via big colorful tabs.
 * - Shows large, illustrated Adventure Island stops along a winding golden trail — zero tiny squinting circles!
 * - Docked right-hand Inspector Card shows full art, progress, story bridges, and 1-click "Play Episodes!".
 */
export function renderQuestMapView(
  container: HTMLElement,
  data: QuestMapData,
  onSelectCollection: (collectionId: string) => void,
  onSelectCharacter: (characterId: string) => void,
): void {
  container.replaceChildren();

  let activeTab: string = data.eras[0]?.id ?? "classic";
  let selectedCollection: Collection | null =
    data.collections.find((c) => c.era_id === activeTab) ?? data.collections[0] ?? null;
  let selectedCharacter: CharacterSummary | null = null;

  const worldTabs = document.createElement("div");
  worldTabs.className = "world-tab-bar";

  const layout = document.createElement("div");
  layout.className = "quest-map-layout";

  const board = document.createElement("div");
  board.className = "island-board";

  const inspector = document.createElement("aside");
  inspector.className = "inspector-card";
  inspector.setAttribute("aria-label", "Adventure Inspector");

  layout.append(board, inspector);

  const tabDefs: { id: string; label: string; btnClass: string }[] = [
    { id: "classic", label: "1. Classic Realm", btnClass: "btn-red" },
    { id: "oni", label: "2. Oni Trilogy", btnClass: "btn-purple" },
    { id: "wildbrain", label: "3. WildBrain Worlds", btnClass: "btn-blue" },
    { id: "dragons_rising", label: "4. Dragons Rising", btnClass: "btn-gold" },
    { id: "heroes", label: "Hero & Villain Web", btnClass: "btn-green" },
  ];

  function renderTabs(): void {
    worldTabs.replaceChildren();
    for (const t of tabDefs) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `game-btn ${activeTab === t.id ? t.btnClass : "btn-white"}`;
      btn.textContent = t.label;
      btn.addEventListener("click", () => {
        activeTab = t.id;
        if (t.id === "heroes") {
          selectedCollection = null;
          selectedCharacter = data.characters[0] ?? null;
        } else {
          selectedCharacter = null;
          selectedCollection = data.collections.find((c) => c.era_id === t.id) ?? null;
        }
        renderTabs();
        renderBoard();
        renderInspector();
      });
      worldTabs.appendChild(btn);
    }
  }

  function renderInspector(): void {
    inspector.replaceChildren();
    const hdr = document.createElement("div");
    hdr.className = "inspector-header";
    const body = document.createElement("div");
    body.className = "inspector-body";

    if (selectedCollection) {
      const col = selectedCollection;
      hdr.textContent = `${col.code} · ${col.release_year}`;

      const img = document.createElement("img");
      img.className = "inspector-art";
      img.src = getSeasonBackdrop(col.id, col.era_id);
      img.alt = col.title;

      const title = document.createElement("h3");
      title.className = "section-heading";
      title.textContent = col.title;

      const meta = document.createElement("div");
      meta.className = "inline-actions";
      const kindPill = document.createElement("span");
      kindPill.className = "brick-pill pill-blue";
      kindPill.textContent = col.kind.toUpperCase();
      const progPill = document.createElement("span");
      progPill.className =
        col.total_episodes > 0 && col.watched_episodes >= col.total_episodes
          ? "brick-pill pill-green"
          : "brick-pill pill-gold";
      progPill.textContent = `${col.watched_episodes} / ${col.total_episodes} Watched`;
      meta.append(kindPill, progPill);

      const syn = document.createElement("p");
      syn.className = "section-meta";
      syn.textContent = col.synopsis;

      const goBtn = document.createElement("button");
      goBtn.type = "button";
      goBtn.className = "game-btn btn-green";
      goBtn.textContent = "Play This Chapter!";
      goBtn.addEventListener("click", () => onSelectCollection(col.id));

      body.append(img, title, meta, syn, goBtn);

      // Show outgoing story bridges from MindMap edges
      const bridges = data.payload.edges.filter(
        (e) => e.kind === "story_bridge" && e.from === `col:${col.id}`,
      );
      if (bridges.length > 0) {
        const nextLabel = document.createElement("div");
        nextLabel.className = "section-meta";
        nextLabel.textContent = "Leads directly to:";
        body.appendChild(nextLabel);
        for (const b of bridges) {
          const targetId = b.to.replace(/^col:/, "");
          const targetCol = data.collections.find((c) => c.id === targetId);
          if (!targetCol) continue;
          const jump = document.createElement("button");
          jump.type = "button";
          jump.className = "game-btn btn-white";
          jump.textContent = `→ ${targetCol.title}`;
          jump.addEventListener("click", () => {
            activeTab = targetCol.era_id;
            selectedCollection = targetCol;
            renderTabs();
            renderBoard();
            renderInspector();
          });
          body.appendChild(jump);
        }
      }
    } else if (selectedCharacter) {
      const ch = selectedCharacter.character;
      hdr.textContent = selectedCharacter.unlocked
        ? `LVL ${selectedCharacter.level} · ${ch.element.toUpperCase()}`
        : "MYSTERY CHARACTER";

      const img = document.createElement("img");
      img.className = selectedCharacter.unlocked ? "inspector-art" : "inspector-art is-locked-art";
      img.src = getCharacterPortrait(ch.id, ch.faction, ch.element);
      img.alt = ch.name;

      const title = document.createElement("h3");
      title.className = "section-heading";
      title.textContent = ch.name;

      const va = document.createElement("div");
      va.className = "brick-pill pill-blue";
      va.textContent = `Voice: ${ch.voice_actor}`;

      const bio = document.createElement("p");
      bio.className = "section-meta";
      bio.textContent = selectedCharacter.unlocked
        ? ch.bio
        : `Watch ${ch.first_appearance} to unlock ${ch.name} and start leveling them up!`;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "game-btn btn-gold";
      btn.textContent = "Open Minifig Dossier!";
      btn.addEventListener("click", () => onSelectCharacter(ch.id));

      body.append(img, title, va, bio, btn);
    } else {
      hdr.textContent = "QUEST MAP";
      const img = document.createElement("img");
      img.className = "inspector-art";
      img.src = HERO_MONASTERY_ART;
      img.alt = "";
      const p = document.createElement("p");
      p.className = "section-meta";
      p.textContent = "Tap any island stop to see its story and jump straight into its episodes!";
      body.append(img, p);
    }

    inspector.append(hdr, body);
  }

  function renderBoard(): void {
    board.replaceChildren();

    if (activeTab === "heroes") {
      const title = document.createElement("div");
      title.className = "island-board-header";
      const h = document.createElement("h2");
      h.className = "section-heading";
      h.textContent = "Hero & Villain Relationship Map";
      const sub = document.createElement("span");
      sub.className = "section-meta";
      sub.textContent = "Tap any character to see their allies, rivals, and unlock progress";
      title.append(h, sub);
      board.appendChild(title);

      const grid = document.createElement("div");
      grid.className = "island-path-grid";
      for (const item of data.characters) {
        const ch = item.character;
        const card = document.createElement("button");
        card.type = "button";
        card.className = `island-stop-card ${selectedCharacter?.character.id === ch.id ? "is-selected" : ""} ${item.unlocked ? "" : "is-locked-stop"}`;
        card.addEventListener("click", () => {
          selectedCharacter = item;
          renderBoard();
          renderInspector();
        });

        const artWrap = document.createElement("div");
        artWrap.className = "island-stop-art";
        const img = document.createElement("img");
        img.src = getCharacterPortrait(ch.id, ch.faction, ch.element);
        img.alt = ch.name;
        img.loading = "lazy";
        const lvl = document.createElement("span");
        lvl.className = item.unlocked ? "thumb-code-badge" : "thumb-dur-badge";
        lvl.textContent = item.unlocked ? `LVL ${item.level}` : "LOCKED";
        artWrap.append(img, lvl);

        const label = document.createElement("div");
        label.className = "island-stop-body";
        const name = document.createElement("strong");
        name.textContent = ch.name;
        const el = document.createElement("span");
        el.className = "blister-va";
        el.textContent = `${ch.element} · ${ch.faction}`;
        label.append(name, el);

        card.append(artWrap, label);
        grid.appendChild(card);
      }
      board.appendChild(grid);
      return;
    }

    const era = data.eras.find((e) => e.id === activeTab);
    const eraCols = data.collections.filter((c) => c.era_id === activeTab);

    const header = document.createElement("div");
    header.className = "island-board-header";
    const h = document.createElement("h2");
    h.className = "section-heading";
    h.textContent = era ? `${era.name} (${era.years})` : "Adventure Path";
    const prog = document.createElement("span");
    prog.className = "brick-pill pill-gold";
    prog.textContent = era
      ? `${era.watched_episodes} / ${era.total_episodes} Quests Done`
      : `${eraCols.length} Stops`;
    header.append(h, prog);
    board.appendChild(header);

    const pathGrid = document.createElement("div");
    pathGrid.className = "island-path-grid";

    eraCols.forEach((col, idx) => {
      const done = col.total_episodes > 0 && col.watched_episodes >= col.total_episodes;
      const pct = col.total_episodes > 0 ? Math.round((col.watched_episodes / col.total_episodes) * 100) : 0;

      const stop = document.createElement("button");
      stop.type = "button";
      stop.className = `island-stop-card ${selectedCollection?.id === col.id ? "is-selected" : ""} ${done ? "is-cleared" : ""}`;
      stop.addEventListener("click", () => {
        selectedCollection = col;
        renderBoard();
        renderInspector();
      });
      stop.addEventListener("dblclick", () => onSelectCollection(col.id));

      const artWrap = document.createElement("div");
      artWrap.className = "island-stop-art";
      const img = document.createElement("img");
      img.src = getSeasonBackdrop(col.id, col.era_id);
      img.alt = col.title;
      img.loading = "lazy";

      const stepBadge = document.createElement("span");
      stepBadge.className = "thumb-code-badge";
      stepBadge.textContent = `#${idx + 1} · ${col.code}`;

      const statusBadge = document.createElement("span");
      statusBadge.className = "thumb-dur-badge";
      statusBadge.textContent = done ? "CLEARED ★" : `${col.watched_episodes}/${col.total_episodes}`;

      artWrap.append(img, stepBadge, statusBadge);

      const body = document.createElement("div");
      body.className = "island-stop-body";
      const title = document.createElement("strong");
      title.textContent = col.title;
      const sub = document.createElement("span");
      sub.className = "blister-va";
      sub.textContent = `${col.kind} · ${col.release_year}`;

      const track = document.createElement("div");
      track.className = "xp-track";
      track.style.height = "8px";
      const fill = document.createElement("div");
      fill.className = done ? "xp-fill is-done" : "xp-fill";
      fill.style.width = `${pct}%`;
      track.appendChild(fill);

      body.append(title, sub, track);
      stop.append(artWrap, body);
      pathGrid.appendChild(stop);
    });

    board.appendChild(pathGrid);
  }

  renderTabs();
  renderBoard();
  renderInspector();
  container.append(worldTabs, layout);
}
