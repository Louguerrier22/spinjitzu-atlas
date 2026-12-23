import type { EraSummary, EpisodeCard } from "./types";

export function formatDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = String(safe % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

export function parseTimestamp(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (!/^\d+(:[0-5]?\d){0,2}$/.test(trimmed)) throw new Error(`"${trimmed}" is not a time. Use minutes:seconds, like 11:00.`);
  return trimmed.split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

export function shortEraName(era: Pick<EraSummary, "name">): string {
  return era.name.split("—")[0].trim();
}

export function shortSeasonTitle(title: string): string {
  return title.replace(/^Season \d+:\s*/i, "");
}

export function shortHeroName(name: string): string {
  return name.replace(/^(The|Lord|Master) /, "").split(" ")[0];
}

export function formatDate(iso: string | null): string {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return "never";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

export function isPlayable(ep: EpisodeCard): boolean {
  return ep.availability_status === "available" || ep.availability_status === "local_only";
}
