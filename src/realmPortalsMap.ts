import { api } from "./api";
import { getCharacterPortrait, getSeasonBackdrop } from "./assets";
import type { CharacterSummary, Collection, EpisodeCard, RealmEntry } from "./types";

interface PortalCoord {
  x: number; // percent 0..100 (pre-Merge)
  y: number; // percent 0..100 (pre-Merge)
  mx: number; // percent 0..100 (post-Merge snapped cluster!)
  my: number; // percent 0..100 (post-Merge snapped cluster!)
  order: number;
}

const PORTAL_COORDS: Record<string, PortalCoord> = {
  underworld: { x: 12, y: 20, mx: 38, my: 36, order: 1 },
  ninjago: { x: 26, y: 44, mx: 50, my: 50, order: 2 },
  madness: { x: 14, y: 68, mx: 36, my: 56, order: 3 },
  cursed_realm: { x: 38, y: 20, mx: 45, my: 32, order: 4 },
  cloud_kingdom: { x: 46, y: 42, mx: 56, my: 34, order: 5 },
  djinjago: { x: 36, y: 74, mx: 44, my: 64, order: 6 },
  departed_realm: { x: 54, y: 68, mx: 56, my: 64, order: 7 },
  first_realm: { x: 60, y: 18, mx: 50, my: 26, order: 8 },
  never_realm: { x: 68, y: 44, mx: 63, my: 44, order: 9 },
  chima: { x: 74, y: 74, mx: 64, my: 62, order: 10 },
  imperium: { x: 82, y: 22, mx: 60, my: 36, order: 11 },
  land_of_lost_things: { x: 84, y: 44, mx: 66, my: 52, order: 12 },
  administration: { x: 84, y: 68, mx: 58, my: 72, order: 13 },
  mysterium: { x: 22, y: 86, mx: 42, my: 72, order: 14 },
  city_of_temples: { x: 50, y: 86, mx: 50, my: 76, order: 15 },
  spectral_lands: { x: 76, y: 88, mx: 68, my: 70, order: 16 },
};

const STORYLINE_HOPS: [string, string][] = [
  ["underworld", "ninjago"],
  ["ninjago", "madness"],
  ["ninjago", "cursed_realm"],
  ["cursed_realm", "cloud_kingdom"],
  ["cursed_realm", "djinjago"],
  ["ninjago", "departed_realm"],
  ["ninjago", "first_realm"],
  ["ninjago", "never_realm"],
  ["cloud_kingdom", "chima"],
  ["ninjago", "imperium"],
  ["imperium", "land_of_lost_things"],
  ["land_of_lost_things", "administration"],
  ["administration", "mysterium"],
  ["mysterium", "city_of_temples"],
  ["city_of_temples", "spectral_lands"],
];

interface BonusIslandDef {
  collectionId: string;
  realmId: string;
  label: string;
  dx: number;
  dy: number;
}

const BONUS_ISLANDS: BonusIslandDef[] = [
  { collectionId: "mini_movies_2011", realmId: "underworld", label: "2011 Shorts", dx: 4, dy: -11 },
  { collectionId: "chen_shorts", realmId: "cursed_realm", label: "Chen's Chair", dx: -7, dy: -11 },
  { collectionId: "tall_tales", realmId: "djinjago", label: "Tall Tales", dx: -9, dy: 10 },
  { collectionId: "wus_teas", realmId: "ninjago", label: "Wu's Teas", dx: -10, dy: -12 },
  { collectionId: "monastery_tales", realmId: "first_realm", label: "Monastery Tales", dx: 10, dy: -10 },
  { collectionId: "prime_shorts", realmId: "never_realm", label: "Prime Shorts", dx: 9, dy: -11 },
  { collectionId: "elemental_mechs", realmId: "imperium", label: "Elemental Mechs", dx: 8, dy: -11 },
];

export interface RealmPortalsProps {
  realms: RealmEntry[];
  collections: Collection[];
  characters: CharacterSummary[];
  onOpenEpisode: (episodeId: string) => void;
  onSelectCollection: (collectionId: string) => void;
  onSelectCharacter: (characterId: string) => void;
  onProgressChanged?: () => void;
}

const REALM_CHARACTER_IDS: Record<string, string[]> = {
  ninjago: ["lloyd", "kai", "jay", "zane", "cole", "nya", "wu", "garmadon"],
  first_realm: ["wu", "garmadon", "kai", "jay", "zane", "cole"],
  underworld: ["garmadon", "wu", "kai", "jay", "zane", "cole"],
  madness: ["garmadon", "lloyd", "kai", "arin", "sora"],
  cloud_kingdom: ["lloyd", "kai", "nya", "arin", "sora", "morro"],
  cursed_realm: ["morro", "nya", "lloyd", "chen", "garmadon"],
  djinjago: ["nadakhan", "jay", "nya", "sora", "arin"],
  departed_realm: ["cole", "garmadon", "harumi", "morro", "pythor"],
  chima: ["wyldfyre", "ras", "kai", "lloyd", "riyu"],
  never_realm: ["zane", "kai", "lloyd", "nya", "cole", "jay"],
  imperium: ["sora", "arin", "lloyd", "riyu", "ras"],
  mysterium: ["lloyd", "arin", "sora", "wyldfyre", "cole"],
  land_of_lost_things: ["cole", "nya", "jay", "arin", "sora"],
  administration: ["jay", "zane", "arin", "sora"],
  city_of_temples: ["lloyd", "kai", "nya", "wyldfyre", "sora", "arin", "ras"],
  spectral_lands: ["lloyd", "arin", "sora", "wyldfyre", "ras", "riyu"],
};

let persistedIsMerged = false;
let persistedShowBonusIslands = true;
let persistedZoomedRealmId: string | null = null;

export function renderRealmPortalsMapView(
  container: HTMLElement,
  props: RealmPortalsProps,
): void {
  container.replaceChildren();

  let isMerged = persistedIsMerged;
  let showBonusIslands = persistedShowBonusIslands;
  let zoomedRealm: RealmEntry | null = persistedZoomedRealmId
    ? props.realms.find((r) => r.id === persistedZoomedRealmId) ?? null
    : null;
  let zoomRequestNonce = 0;

  const colMap = new Map(props.collections.map((c) => [c.id, c]));

  const topControls = document.createElement("div");
  topControls.className = "filter-box";
  const ctrlRow = document.createElement("div");
  ctrlRow.className = "world-tab-bar";

  const mergeBtn = document.createElement("button");
  mergeBtn.type = "button";

  const bonusBtn = document.createElement("button");
  bonusBtn.type = "button";

  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "game-btn btn-gold";
  backBtn.textContent = "← Back to 16 Realms Sky";
  backBtn.hidden = true;

  const hintSpan = document.createElement("span");
  hintSpan.className = "section-meta";
  hintSpan.style.marginLeft = "auto";

  ctrlRow.append(backBtn, mergeBtn, bonusBtn, hintSpan);
  topControls.appendChild(ctrlRow);

  const stageHost = document.createElement("div");

  function syncTopControls(): void {
    const inZoom = zoomedRealm !== null;
    backBtn.hidden = !inZoom;
    mergeBtn.hidden = inZoom;

    mergeBtn.className = `game-btn ${isMerged ? "btn-purple" : "btn-gold"}`;
    mergeBtn.setAttribute("aria-pressed", String(isMerged));
    mergeBtn.textContent = isMerged
      ? "🌌 Split Back to 16 Realms"
      : "💥 Trigger The Merge!";

    bonusBtn.className = `game-btn ${showBonusIslands ? "btn-green" : "btn-white"}`;
    bonusBtn.setAttribute("aria-pressed", String(showBonusIslands));
    bonusBtn.textContent = showBonusIslands
      ? "🌿 Bonus Islands: ON"
      : "🌟 Main Story Only";

    hintSpan.textContent = inZoom
      ? `Inside ${zoomedRealm?.name} — tap any stepping stone to play!`
      : isMerged
        ? "THE MERGE! All 16 Realms snapped into one giant world — tap any portal to explore!"
        : "Follow the golden storyline path across all 16 Realms — tap any portal to zoom in!";
  }

  let skyEl: HTMLElement | null = null;
  let mergeRingEl: HTMLElement | null = null;
  let pathLines: { line: SVGLineElement; fromId: string; toId: string }[] = [];
  let portalItems: { btn: HTMLButtonElement; coord: PortalCoord }[] = [];
  let bonusItems: { btn: HTMLButtonElement; def: BonusIslandDef }[] = [];

  function applySkyMergeState(): void {
    if (!skyEl) return;
    skyEl.classList.toggle("is-merged", isMerged);
    if (mergeRingEl) mergeRingEl.hidden = !isMerged;

    const skyW = skyEl.clientWidth || 900;
    const skyH = skyEl.clientHeight || 620;

    for (const item of portalItems) {
      const dxPx = Math.round(((item.coord.mx - item.coord.x) / 100) * skyW);
      const dyPx = Math.round(((item.coord.my - item.coord.y) / 100) * skyH);
      item.btn.style.transform = isMerged
        ? `translate(calc(-50% + ${dxPx}px), calc(-50% + ${dyPx}px)) scale(0.95)`
        : "translate(-50%, -50%)";
    }

    for (const p of pathLines) {
      const a = PORTAL_COORDS[p.fromId];
      const b = PORTAL_COORDS[p.toId];
      if (!a || !b) continue;
      p.line.setAttribute("x1", String(isMerged ? a.mx : a.x));
      p.line.setAttribute("y1", String(isMerged ? a.my : a.y));
      p.line.setAttribute("x2", String(isMerged ? b.mx : b.x));
      p.line.setAttribute("y2", String(isMerged ? b.my : b.y));
      p.line.setAttribute("stroke", isMerged ? "rgba(250, 204, 21, 0.72)" : "rgba(253, 224, 71, 0.55)");
    }

    for (const b of bonusItems) {
      b.btn.hidden = !showBonusIslands;
      const parent = PORTAL_COORDS[b.def.realmId];
      if (!parent) continue;
      const dxPx = Math.round(((parent.mx - parent.x) / 100) * skyW);
      const dyPx = Math.round(((parent.my - parent.y) / 100) * skyH);
      b.btn.style.transform = isMerged
        ? `translate(calc(-50% + ${dxPx}px), calc(-50% + ${dyPx}px))`
        : "translate(-50%, -50%)";
    }
  }

  backBtn.addEventListener("click", () => {
    zoomRequestNonce += 1;
    zoomedRealm = null;
    persistedZoomedRealmId = null;
    syncTopControls();
    renderSkyMap();
  });

  mergeBtn.addEventListener("click", () => {
    isMerged = !isMerged;
    persistedIsMerged = isMerged;
    syncTopControls();
    // Update portals IN PLACE so the GPU transform transition actually animates smoothly!
    applySkyMergeState();
  });

  bonusBtn.addEventListener("click", () => {
    showBonusIslands = !showBonusIslands;
    persistedShowBonusIslands = showBonusIslands;
    syncTopControls();
    if (zoomedRealm) {
      renderRealmZoom(zoomedRealm);
    } else {
      applySkyMergeState();
    }
  });

  function renderSkyMap(): void {
    stageHost.replaceChildren();
    pathLines = [];
    portalItems = [];
    bonusItems = [];

    const sky = document.createElement("div");
    sky.className = "portal-sky-stage";
    skyEl = sky;

    const ring = document.createElement("div");
    ring.className = "merge-core-ring";
    ring.setAttribute("aria-hidden", "true");
    ring.hidden = !isMerged;
    mergeRingEl = ring;
    sky.appendChild(ring);

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("class", "portal-paths-svg");
    svg.setAttribute("aria-hidden", "true");

    for (const [fromId, toId] of STORYLINE_HOPS) {
      const a = PORTAL_COORDS[fromId];
      const b = PORTAL_COORDS[toId];
      if (!a || !b) continue;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("stroke-width", "0.45");
      line.setAttribute("stroke-dasharray", "1.4 0.9");
      svg.appendChild(line);
      pathLines.push({ line, fromId, toId });
    }
    sky.appendChild(svg);

    for (const realm of props.realms) {
      const c = PORTAL_COORDS[realm.id] ?? { x: 50, y: 50, mx: 50, my: 50, order: 99 };
      const firstCol = realm.featured_collections.map((id) => colMap.get(id)).find(Boolean);
      const totalEps = realm.featured_collections.reduce(
        (sum, id) => sum + (colMap.get(id)?.total_episodes ?? 0),
        0,
      );
      const watchedEps = realm.featured_collections.reduce(
        (sum, id) => sum + (colMap.get(id)?.watched_episodes ?? 0),
        0,
      );
      const isDone = totalEps > 0 && watchedEps >= totalEps;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `realm-portal-node ${isDone ? "is-done" : ""}`;
      btn.style.left = `${c.x}%`;
      btn.style.top = `${c.y}%`;
      btn.setAttribute("aria-label", `Zoom into ${realm.name}`);
      btn.addEventListener("click", () => {
        zoomedRealm = realm;
        persistedZoomedRealmId = realm.id;
        syncTopControls();
        renderRealmZoom(realm);
      });

      const orb = document.createElement("span");
      orb.className = "realm-portal-orb";
      orb.style.borderColor = realm.accent;
      orb.style.boxShadow = `0 0 18px ${realm.accent}`;
      const img = document.createElement("img");
      img.src = firstCol
        ? getSeasonBackdrop(firstCol.id, firstCol.era_id)
        : "/assets/codex/the-merge.jpg";
      img.alt = "";
      orb.appendChild(img);

      const orderBadge = document.createElement("span");
      orderBadge.className = "realm-order-chip";
      orderBadge.textContent = isDone ? "★" : String(c.order);

      const name = document.createElement("span");
      name.className = "realm-portal-label";
      name.textContent = realm.name.replace(/^The\s+/i, "");

      btn.append(orb, orderBadge, name);
      sky.appendChild(btn);
      portalItems.push({ btn, coord: c });
    }

    for (const b of BONUS_ISLANDS) {
      const parent = PORTAL_COORDS[b.realmId];
      const col = colMap.get(b.collectionId);
      if (!parent || !col) continue;
      const bx = Math.max(8, Math.min(90, parent.x + b.dx));
      const by = Math.max(8, Math.min(92, parent.y + b.dy));

      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "bonus-island-pill";
      pill.style.left = `${bx}%`;
      pill.style.top = `${by}%`;
      pill.textContent = `🌿 ${b.label}`;
      pill.title = `Optional Side Quest: ${col.title}`;
      pill.addEventListener("click", () => props.onSelectCollection(col.id));
      sky.appendChild(pill);
      bonusItems.push({ btn: pill, def: b });
    }

    stageHost.appendChild(sky);
    applySkyMergeState();
  }

  function renderRealmZoom(realm: RealmEntry): void {
    const reqNonce = ++zoomRequestNonce;
    stageHost.replaceChildren();

    const wrap = document.createElement("div");
    wrap.className = "realm-zoom-scene";

    const firstCol = realm.featured_collections.map((id) => colMap.get(id)).find(Boolean);

    // 1. Illustrated Realm Hero Banner
    const hero = document.createElement("div");
    hero.className = "timeline-era-banner";
    hero.style.borderColor = realm.accent;
    const bg = document.createElement("img");
    bg.src = firstCol ? getSeasonBackdrop(firstCol.id, firstCol.era_id) : "/assets/codex/the-merge.jpg";
    bg.alt = "";
    const info = document.createElement("div");
    info.className = "timeline-era-banner-content";
    const h = document.createElement("h2");
    h.className = "section-heading";
    h.style.color = "#FFFFFF";
    h.textContent = realm.name;
    const sub = document.createElement("p");
    sub.style.margin = "0";
    sub.style.color = "#FEF9C3";
    sub.style.fontWeight = "700";
    sub.textContent = realm.summary;
    info.append(h, sub);

    const statusBadge = document.createElement("span");
    statusBadge.className = "brick-pill pill-gold";
    statusBadge.style.position = "relative";
    statusBadge.style.zIndex = "1";
    statusBadge.textContent = `${realm.status} · ${realm.era_group}`;
    hero.append(bg, info, statusBadge);
    wrap.appendChild(hero);

    // 2. Heroes & Villains You Meet Here (visual portrait strip!)
    const charPanel = document.createElement("section");
    charPanel.className = "game-panel";
    const chHead = document.createElement("h3");
    chHead.className = "section-heading";
    chHead.textContent = "Heroes & Characters Here";
    const chStrip = document.createElement("div");
    chStrip.className = "realm-char-strip";

    const targetIds = REALM_CHARACTER_IDS[realm.id] ?? ["lloyd", "kai", "jay", "zane", "cole", "nya"];
    const charById = new Map(props.characters.map((c) => [c.character.id, c]));
    const displayChars = targetIds
      .map((id) => charById.get(id))
      .filter((c): c is CharacterSummary => Boolean(c));
    for (const item of displayChars) {
      const ch = item.character;
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "realm-char-chip";
      chip.addEventListener("click", () => props.onSelectCharacter(ch.id));
      const av = document.createElement("img");
      av.src = getCharacterPortrait(ch.id, ch.faction, ch.element);
      av.alt = ch.name;
      const nm = document.createElement("span");
      nm.textContent = ch.name;
      chip.append(av, nm);
      chStrip.appendChild(chip);
    }
    charPanel.append(chHead, chStrip);
    wrap.appendChild(charPanel);

    // 3. Visual Episode Stepping-Stone Trails for each featured Season/Special
    const trailsHost = document.createElement("div");
    trailsHost.style.display = "flex";
    trailsHost.style.flexDirection = "column";
    trailsHost.style.gap = "16px";
    wrap.appendChild(trailsHost);

    const featuredCols = realm.featured_collections
      .map((id) => colMap.get(id))
      .filter((c): c is Collection => Boolean(c));

    // Also include optional Bonus Side Quests linked to this realm when enabled
    const bonusCols = showBonusIslands
      ? BONUS_ISLANDS.filter((b) => b.realmId === realm.id)
          .map((b) => colMap.get(b.collectionId))
          .filter((c): c is Collection => Boolean(c))
          .filter((c) => !featuredCols.some((f) => f.id === c.id))
      : [];

    const allCols = [...featuredCols, ...bonusCols];

    for (const col of allCols) {
      const isBonus = bonusCols.some((b) => b.id === col.id);
      const sec = document.createElement("section");
      sec.className = isBonus ? "game-panel is-bonus-panel" : "game-panel";

      const hdr = document.createElement("div");
      hdr.className = "section-header";
      const title = document.createElement("h3");
      title.className = "section-heading";
      title.textContent = isBonus ? `🌿 Optional Bonus: ${col.title}` : col.title;

      const hdrActions = document.createElement("div");
      hdrActions.className = "inline-actions";

      const isColDone = col.total_episodes > 0 && col.watched_episodes >= col.total_episodes;
      const markColBtn = document.createElement("button");
      markColBtn.type = "button";
      markColBtn.className = isColDone ? "game-btn btn-white" : "game-btn btn-green";
      markColBtn.textContent = isColDone ? "↺ Undo Season" : "✓ Mark Season Done";
      markColBtn.addEventListener("click", async () => {
        markColBtn.disabled = true;
        try {
          await api.setCollectionWatched(col.id, !isColDone);
          col.watched_episodes = isColDone ? 0 : col.total_episodes;
          props.onProgressChanged?.();
          renderRealmZoom(realm);
        } catch {
          // Ignore errors in preview mode
        } finally {
          markColBtn.disabled = false;
        }
      });

      const openAllBtn = document.createElement("button");
      openAllBtn.type = "button";
      openAllBtn.className = "game-btn btn-blue";
      openAllBtn.textContent = "Open in Episodes";
      openAllBtn.addEventListener("click", () => props.onSelectCollection(col.id));
      hdrActions.append(markColBtn, openAllBtn);
      hdr.append(title, hdrActions);

      const stonesWrap = document.createElement("div");
      stonesWrap.className = "stepping-stone-grid";
      const loading = document.createElement("span");
      loading.className = "section-meta";
      loading.textContent = "Loading episode path...";
      stonesWrap.appendChild(loading);

      sec.append(hdr, stonesWrap);
      trailsHost.appendChild(sec);

      api
        .queryEpisodes({
          search: "",
          era_id: "all",
          collection_id: col.id,
          kind: "all",
          watched_filter: "all",
          order_mode: "chronological",
          page: 1,
          page_size: 40,
        })
        .then((page) => {
          if (reqNonce !== zoomRequestNonce) return;
          stonesWrap.replaceChildren();
          const nextEpId = page.items.find((e) => !e.watched)?.id ?? null;
          page.items.forEach((ep: EpisodeCard) => {
            const stone = document.createElement("button");
            stone.type = "button";
            const isNext = ep.id === nextEpId;
            stone.className = `stepping-stone-btn ${ep.watched ? "is-done" : ""} ${isNext ? "is-next" : ""}`;
            stone.addEventListener("click", () => props.onOpenEpisode(ep.id));

            const num = document.createElement("span");
            num.className = "stone-num";
            num.textContent = ep.watched ? "★" : String(ep.episode_number);

            const epTitle = document.createElement("span");
            epTitle.className = "stone-title";
            epTitle.textContent = ep.title;

            stone.append(num, epTitle);
            stonesWrap.appendChild(stone);
          });
        })
        .catch(() => {
          if (reqNonce !== zoomRequestNonce) return;
          stonesWrap.replaceChildren();
          const err = document.createElement("span");
          err.className = "section-meta";
          err.textContent = "Could not load episode stepping stones.";
          stonesWrap.appendChild(err);
        });
    }

    stageHost.appendChild(wrap);
  }

  syncTopControls();
  if (zoomedRealm) {
    renderRealmZoom(zoomedRealm);
  } else {
    renderSkyMap();
  }
  container.append(topControls, stageHost);
}
