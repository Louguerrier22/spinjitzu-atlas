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

export function resolveLocalMediaSrc(path: string): string {
  if (isTauriRuntime()) {
    return convertFileSrc(path);
  }
  return path;
}

export async function setWindowFullscreen(enabled: boolean): Promise<boolean> {
  if (isTauriRuntime()) {
    const win = getCurrentWindow();
    await win.setFullscreen(enabled);
    return enabled;
  }
  if (enabled && !document.fullscreenElement) {
    await document.documentElement.requestFullscreen();
    return true;
  }
  if (!enabled && document.fullscreenElement) {
    await document.exitFullscreen();
    return false;
  }
  return enabled;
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

const PREVIEW_EPISODES = [
  {
    id: "pilots-e01",
    collection_id: "pilots",
    collection_title: "Pilot Episodes",
    era_id: "classic",
    era_name: "Classic Era — Masters of Spinjitzu",
    episode_number: 1,
    code: "PE01",
    title: "Way of the Ninja",
    synopsis: "Master Wu recruits Kai, Jay, Zane, and Cole to recover the Four Golden Weapons of Spinjitzu before Lord Garmadon.",
    kind: "special",
    canon_status: "canon",
    release_date: "2011-01-14",
    duration_sec: 660,
    chronological_order: 1,
    release_order: 1,
    availability_status: "unavailable",
    availability_note: "No verified official English YouTube upload indexed yet. Use an official streaming link below or attach a local copy.",
    primary_youtube_id: null,
    primary_start_sec: 0,
    primary_end_sec: null,
    is_compilation: false,
    local_file_path: null,
    position_sec: 240,
    watched: false,
    last_watched_at: null,
  },
  {
    id: "s08-e01",
    collection_id: "s08",
    collection_title: "Season 8: Sons of Garmadon",
    era_id: "oni",
    era_name: "The Oni Trilogy",
    episode_number: 1,
    code: "S08E01",
    title: "The Mask of Deception",
    synopsis: "A mysterious biker gang hunts the three Oni Masks to resurrect Lord Garmadon in his darkest form.",
    kind: "season",
    canon_status: "canon",
    release_date: "2018-04-16",
    duration_sec: 1320,
    chronological_order: 120,
    release_order: 120,
    availability_status: "unavailable",
    availability_note: "No verified official English YouTube upload indexed yet.",
    primary_youtube_id: null,
    primary_start_sec: 0,
    primary_end_sec: null,
    is_compilation: false,
    local_file_path: null,
    position_sec: 0,
    watched: true,
    last_watched_at: null,
  },
  {
    id: "dr_s01-e01",
    collection_id: "dr_s01",
    collection_title: "Dragons Rising — Season 1",
    era_id: "dragons_rising",
    era_name: "Dragons Rising Era",
    episode_number: 1,
    code: "DR1E01",
    title: "The Merge: Part 1",
    synopsis: "After The Merge fuses all sixteen realms, Lloyd mentors newcomers Arin and Sora against Imperium's dragon hunters.",
    kind: "season",
    canon_status: "canon",
    release_date: "2023-06-01",
    duration_sec: 1320,
    chronological_order: 280,
    release_order: 280,
    availability_status: "unavailable",
    availability_note: "No verified official English YouTube upload indexed yet.",
    primary_youtube_id: null,
    primary_start_sec: 0,
    primary_end_sec: null,
    is_compilation: false,
    local_file_path: null,
    position_sec: 0,
    watched: false,
    last_watched_at: null,
  },
];

export const api = {
  getDashboard(): Promise<DashboardPayload> {
    if (!isTauriRuntime()) {
      return Promise.resolve({
        continue_watching: [PREVIEW_EPISODES[0]],
        next_unwatched: PREVIEW_EPISODES[0],
        eras: [
          { id: "classic", name: "Classic Era — Masters of Spinjitzu", years: "2011–2017", description: "Pilots through Hands of Time, including Mini-Movies, Day of the Departed, and Decoded.", sort_order: 1, total_episodes: 130, watched_episodes: 12 },
          { id: "oni", name: "The Oni Trilogy", years: "2018–2019", description: "Sons of Garmadon, Hunted, Tales from the Monastery, and March of the Oni.", sort_order: 2, total_episodes: 30, watched_episodes: 30 },
          { id: "wildbrain", name: "WildBrain Era — Ninjago", years: "2019–2022", description: "Secrets of the Forbidden Spinjitzu through Prime Empire, Seabound, and Crystalized.", sort_order: 3, total_episodes: 120, watched_episodes: 0 },
          { id: "dragons_rising", name: "Dragons Rising Era", years: "2023–Present", description: "Post-Merge universe following Arin, Sora, Wyldfyre, and Master Lloyd.", sort_order: 4, total_episodes: 63, watched_episodes: 0 },
        ],
        collections: [
          { id: "pilots", era_id: "classic", title: "Pilot Episodes", code: "P", kind: "special", release_year: 2011, canon_status: "canon", synopsis: "Search for the Four Golden Weapons.", chronological_rank: 10, release_rank: 10, total_episodes: 4, watched_episodes: 4 },
          { id: "s08", era_id: "oni", title: "Season 8: Sons of Garmadon", code: "S08", kind: "season", release_year: 2018, canon_status: "canon", synopsis: "Hunt for the three Oni Masks.", chronological_rank: 120, release_rank: 120, total_episodes: 10, watched_episodes: 10 },
          { id: "dr_s01", era_id: "dragons_rising", title: "Dragons Rising — Season 1", code: "DR1", kind: "season", release_year: 2023, canon_status: "canon", synopsis: "The Merge fuses sixteen realms.", chronological_rank: 220, release_rank: 220, total_episodes: 20, watched_episodes: 0 },
        ],
        total_episodes: 343,
        watched_episodes: 42,
        available_episodes: 0,
        last_verified_at: null,
        preferences: { order_mode: "chronological", autoplay_next: true, auto_daily_check: true, reduced_motion: false, remote_catalog_url: "", preferred_language: "en" },
      });
    }
    return invoke<DashboardPayload>("get_dashboard");
  },
  queryEpisodes(query: CatalogQuery): Promise<CatalogPage> {
    if (!isTauriRuntime()) {
      return Promise.resolve({ items: PREVIEW_EPISODES, total: PREVIEW_EPISODES.length, page: 1, page_size: 12, total_pages: 1 });
    }
    return invoke<CatalogPage>("query_episodes", { query });
  },
  getEpisodeDetail(episodeId: string, orderMode: OrderMode): Promise<EpisodeDetail> {
    if (!isTauriRuntime()) {
      const ep = PREVIEW_EPISODES.find((e) => e.id === episodeId) ?? PREVIEW_EPISODES[0];
      return Promise.resolve({ episode: ep, sources: [], official_links: [{ provider: "LEGO YouTube", label: "Official LEGO YouTube", url: "https://www.youtube.com/@LEGO" }], connections: [], cast: [], prev_episode_id: null, next_episode_id: null });
    }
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
    if (!isTauriRuntime()) return Promise.resolve(0);
    return invoke<number>("set_collection_watched", { collectionId, watched });
  },
  markWatchedUpToCollection(collectionId: string): Promise<number> {
    if (!isTauriRuntime()) return Promise.resolve(0);
    return invoke<number>("mark_watched_up_to_collection", { collectionId });
  },
  markWatchedBeforeEpisode(episodeId: string): Promise<number> {
    if (!isTauriRuntime()) return Promise.resolve(0);
    return invoke<number>("mark_watched_before_episode", { episodeId });
  },
  setLocalFilePath(episodeId: string, path: string | null): Promise<void> {
    return invoke<void>("set_local_file_path", { episodeId, path });
  },
  updatePreferences(preferences: Preferences): Promise<Preferences> {
    if (!isTauriRuntime()) return Promise.resolve(preferences);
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
    if (!isTauriRuntime()) return Promise.resolve([]);
    return invoke<CharacterSummary[]>("list_characters", { search, faction });
  },
  getCharacterDetail(characterId: string): Promise<CharacterDetail> {
    return invoke<CharacterDetail>("get_character_detail", { characterId });
  },
  getMindMap(): Promise<MindMapPayload> {
    if (!isTauriRuntime()) {
      return Promise.resolve({
        nodes: [
          { id: "root", kind: "root", label: "Ninjago Universe", subtitle: "4 Eras · 31 Collections", group: "universe", accent: "#E5A93B", ref_id: "root" },
          { id: "era:classic", kind: "era", label: "Classic Era", subtitle: "2011–2017", group: "classic", accent: "#E5A93B", ref_id: "classic" },
          { id: "col:pilots", kind: "collection", label: "P Pilot Episodes", subtitle: "special · 2011", group: "classic", accent: "#4DA8DA", ref_id: "pilots" },
        ],
        edges: [
          { from: "root", to: "era:classic", label: "era", kind: "hierarchy" },
          { from: "era:classic", to: "col:pilots", label: "contains", kind: "hierarchy" },
        ],
      });
    }
    return invoke<MindMapPayload>("get_mind_map");
  },
  getUniverseCodex(): Promise<UniverseCodex> {
    if (!isTauriRuntime()) {
      return Promise.resolve({ realms: [], artifacts: [], powers: [], factions: [] });
    }
    return invoke<UniverseCodex>("get_universe_codex");
  },
};
