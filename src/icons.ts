const SVG_NS = "http://www.w3.org/2000/svg";

export type IconName =
  | "home"
  | "catalog"
  | "mindmap"
  | "characters"
  | "arcs"
  | "sync"
  | "settings"
  | "play"
  | "check"
  | "fullscreen"
  | "close"
  | "search"
  | "external";

const ICON_PATHS: Record<IconName, string[]> = {
  home: ["M3 10.5L12 3l9 7.5", "M5 9.5V20h14V9.5", "M9.5 20v-6h5v6"],
  catalog: ["M4 6h16", "M4 12h16", "M4 18h10"],
  mindmap: ["M12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0", "M5 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0", "M19 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0", "M12 19m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0", "M6.7 7.3L10 10.2", "M17.3 7.3L14 10.2", "M12 14.5V17"],
  characters: ["M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8z", "M4.5 20a7.5 7.5 0 0 1 15 0"],
  arcs: ["M4 17l5-5l4 4l7-8", "M16 8h4v4"],
  sync: ["M20 11a8 8 0 0 0-14.5-4.5L4 8", "M4 4v4h4", "M4 13a8 8 0 0 0 14.5 4.5L20 16", "M20 20v-4h-4"],
  settings: ["M12 15a3 3 0 1 0 0-6a3 3 0 0 0 0 6z", "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33a1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"],
  play: ["M7 5l12 7l-12 7V5z"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  fullscreen: ["M4 9V4h5", "M20 9V4h-5", "M4 15v5h5", "M20 15v5h-5"],
  close: ["M6 6l12 12", "M18 6L6 18"],
  search: ["M11 18a7 7 0 1 0 0-14a7 7 0 0 0 0 14z", "M20 20l-4.2-4.2"],
  external: ["M14 5h5v5", "M10 14L19 5", "M19 14v5H5V5h5"],
};

export function createIcon(name: IconName, size = 18): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.65");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  for (const d of ICON_PATHS[name]) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  return svg;
}

const ERA_MOTIFS: Record<string, { bg: string; accent: string; line: string; label: string }> = {
  classic: { bg: "#1B1510", accent: "#E5A93B", line: "#4A3923", label: "Classic" },
  oni: { bg: "#171117", accent: "#C06C84", line: "#3C2736", label: "Oni Trilogy" },
  wildbrain: { bg: "#11171A", accent: "#4DA8DA", line: "#233944", label: "WildBrain" },
  dragons_rising: { bg: "#1A1311", accent: "#E07A3F", line: "#4A2E20", label: "Dragons Rising" },
};

/**
 * Generates a crisp, lightweight 16:9 Ninjago era artwork plate (zero external image requests)
 * when an episode does not have an official YouTube thumbnail yet.
 */
export function createEraArtPlate(eraId: string, code: string, title: string): SVGSVGElement {
  const motif = ERA_MOTIFS[eraId] ?? ERA_MOTIFS.classic;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 320 180");
  svg.setAttribute("class", "era-plate-svg");
  svg.setAttribute("aria-hidden", "true");

  const bg = document.createElementNS(SVG_NS, "rect");
  bg.setAttribute("width", "320");
  bg.setAttribute("height", "180");
  bg.setAttribute("fill", motif.bg);
  svg.appendChild(bg);

  // Architectural monastery / geometric motif lines unique per era
  const frame = document.createElementNS(SVG_NS, "rect");
  frame.setAttribute("x", "12");
  frame.setAttribute("y", "12");
  frame.setAttribute("width", "296");
  frame.setAttribute("height", "156");
  frame.setAttribute("rx", "4");
  frame.setAttribute("fill", "none");
  frame.setAttribute("stroke", motif.line);
  frame.setAttribute("stroke-width", "1");
  svg.appendChild(frame);

  // Subtle geometric emblem on right half
  const emblem = document.createElementNS(SVG_NS, "g");
  emblem.setAttribute("stroke", motif.accent);
  emblem.setAttribute("stroke-opacity", "0.28");
  emblem.setAttribute("fill", "none");
  emblem.setAttribute("stroke-width", "1.4");

  if (eraId === "classic") {
    // Spinjitzu tornado concentric rings
    for (const r of [24, 42, 60]) {
      const c = document.createElementNS(SVG_NS, "circle");
      c.setAttribute("cx", "248");
      c.setAttribute("cy", "90");
      c.setAttribute("r", String(r));
      emblem.appendChild(c);
    }
  } else if (eraId === "oni") {
    // Oni mask angular diamond crest
    const p = document.createElementNS(SVG_NS, "polygon");
    p.setAttribute("points", "248,34 292,90 248,146 204,90");
    const p2 = document.createElementNS(SVG_NS, "polygon");
    p2.setAttribute("points", "248,54 274,90 248,126 222,90");
    emblem.append(p, p2);
  } else if (eraId === "wildbrain") {
    // Realm horizon waves
    for (const y of [68, 90, 112]) {
      const wave = document.createElementNS(SVG_NS, "path");
      wave.setAttribute("d", `M186 ${y} Q218 ${y - 16} 250 ${y} T308 ${y}`);
      emblem.appendChild(wave);
    }
  } else {
    // Merged Realms intersecting rings
    const c1 = document.createElementNS(SVG_NS, "circle");
    c1.setAttribute("cx", "232");
    c1.setAttribute("cy", "90");
    c1.setAttribute("r", "38");
    const c2 = document.createElementNS(SVG_NS, "circle");
    c2.setAttribute("cx", "264");
    c2.setAttribute("cy", "90");
    c2.setAttribute("r", "38");
    emblem.append(c1, c2);
  }
  svg.appendChild(emblem);

  const eraText = document.createElementNS(SVG_NS, "text");
  eraText.setAttribute("x", "24");
  eraText.setAttribute("y", "42");
  eraText.setAttribute("fill", motif.accent);
  eraText.setAttribute("font-size", "11");
  eraText.setAttribute("font-weight", "600");
  eraText.textContent = motif.label;

  const codeText = document.createElementNS(SVG_NS, "text");
  codeText.setAttribute("x", "24");
  codeText.setAttribute("y", "112");
  codeText.setAttribute("fill", "#F3ECE1");
  codeText.setAttribute("font-size", "30");
  codeText.setAttribute("font-weight", "500");
  codeText.textContent = code;

  const titleText = document.createElementNS(SVG_NS, "text");
  titleText.setAttribute("x", "24");
  titleText.setAttribute("y", "138");
  titleText.setAttribute("fill", "#A59A8B");
  titleText.setAttribute("font-size", "12");
  titleText.textContent = title.length > 30 ? `${title.slice(0, 28)}…` : title;

  svg.append(eraText, codeText, titleText);
  return svg;
}
