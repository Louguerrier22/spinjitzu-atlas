import { getEraBanner, getSeasonBackdrop } from "./assets";
import type { Collection, EraSummary } from "./types";

interface SideQuestMeta {
  parentId: string;
  releaseParentId?: string;
  badge: string;
  importance: "Optional Bonus" | "Canon Bridge";
  kidHook: string;
}

const MAIN_SPECIAL_IDS = new Set(["pilots", "day_of_departed", "the_island"]);

const SIDE_QUEST_BRANCHES: Record<string, SideQuestMeta> = {
  mini_movies_2011: {
    parentId: "pilots",
    badge: "Canon Bridge",
    importance: "Canon Bridge",
    kidHook: "Shows how Garmadon took over the Underworld right before Season 1!",
  },
  chen_shorts: {
    parentId: "s04",
    releaseParentId: "s05",
    badge: "Fun Bonus",
    importance: "Optional Bonus",
    kidHook: "Silly comedy shorts about Master Chen's favorite villain chair — aired after Season 5, totally optional!",
  },
  tall_tales: {
    parentId: "s06",
    releaseParentId: "s05",
    badge: "Fun Bonus",
    importance: "Optional Bonus",
    kidHook: "Funny Sky Pirate origin stories — aired right before Season 6, fun bonus!",
  },
  wus_teas: {
    parentId: "s07",
    badge: "Side Story",
    importance: "Optional Bonus",
    kidHook: "Goofy tea-shop adventures with Master Wu & the Ninja — pure fun, skip anytime!",
  },
  decoded: {
    parentId: "s07",
    badge: "Recap Miniseries",
    importance: "Optional Bonus",
    kidHook: "A puzzle-adventure recap of Seasons 1–7 inside Zane's computer brain!",
  },
  monastery_tales: {
    parentId: "s09",
    badge: "Canon Bridge",
    importance: "Canon Bridge",
    kidHook: "Short flashbacks while the Ninja rebuild the Monastery before Season 10!",
  },
  prime_shorts: {
    parentId: "s11_ice",
    badge: "Canon Prelude",
    importance: "Canon Bridge",
    kidHook: "Quick arcade-mystery shorts that kick off Season 12: Prime Empire!",
  },
  virtues: {
    parentId: "s14",
    badge: "Fun Bonus",
    importance: "Optional Bonus",
    kidHook: "Cool training mini-adventures where the Ninja jump across portals to rescue Wu!",
  },
  elemental_mechs: {
    parentId: "dr_s01",
    badge: "Canon Bridge",
    importance: "Canon Bridge",
    kidHook: "Introduces the mix-and-match Elemental Mechs used in Dragons Rising Season 2!",
  },
};

const TRUNK_LINKS: Record<string, string> = {
  pilots: "Next: Lloyd accidentally frees the Snake Tribes!",
  s01: "Next: Lloyd trains to become the Green Ninja!",
  s02: "Next: The Overlord returns inside Borg Tower!",
  s03: "Next: Searching for Zane at Chen's Tournament!",
  s04: "Next: Ghost Master Morro escapes the Cursed Realm!",
  s05: "Next: Djinjago collapses — Nadakhan seeks revenge!",
  s06: "Next: Cole's ghost story wraps up in a 44-min special!",
  day_of_departed: "Next: The Time Twins return to rewrite history!",
  s07: "Next: Master Wu vanishes in time — enter the Oni Trilogy!",
  s08: "Next: Ninja stranded in the First Realm while Garmadon rules!",
  s09: "Next: The Oni invade Ninjago for the trilogy finale!",
  s10: "Next: New 11-min era begins — Aspheera awakens!",
  s11_fire: "Next: Rescue mission to the frozen Never-Realm!",
  s11_ice: "Next: Players vanish inside a legendary arcade game!",
  s12: "Next: Underground adventure in the Kingdom of Shintaro!",
  s13: "Next: Expedition to a mysterious island & the Storm Amulet!",
  the_island: "Next: Deep-sea battle against Prince Kalmaar & Wojira!",
  s14: "Next: The Crystal King unites classic villains for the finale!",
  s15: "Next: THE MERGE fuses all 16 Realms — new heroes rise!",
  dr_s01: "Next: Blood Moon ritual & Tournament of the Sources!",
  dr_s02: "Next: The Forbidden Five are unleashed!",
};

export function isMainStoryCollection(col: Collection): boolean {
  return col.kind === "season" || MAIN_SPECIAL_IDS.has(col.id);
}

export function renderTimelineTreeView(
  container: HTMLElement,
  eras: EraSummary[],
  collections: Collection[],
  onSelectCollection: (collectionId: string) => void,
): void {
  container.replaceChildren();

  let showSideQuests = true;
  let orderMode: "chronological" | "release" = "chronological";

  const sortedCollections = (): Collection[] =>
    [...collections].sort((a, b) =>
      orderMode === "chronological"
        ? a.chronological_rank - b.chronological_rank
        : a.release_rank - b.release_rank,
    );

  const firstUnwatchedMain =
    sortedCollections().find((c) => isMainStoryCollection(c) && c.watched_episodes < c.total_episodes) ??
    collections[0] ??
    null;

  let selectedCol: Collection | null = firstUnwatchedMain;

  // Controls bar: Main Story Only vs All + Side Quests | Story Order vs Release Order | Jump to Next Up
  const controls = document.createElement("div");
  controls.className = "filter-box";

  const btnRow = document.createElement("div");
  btnRow.className = "world-tab-bar";

  const bodyHost = document.createElement("div");
  const nodeButtons = new Map<string, HTMLButtonElement>();
  const inspector = document.createElement("aside");
  inspector.className = "inspector-card";

  function renderInspector(): void {
    inspector.replaceChildren();
    const c = selectedCol;
    const hdr = document.createElement("div");
    hdr.className = "inspector-header";
    hdr.textContent = c ? c.title.toUpperCase() : "TIMELINE STOP";

    const body = document.createElement("div");
    body.className = "inspector-body";

    if (c) {
      const isMain = isMainStoryCollection(c);
      const sideMeta = SIDE_QUEST_BRANCHES[c.id];

      const art = document.createElement("img");
      art.className = "inspector-art";
      art.src = getSeasonBackdrop(c.id, c.era_id);
      art.alt = c.title;

      const pills = document.createElement("div");
      pills.className = "inline-actions";
      const rolePill = document.createElement("span");
      rolePill.className = isMain
        ? "brick-pill pill-gold"
        : sideMeta?.importance === "Canon Bridge"
          ? "brick-pill pill-blue"
          : "brick-pill pill-green";
      rolePill.textContent = isMain
        ? "🌟 MAIN STORY"
        : sideMeta?.importance === "Canon Bridge"
          ? "🌿 CANON BRIDGE"
          : "🌿 OPTIONAL SIDE QUEST";

      const yrPill = document.createElement("span");
      yrPill.className = "brick-pill pill-blue";
      yrPill.textContent = `${c.release_year} · ${c.total_episodes} eps`;
      pills.append(rolePill, yrPill);

      const desc = document.createElement("p");
      desc.style.margin = "0";
      desc.textContent = sideMeta ? sideMeta.kidHook : c.synopsis;

      const pct = c.total_episodes > 0 ? Math.round((c.watched_episodes / c.total_episodes) * 100) : 0;
      const xpTrack = document.createElement("div");
      xpTrack.className = "xp-track";
      const xpFill = document.createElement("div");
      xpFill.className = pct >= 100 ? "xp-fill is-done" : "xp-fill";
      xpFill.style.width = `${pct}%`;
      xpTrack.appendChild(xpFill);

      const progMeta = document.createElement("div");
      progMeta.className = "section-meta";
      progMeta.textContent =
        pct >= 100
          ? `★ Completed! (${c.watched_episodes} / ${c.total_episodes} watched)`
          : `${c.watched_episodes} / ${c.total_episodes} episodes watched (${pct}%)`;

      const watchBtn = document.createElement("button");
      watchBtn.type = "button";
      watchBtn.className = "game-btn btn-gold";
      watchBtn.textContent =
        c.watched_episodes > 0 && c.watched_episodes < c.total_episodes
          ? "▶ Continue Watching"
          : "▶ Watch Episodes";
      watchBtn.addEventListener("click", () => onSelectCollection(c.id));

      body.append(art, pills, desc, xpTrack, progMeta, watchBtn);

      if (TRUNK_LINKS[c.id]) {
        const nextNote = document.createElement("div");
        nextNote.className = "big-idea-example";
        nextNote.textContent = TRUNK_LINKS[c.id];
        body.appendChild(nextNote);
      }
    }

    inspector.append(hdr, body);
  }

  const btnAll = document.createElement("button");
  btnAll.type = "button";
  btnAll.textContent = "🌿 Main + Side Quests";

  const btnMainOnly = document.createElement("button");
  btnMainOnly.type = "button";
  btnMainOnly.textContent = "🌟 Main Story Only";

  const btnOrder = document.createElement("button");
  btnOrder.type = "button";

  const btnJump = document.createElement("button");
  btnJump.type = "button";
  btnJump.className = "game-btn btn-red";
  btnJump.textContent = "🎯 Jump to Next Up";

  btnRow.append(btnAll, btnMainOnly, btnOrder, btnJump);

  function syncControlStates(): void {
    btnAll.className = `game-btn ${showSideQuests ? "btn-green" : "btn-white"}`;
    btnAll.setAttribute("aria-pressed", String(showSideQuests));

    btnMainOnly.className = `game-btn ${!showSideQuests ? "btn-gold" : "btn-white"}`;
    btnMainOnly.setAttribute("aria-pressed", String(!showSideQuests));

    btnOrder.className = "game-btn btn-blue";
    btnOrder.setAttribute("aria-pressed", String(orderMode === "release"));
    btnOrder.textContent =
      orderMode === "chronological" ? "📖 Official Story Order" : "📅 TV Release Order";
  }

  btnAll.addEventListener("click", () => {
    showSideQuests = true;
    syncControlStates();
    renderTree();
  });

  btnMainOnly.addEventListener("click", () => {
    showSideQuests = false;
    if (selectedCol && !isMainStoryCollection(selectedCol)) {
      selectedCol = sortedCollections().find((c) => isMainStoryCollection(c)) ?? null;
    }
    syncControlStates();
    renderTree();
  });

  btnOrder.addEventListener("click", () => {
    orderMode = orderMode === "chronological" ? "release" : "chronological";
    syncControlStates();
    renderTree();
  });

  btnJump.addEventListener("click", () => {
    const mainOnly = sortedCollections().filter((c) => isMainStoryCollection(c));
    const target =
      mainOnly.find((c) => c.watched_episodes < c.total_episodes) ?? mainOnly[0];
    if (!target) return;
    selectedCol = target;
    for (const [id, b] of nodeButtons) {
      const active = id === target.id;
      b.classList.toggle("is-selected", active);
      b.setAttribute("aria-pressed", String(active));
    }
    renderInspector();
    nodeButtons.get(target.id)?.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  function renderTree(): void {
    bodyHost.replaceChildren();
    nodeButtons.clear();

    const layout = document.createElement("div");
    layout.className = "quest-map-layout";

    const treeWrap = document.createElement("div");
    treeWrap.className = "timeline-tree-board";

    const ordered = sortedCollections();
    const mainNodes = ordered.filter((c) => isMainStoryCollection(c));
    const sideNodes = ordered.filter((c) => !isMainStoryCollection(c));
    const nextUpId =
      mainNodes.find((c) => c.watched_episodes < c.total_episodes)?.id ?? null;

    // Group side quests by their chronological OR TV-release parent main-story stop
    const sidesByParent = new Map<string, Collection[]>();
    for (const s of sideNodes) {
      const meta = SIDE_QUEST_BRANCHES[s.id];
      const parentId =
        (orderMode === "release" ? meta?.releaseParentId : undefined) ??
        meta?.parentId ??
        mainNodes[0]?.id ??
        "";
      const list = sidesByParent.get(parentId) ?? [];
      list.push(s);
      sidesByParent.set(parentId, list);
    }

    let stepNum = 1;
    let lastEraId = "";

    mainNodes.forEach((col, idx) => {
      // Era divider banner when entering a new Era
      if (col.era_id !== lastEraId) {
        lastEraId = col.era_id;
        const era = eras.find((e) => e.id === col.era_id);
        if (era) {
          const eraBanner = document.createElement("div");
          eraBanner.className = "timeline-tree-era-pill";
          const bg = document.createElement("img");
          bg.src = getEraBanner(era.id);
          bg.alt = "";
          const label = document.createElement("span");
          label.textContent = `${era.name.split("—")[0].trim()} (${era.years})`;
          const count = document.createElement("span");
          count.className = "brick-pill pill-gold";
          count.textContent = `${era.watched_episodes}/${era.total_episodes} ★`;
          eraBanner.append(bg, label, count);
          treeWrap.appendChild(eraBanner);
        }
      }

      const rowWrap = document.createElement("div");
      rowWrap.className = "timeline-tree-stop-group";

      // Main Story Trunk Node
      const isDone = col.total_episodes > 0 && col.watched_episodes >= col.total_episodes;
      const isNext = col.id === nextUpId;
      const isSel = selectedCol?.id === col.id;

      const mainBtn = document.createElement("button");
      mainBtn.type = "button";
      mainBtn.className = `timeline-trunk-node ${isDone ? "is-done" : ""} ${isNext ? "is-next" : ""} ${isSel ? "is-selected" : ""}`;
      mainBtn.setAttribute("aria-pressed", String(isSel));
      mainBtn.addEventListener("click", () => {
        selectedCol = col;
        for (const [id, b] of nodeButtons) {
          const active = id === col.id;
          b.classList.toggle("is-selected", active);
          b.setAttribute("aria-pressed", String(active));
        }
        renderInspector();
      });
      nodeButtons.set(col.id, mainBtn);

      const numBadge = document.createElement("span");
      numBadge.className = isDone ? "trunk-step-circle is-done" : "trunk-step-circle";
      numBadge.textContent = isDone ? "★" : String(stepNum);

      const textCol = document.createElement("div");
      textCol.className = "trunk-node-text";
      const title = document.createElement("strong");
      title.textContent = col.title.replace(/^Season \d+:\s*/i, `${col.code}: `);
      const sub = document.createElement("span");
      sub.className = "blister-va";
      sub.textContent = `${col.watched_episodes}/${col.total_episodes} watched · ${col.release_year}`;
      textCol.append(title, sub);

      const tag = document.createElement("span");
      tag.className = isDone
        ? "brick-pill pill-green"
        : isNext
          ? "brick-pill pill-gold"
          : "brick-pill pill-blue";
      tag.textContent = isDone ? "DONE" : isNext ? "NEXT UP" : col.code;

      mainBtn.append(numBadge, textCol, tag);
      rowWrap.appendChild(mainBtn);

      // Branching Optional / Bridge Side Quests off this exact main story stop!
      const attachedSides = sidesByParent.get(col.id) ?? [];
      if (showSideQuests && attachedSides.length > 0) {
        const branchBox = document.createElement("div");
        branchBox.className = "timeline-side-branches";

        for (const side of attachedSides) {
          const meta = SIDE_QUEST_BRANCHES[side.id];
          const sDone = side.total_episodes > 0 && side.watched_episodes >= side.total_episodes;
          const sSel = selectedCol?.id === side.id;

          const sBtn = document.createElement("button");
          sBtn.type = "button";
          sBtn.className = `timeline-side-node ${sDone ? "is-done" : ""} ${sSel ? "is-selected" : ""}`;
          sBtn.setAttribute("aria-pressed", String(sSel));
          sBtn.addEventListener("click", () => {
            selectedCol = side;
            for (const [id, b] of nodeButtons) {
              const active = id === side.id;
              b.classList.toggle("is-selected", active);
              b.setAttribute("aria-pressed", String(active));
            }
            renderInspector();
          });
          nodeButtons.set(side.id, sBtn);

          const branchIcon = document.createElement("span");
          branchIcon.setAttribute("aria-hidden", "true");
          branchIcon.textContent = "🌿";

          const sText = document.createElement("div");
          sText.className = "trunk-node-text";
          const sTitle = document.createElement("strong");
          sTitle.textContent = side.title;
          const sSub = document.createElement("span");
          sSub.className = "blister-va";
          sSub.textContent = `${meta?.badge ?? "Side Quest"} · ${side.watched_episodes}/${side.total_episodes} eps`;
          sText.append(sTitle, sSub);

          sBtn.append(branchIcon, sText);
          branchBox.appendChild(sBtn);
        }

        rowWrap.appendChild(branchBox);
      }

      treeWrap.appendChild(rowWrap);

      // Trunk connector arrow between main story stops
      if (idx < mainNodes.length - 1) {
        const conn = document.createElement("div");
        conn.className = "timeline-trunk-connector";
        conn.setAttribute("aria-hidden", "true");
        conn.textContent = "┃ ▼";
        treeWrap.appendChild(conn);
      }

      stepNum += 1;
    });

    renderInspector();
    layout.append(treeWrap, inspector);
    bodyHost.appendChild(layout);
  }

  controls.appendChild(btnRow);
  syncControlStates();
  renderTree();
  container.append(controls, bodyHost);
}
