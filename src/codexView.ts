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
    title: "What is Spinjitzu?",
    badge: "Ninja Martial Art",
    accent: "#eab308",
    kidAnswer:
      "Spinning super fast into a glowing tornado that knocks bad guys away! Anyone who trains hard enough can learn it — you don't even need an elemental power.",
    example: "Fun fact: Arin taught himself Spinjitzu AND invented Object Spinjitzu!",
    collectionId: "pilots",
  },
  {
    emoji: "⚡",
    title: "How Do Elemental Powers Work?",
    badge: "Superpowers",
    accent: "#2563eb",
    kidAnswer:
      "Every Elemental Power (Fire, Ice, Lightning, Earth, Water, Tech, Heat...) comes from the 7 Source Dragons. Usually it passes from parent to kid, OR chooses a worthy new hero!",
    example: "Example: The old Master of Ice gave his Ice power directly to Zane!",
    collectionId: "s04",
  },
  {
    emoji: "🌍",
    title: "What Are the 16 Realms?",
    badge: "The Multiverse",
    accent: "#16a34a",
    kidAnswer:
      "Ninjago used to be just ONE of 16 separate magical worlds (like the Never-Realm of snow, Cloud Kingdom of writers, and Imperium of high-tech cities).",
    example: "To travel between them, you needed special portals, dragons, or Traveler's Tea!",
    collectionId: "s05",
  },
  {
    emoji: "💥",
    title: "What Was The Merge?",
    badge: "Game Changer",
    accent: "#0284c7",
    kidAnswer:
      "A giant cosmic smash that glued all 16 Realms into ONE mega-world! Now dragons, robots, Cloud writers, and Ninja all share the same sky.",
    example: "Aftermath: Wild 'MergeQuakes' pop up and new Elemental Masters suddenly awaken!",
    collectionId: "dr_s01",
  },
  {
    emoji: "🐉",
    title: "Rising Dragon vs. Shatterspin",
    badge: "Ultimate Moves",
    accent: "#dc2626",
    kidAnswer:
      "Shatterspin is a forbidden dark tornado used by villains that smashes right through normal Spinjitzu. Rising Dragon is the heroic dragon-style counter-move that beats it!",
    example: "Kai, Lloyd, Nya, and Wyldfyre train with ancient dragons to master Rising Dragon!",
    collectionId: "dr_s02",
  },
  {
    emoji: "✨",
    title: "What Is True Potential?",
    badge: "Power-Up!",
    accent: "#f59e0b",
    kidAnswer:
      "When a Ninja faces their biggest fear or personal hang-up and breaks through it, they glow like pure energy and unlock their full elemental power!",
    example: "Watch Season 1 to see Kai, Jay, Zane, and Cole each unlock theirs!",
    collectionId: "s01",
  },
  {
    emoji: "🗡️",
    title: "The 4 Golden Weapons",
    badge: "Origin Gear",
    accent: "#ca8a04",
    kidAnswer:
      "Sword of Fire, Nunchucks of Lightning, Shurikens of Ice, and Scythe of Quakes. They're so powerful that normal humans can't hold all four at once — only someone with 4 arms like Garmadon!",
    example: "They literally created the land of Ninjago before the Pilot episodes!",
    collectionId: "pilots",
  },
  {
    emoji: "🤖",
    title: "Mechs, Dragons & Vehicles",
    badge: "Ninja Rides",
    accent: "#7c3aed",
    kidAnswer:
      "Ninja don't just run — they ride Elemental Dragons, giant LEGO Mechs (including swap-and-mix Elemental Mechs!), and their flying pirate ship, Destiny's Bounty!",
    example: "Sora and PIXAL build and upgrade most of the team's coolest vehicles!",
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

  let tab: "tree" | "ideas" | "powers" | "places" | "gear" | "timeline" = "tree";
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

  function renderTabs(): void {
    tabRow.replaceChildren();
    const defs: [typeof tab, string, string][] = [
      ["tree", "🌳 How Ninjago Works", "btn-green"],
      ["ideas", "💡 Big Ideas", "btn-gold"],
      ["powers", `⚡ Powers (${codex.powers.length})`, "btn-blue"],
      ["places", `🗺️ Places (${codex.realms.length})`, "btn-purple"],
      ["gear", `🗡️ Gear & Teams`, "btn-red"],
      ["timeline", `📅 Timeline`, "btn-white"],
    ];
    for (const [id, label, cls] of defs) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `game-btn ${tab === id ? cls : "btn-white"}`;
      b.textContent = label;
      b.addEventListener("click", () => {
        tab = id;
        searchInput.hidden = id === "tree" || id === "ideas";
        renderTabs();
        renderContent();
      });
      tabRow.appendChild(b);
    }
    searchInput.hidden = tab === "tree" || tab === "ideas";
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
      const nodeButtons = new Map<string, HTMLButtonElement>();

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
            for (const [id, b] of nodeButtons) {
              const active = id === node.id;
              b.classList.toggle("is-selected", active);
              b.setAttribute("aria-pressed", String(active));
            }
            btn.style.borderColor = "var(--brick-red)";
            renderTreeInspector();
          });
          nodeButtons.set(node.id, btn);

          const em = document.createElement("span");
          em.className = "lore-tree-emoji";
          em.setAttribute("aria-hidden", "true");
          em.textContent = node.emoji;

          const textWrap = document.createElement("div");
          textWrap.className = "lore-tree-node-text";
          const title = document.createElement("strong");
          title.textContent = node.label;
          const tag = document.createElement("span");
          tag.className = "blister-va";
          tag.textContent = node.tag;
          textWrap.append(title, tag);

          btn.append(em, textWrap);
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

    // 2. "BIG IDEAS" — DUMBIFIED KID-FRIENDLY CONCEPT CARDS
    if (tab === "ideas") {
      const grid = document.createElement("div");
      grid.className = "episode-grid";
      for (const idea of BIG_IDEAS) {
        const card = document.createElement("article");
        card.className = "big-idea-card";
        card.style.borderTop = `8px solid ${idea.accent}`;

        const top = document.createElement("div");
        top.className = "section-header";
        const em = document.createElement("span");
        em.style.fontSize = "28px";
        em.textContent = idea.emoji;
        const badge = document.createElement("span");
        badge.className = "brick-pill pill-gold";
        badge.textContent = idea.badge;
        top.append(em, badge);

        const h = document.createElement("h3");
        h.className = "quest-card-title";
        h.textContent = idea.title;

        const ans = document.createElement("p");
        ans.style.margin = "0";
        ans.style.fontSize = "14px";
        ans.textContent = idea.kidAnswer;

        const ex = document.createElement("div");
        ex.className = "big-idea-example";
        ex.textContent = idea.example;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "game-btn btn-blue";
        btn.textContent = "See It in Episodes";
        btn.addEventListener("click", () => onSelectCollection(idea.collectionId));

        card.append(top, h, ans, ex, btn);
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

    // 6. MASTER TIMELINE grouped cleanly by Era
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

        const title = document.createElement("h3");
        title.className = "quest-card-title";
        title.textContent = `${step}. ${col.title} (${col.release_year})`;

        const syn = document.createElement("div");
        syn.className = "section-meta";
        syn.textContent = col.synopsis;
        info.append(title, syn);

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "game-btn btn-gold";
        btn.textContent = `${col.watched_episodes}/${col.total_episodes} Watch`;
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
