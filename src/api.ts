import { invoke, convertFileSrc } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type {
  CatalogPage,
  CatalogQuery,
  CharacterDetail,
  CharacterSummary,
  DashboardPayload,
  EpisodeDetail,
  ImportReport,
  MaintenanceReport,
  MindMapPayload,
  OrderMode,
  Preferences,
  ProgressUpdateResult,
} from "./types";

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && Boolean(window.__TAURI_INTERNALS__);
}

export function resolveLocalMediaSrc(path: string): string {
  if (isTauriRuntime()) {
    return convertFileSrc(path);
  }
  return path;
}

export async function toggleWindowFullscreen(): Promise<boolean> {
  if (isTauriRuntime()) {
    const win = getCurrentWindow();
    const current = await win.isFullscreen();
    await win.setFullscreen(!current);
    return !current;
  }
  if (!document.fullscreenElement) {
    await document.documentElement.requestFullscreen();
    return true;
  }
  await document.exitFullscreen();
  return false;
}

export const api = {
  getDashboard(): Promise<DashboardPayload> {
    return invoke<DashboardPayload>("get_dashboard");
  },
  queryEpisodes(query: CatalogQuery): Promise<CatalogPage> {
    return invoke<CatalogPage>("query_episodes", { query });
  },
  getEpisodeDetail(episodeId: string, orderMode: OrderMode): Promise<EpisodeDetail> {
    return invoke<EpisodeDetail>("get_episode_detail", {
      episodeId,
      orderMode,
    });
  },
  saveWatchProgress(
    episodeId: string,
    positionSec: number,
    segmentDurationSec: number | null,
  ): Promise<ProgressUpdateResult> {
    return invoke<ProgressUpdateResult>("save_watch_progress", {
      episodeId,
      positionSec,
      segmentDurationSec,
    });
  },
  setWatched(episodeId: string, watched: boolean): Promise<void> {
    return invoke<void>("set_watched", { episodeId, watched });
  },
  setCollectionWatched(collectionId: string, watched: boolean): Promise<number> {
    return invoke<number>("set_collection_watched", { collectionId, watched });
  },
  setLocalFilePath(episodeId: string, path: string | null): Promise<void> {
    return invoke<void>("set_local_file_path", { episodeId, path });
  },
  updatePreferences(preferences: Preferences): Promise<Preferences> {
    return invoke<Preferences>("update_preferences", { preferences });
  },
  runCatalogMaintenance(): Promise<MaintenanceReport> {
    return invoke<MaintenanceReport>("run_catalog_maintenance");
  },
  importTimelineText(payload: string): Promise<ImportReport> {
    return invoke<ImportReport>("import_timeline_text", { payload });
  },
  importTimelineUrl(url: string): Promise<ImportReport> {
    return invoke<ImportReport>("import_timeline_url", { url });
  },
  exportProgressJson(): Promise<string> {
    return invoke<string>("export_progress_json");
  },
  openOfficialSource(url: string): Promise<void> {
    return invoke<void>("open_official_source", { url });
  },
  listCharacters(search: string | null, faction: string | null): Promise<CharacterSummary[]> {
    return invoke<CharacterSummary[]>("list_characters", { search, faction });
  },
  getCharacterDetail(characterId: string): Promise<CharacterDetail> {
    return invoke<CharacterDetail>("get_character_detail", { characterId });
  },
  getMindMap(): Promise<MindMapPayload> {
    return invoke<MindMapPayload>("get_mind_map");
  },
};
