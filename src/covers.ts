import { getSeasonBackdrop } from "./assets";
import type { EpisodeCard } from "./types";

const EPISODE_WASHES = [
  "linear-gradient(135deg, rgba(220,38,38,0.42) 0%, rgba(15,23,42,0.18) 55%, rgba(245,158,11,0.38) 100%)",
  "linear-gradient(135deg, rgba(37,99,235,0.44) 0%, rgba(15,23,42,0.15) 55%, rgba(56,189,248,0.38) 100%)",
  "linear-gradient(135deg, rgba(22,163,74,0.42) 0%, rgba(15,23,42,0.18) 55%, rgba(250,204,21,0.36) 100%)",
  "linear-gradient(135deg, rgba(124,58,237,0.46) 0%, rgba(15,23,42,0.18) 55%, rgba(236,72,153,0.36) 100%)",
  "linear-gradient(135deg, rgba(8,145,178,0.44) 0%, rgba(15,23,42,0.16) 55%, rgba(45,212,191,0.36) 100%)",
  "linear-gradient(135deg, rgba(217,119,6,0.44) 0%, rgba(15,23,42,0.18) 55%, rgba(251,191,36,0.38) 100%)",
  "linear-gradient(135deg, rgba(190,18,60,0.44) 0%, rgba(15,23,42,0.18) 55%, rgba(251,146,60,0.38) 100%)",
  "linear-gradient(135deg, rgba(15,118,110,0.46) 0%, rgba(15,23,42,0.18) 55%, rgba(163,230,53,0.34) 100%)",
];

const FOCAL_POSITIONS = [
  "20% 25%",
  "80% 25%",
  "50% 45%",
  "25% 70%",
  "75% 70%",
  "35% 30%",
  "65% 60%",
  "50% 20%",
];

const MOTIF_SHAPES: string[] = [
  "M12 2c2.5 4 6 6.2 6 11a6 6 0 1 1-12 0c0-3 1.8-5.5 3.4-7.4C10 7.4 11 8.5 12 2z", // flame
  "M13 2L4 14h7l-1 8 9-12h-7l1-8z", // lightning
  "M12 2v20M4.9 6.5l14.2 11M19.1 6.5L4.9 17.5", // frost star
  "M3 19L10 6l4 7 3-4 4 10H3z", // mountain
  "M12 3l3 6 6 1-4.5 4.2L18 21l-6-3.2L6 21l1.5-6.8L3 10l6-1 3-6z", // golden star
  "M3 15c2.5-3 5.5-3 8 0s5.5 3 10-1M3 10c2.5-3 5.5-3 8 0s5.5 3 10-1", // wave
  "M12 3l8 4v6c0 4.5-3.4 7.8-8 9-4.6-1.2-8-4.5-8-9V7l8-4z", // shield crest
  "M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 2v4M12 18v4M2 12h4M18 12h4", // spinjitzu gear
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Renders a visually unique 16:9 episode cover for every single episode:
 * uses real YouTube thumbnail when an official YouTube source exists,
 * otherwise composes a unique illustrated cover using the season's backdrop art,
 * unique crop/color wash, elemental crest emblem, episode number banner, and title plate.
 */
export function buildEpisodeCover(ep: EpisodeCard, durationLabel: string): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "episode-cover";

  const img = document.createElement("img");
  img.loading = "lazy";
  img.alt = "";

  if (ep.primary_youtube_id) {
    img.src = `https://i.ytimg.com/vi/${ep.primary_youtube_id}/hqdefault.jpg`;
    img.className = "episode-cover-img";
    wrap.appendChild(img);
  } else {
    const hash = hashString(`${ep.id}:${ep.title}:${ep.episode_number}`);
    img.src = getSeasonBackdrop(ep.collection_id, ep.era_id);
    img.className = "episode-cover-img";
    img.style.objectPosition = FOCAL_POSITIONS[hash % FOCAL_POSITIONS.length];
    img.style.transform = `scale(${(1.06 + ((hash >> 4) % 4) * 0.04).toFixed(2)})`;

    const wash = document.createElement("div");
    wash.className = "episode-cover-wash";
    wash.style.background = EPISODE_WASHES[(hash >> 8) % EPISODE_WASHES.length];

    const motif = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    motif.setAttribute("viewBox", "0 0 24 24");
    motif.setAttribute("class", "episode-cover-motif");
    motif.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", MOTIF_SHAPES[(hash >> 12) % MOTIF_SHAPES.length]);
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "rgba(255, 248, 234, 0.88)");
    path.setAttribute("stroke-width", "1.8");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    motif.appendChild(path);

    const epRibbon = document.createElement("div");
    epRibbon.className = "episode-cover-plate";
    const numSpan = document.createElement("span");
    numSpan.className = "episode-cover-num";
    numSpan.textContent = `EP ${String(ep.episode_number).padStart(2, "0")}`;
    const titleSpan = document.createElement("span");
    titleSpan.className = "episode-cover-title";
    titleSpan.textContent = ep.title;
    epRibbon.append(numSpan, titleSpan);

    wrap.append(img, wash, motif, epRibbon);
  }

  const codeBadge = document.createElement("span");
  codeBadge.className = "thumb-code-badge";
  codeBadge.textContent = ep.code;

  const durBadge = document.createElement("span");
  durBadge.className = "thumb-dur-badge";
  durBadge.textContent = durationLabel;

  wrap.append(codeBadge, durBadge);
  return wrap;
}
