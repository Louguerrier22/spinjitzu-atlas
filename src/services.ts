import { isPlayable } from "./format";
import type { EpisodeCard } from "./types";

export const IN_APP = "youtube";
export const SERVICE_CHOICES = ["netflix", "tubi"] as const;

type Watchable = Pick<EpisodeCard, "platforms" | "availability_status">;

export function serviceFor(ep: Watchable, preferred: string[]): string | null {
  const favourite = preferred.find((key) => ep.platforms.includes(key));
  if (favourite) return favourite;
  return isPlayable(ep as EpisodeCard) ? IN_APP : (ep.platforms[0] ?? null);
}

export function opensInBrowser(ep: Watchable, service: string | null): boolean {
  return service !== null && (service !== IN_APP || !isPlayable(ep as EpisodeCard));
}

export function togglePreferred(preferred: string[], key: string): string[] {
  return preferred.includes(key) ? preferred.filter((k) => k !== key) : [...preferred, key];
}
