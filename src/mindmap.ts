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
      positioned.push({ node: root, x: 560, y: 74, r: 32 });
    }

    const eraSpacing = 270;
    const startX = 155;
    eras.forEach((era, idx) => {
      const ex = startX + idx * eraSpacing;
      const ey = 196;
      positioned.push({ node: era, x: ex, y: ey, r: 24 });

      const eraCols = cols.filter((c) => c.group === era.ref_id);
      eraCols.forEach((col, cIdx) => {
        const colOffset = cIdx % 2 === 0 ? -54 : 54;
        const cx = ex + colOffset;
        const cy = 304 + cIdx * 72;
        positioned.push({ node: col, x: cx, y: cy, r: 17 });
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
      r: 22,
    });
  });

  outer.forEach((ch, idx) => {
    const angle = (idx / Math.max(1, outer.length)) * Math.PI * 2 - Math.PI / 2;
    positioned.push({
      node: ch,
      x: Math.round(centerX + Math.cos(angle) * 340),
      y: Math.round(centerY + Math.sin(angle) * 290),
      r: 19,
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

  const controls = document.createElement("div");
  controls.className = "mindmap-controls";

  const modeGroup = document.createElement("div");
  modeGroup.className = "order-switch";
  const btnTimeline = document.createElement("button");
  btnTimeline.type = "button";
  btnTimeline.className = "order-btn is-active";
  btnTimeline.textContent = "Timeline & Arcs";
  const btnChars = document.createElement("button");
  btnChars.type = "button";
  btnChars.className = "order-btn";
  btnChars.textContent = "Character Web";
  modeGroup.append(btnTimeline, btnChars);

  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.className = "input mindmap-search";
  searchInput.placeholder = "Highlight node";
  searchInput.setAttribute("aria-label", "Highlight mind map node");

  const zoomGroup = document.createElement("div");
  zoomGroup.className = "inline-actions";
  const btnZoomOut = document.createElement("button");
  btnZoomOut.type = "button";
  btnZoomOut.className = "btn-subtle";
  btnZoomOut.textContent = "Zoom out";
  const btnZoomIn = document.createElement("button");
  btnZoomIn.type = "button";
  btnZoomIn.className = "btn-subtle";
  btnZoomIn.textContent = "Zoom in";
  const btnReset = document.createElement("button");
  btnReset.type = "button";
  btnReset.className = "btn-subtle";
  btnReset.textContent = "Reset";
  zoomGroup.append(btnZoomOut, btnZoomIn, btnReset);

  controls.append(modeGroup, searchInput, zoomGroup);

  const workspace = document.createElement("div");
  workspace.className = "mindmap-workspace";

  const stageWrap = document.createElement("div");
  stageWrap.className = "mindmap-canvas-wrap";

  const inspector = document.createElement("aside");
  inspector.className = "panel-surface";
  inspector.setAttribute("aria-label", "Selected node inspector");

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "mindmap-svg");
  svg.setAttribute("viewBox", "0 0 1120 780");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Interactive Ninjago Universe Mind Map");

  const viewport = document.createElementNS(svgNS, "g");
  svg.appendChild(viewport);
  stageWrap.appendChild(svg);
  workspace.append(stageWrap, inspector);

  function applyTransform(): void {
    viewport.setAttribute("transform", `translate(${panX}, ${panY}) scale(${zoom})`);
  }

  function renderInspector(): void {
    inspector.replaceChildren();
    const heading = document.createElement("h2");
    heading.className = "section-heading";
    heading.textContent = selected ? selected.label : "Map Inspector";
    inspector.appendChild(heading);

    if (!selected) {
      const hint = document.createElement("p");
      hint.className = "section-meta";
      hint.textContent =
        "Drag to pan, scroll or use Zoom controls, and select any node with click or Enter to inspect its story arc or character dossier.";
      inspector.appendChild(hint);

      const legend = document.createElement("div");
      legend.className = "connection-row";
      const l1 = document.createElement("div");
      l1.className = "status-label";
      l1.textContent = "Dashed gold lines: story arc bridges";
      const l2 = document.createElement("div");
      l2.className = "status-label is-official";
      l2.textContent = "Blue lines: character relationships";
      legend.append(l1, l2);
      inspector.appendChild(legend);
      return;
    }

    const kind = document.createElement("div");
    kind.className = "code-tag";
    kind.textContent = selected.kind;

    const sub = document.createElement("p");
    sub.className = "section-meta";
    sub.textContent = selected.subtitle;
    inspector.append(kind, sub);

    if (selected.kind === "collection") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-gold";
      btn.textContent = "Open collection episodes";
      btn.addEventListener("click", () => onSelectCollection(selected!.ref_id));
      inspector.appendChild(btn);
    } else if (selected.kind === "character") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-gold";
      btn.textContent = "Open character & minifigures";
      btn.addEventListener("click", () => onSelectCharacter(selected!.ref_id));
      inspector.appendChild(btn);
    }
  }

  function draw(): void {
    viewport.replaceChildren();
    const { nodes, edges } = computeMindMapLayout(payload, mode);
    const byId = new Map(nodes.map((p) => [p.node.id, p]));
    const needle = filterText.trim().toLowerCase();

    const maxY = nodes.reduce((acc, p) => Math.max(acc, p.y + p.r + 44), 780);
    svg.setAttribute("viewBox", `0 0 1120 ${maxY}`);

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
          ? "#E5A93B"
          : edge.kind === "character_relation"
            ? "#4DA8DA"
            : "#3B342C",
      );
      line.setAttribute("stroke-width", edge.kind === "story_bridge" ? "1.9" : "1.3");
      line.setAttribute("stroke-opacity", edge.kind === "hierarchy" ? "0.6" : "0.75");
      if (edge.kind === "story_bridge") {
        line.setAttribute("stroke-dasharray", "5 4");
      }
      viewport.appendChild(line);

      if (edge.kind === "character_relation") {
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2;
        const lbl = document.createElementNS(svgNS, "text");
        lbl.setAttribute("x", String(midX));
        lbl.setAttribute("y", String(midY - 5));
        lbl.setAttribute("text-anchor", "middle");
        lbl.setAttribute("fill", "#A59A8B");
        lbl.setAttribute("font-size", "10");
        lbl.textContent = edge.label;
        viewport.appendChild(lbl);
      }
    }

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
      circle.setAttribute("fill", "var(--monastery-wood)");
      circle.setAttribute("stroke", p.node.accent || "var(--spinjitzu-gold)");
      circle.setAttribute("stroke-width", selected?.id === p.node.id ? "3" : "1.7");

      const text = document.createElementNS(svgNS, "text");
      text.setAttribute("y", String(p.r + 15));
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("fill", "var(--parchment-ink)");
      text.setAttribute("font-size", p.node.kind === "root" ? "13" : "11");
      text.setAttribute("font-weight", p.node.kind === "collection" ? "400" : "600");
      text.textContent = p.node.label.length > 26 ? `${p.node.label.slice(0, 24)}…` : p.node.label;

      const badge = document.createElementNS(svgNS, "text");
      badge.setAttribute("y", "4");
      badge.setAttribute("text-anchor", "middle");
      badge.setAttribute("fill", p.node.accent || "var(--spinjitzu-gold)");
      badge.setAttribute("font-size", "10");
      badge.setAttribute("font-weight", "600");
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
  container.append(controls, workspace);
}
