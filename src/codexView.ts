import { getCharacterPortrait } from "./assets";
import { renderQuestMapView, type QuestMapData } from "./mindmap";
import { renderRealmPortalsMapView } from "./realmPortalsMap";
import { renderTimelineTreeView } from "./timelineTree";
import type { Collection, EraSummary, UniverseCodex } from "./types";

export function renderRealmsAndMapView(
  container: HTMLElement,
  codex: UniverseCodex,
  questData: QuestMapData,
  onSelectCollection: (collectionId: string) => void,
  onSelectCharacter: (characterId: string) => void,
  onOpenEpisode?: (episodeId: string) => void,
): void {
  container.replaceChildren();

  let subMode: "portals" | "timeline_tree" | "islands" = "portals";

  const switcher = document.createElement("div");
  switcher.className = "world-tab-bar";
  const bodyHost = document.createElement("div");
  bodyHost.style.display = "flex";
  bodyHost.style.flexDirection = "column";
  bodyHost.style.gap = "16px";

  const bPortals = document.createElement("button");
  bPortals.type = "button";
  bPortals.textContent = `🌌 16 Realms Portals (${codex.realms.length})`;

  const bTree = document.createElement("button");
  bTree.type = "button";
  bTree.textContent = "🌳 Official Timeline Tree";

  const bWeb = document.createElement("button");
  bWeb.type = "button";
  bWeb.textContent = "🕸️ Hero Connections";

  switcher.append(bPortals, bTree, bWeb);

  function syncSwitcher(): void {
    bPortals.className = `game-btn ${subMode === "portals" ? "btn-purple" : "btn-white"}`;
    bPortals.setAttribute("aria-pressed", String(subMode === "portals"));
    bTree.className = `game-btn ${subMode === "timeline_tree" ? "btn-gold" : "btn-white"}`;
    bTree.setAttribute("aria-pressed", String(subMode === "timeline_tree"));
    bWeb.className = `game-btn ${subMode === "islands" ? "btn-blue" : "btn-white"}`;
    bWeb.setAttribute("aria-pressed", String(subMode === "islands"));
  }

  bPortals.addEventListener("click", () => {
    subMode = "portals";
    syncSwitcher();
    renderBody();
  });
  bTree.addEventListener("click", () => {
    subMode = "timeline_tree";
    syncSwitcher();
    renderBody();
  });
  bWeb.addEventListener("click", () => {
    subMode = "islands";
    syncSwitcher();
    renderBody();
  });

  function renderBody(): void {
    bodyHost.replaceChildren();
    if (subMode === "portals") {
      renderRealmPortalsMapView(bodyHost, {
        realms: codex.realms,
        collections: questData.collections,
        characters: questData.characters,
        onOpenEpisode: (epId) => {
          if (onOpenEpisode) onOpenEpisode(epId);
        },
        onSelectCollection,
        onSelectCharacter,
      });
      return;
    }
    if (subMode === "timeline_tree") {
      renderTimelineTreeView(bodyHost, questData.eras, questData.collections, onSelectCollection);
      return;
    }
    renderQuestMapView(bodyHost, questData, onSelectCollection, onSelectCharacter);
  }

  syncSwitcher();
  renderBody();
  container.append(switcher, bodyHost);
}

interface LoreTreeNode {
  id: string;
  tier: number;
  emoji: string;
  label: string;
  tag: string;
  accent: string;
  simpleSummary: string;
  whyItMatters: string;
  characterId?: string;
  collectionId?: string;
}

const LORE_TREE_TIERS: { title: string; nodes: LoreTreeNode[] }[] = [
  {
    title: "1. Where Everything Came From",
    nodes: [
      {
        id: "source-dragons",
        tier: 1,
        emoji: "🐉",
        label: "The 7 Source Dragons",
        tag: "Power Batteries",
        accent: "#f59e0b",
        simpleSummary:
          "Seven giant cosmic dragons who are the giant 'batteries' behind EVERY Elemental Power in Ninjago!",
        whyItMatters:
          "Without them, Fire, Ice, Lightning, Earth, and every other ninja power would disappear. Baby Riyu is connected to them!",
        characterId: "riyu",
        collectionId: "dr_s02",
      },
      {
        id: "oni-and-dragons",
        tier: 1,
        emoji: "⚔️",
        label: "Dragons & Oni",
        tag: "Creation vs. Destruction",
        accent: "#7c3aed",
        simpleSummary:
          "In the very first realm, Dragons had the power to CREATE and Oni had the power to DESTROY — and they fought forever.",
        whyItMatters:
          "One special child was born half-Dragon and half-Oni, and he left to build a peaceful new world: Ninjago!",
        collectionId: "s09",
      },
    ],
  },
  {
    title: "2. The Creator of Ninjago",
    nodes: [
      {
        id: "fsm",
        tier: 2,
        emoji: "✨",
        label: "First Spinjitzu Master",
        tag: "Built Ninjago",
        accent: "#eab308",
        simpleSummary:
          "The legendary hero who invented Spinjitzu and forged the 4 Golden Weapons to raise the island of Ninjago out of the sea.",
        whyItMatters:
          "He is Master Wu and Lord Garmadon's dad — and Lloyd's grandfather!",
        collectionId: "pilots",
      },
    ],
  },
  {
    title: "3. The Two Brothers",
    nodes: [
      {
        id: "wu",
        tier: 3,
        emoji: "🍵",
        label: "Master Wu",
        tag: "Teacher of the Ninja",
        accent: "#d97706",
        simpleSummary:
          "The wise brother who chose Creation and trained the original Ninja team at the Monastery of Spinjitzu.",
        whyItMatters:
          "He recruited Kai, Jay, Zane, Cole, Nya, and Lloyd to protect Ninjago from evil!",
        characterId: "wu",
        collectionId: "pilots",
      },
      {
        id: "garmadon",
        tier: 3,
        emoji: "😈",
        label: "Lord Garmadon",
        tag: "Bitten by Evil",
        accent: "#991b1b",
        simpleSummary:
          "Wu's older brother who got bitten by the Great Devourer snake as a kid, turning him into a four-armed villain (and sometimes a good dad!).",
        whyItMatters:
          "He is Lloyd's dad — their father-vs-son battle is the heart of classic Ninjago!",
        characterId: "garmadon",
        collectionId: "s01",
      },
    ],
  },
  {
    title: "4. The Original Ninja Team",
    nodes: [
      {
        id: "lloyd",
        tier: 4,
        emoji: "🟢",
        label: "Lloyd (Green Ninja)",
        tag: "Team Leader",
        accent: "#16a34a",
        simpleSummary:
          "Started as a mischievous little kid trying to be bad like his dad — then grew up to become the legendary Green Ninja and now Master Lloyd!",
        whyItMatters:
          "He carries Energy power and leads both the classic team and the new Dragons Rising students!",
        characterId: "lloyd",
        collectionId: "s02",
      },
      {
        id: "core-four",
        tier: 4,
        emoji: "🔥",
        label: "Kai, Jay, Zane, Cole & Nya",
        tag: "Elemental Heroes",
        accent: "#dc2626",
        simpleSummary:
          "Fire, Lightning, Ice (a Nindroid robot!), Earth, and Water — five best friends who save Ninjago together across 15 classic seasons!",
        whyItMatters:
          "Every season unlocks new suits, vehicles, powers, and teamwork lessons!",
        characterId: "kai",
        collectionId: "s01",
      },
    ],
  },
  {
    title: "5. The Big Bang of Ninjago",
    nodes: [
      {
        id: "the-merge",
        tier: 5,
        emoji: "💥",
        label: "THE MERGE",
        tag: "16 Worlds Become 1!",
        accent: "#0284c7",
        simpleSummary:
          "All 16 separate magical Realms suddenly smashed together into ONE giant super-world! People from different worlds became neighbors overnight.",
        whyItMatters:
          "It scattered the original Ninja, created wild MergeQuakes, and kicked off Dragons Rising!",
        collectionId: "dr_s01",
      },
    ],
  },
  {
    title: "6. The New Heroes (Dragons Rising)",
    nodes: [
      {
        id: "arin",
        tier: 6,
        emoji: "🌀",
        label: "Arin",
        tag: "Self-Taught Spinjitzu",
        accent: "#ea580c",
        simpleSummary:
          "A regular kid with NO elemental power who taught himself Spinjitzu from scratch and can even spin objects!",
        whyItMatters:
          "He proves you don't need magic powers to be a real Ninja — and he's searching for his missing parents!",
        characterId: "arin",
        collectionId: "dr_s01",
      },
      {
        id: "sora",
        tier: 6,
        emoji: "⚙️",
        label: "Sora",
        tag: "Master of Tech",
        accent: "#ec4899",
        simpleSummary:
          "A brilliant inventor from Imperium who can snap her fingers and rebuild broken machines into awesome mechs!",
        whyItMatters:
          "Her Tech power and inventions save the team over and over again!",
        characterId: "sora",
        collectionId: "dr_s01",
      },
      {
        id: "wyldfyre",
        tier: 6,
        emoji: "☄️",
        label: "Wyldfyre & Riyu",
        tag: "Heat + Baby Dragon",
        accent: "#e11d48",
        simpleSummary:
          "Wyldfyre was raised by a dragon and blasts super-hot Heat; Riyu is a cute baby dragon who supercharges Ninja powers with a spark!",
        whyItMatters:
          "Together with Lloyd, Kai, Arin, and Sora, they fight the Forbidden Five and protect the Source Dragons!",
        characterId: "wyldfyre",
        collectionId: "dr_s02",
      },
    ],
  },
];

interface BigIdeaCard {
  emoji: string;
  image: string;
  title: string;
  badge: string;
  accent: string;
  kidAnswer: string;
  example: string;
  collectionId: string;
}

const BIG_IDEAS: BigIdeaCard[] = [
  {
    emoji: "🌪️",
    image: "/assets/codex/spinjitzu.jpg",
    title: "What is Spinjitzu?",
    badge: "Ninja Martial Art",
    accent: "#eab308",
    kidAnswer:
      "Spinning super fast into a glowing tornado! Anyone who trains hard can learn it — even without elemental powers.",
    example: "Fun fact: Arin taught himself Spinjitzu AND invented Object Spinjitzu!",
    collectionId: "pilots",
  },
  {
    emoji: "💥",
    image: "/assets/codex/the-merge.jpg",
    title: "What Was The Merge?",
    badge: "16 Worlds → 1!",
    accent: "#0284c7",
    kidAnswer:
      "A giant cosmic smash that glued all 16 Realms into ONE mega-world! Now dragons, robots, and Ninja share the same sky.",
    example: "Wild MergeQuakes pop up and brand-new Elemental Masters awaken!",
    collectionId: "dr_s01",
  },
  {
    emoji: "🐉",
    image: "/assets/codex/source-dragons.jpg",
    title: "Who Are the Source Dragons?",
    badge: "Power Batteries",
    accent: "#2563eb",
    kidAnswer:
      "Seven giant cosmic dragons who power EVERY Elemental Power (Fire, Ice, Lightning, Earth, Water, Tech, Heat)!",
    example: "Baby Riyu is connected to them and can supercharge Ninja powers!",
    collectionId: "dr_s02",
  },
  {
    emoji: "🗡️",
    image: "/assets/codex/golden-weapons.jpg",
    title: "The 4 Golden Weapons",
    badge: "Origin Gear",
    accent: "#ca8a04",
    kidAnswer:
      "Sword of Fire, Nunchucks of Lightning, Shurikens of Ice, and Scythe of Quakes — forged to create Ninjago itself!",
    example: "So powerful that only someone with 4 arms (like Garmadon) can hold all four!",
    collectionId: "pilots",
  },
  {
    emoji: "⚡",
    image: "/assets/codex/rising-dragon.jpg",
    title: "Rising Dragon vs. Shatterspin",
    badge: "Ultimate Moves",
    accent: "#dc2626",
    kidAnswer:
      "Shatterspin is a forbidden dark tornado that smashes normal Spinjitzu. Rising Dragon is the heroic dragon move that beats it!",
    example: "Kai, Lloyd, Nya, and Wyldfyre train with ancient dragons to master it!",
    collectionId: "dr_s02",
  },
  {
    emoji: "🤖",
    image: "/assets/codex/mechs-and-bounty.jpg",
    title: "Mechs, Dragons & Bounty",
    badge: "Ninja Rides",
    accent: "#7c3aed",
    kidAnswer:
      "Ninja travel in style — Elemental Dragons, mix-and-match LEGO Mechs, and their flying pirate ship Destiny's Bounty!",
    example: "Sora and PIXAL build and upgrade most of the team's coolest rides!",
    collectionId: "elemental_mechs",
  },
];

export function renderCodexView(
  container: HTMLElement,
  codex: UniverseCodex,
  eras: EraSummary[],
  collections: Collection[],
  onSelectCollection: (collectionId: string) => void,
  onSelectCharacter?: (characterId: string) => void,
): void {
  container.replaceChildren();

  type CodexTabId = "tree" | "ideas" | "powers" | "places" | "gear" | "timeline";
  let tab: CodexTabId = "tree";
  let selectedTreeNode: LoreTreeNode = LORE_TREE_TIERS[0].nodes[0];
  let search = "";

  const topBar = document.createElement("div");
  topBar.className = "filter-box";

  const tabRow = document.createElement("div");
  tabRow.className = "world-tab-bar";

  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.className = "input";
  searchInput.placeholder = "Search powers, places, gear, teams, or seasons...";
  searchInput.addEventListener("input", () => {
    search = searchInput.value.trim().toLowerCase();
    renderContent();
  });

  topBar.append(tabRow, searchInput);

  const contentHost = document.createElement("div");
  contentHost.style.display = "flex";
  contentHost.style.flexDirection = "column";
  contentHost.style.gap = "16px";

  const tabButtons: { id: CodexTabId; cls: string; btn: HTMLButtonElement }[] = [];
  const defs: [CodexTabId, string, string][] = [
    ["tree", "🌳 How Ninjago Works", "btn-green"],
    ["ideas", "💡 Big Ideas", "btn-gold"],
    ["powers", `⚡ Powers (${codex.powers.length})`, "btn-blue"],
    ["places", `🗺️ Places (${codex.realms.length})`, "btn-purple"],
    ["gear", `🗡️ Gear & Teams`, "btn-red"],
    ["timeline", `🌳 Timeline Tree`, "btn-gold"],
  ];
  for (const [id, label, cls] of defs) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", () => {
      tab = id;
      syncTabs();
      renderContent();
    });
    tabRow.appendChild(b);
    tabButtons.push({ id, cls, btn: b });
  }

  function syncTabs(): void {
    for (const item of tabButtons) {
      const active = tab === item.id;
      item.btn.className = `game-btn ${active ? item.cls : "btn-white"}`;
      item.btn.setAttribute("aria-pressed", String(active));
    }
    searchInput.hidden = tab === "tree" || tab === "ideas" || tab === "timeline";
  }

  function renderContent(): void {
    contentHost.replaceChildren();

    // 1. INTERACTIVE VISUAL "HOW NINJAGO WORKS" TREE
    if (tab === "tree") {
      const layout = document.createElement("div");
      layout.className = "quest-map-layout";

      const treePanel = document.createElement("div");
      treePanel.className = "lore-tree-shell";

      const intro = document.createElement("div");
      intro.className = "island-board-header";
      const h = document.createElement("h2");
      h.className = "section-heading";
      h.textContent = "The Ninjago Story Tree — Tap Any Box!";
      const sub = document.createElement("span");
      sub.className = "section-meta";
      sub.textContent = "Follow from top to bottom to see how the whole universe connects";
      intro.append(h, sub);
      treePanel.appendChild(intro);

      const inspector = document.createElement("aside");
      inspector.className = "inspector-card";
      const nodeButtons = new Map<string, { btn: HTMLButtonElement; accent: string }>();

      function renderTreeInspector(): void {
        inspector.replaceChildren();
        const n = selectedTreeNode;
        const iHdr = document.createElement("div");
        iHdr.className = "inspector-header";
        iHdr.textContent = `${n.emoji} ${n.label.toUpperCase()}`;

        const iBody = document.createElement("div");
        iBody.className = "inspector-body";

        const tagPill = document.createElement("span");
        tagPill.className = "brick-pill pill-gold";
        tagPill.textContent = n.tag;

        const simpleHead = document.createElement("strong");
        simpleHead.textContent = "The Simple Version:";
        const simpleText = document.createElement("p");
        simpleText.style.margin = "0";
        simpleText.style.fontSize = "15px";
        simpleText.textContent = n.simpleSummary;

        const whyHead = document.createElement("strong");
        whyHead.textContent = "Why It's Cool:";
        const whyText = document.createElement("p");
        whyText.style.margin = "0";
        whyText.className = "section-meta";
        whyText.textContent = n.whyItMatters;

        iBody.append(tagPill, simpleHead, simpleText, whyHead, whyText);

        if (n.characterId && onSelectCharacter) {
          const charBtn = document.createElement("button");
          charBtn.type = "button";
          charBtn.className = "game-btn btn-green";
          charBtn.textContent = "Open Character Card";
          charBtn.addEventListener("click", () => onSelectCharacter(n.characterId!));
          iBody.appendChild(charBtn);
        }

        if (n.collectionId) {
          const colBtn = document.createElement("button");
          colBtn.type = "button";
          colBtn.className = "game-btn btn-gold";
          colBtn.textContent = "Watch This Story!";
          colBtn.addEventListener("click", () => onSelectCollection(n.collectionId!));
          iBody.appendChild(colBtn);
        }

        inspector.append(iHdr, iBody);
      }

      LORE_TREE_TIERS.forEach((tier, idx) => {
        const tierBox = document.createElement("div");
        tierBox.className = "lore-tree-tier";

        const tierLabel = document.createElement("div");
        tierLabel.className = "lore-tree-tier-label";
        tierLabel.textContent = tier.title;

        const row = document.createElement("div");
        row.className = "lore-tree-row";

        for (const node of tier.nodes) {
          const btn = document.createElement("button");
          btn.type = "button";
          const isSel = selectedTreeNode.id === node.id;
          btn.className = `lore-tree-node ${isSel ? "is-selected" : ""}`;
          btn.setAttribute("aria-pressed", String(isSel));
          btn.style.borderColor = isSel ? "var(--brick-red)" : node.accent;
          btn.addEventListener("click", () => {
            selectedTreeNode = node;
            for (const [id, entry] of nodeButtons) {
              const active = id === node.id;
              entry.btn.classList.toggle("is-selected", active);
              entry.btn.setAttribute("aria-pressed", String(active));
              entry.btn.style.borderColor = active ? "var(--brick-red)" : entry.accent;
            }
            renderTreeInspector();
          });
          nodeButtons.set(node.id, { btn, accent: node.accent });

          if (node.characterId) {
            const portrait = document.createElement("img");
            portrait.className = "lore-tree-avatar";
            portrait.src = getCharacterPortrait(node.characterId, "Ninja", "Energy");
            portrait.alt = "";
            btn.appendChild(portrait);
          } else {
            const em = document.createElement("span");
            em.className = "lore-tree-emoji";
            em.setAttribute("aria-hidden", "true");
            em.textContent = node.emoji;
            btn.appendChild(em);
          }

          const textWrap = document.createElement("div");
          textWrap.className = "lore-tree-node-text";
          const title = document.createElement("strong");
          title.textContent = node.label;
          const tag = document.createElement("span");
          tag.className = "blister-va";
          tag.textContent = node.tag;
          textWrap.append(title, tag);

          btn.appendChild(textWrap);
          row.appendChild(btn);
        }

        tierBox.append(tierLabel, row);
        treePanel.appendChild(tierBox);

        if (idx < LORE_TREE_TIERS.length - 1) {
          const arrow = document.createElement("div");
          arrow.className = "lore-tree-connector";
          arrow.setAttribute("aria-hidden", "true");
          arrow.textContent = "▼";
          treePanel.appendChild(arrow);
        }
      });

      renderTreeInspector();
      layout.append(treePanel, inspector);
      contentHost.appendChild(layout);
      return;
    }

    // 2. "BIG IDEAS" — PICTURE-BOOK ILLUSTRATED KID CARDS
    if (tab === "ideas") {
      const grid = document.createElement("div");
      grid.className = "episode-grid";
      for (const idea of BIG_IDEAS) {
        const card = document.createElement("article");
        card.className = "big-idea-card";
        card.style.borderTop = `8px solid ${idea.accent}`;

        const art = document.createElement("img");
        art.className = "big-idea-art";
        art.src = idea.image;
        art.alt = idea.title;
        art.loading = "lazy";

        const top = document.createElement("div");
        top.className = "section-header";
        const h = document.createElement("h3");
        h.className = "quest-card-title";
        h.textContent = `${idea.emoji} ${idea.title}`;
        const badge = document.createElement("span");
        badge.className = "brick-pill pill-gold";
        badge.textContent = idea.badge;
        top.append(h, badge);

        const ans = document.createElement("p");
        ans.style.margin = "0";
        ans.style.fontSize = "14px";
        ans.textContent = idea.kidAnswer;

        const ex = document.createElement("div");
        ex.className = "big-idea-example";
        ex.textContent = idea.example;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "game-btn btn-gold";
        btn.textContent = "▶ See It in Episodes";
        btn.addEventListener("click", () => onSelectCollection(idea.collectionId));

        card.append(art, top, ans, ex, btn);
        grid.appendChild(card);
      }
      contentHost.appendChild(grid);
      return;
    }

    // 3. ELEMENTAL POWERS (Simple & Colorful)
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
        const h = document.createElement("h3");
        h.className = "quest-card-title";
        h.textContent = p.name;

        const master = document.createElement("div");
        master.className = "section-meta";
        master.textContent = `Used by: ${p.master}`;

        const desc = document.createElement("p");
        desc.style.margin = "0";
        desc.textContent = p.description;

        card.append(h, master, desc);
        grid.appendChild(card);
      }
      contentHost.appendChild(grid);
      return;
    }

    // 4. PLACES (THE 16 REALMS — Simple & Visual)
    if (tab === "places") {
      const grid = document.createElement("div");
      grid.className = "episode-grid";
      const items = codex.realms.filter(
        (r) =>
          !search ||
          r.name.toLowerCase().includes(search) ||
          r.summary.toLowerCase().includes(search) ||
          r.inhabitants.toLowerCase().includes(search),
      );
      for (const r of items) {
        const card = document.createElement("article");
        card.className = "game-panel";
        card.style.borderTop = `6px solid ${r.accent}`;

        const top = document.createElement("div");
        top.className = "section-header";
        const h = document.createElement("h3");
        h.className = "quest-card-title";
        h.textContent = r.name;
        const st = document.createElement("span");
        st.className = r.status === "Destroyed" ? "brick-pill pill-red" : "brick-pill pill-green";
        st.textContent = r.status;
        top.append(h, st);

        const who = document.createElement("div");
        who.className = "section-meta";
        who.textContent = `Who lives here: ${r.inhabitants}`;

        const sum = document.createElement("p");
        sum.style.margin = "0";
        sum.textContent = r.summary;

        card.append(top, who, sum);
        if (r.featured_collections.length > 0) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "game-btn btn-gold";
          btn.textContent = "Watch Episodes Here";
          btn.addEventListener("click", () => onSelectCollection(r.featured_collections[0]));
          card.appendChild(btn);
        }
        grid.appendChild(card);
      }
      contentHost.appendChild(grid);
      return;
    }

    // 5. GEAR & TEAMS (Artifacts + Factions cleanly grouped)
    if (tab === "gear") {
      const h1 = document.createElement("h2");
      h1.className = "section-heading";
      h1.textContent = "Legendary Weapons & Artifacts";
      const aGrid = document.createElement("div");
      aGrid.className = "episode-grid";
      const artifacts = codex.artifacts.filter(
        (a) =>
          !search ||
          a.name.toLowerCase().includes(search) ||
          a.power.toLowerCase().includes(search) ||
          a.holder.toLowerCase().includes(search),
      );
      for (const a of artifacts) {
        const card = document.createElement("article");
        card.className = "game-panel";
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
        btn.textContent = "See Debut Season";
        btn.addEventListener("click", () => onSelectCollection(a.debut_collection));
        card.append(h, holder, desc, btn);
        aGrid.appendChild(card);
      }

      const h2 = document.createElement("h2");
      h2.className = "section-heading";
      h2.textContent = "Hero & Villain Teams";
      const fGrid = document.createElement("div");
      fGrid.className = "episode-grid";
      const factions = codex.factions.filter(
        (f) =>
          !search ||
          f.name.toLowerCase().includes(search) ||
          f.leader.toLowerCase().includes(search) ||
          f.summary.toLowerCase().includes(search),
      );
      for (const f of factions) {
        const card = document.createElement("article");
        card.className = "game-panel";
        const top = document.createElement("div");
        top.className = "section-header";
        const h = document.createElement("h3");
        h.className = "quest-card-title";
        h.textContent = f.name;
        const badge = document.createElement("span");
        badge.className = f.alignment.includes("Heroes") ? "brick-pill pill-green" : "brick-pill pill-red";
        badge.textContent = f.alignment.includes("Heroes") ? "Heroes" : "Villains";
        top.append(h, badge);
        const leader = document.createElement("div");
        leader.className = "section-meta";
        leader.textContent = `Leader: ${f.leader}`;
        const sum = document.createElement("p");
        sum.style.margin = "0";
        sum.textContent = f.summary;
        card.append(top, leader, sum);
        fGrid.appendChild(card);
      }

      contentHost.append(h1, aGrid, h2, fGrid);
      return;
    }

    // 6. INTERACTIVE OFFICIAL TIMELINE TREE (Main Story Trunk + Optional Side-Quest Branches)
    renderTimelineTreeView(contentHost, eras, collections, onSelectCollection);
  }

  syncTabs();
  renderContent();
  container.append(topBar, contentHost);
}
