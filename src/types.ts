export type OrderMode = "chronological" | "release";

export interface EraSummary {
  id: string;
  name: string;
  years: string;
  description: string;
  sort_order: number;
  total_episodes: number;
  watched_episodes: number;
}

export interface Collection {
  id: string;
  era_id: string;
  title: string;
  code: string;
  kind: string;
  release_year: number;
  canon_status: string;
  synopsis: string;
  chronological_rank: number;
  release_rank: number;
  total_episodes: number;
  watched_episodes: number;
}

export interface VideoSource {
  id: string;
  episode_id: string;
  youtube_id: string;
  channel_name: string;
  language: string;
  is_official: boolean;
  is_compilation: boolean;
  start_sec: number;
  end_sec: number | null;
  status: string;
  last_verified_at: string | null;
  priority: number;
}

export interface StreamLink {
  key: string;
  provider: string;
  url: string;
  note: string | null;
}

export interface EpisodeLinksInput {
  youtube: string | null;
  start_sec: number | null;
  end_sec: number | null;
  streams: { url: string; note: string | null }[];
}

export interface EpisodeCard {
  id: string;
  collection_id: string;
  collection_title: string;
  era_id: string;
  era_name: string;
  episode_number: number;
  code: string;
  title: string;
  synopsis: string;
  kind: string;
  canon_status: string;
  release_date: string;
  duration_sec: number;
  chronological_order: number;
  release_order: number;
  availability_status: "available" | "unavailable" | "broken" | "local_only" | string;
  availability_note: string;
  primary_youtube_id: string | null;
  primary_start_sec: number;
  primary_end_sec: number | null;
  is_compilation: boolean;
  local_file_path: string | null;
  position_sec: number;
  watched: boolean;
  last_watched_at: string | null;
  platforms: string[];
  links_edited: boolean;
}

export interface ArcConnectionView {
  relation: string;
  target_collection_id: string;
  target_collection_title: string;
  summary: string;
}

export interface Character {
  id: string;
  name: string;
  title: string;
  element: string;
  faction: string;
  voice_actor: string;
  first_appearance: string;
  accent_color: string;
  bio: string;
}

export interface Minifigure {
  id: string;
  character_id: string;
  variant_name: string;
  catalog_code: string;
  era_id: string;
  release_year: number;
  set_reference: string;
  accessories: string;
}

export interface EpisodeCastMember {
  character: Character;
  role: string;
  minifigures: Minifigure[];
}

export interface CharacterSummary {
  character: Character;
  minifigure_count: number;
  collection_count: number;
  watched_appearances: number;
  unlocked: boolean;
  level: number;
  xp_in_level: number;
  xp_for_next: number;
}

export interface CharacterRelationView {
  relation: string;
  target_id: string;
  target_name: string;
  target_accent: string;
}

export interface CharacterDetail {
  character: Character;
  minifigures: Minifigure[];
  collections: Collection[];
  relations: CharacterRelationView[];
  watched_appearances: number;
  unlocked: boolean;
  level: number;
  xp_in_level: number;
  xp_for_next: number;
}

export interface MindMapNode {
  id: string;
  kind: string;
  label: string;
  subtitle: string;
  group: string;
  accent: string;
  ref_id: string;
}

export interface MindMapEdge {
  from: string;
  to: string;
  label: string;
  kind: string;
}

export interface MindMapPayload {
  nodes: MindMapNode[];
  edges: MindMapEdge[];
}

export interface RealmEntry {
  id: string;
  name: string;
  status: string;
  era_group: string;
  inhabitants: string;
  landmarks: string;
  summary: string;
  featured_collections: string[];
  accent: string;
}

export interface ArtifactEntry {
  id: string;
  name: string;
  kind: string;
  holder: string;
  debut_collection: string;
  status: string;
  power: string;
}

export interface ElementalPowerEntry {
  id: string;
  name: string;
  master: string;
  color: string;
  category: string;
  description: string;
}

export interface FactionEntry {
  id: string;
  name: string;
  alignment: string;
  leader: string;
  active_eras: string;
  summary: string;
}

export interface UniverseCodex {
  realms: RealmEntry[];
  artifacts: ArtifactEntry[];
  powers: ElementalPowerEntry[];
  factions: FactionEntry[];
}

export interface EpisodeDetail {
  episode: EpisodeCard;
  sources: VideoSource[];
  official_links: StreamLink[];
  connections: ArcConnectionView[];
  cast: EpisodeCastMember[];
  prev_episode_id: string | null;
  next_episode_id: string | null;
}

export interface CatalogQuery {
  search: string | null;
  era_id: string | null;
  collection_id: string | null;
  kind: string | null;
  watched_filter: string | null;
  order_mode: OrderMode;
  page: number;
  page_size: number;
}

export interface CatalogPage {
  items: EpisodeCard[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface Preferences {
  order_mode: OrderMode;
  autoplay_next: boolean;
  auto_daily_check: boolean;
  reduced_motion: boolean;
  remote_catalog_url: string;
  preferred_language: string;
  preferred_services: string[];
}

export interface DashboardPayload {
  continue_watching: EpisodeCard[];
  next_unwatched: EpisodeCard | null;
  eras: EraSummary[];
  collections: Collection[];
  total_episodes: number;
  watched_episodes: number;
  available_episodes: number;
  last_verified_at: string | null;
  catalog_updated_at: string | null;
  edited_links: number;
  preferences: Preferences;
}

export interface ProgressUpdateResult {
  episode_id: string;
  position_sec: number;
  watched: boolean;
  auto_marked_watched: boolean;
}

export interface MaintenanceReport {
  checked_sources: number;
  healthy_sources: number;
  broken_sources: number;
  catalog_updated_count: number;
  catalog_reachable: boolean;
  checked_at: string;
  notes: string[];
}

export interface ImportReport {
  format_detected: string;
  episodes_matched: number;
  progress_updated: number;
  sources_added: number;
  unmatched_entries: number;
  warnings: string[];
}
