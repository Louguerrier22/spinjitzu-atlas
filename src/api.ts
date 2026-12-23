import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type {
  CatalogPage,
  CatalogQuery,
  CharacterDetail,
  CharacterSummary,
  DashboardPayload,
  EpisodeDetail,
  EpisodeLinksInput,
  ImportReport,
  MaintenanceReport,
  MindMapPayload,
  OrderMode,
  Preferences,
  ProgressUpdateResult,
  UniverseCodex,
} from "./types";

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && Boolean(window.__TAURI_INTERNALS__);
}

async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (isTauriRuntime()) return invoke<T>(command, args);
  if (import.meta.env.DEV) {
    const { previewInvoke } = await import("./preview/backend");
    return previewInvoke<T>(command, args);
  }
  throw new Error("Spinjitzu Atlas needs its desktop app to run.");
}

export function resolveLocalMediaSrc(path: string): string {
  return isTauriRuntime() ? convertFileSrc(path) : path;
}

export async function setWindowFullscreen(enabled: boolean): Promise<void> {
  if (isTauriRuntime()) {
    await getCurrentWindow().setFullscreen(enabled);
  } else if (enabled && !document.fullscreenElement) {
    await document.documentElement.requestFullscreen();
  } else if (!enabled && document.fullscreenElement) {
    await document.exitFullscreen();
  }
}

export const api = {
  getDashboard: () => call<DashboardPayload>("get_dashboard"),
  queryEpisodes: (query: CatalogQuery) => call<CatalogPage>("query_episodes", { query }),
  getEpisodeDetail: (episodeId: string, orderMode: OrderMode) =>
    call<EpisodeDetail>("get_episode_detail", { episodeId, orderMode }),
  saveWatchProgress: (episodeId: string, positionSec: number, segmentDurationSec: number | null) =>
    call<ProgressUpdateResult>("save_watch_progress", { episodeId, positionSec, segmentDurationSec }),
  setWatched: (episodeId: string, watched: boolean) => call<void>("set_watched", { episodeId, watched }),
  setCollectionWatched: (collectionId: string, watched: boolean) =>
    call<number>("set_collection_watched", { collectionId, watched }),
  markWatchedUpToCollection: (collectionId: string) =>
    call<number>("mark_watched_up_to_collection", { collectionId }),
  markWatchedBeforeEpisode: (episodeId: string) =>
    call<number>("mark_watched_before_episode", { episodeId }),
  setLocalFilePath: (episodeId: string, path: string | null) =>
    call<void>("set_local_file_path", { episodeId, path }),
  updatePreferences: (preferences: Preferences) =>
    call<Preferences>("update_preferences", { preferences }),
  runCatalogMaintenance: () => call<MaintenanceReport>("run_catalog_maintenance"),
  importTimelineText: (payload: string) => call<ImportReport>("import_timeline_text", { payload }),
  importTimelineUrl: (url: string) => call<ImportReport>("import_timeline_url", { url }),
  exportProgressJson: () => call<string>("export_progress_json"),
  openOfficialSource: (url: string) => call<void>("open_official_source", { url }),
  saveEpisodeLinks: (episodeId: string, links: EpisodeLinksInput) =>
    call<void>("save_episode_links", { episodeId, links }),
  resetEpisodeLinks: (episodeId: string) => call<void>("reset_episode_links", { episodeId }),
  exportLinkEditsJson: () => call<string>("export_link_edits_json"),
  listCharacters: (search: string | null, faction: string | null) =>
    call<CharacterSummary[]>("list_characters", { search, faction }),
  getCharacterDetail: (characterId: string) =>
    call<CharacterDetail>("get_character_detail", { characterId }),
  getMindMap: () => call<MindMapPayload>("get_mind_map"),
  getUniverseCodex: () => call<UniverseCodex>("get_universe_codex"),
};
