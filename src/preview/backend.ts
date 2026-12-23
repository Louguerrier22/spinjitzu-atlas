import catalogJson from "../../catalog/atlas-catalog.json";
import type {
  CatalogPage,
  CatalogQuery,
  Character,
  CharacterDetail,
  CharacterRelationView,
  CharacterSummary,
  Collection,
  DashboardPayload,
  EpisodeCard,
  EpisodeDetail,
  EpisodeLinksInput,
  MindMapPayload,
  Minifigure,
  OrderMode,
  Preferences,
  StreamLink,
  UniverseCodex,
  VideoSource,
} from "../types";
import loreJson from "./lore.json";

interface CatalogVideo {
  id: string;
  start?: number;
  end?: number;
}

interface CatalogStream {
  on: string;
  id: string;
  note?: string;
}

interface CatalogEpisode {
  id: string;
  title: string;
  aired: string;
  duration_sec?: number;
  youtube?: CatalogVideo[];
  streams?: CatalogStream[];
}

interface LoreCharacter {
  character: Character;
  minifigures: Minifigure[];
  relations: CharacterRelationView[];
  collection_ids: string[];
}

const PROVIDERS: Record<string, [name: string, base: string]> = {
  youtube: ["YouTube", "https://www.youtube.com/watch?v="],
  netflix: ["Netflix", "https://www.netflix.com/watch/"],
  tubi: ["Tubi", "https://tubitv.com/tv-shows/"],
};

const lore = loreJson as unknown as {
  characters: LoreCharacter[];
  codex: UniverseCodex;
  mind_map: MindMapPayload;
};

const catalogCollections = [...catalogJson.collections].sort((a, b) => a.story_rank - b.story_rank);
const firstAired = (c: (typeof catalogCollections)[number]) => c.episodes[0].aired;
const releaseSorted = [...catalogCollections].sort((a, b) => firstAired(a).localeCompare(firstAired(b)));

const sources = new Map<string, VideoSource[]>();
const defaultLinks = new Map<string, StreamLink[]>();
const editedLinks = new Map<string, StreamLink[]>();
const editedVideos = new Map<string, VideoSource>();
const episodes: EpisodeCard[] = [];

for (const col of catalogCollections) {
  const era = catalogJson.eras.find((e) => e.id === col.era_id)!;
  (col.episodes as CatalogEpisode[]).forEach((ep, index) => {
    const number = String(index + 1).padStart(2, "0");
    const { id } = ep;
    sources.set(id, (ep.youtube ?? []).map((v, priority) => toSource(id, v, priority)));
    defaultLinks.set(
      id,
      (ep.streams ?? []).map((s) => {
        const [provider, base] = PROVIDERS[s.on];
        return { key: s.on, provider, url: base + s.id, note: s.note ?? null };
      }),
    );
    episodes.push({
      id,
      collection_id: col.id,
      collection_title: col.title,
      era_id: col.era_id,
      era_name: era.name,
      episode_number: index + 1,
      code: `${col.code}E${number}`,
      title: ep.title,
      synopsis: col.synopsis,
      kind: col.kind,
      canon_status: col.canon_status,
      release_date: ep.aired,
      duration_sec: ep.duration_sec ?? col.duration_sec,
      chronological_order: episodes.length + 1,
      release_order: 0,
      availability_status: "available",
      availability_note: "",
      primary_youtube_id: null,
      primary_start_sec: 0,
      primary_end_sec: null,
      is_compilation: false,
      local_file_path: null,
      position_sec: 0,
      watched: false,
      last_watched_at: null,
      platforms: [],
      links_edited: false,
    });
  });
}

[...episodes]
  .sort((a, b) => a.release_date.localeCompare(b.release_date))
  .forEach((ep, i) => {
    ep.release_order = i + 1;
  });

let preferences: Preferences = {
  order_mode: "chronological",
  autoplay_next: true,
  auto_daily_check: true,
  reduced_motion: false,
  remote_catalog_url: "",
  preferred_language: "en",
  preferred_services: [],
};

function toSource(episodeId: string, video: CatalogVideo, priority: number): VideoSource {
  return {
    id: `${episodeId}-${video.id}`,
    episode_id: episodeId,
    youtube_id: video.id,
    channel_name: "LEGO",
    language: "en",
    is_official: true,
    is_compilation: video.end !== undefined,
    start_sec: video.start ?? 0,
    end_sec: video.end ?? null,
    status: "available",
    last_verified_at: catalogJson.updated_at,
    priority,
  };
}

function refreshLinks(ep: EpisodeCard): void {
  const custom = editedVideos.get(ep.id);
  const primary = custom ?? sources.get(ep.id)?.[0];
  const links = editedLinks.get(ep.id) ?? defaultLinks.get(ep.id) ?? [];
  ep.primary_youtube_id = primary?.youtube_id ?? null;
  ep.primary_start_sec = primary?.start_sec ?? 0;
  ep.primary_end_sec = primary?.end_sec ?? null;
  ep.is_compilation = primary?.is_compilation ?? false;
  ep.availability_status = primary ? "available" : ep.local_file_path ? "local_only" : "unavailable";
  ep.platforms = [...new Set([...(primary ? ["youtube"] : []), ...links.map((l) => l.key)])];
  ep.links_edited = editedLinks.has(ep.id) || Boolean(custom);
}

episodes.forEach(refreshLinks);
seedProgress(new URLSearchParams(window.location.search).get("progress"));

function seedProgress(value: string | null): void {
  const watched = value === null ? 229 : Number(value) || 0;
  episodes.slice(0, watched).forEach((ep) => {
    ep.watched = true;
  });
  const current = episodes[watched];
  if (current && watched > 0) {
    current.position_sec = Math.floor(current.duration_sec * 0.4);
    current.last_watched_at = catalogJson.updated_at;
  }
}

function findEpisode(id: string): EpisodeCard {
  const ep = episodes.find((e) => e.id === id);
  if (!ep) throw new Error(`Record not found: ${id}`);
  return ep;
}

const orderOf = (mode: OrderMode) => (ep: EpisodeCard) =>
  mode === "release" ? ep.release_order : ep.chronological_order;

const inOrder = (mode: OrderMode) => {
  const rank = orderOf(mode);
  return [...episodes].sort((a, b) => rank(a) - rank(b));
};

function setWatched(list: EpisodeCard[], watched: boolean): number {
  for (const ep of list) {
    ep.watched = watched;
    ep.position_sec = 0;
  }
  return list.length;
}

function listCollections(): Collection[] {
  return catalogCollections.map((col) => {
    const own = episodes.filter((e) => e.collection_id === col.id);
    return {
      id: col.id,
      era_id: col.era_id,
      title: col.title,
      code: col.code,
      kind: col.kind,
      release_year: col.release_year,
      canon_status: col.canon_status,
      synopsis: col.synopsis,
      chronological_rank: col.story_rank,
      release_rank: releaseSorted.indexOf(col) + 1,
      total_episodes: own.length,
      watched_episodes: own.filter((e) => e.watched).length,
    };
  });
}

function getDashboard(): DashboardPayload {
  const ordered = inOrder(preferences.order_mode);
  return {
    continue_watching: ordered.filter((e) => e.position_sec > 0 && !e.watched),
    next_unwatched: ordered.find((e) => !e.watched) ?? null,
    eras: catalogJson.eras.map((era) => {
      const own = episodes.filter((e) => e.era_id === era.id);
      return { ...era, total_episodes: own.length, watched_episodes: own.filter((e) => e.watched).length };
    }),
    collections: listCollections(),
    total_episodes: episodes.length,
    watched_episodes: episodes.filter((e) => e.watched).length,
    available_episodes: episodes.filter((e) => e.availability_status === "available").length,
    last_verified_at: catalogJson.updated_at,
    catalog_updated_at: catalogJson.updated_at,
    edited_links: episodes.filter((e) => e.links_edited).length,
    preferences,
  };
}

const WATCH_FILTERS: Record<string, (ep: EpisodeCard) => boolean> = {
  watched: (e) => e.watched,
  unwatched: (e) => !e.watched,
  in_progress: (e) => e.position_sec > 0 && !e.watched,
  available: (e) => e.availability_status !== "unavailable",
  unavailable: (e) => e.availability_status === "unavailable",
  edited: (e) => e.links_edited,
  broken: () => false,
};

function queryEpisodes(query: CatalogQuery): CatalogPage {
  const text = query.search?.trim().toLowerCase() ?? "";
  const matches = (value: string | null, actual: string) => !value || value === "all" || value === actual;
  const found = inOrder(query.order_mode).filter(
    (e) =>
      matches(query.era_id, e.era_id) &&
      matches(query.collection_id, e.collection_id) &&
      matches(query.kind, e.kind) &&
      (WATCH_FILTERS[query.watched_filter ?? "all"]?.(e) ?? true) &&
      [e.title, e.code, e.collection_title, e.synopsis].some((v) => v.toLowerCase().includes(text)),
  );
  const start = (query.page - 1) * query.page_size;
  return {
    items: found.slice(start, start + query.page_size),
    total: found.length,
    page: query.page,
    page_size: query.page_size,
    total_pages: Math.max(1, Math.ceil(found.length / query.page_size)),
  };
}

function progressFor(entry: LoreCharacter) {
  const watched = episodes.filter((e) => e.watched && entry.collection_ids.includes(e.collection_id)).length;
  return {
    watched_appearances: watched,
    unlocked: watched > 0,
    level: watched > 0 ? Math.min(20, 1 + Math.floor(watched / 3)) : 0,
    xp_in_level: watched % 3,
    xp_for_next: watched > 0 ? 3 : 1,
  };
}

function listCharacters(search: string | null, faction: string | null): CharacterSummary[] {
  const text = search?.toLowerCase() ?? "";
  return lore.characters
    .filter(({ character: c }) => !faction || c.faction.toLowerCase().includes(faction))
    .filter(({ character: c }) =>
      [c.name, c.title, c.element, c.voice_actor].some((v) => v.toLowerCase().includes(text)),
    )
    .map((entry) => ({
      character: entry.character,
      minifigure_count: entry.minifigures.length,
      collection_count: entry.collection_ids.length,
      ...progressFor(entry),
    }))
    .sort((a, b) => b.watched_appearances - a.watched_appearances);
}

function getCharacterDetail(id: string): CharacterDetail {
  const entry = lore.characters.find((c) => c.character.id === id);
  if (!entry) throw new Error(`Record not found: ${id}`);
  return {
    character: entry.character,
    minifigures: entry.minifigures,
    relations: entry.relations,
    collections: listCollections().filter((c) => entry.collection_ids.includes(c.id)),
    ...progressFor(entry),
  };
}

function getEpisodeDetail(id: string, mode: OrderMode): EpisodeDetail {
  const episode = findEpisode(id);
  const ordered = inOrder(mode);
  const at = ordered.indexOf(episode);
  const custom = editedVideos.get(id);
  return {
    episode: { ...episode },
    sources: [...(custom ? [custom] : []), ...(sources.get(id) ?? [])],
    official_links: editedLinks.get(id) ?? defaultLinks.get(id) ?? [],
    connections: catalogJson.connections
      .filter((c) => c.from === episode.collection_id || c.to === episode.collection_id)
      .map((c) => {
        const other = c.from === episode.collection_id ? c.to : c.from;
        return {
          relation: c.relation,
          target_collection_id: other,
          target_collection_title: catalogCollections.find((x) => x.id === other)?.title ?? other,
          summary: c.summary,
        };
      }),
    cast: lore.characters
      .filter((c) => c.collection_ids.includes(episode.collection_id))
      .map((c) => ({ character: c.character, role: "Main", minifigures: c.minifigures })),
    prev_episode_id: ordered[at - 1]?.id ?? null,
    next_episode_id: ordered[at + 1]?.id ?? null,
  };
}

function toStreamLink(raw: string, note: string | null): StreamLink {
  const url = new URL(raw);
  const key = Object.keys(PROVIDERS).find((k) => url.hostname.includes(k));
  if (!key) throw new Error(`'${url.hostname}' is not a supported official service.`);
  return { key, provider: PROVIDERS[key][0], url: raw, note };
}

function saveEpisodeLinks(id: string, links: EpisodeLinksInput): void {
  const videoId = links.youtube?.match(/[A-Za-z0-9_-]{11}/)?.[0];
  if (links.youtube && !videoId) throw new Error("That does not look like a YouTube video link or ID.");
  const streams = links.streams.map((s) => toStreamLink(s.url, s.note));
  if (videoId) {
    const range = { start: links.start_sec ?? 0, end: links.end_sec ?? undefined };
    editedVideos.set(id, toSource(id, { id: videoId, ...range }, -1));
  } else {
    editedVideos.delete(id);
  }
  if (JSON.stringify(streams) === JSON.stringify(defaultLinks.get(id))) editedLinks.delete(id);
  else editedLinks.set(id, streams);
  refreshLinks(findEpisode(id));
}

type Args = Record<string, any>;

const COMMANDS: Record<string, (args: Args) => unknown> = {
  get_dashboard: getDashboard,
  query_episodes: ({ query }) => queryEpisodes(query),
  get_episode_detail: ({ episodeId, orderMode }) => getEpisodeDetail(episodeId, orderMode),
  save_watch_progress: ({ episodeId, positionSec, segmentDurationSec }) => {
    const ep = findEpisode(episodeId);
    const nearEnd = positionSec >= (segmentDurationSec ?? ep.duration_sec) * 0.9;
    const newlyWatched = nearEnd && !ep.watched;
    ep.position_sec = positionSec;
    ep.watched ||= nearEnd;
    return {
      episode_id: episodeId,
      position_sec: positionSec,
      watched: ep.watched,
      auto_marked_watched: newlyWatched,
    };
  },
  set_watched: ({ episodeId, watched }) => setWatched([findEpisode(episodeId)], watched),
  set_collection_watched: ({ collectionId, watched }) =>
    setWatched(episodes.filter((e) => e.collection_id === collectionId), watched),
  mark_watched_up_to_collection: ({ collectionId }) => {
    const last = episodes.map((e) => e.collection_id).lastIndexOf(collectionId);
    return setWatched(episodes.slice(0, last + 1), true);
  },
  mark_watched_before_episode: ({ episodeId }) => {
    const at = episodes.indexOf(findEpisode(episodeId));
    setWatched(episodes.slice(at), false);
    return setWatched(episodes.slice(0, at), true);
  },
  set_local_file_path: ({ episodeId, path }) => {
    const ep = findEpisode(episodeId);
    ep.local_file_path = path;
    refreshLinks(ep);
  },
  update_preferences: (args) => (preferences = args.preferences),
  run_catalog_maintenance: () => ({
    checked_sources: episodes.length,
    healthy_sources: episodes.length,
    broken_sources: 0,
    catalog_updated_count: 0,
    catalog_reachable: true,
    checked_at: new Date().toISOString(),
    notes: [],
  }),
  import_timeline_text: () => ({
    format_detected: "preview",
    episodes_matched: 0,
    progress_updated: 0,
    sources_added: 0,
    unmatched_entries: 0,
    warnings: [],
  }),
  export_progress_json: () => JSON.stringify({ app: "spinjitzu-atlas", progress: [] }, null, 2),
  export_link_edits_json: () =>
    JSON.stringify({ kind: "spinjitzu-atlas-link-edits", episodes: Object.fromEntries(editedLinks) }, null, 2),
  open_official_source: ({ url }) => void window.open(url, "_blank", "noopener"),
  save_episode_links: ({ episodeId, links }) => saveEpisodeLinks(episodeId, links),
  reset_episode_links: ({ episodeId }) => {
    editedLinks.delete(episodeId);
    editedVideos.delete(episodeId);
    refreshLinks(findEpisode(episodeId));
  },
  list_characters: ({ search, faction }) => listCharacters(search, faction),
  get_character_detail: ({ characterId }) => getCharacterDetail(characterId),
  get_mind_map: () => lore.mind_map,
  get_universe_codex: () => lore.codex,
};

export async function previewInvoke<T>(command: string, args: Args = {}): Promise<T> {
  const handler = COMMANDS[command];
  if (!handler) throw new Error(`'${command}' is not available in the browser preview.`);
  return structuredClone(handler(args)) as T;
}
