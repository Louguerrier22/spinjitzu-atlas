import { getCharacterPortrait, getEraBanner, HERO_MONASTERY_ART } from "./assets";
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
      positioned.push({ node: root, x: 560, y: 74, r: 34 });
    }

    const eraSpacing = 270;
    const startX = 155;
    eras.forEach((era, idx) => {
      const ex = startX + idx * eraSpacing;
      const ey = 198;
      positioned.push({ node: era, x: ex, y: ey, r: 26 });

      const eraCols = cols.filter((c) => c.group === era.ref_id);
      eraCols.forEach((col, cIdx) => {
        const colOffset = cIdx % 2 === 0 ? -56 : 56;
        const cx = ex + colOffset;
        const cy = 308 + cIdx * 74;
        positioned.push({ node: col, x: cx, y: cy, r: 19 });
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
  controls.className = "section-header";

  const modeGroup = document.createElement("div");
  modeGroup.className = "order-switch";
  const btnTimeline = document.createElement("button");
  btnTimeline.type = "button";
  btnTimeline.className = "order-btn is-active";
  btnTimeline.textContent = "Adventure Islands";
  const btnChars = document.createElement("button");
  btnChars.type = "button";
  btnChars.className = "order-btn";
  btnChars.textContent = "Hero & Villain Web";
  modeGroup.append(btnTimeline, btnChars);

  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.className = "input";
  searchInput.style.maxWidth = "280px";
  searchInput.placeholder = "Find island or ninja...";
  searchInput.setAttribute("aria-label", "Find mind map node");

  const zoomGroup = document.createElement("div");
  zoomGroup.className = "inline-actions";
  const btnZoomOut = document.createElement("button");
  btnZoomOut.type = "button";
  btnZoomOut.className = "game-btn btn-white";
  btnZoomOut.textContent = "-";
  btnZoomOut.setAttribute("aria-label", "Zoom out");
  const btnZoomIn = document.createElement("button");
  btnZoomIn.type = "button";
  btnZoomIn.className = "game-btn btn-white";
  btnZoomIn.textContent = "+";
  btnZoomIn.setAttribute("aria-label", "Zoom in");
  const btnReset = document.createElement("button");
  btnReset.type = "button";
  btnReset.className = "game-btn btn-blue";
  btnReset.textContent = "Reset Map";
  zoomGroup.append(btnZoomOut, btnZoomIn, btnReset);

  controls.append(modeGroup, searchInput, zoomGroup);

  const layout = document.createElement("div");
  layout.className = "quest-map-layout";

  const canvasWrap = document.createElement("div");
  canvasWrap.className = "quest-map-canvas";

  const inspector = document.createElement("aside");
  inspector.className = "inspector-card";
  inspector.setAttribute("aria-label", "Adventure Inspector");

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "mindmap-svg");
  svg.setAttribute("viewBox", "0 0 1120 780");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Interactive Ninjago Quest Map");

  const viewport = document.createElementNS(svgNS, "g");
  svg.appendChild(viewport);
  canvasWrap.appendChild(svg);
  layout.append(canvasWrap, inspector);

  function applyTransform(): void {
    viewport.setAttribute("transform", `translate(${panX}, ${panY}) scale(${zoom})`);
  }

  function renderInspector(): void {
    inspector.replaceChildren();
    const hdr = document.createElement("div");
    hdr.className = "inspector-header";
    hdr.textContent = selected ? selected.kind.toUpperCase() : "QUEST MAP INSPECTOR";

    const body = document.createElement("div");
    body.className = "inspector-body";

    const img = document.createElement("img");
    img.className = "inspector-art";
    img.alt = "";
    if (!selected || selected.kind === "root") {
      img.src = HERO_MONASTERY_ART;
    } else if (selected.kind === "era") {
      img.src = getEraBanner(selected.ref_id);
    } else if (selected.kind === "collection") {
      img.src = getEraBanner(selected.group);
    } else {
      img.src = getCharacterPortrait(selected.ref_id, selected.group, selected.subtitle);
    }
    body.appendChild(img);

    const title = document.createElement("h3");
    title.className = "section-heading";
    title.textContent = selected ? selected.label : "Explore Ninjago!";

    const desc = document.createElement("p");
    desc.className = "section-meta";
    desc.textContent = selected
      ? selected.subtitle
      : "Drag to fly across the map, scroll to zoom, and tap any island or ninja medallion to inspect its quests!";
    body.append(title, desc);

    if (selected?.kind === "collection") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "game-btn btn-green";
      btn.textContent = "Explore Episodes!";
      btn.addEventListener("click", () => onSelectCollection(selected!.ref_id));
      body.appendChild(btn);
    } else if (selected?.kind === "character") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "game-btn btn-gold";
      btn.textContent = "Open Minifigure Card!";
      btn.addEventListener("click", () => onSelectCharacter(selected!.ref_id));
      body.appendChild(btn);
    }

    inspector.append(hdr, body);
  }

  function draw(): void {
    viewport.replaceChildren();
    const { nodes, edges } = computeMindMapLayout(payload, mode);
    const byId = new Map(nodes.map((p) => [p.node.id, p]));
    const needle = filterText.trim().toLowerCase();

    const maxY = nodes.reduce((acc, p) => Math.max(acc, p.y + p.r + 48), 780);
    svg.setAttribute("viewBox", `0 0 1120 ${maxY}`);

    // Dotted golden adventure trails & relationship paths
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
          ? "#F59E0B"
          : edge.kind === "character_relation"
            ? "#1D4ED8"
            : "#FFFFFF",
      );
      line.setAttribute("stroke-width", edge.kind === "story_bridge" ? "3.2" : "2.4");
      line.setAttribute("stroke-opacity", "0.85");
      if (edge.kind === "story_bridge" || edge.kind === "hierarchy") {
        line.setAttribute("stroke-dasharray", "7 5");
      }
      viewport.appendChild(line);

      if (edge.kind === "character_relation") {
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2;
        const lbl = document.createElementNS(svgNS, "text");
        lbl.setAttribute("x", String(midX));
        lbl.setAttribute("y", String(midY - 5));
        lbl.setAttribute("text-anchor", "middle");
        lbl.setAttribute("fill", "#1E3A8A");
        lbl.setAttribute("font-size", "11");
        lbl.setAttribute("font-weight", "700");
        lbl.textContent = edge.label;
        viewport.appendChild(lbl);
      }
    }

    // Playful medallion nodes with crisp dark-ink game outlines
    for (const p of nodes) {
      const matches =
        needle.length === 0 ||
        p.node.label.toLowerCase().includes(needle) ||
        p.node.subtitle.toLowerCase().includes(needle);

      const g = document.createElementNS(svgNS, "g");
      g.setAttribute("class", "mindmap-node");
      g.setAttribute("transform", `translate(${p.x}, ${p.y})`);
      g.setAttribute("opacity", matches ? "1" : "0.25");
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", `${p.node.label} (${p.node.subtitle})`);
      g.style.cursor = "pointer";

      const selectNode = () => {
        selected = p.node;
        renderInspector();
        draw();
      };

      const shadow = document.createElementNS(svgNS, "circle");
      shadow.setAttribute("cy", "4");
      shadow.setAttribute("r", String(p.r));
      shadow.setAttribute("fill", "rgba(35, 24, 17, 0.28)");

      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("r", String(p.r));
      circle.setAttribute("fill", p.node.kind === "root" ? "#F59E0B" : "#FFF8EA");
      circle.setAttribute("stroke", selected?.id === p.node.id ? "#DC2626" : p.node.accent || "#231811");
      circle.setAttribute("stroke-width", selected?.id === p.node.id ? "4.5" : "3");

      const badge = document.createElementNS(svgNS, "text");
      badge.setAttribute("y", "4");
      badge.setAttribute("text-anchor", "middle");
      badge.setAttribute("fill", "#231811");
      badge.setAttribute("font-size", "11");
      badge.setAttribute("font-weight", "800");
      badge.textContent = p.node.label.slice(0, 3).toUpperCase();

      const pillBg = document.createElementNS(svgNS, "rect");
      const labelStr = p.node.label.length > 24 ? `${p.node.label.slice(0, 22)}…` : p.node.label;
      const pillW = Math.max(66, labelStr.length * 6.8 + 14);
      pillBg.setAttribute("x", String(-pillW / 2));
      pillBg.setAttribute("y", String(p.r + 5));
      pillBg.setAttribute("width", String(pillW));
      pillBg.setAttribute("height", "20");
      pillBg.setAttribute("rx", "8");
      pillBg.setAttribute("fill", "#FFFFFF");
      pillBg.setAttribute("stroke", "#3A2618");
      pillBg.setAttribute("stroke-width", "1.5");

      const text = document.createElementNS(svgNS, "text");
      text.setAttribute("y", String(p.r + 19));
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("fill", "#231811");
      text.setAttribute("font-size", "11");
      text.setAttribute("font-weight", "700");
      text.textContent = labelStr;

      g.append(shadow, circle, badge, pillBg, text);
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
  container.append(controls, layout);
}
