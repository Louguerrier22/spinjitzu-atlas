import type { MindMapEdge, MindMapNode, MindMapPayload } from "./types";

export type MindMapMode = "timeline" | "characters";

interface PositionedNode {
  node: MindMapNode;
  x: number;
  y: number;
  r: number;
}

export function computeMindMapLayout(
  payload: MindMapPayload,
  mode: MindMapMode,
): { nodes: PositionedNode[]; edges: MindMapEdge[] } {
  const positioned: PositionedNode[] = [];

  if (mode === "timeline") {
    const root = payload.nodes.find((n) => n.kind === "root");
    const eras = payload.nodes.filter((n) => n.kind === "era");
    const cols = payload.nodes.filter((n) => n.kind === "collection");

    if (root) {
      positioned.push({ node: root, x: 560, y: 80, r: 34 });
    }

    const eraSpacing = 270;
    const startX = 155;
    eras.forEach((era, idx) => {
      const ex = startX + idx * eraSpacing;
      const ey = 210;
      positioned.push({ node: era, x: ex, y: ey, r: 26 });

      const eraCols = cols.filter((c) => c.group === era.ref_id);
      eraCols.forEach((col, cIdx) => {
        const colOffset = (cIdx % 2 === 0 ? -52 : 52);
        const cx = ex + colOffset;
        const cy = 320 + cIdx * 76;
        positioned.push({ node: col, x: cx, y: cy, r: 18 });
      });
    });

    const nodeIds = new Set(positioned.map((p) => p.node.id));
    const edges = payload.edges.filter((e) => nodeIds.has(e.from) && nodeIds.has(e.to));
    return { nodes: positioned, edges };
  }

  // Characters & Relationships radial web grouped by faction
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
      r: 22,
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

export function renderMindMapView(
  container: HTMLElement,
  payload: MindMapPayload,
  onSelectCollection: (collectionId: string) => void,
  onSelectCharacter: (characterId: string) => void,
): void {
  container.replaceChildren();

  let mode: MindMapMode = "timeline";
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let filterText = "";
  let selected: MindMapNode | null = null;

  const toolbar = document.createElement("div");
  toolbar.className = "mindmap-toolbar";

  const modeGroup = document.createElement("div");
  modeGroup.className = "order-toggle";
  const btnTimeline = document.createElement("button");
  btnTimeline.type = "button";
  btnTimeline.className = "seg-btn is-active";
  btnTimeline.textContent = "Timeline & Arcs Map";
  const btnChars = document.createElement("button");
  btnChars.type = "button";
  btnChars.className = "seg-btn";
  btnChars.textContent = "Character Web";
  modeGroup.append(btnTimeline, btnChars);

  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.className = "input mindmap-search";
  searchInput.placeholder = "Highlight node (e.g. Lloyd, Seabound, Oni)...";

  const zoomGroup = document.createElement("div");
  zoomGroup.className = "detail-row";
  const btnZoomIn = document.createElement("button");
  btnZoomIn.type = "button";
  btnZoomIn.className = "btn";
  btnZoomIn.textContent = "+";
  btnZoomIn.title = "Zoom in";
  const btnZoomOut = document.createElement("button");
  btnZoomOut.type = "button";
  btnZoomOut.className = "btn";
  btnZoomOut.textContent = "-";
  btnZoomOut.title = "Zoom out";
  const btnReset = document.createElement("button");
  btnReset.type = "button";
  btnReset.className = "btn";
  btnReset.textContent = "Reset";
  zoomGroup.append(btnZoomOut, btnZoomIn, btnReset);

  toolbar.append(modeGroup, searchInput, zoomGroup);

  const stageWrap = document.createElement("div");
  stageWrap.className = "mindmap-stage";

  const inspector = document.createElement("div");
  inspector.className = "surface-card mindmap-inspector";

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "mindmap-svg");
  svg.setAttribute("viewBox", "0 0 1120 780");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Interactive Ninjago Universe Mind Map");

  const viewport = document.createElementNS(svgNS, "g");
  svg.appendChild(viewport);
  stageWrap.appendChild(svg);

  function applyTransform(): void {
    viewport.setAttribute("transform", `translate(${panX}, ${panY}) scale(${zoom})`);
  }

  function renderInspector(): void {
    inspector.replaceChildren();
    if (!selected) {
      const hint = document.createElement("p");
      hint.className = "ep-card-meta";
      hint.textContent = "Drag to pan, scroll or use +/- to zoom, and click any node to inspect or jump directly to its episodes or character profile.";
      inspector.appendChild(hint);
      return;
    }

    const head = document.createElement("div");
    head.className = "ep-card-head";
    const kindPill = document.createElement("span");
    kindPill.className = "pill pill-accent";
    kindPill.textContent = selected.kind.toUpperCase();
    const title = document.createElement("strong");
    title.textContent = selected.label;
    const sub = document.createElement("span");
    sub.className = "ep-card-meta";
    sub.textContent = selected.subtitle;
    head.append(kindPill, title, sub);
    inspector.appendChild(head);

    if (selected.kind === "collection") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-primary";
      btn.textContent = "Open Collection Episodes";
      btn.addEventListener("click", () => onSelectCollection(selected!.ref_id));
      inspector.appendChild(btn);
    } else if (selected.kind === "character") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-primary";
      btn.textContent = "Open Character, Voice Actor & Minifigures";
      btn.addEventListener("click", () => onSelectCharacter(selected!.ref_id));
      inspector.appendChild(btn);
    }
  }

  function draw(): void {
    viewport.replaceChildren();
    const { nodes, edges } = computeMindMapLayout(payload, mode);
    const byId = new Map(nodes.map((p) => [p.node.id, p]));
    const needle = filterText.trim().toLowerCase();

    // Draw edges first
    for (const edge of edges) {
      const a = byId.get(edge.from);
      const b = byId.get(edge.to);
      if (!a || !b) continue;

      const line = document.createElementNS(svgNS, "line");
      line.setAttribute("x1", String(a.x));
      line.setAttribute("y1", String(a.y));
      line.setAttribute("x2", String(b.x));
      line.setAttribute("y2", String(b.y));
      line.setAttribute(
        "stroke",
        edge.kind === "story_bridge"
          ? "#F5A623"
          : edge.kind === "character_relation"
            ? "#38BDF8"
            : "#334155",
      );
      line.setAttribute("stroke-width", edge.kind === "story_bridge" ? "2" : "1.4");
      line.setAttribute("stroke-opacity", edge.kind === "hierarchy" ? "0.55" : "0.75");
      if (edge.kind === "story_bridge") {
        line.setAttribute("stroke-dasharray", "5 3");
      }
      viewport.appendChild(line);

      if (edge.kind === "character_relation") {
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2;
        const lbl = document.createElementNS(svgNS, "text");
        lbl.setAttribute("x", String(midX));
        lbl.setAttribute("y", String(midY - 4));
        lbl.setAttribute("text-anchor", "middle");
        lbl.setAttribute("fill", "#94A3B8");
        lbl.setAttribute("font-size", "10");
        lbl.textContent = edge.label;
        viewport.appendChild(lbl);
      }
    }

    // Dynamic viewBox height so every node fits without clipping
    const maxY = nodes.reduce((acc, p) => Math.max(acc, p.y + p.r + 40), 780);
    svg.setAttribute("viewBox", `0 0 1120 ${maxY}`);

    // Draw nodes
    for (const p of nodes) {
      const matches =
        needle.length === 0 ||
        p.node.label.toLowerCase().includes(needle) ||
        p.node.subtitle.toLowerCase().includes(needle);

      const g = document.createElementNS(svgNS, "g");
      g.setAttribute("class", "mindmap-node");
      g.setAttribute("transform", `translate(${p.x}, ${p.y})`);
      g.setAttribute("opacity", matches ? "1" : "0.22");
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", `${p.node.label} (${p.node.subtitle})`);
      g.style.cursor = "pointer";

      const selectNode = () => {
        selected = p.node;
        renderInspector();
        draw();
      };

      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("r", String(p.r));
      circle.setAttribute("fill", "#131722");
      circle.setAttribute("stroke", p.node.accent || "#F5A623");
      circle.setAttribute("stroke-width", selected?.id === p.node.id ? "3.5" : "2");

      const text = document.createElementNS(svgNS, "text");
      text.setAttribute("y", String(p.r + 14));
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("fill", "#F1F5F9");
      text.setAttribute("font-size", p.node.kind === "root" ? "13" : "11");
      text.setAttribute("font-weight", p.node.kind === "collection" ? "500" : "700");
      text.textContent = p.node.label.length > 26 ? `${p.node.label.slice(0, 24)}…` : p.node.label;

      const badge = document.createElementNS(svgNS, "text");
      badge.setAttribute("y", "4");
      badge.setAttribute("text-anchor", "middle");
      badge.setAttribute("fill", p.node.accent || "#F5A623");
      badge.setAttribute("font-size", "10");
      badge.setAttribute("font-weight", "700");
      badge.textContent = p.node.label.slice(0, 3).toUpperCase();

      g.append(circle, badge, text);
      g.addEventListener("click", selectNode);
      g.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          selectNode();
        }
      });
      viewport.appendChild(g);
    }

    applyTransform();
  }

  // Pan & zoom pointer interactions
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  svg.addEventListener("pointerdown", (e) => {
    if ((e.target as Element).closest(".mindmap-node")) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    panX += e.clientX - lastX;
    panY += e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    applyTransform();
  });
  svg.addEventListener("pointerup", () => {
    dragging = false;
  });
  svg.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      zoom = Math.min(2.4, Math.max(0.45, zoom * factor));
      applyTransform();
    },
    { passive: false },
  );

  btnZoomIn.addEventListener("click", () => {
    zoom = Math.min(2.4, zoom * 1.2);
    applyTransform();
  });
  btnZoomOut.addEventListener("click", () => {
    zoom = Math.max(0.45, zoom * 0.82);
    applyTransform();
  });
  btnReset.addEventListener("click", () => {
    zoom = 1;
    panX = 0;
    panY = 0;
    applyTransform();
  });

  btnTimeline.addEventListener("click", () => {
    mode = "timeline";
    btnTimeline.classList.add("is-active");
    btnChars.classList.remove("is-active");
    zoom = 1;
    panX = 0;
    panY = 0;
    selected = null;
    renderInspector();
    draw();
  });
  btnChars.addEventListener("click", () => {
    mode = "characters";
    btnChars.classList.add("is-active");
    btnTimeline.classList.remove("is-active");
    zoom = 1;
    panX = 0;
    panY = 0;
    selected = null;
    renderInspector();
    draw();
  });

  searchInput.addEventListener("input", () => {
    filterText = searchInput.value;
    draw();
  });

  renderInspector();
  draw();
  container.append(toolbar, stageWrap, inspector);
}
