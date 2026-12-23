import { seasonArt } from "./ui/components";
import { h, svg } from "./ui/dom";
import { formatDuration } from "./format";
import { icon } from "./icons";
import type { EpisodeCard } from "./types";

const WASHES = [
  ["220,38,38", "245,158,11"],
  ["37,99,235", "56,189,248"],
  ["22,163,74", "250,204,21"],
  ["124,58,237", "236,72,153"],
  ["8,145,178", "45,212,191"],
  ["217,119,6", "251,191,36"],
  ["190,18,60", "251,146,60"],
  ["15,118,110", "163,230,53"],
];

const FOCAL_POINTS = ["20% 25%", "80% 25%", "50% 45%", "25% 70%", "75% 70%", "35% 30%", "65% 60%", "50% 20%"];

export const CRESTS = [
  "M12 2c2.5 4 6 6.2 6 11a6 6 0 1 1-12 0c0-3 1.8-5.5 3.4-7.4C10 7.4 11 8.5 12 2z",
  "M13 2L4 14h7l-1 8 9-12h-7l1-8z",
  "M12 2v20M4.9 6.5l14.2 11M19.1 6.5L4.9 17.5",
  "M3 19L10 6l4 7 3-4 4 10H3z",
  "M12 3l3 6 6 1-4.5 4.2L18 21l-6-3.2L6 21l1.5-6.8L3 10l6-1 3-6z",
  "M3 15c2.5-3 5.5-3 8 0s5.5 3 10-1M3 10c2.5-3 5.5-3 8 0s5.5 3 10-1",
  "M12 3l8 4v6c0 4.5-3.4 7.8-8 9-4.6-1.2-8-4.5-8-9V7l8-4z",
  "M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M12 2v4M12 18v4M2 12h4M18 12h4",
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (const char of input) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

export function coverStyle(ep: Pick<EpisodeCard, "id" | "title" | "episode_number">) {
  const hash = hashString(`${ep.id}:${ep.title}:${ep.episode_number}`);
  const pick = <T>(list: readonly T[], shift: number): T => list[(hash >>> shift) % list.length];
  return {
    focal: pick(FOCAL_POINTS, 0),
    zoom: 1.06 + ((hash >>> 4) % 4) * 0.04,
    wash: pick(WASHES, 8),
    crest: pick(CRESTS, 12),
  };
}

function illustratedCover(ep: EpisodeCard): HTMLElement[] {
  const { focal, zoom, wash, crest } = coverStyle(ep);
  const art = seasonArt({ id: ep.collection_id, era_id: ep.era_id }, "cover-img");
  art.style.objectPosition = focal;
  art.style.scale = String(zoom);
  return [
    art,
    h("span", {
      class: "cover-wash",
      style: { background: `linear-gradient(135deg, rgba(${wash[0]},.44), rgba(15,23,42,.16) 55%, rgba(${wash[1]},.38))` },
    }),
    h(
      "span",
      { class: "cover-crest" },
      svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, svg("path", { d: crest })),
    ),
  ];
}

export function episodeCover(ep: EpisodeCard): HTMLElement {
  const thumbnail = ep.primary_youtube_id && !ep.is_compilation;
  const cover = h("span", { class: "cover" });
  if (thumbnail) {
    const img = h("img", {
      class: "cover-img",
      src: `https://i.ytimg.com/vi/${ep.primary_youtube_id}/hqdefault.jpg`,
      alt: "",
      loading: "lazy",
      decoding: "async",
      on: { error: () => img.replaceWith(...illustratedCover(ep)) },
    });
    cover.append(img);
  } else {
    cover.append(...illustratedCover(ep));
  }
  cover.append(
    h("span", { class: "cover-number" }, String(ep.episode_number)),
    h("span", { class: "cover-duration" }, formatDuration(ep.duration_sec)),
  );
  if (ep.watched) cover.append(h("span", { class: "cover-done" }, icon("check", 14), "Watched"));
  if (ep.position_sec > 0 && !ep.watched) {
    cover.append(
      h("span", { class: "cover-progress", style: { "--progress": Math.min(1, ep.position_sec / ep.duration_sec) } }),
    );
  }
  return cover;
}
