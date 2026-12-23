use serde::{Deserialize, Serialize};

use crate::providers::Provider;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum OrderMode {
    Chronological,
    Release,
}

impl OrderMode {
    pub fn as_str(&self) -> &'static str {
        match self {
            OrderMode::Chronological => "chronological",
            OrderMode::Release => "release",
        }
    }

    pub fn from_str(value: &str) -> Self {
        match value {
            "release" => OrderMode::Release,
            _ => OrderMode::Chronological,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MediaKind {
    Season,
    Special,
    Short,
    Miniseries,
}

impl MediaKind {
    pub fn as_str(&self) -> &'static str {
        match self {
            MediaKind::Season => "season",
            MediaKind::Special => "special",
            MediaKind::Short => "short",
            MediaKind::Miniseries => "miniseries",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AvailabilityStatus {
    Available,
    Unavailable,
    Broken,
    LocalOnly,
}

impl AvailabilityStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            AvailabilityStatus::Available => "available",
            AvailabilityStatus::Unavailable => "unavailable",
            AvailabilityStatus::Broken => "broken",
            AvailabilityStatus::LocalOnly => "local_only",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EraSummary {
    pub id: String,
    pub name: String,
    pub years: String,
    pub description: String,
    pub sort_order: i32,
    pub total_episodes: i64,
    pub watched_episodes: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Collection {
    pub id: String,
    pub era_id: String,
    pub title: String,
    pub code: String,
    pub kind: String,
    pub release_year: i32,
    pub canon_status: String,
    pub synopsis: String,
    pub chronological_rank: i32,
    pub release_rank: i32,
    #[serde(default)]
    pub total_episodes: i64,
    #[serde(default)]
    pub watched_episodes: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VideoSource {
    pub id: String,
    pub episode_id: String,
    pub youtube_id: String,
    pub channel_name: String,
    pub language: String,
    pub is_official: bool,
    pub is_compilation: bool,
    pub start_sec: i64,
    pub end_sec: Option<i64>,
    pub status: String,
    pub last_verified_at: Option<String>,
    pub priority: i32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct OfficialFallbackLink {
    #[serde(default)]
    pub key: String,
    pub provider: String,
    pub url: String,
    #[serde(default)]
    pub note: Option<String>,
}

impl OfficialFallbackLink {
    pub fn new(provider: &Provider, url: String, note: Option<String>) -> Self {
        Self {
            key: provider.key.to_string(),
            provider: provider.name.to_string(),
            url,
            note,
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct EpisodeLinksInput {
    pub youtube: Option<String>,
    pub start_sec: Option<i64>,
    pub end_sec: Option<i64>,
    pub streams: Vec<StreamLinkInput>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct StreamLinkInput {
    pub url: String,
    pub note: Option<String>,
}

#[derive(Debug, Clone)]
pub struct UserVideo {
    pub youtube_id: String,
    pub channel_name: String,
    pub start_sec: i64,
    pub end_sec: Option<i64>,
}

#[derive(Debug, Clone, Default)]
pub struct UserLinkEdit {
    pub youtube: Option<UserVideo>,
    pub streams: Vec<OfficialFallbackLink>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ArcConnection {
    pub id: String,
    pub from_collection_id: String,
    pub to_collection_id: String,
    pub relation: String,
    pub summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EpisodeSeed {
    pub id: String,
    pub collection_id: String,
    pub era_id: String,
    pub episode_number: i32,
    pub code: String,
    pub title: String,
    pub synopsis: String,
    pub kind: String,
    pub canon_status: String,
    pub release_date: String,
    pub duration_sec: i64,
    pub chronological_order: i32,
    pub release_order: i32,
    pub availability_note: String,
    pub official_links: Vec<OfficialFallbackLink>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EpisodeCard {
    pub id: String,
    pub collection_id: String,
    pub collection_title: String,
    pub era_id: String,
    pub era_name: String,
    pub episode_number: i32,
    pub code: String,
    pub title: String,
    pub synopsis: String,
    pub kind: String,
    pub canon_status: String,
    pub release_date: String,
    pub duration_sec: i64,
    pub chronological_order: i32,
    pub release_order: i32,
    pub availability_status: String,
    pub availability_note: String,
    pub primary_youtube_id: Option<String>,
    pub primary_start_sec: i64,
    pub primary_end_sec: Option<i64>,
    pub is_compilation: bool,
    pub local_file_path: Option<String>,
    pub position_sec: i64,
    pub watched: bool,
    pub last_watched_at: Option<String>,
    pub platforms: Vec<String>,
    pub links_edited: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EpisodeDetail {
    pub episode: EpisodeCard,
    pub sources: Vec<VideoSource>,
    pub official_links: Vec<OfficialFallbackLink>,
    pub connections: Vec<ArcConnectionView>,
    pub cast: Vec<EpisodeCastMember>,
    pub prev_episode_id: Option<String>,
    pub next_episode_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Character {
    pub id: String,
    pub name: String,
    pub title: String,
    pub element: String,
    pub faction: String,
    pub voice_actor: String,
    pub first_appearance: String,
    pub accent_color: String,
    pub bio: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Minifigure {
    pub id: String,
    pub character_id: String,
    pub variant_name: String,
    pub catalog_code: String,
    pub era_id: String,
    pub release_year: i32,
    pub set_reference: String,
    pub accessories: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CharacterRelation {
    pub from_character_id: String,
    pub to_character_id: String,
    pub relation: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EpisodeCastMember {
    pub character: Character,
    pub role: String,
    pub minifigures: Vec<Minifigure>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CharacterSummary {
    pub character: Character,
    pub minifigure_count: i64,
    pub collection_count: i64,
    pub watched_appearances: i64,
    pub unlocked: bool,
    pub level: i64,
    pub xp_in_level: i64,
    pub xp_for_next: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CharacterDetail {
    pub character: Character,
    pub minifigures: Vec<Minifigure>,
    pub collections: Vec<Collection>,
    pub relations: Vec<CharacterRelationView>,
    pub watched_appearances: i64,
    pub unlocked: bool,
    pub level: i64,
    pub xp_in_level: i64,
    pub xp_for_next: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CharacterRelationView {
    pub relation: String,
    pub target_id: String,
    pub target_name: String,
    pub target_accent: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MindMapNode {
    pub id: String,
    pub kind: String,
    pub label: String,
    pub subtitle: String,
    pub group: String,
    pub accent: String,
    pub ref_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MindMapEdge {
    pub from: String,
    pub to: String,
    pub label: String,
    pub kind: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MindMapPayload {
    pub nodes: Vec<MindMapNode>,
    pub edges: Vec<MindMapEdge>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RealmEntry {
    pub id: String,
    pub name: String,
    pub status: String,
    pub era_group: String,
    pub inhabitants: String,
    pub landmarks: String,
    pub summary: String,
    pub featured_collections: Vec<String>,
    pub accent: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ArtifactEntry {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub holder: String,
    pub debut_collection: String,
    pub status: String,
    pub power: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ElementalPowerEntry {
    pub id: String,
    pub name: String,
    pub master: String,
    pub color: String,
    pub category: String,
    pub description: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FactionEntry {
    pub id: String,
    pub name: String,
    pub alignment: String,
    pub leader: String,
    pub active_eras: String,
    pub summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UniverseCodex {
    pub realms: Vec<RealmEntry>,
    pub artifacts: Vec<ArtifactEntry>,
    pub powers: Vec<ElementalPowerEntry>,
    pub factions: Vec<FactionEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ArcConnectionView {
    pub relation: String,
    pub target_collection_id: String,
    pub target_collection_title: String,
    pub summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CatalogQuery {
    pub search: Option<String>,
    pub era_id: Option<String>,
    pub collection_id: Option<String>,
    pub kind: Option<String>,
    pub watched_filter: Option<String>,
    pub order_mode: OrderMode,
    pub page: u32,
    pub page_size: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CatalogPage {
    pub items: Vec<EpisodeCard>,
    pub total: i64,
    pub page: u32,
    pub page_size: u32,
    pub total_pages: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashboardPayload {
    pub continue_watching: Vec<EpisodeCard>,
    pub next_unwatched: Option<EpisodeCard>,
    pub eras: Vec<EraSummary>,
    pub collections: Vec<Collection>,
    pub total_episodes: i64,
    pub watched_episodes: i64,
    pub available_episodes: i64,
    pub last_verified_at: Option<String>,
    pub catalog_updated_at: Option<String>,
    pub edited_links: i64,
    pub preferences: Preferences,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Preferences {
    pub order_mode: OrderMode,
    pub autoplay_next: bool,
    pub auto_daily_check: bool,
    pub reduced_motion: bool,
    pub remote_catalog_url: String,
    pub preferred_language: String,
    #[serde(default)]
    pub preferred_services: Vec<String>,
}

impl Default for Preferences {
    fn default() -> Self {
        Self {
            order_mode: OrderMode::Chronological,
            autoplay_next: true,
            auto_daily_check: true,
            reduced_motion: false,
            remote_catalog_url: String::new(),
            preferred_language: "en".to_string(),
            preferred_services: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProgressUpdateResult {
    pub episode_id: String,
    pub position_sec: i64,
    pub watched: bool,
    pub auto_marked_watched: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MaintenanceReport {
    pub checked_sources: usize,
    pub healthy_sources: usize,
    pub broken_sources: usize,
    pub catalog_updated_count: usize,
    pub catalog_reachable: bool,
    pub checked_at: String,
    pub notes: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportReport {
    pub format_detected: String,
    pub episodes_matched: usize,
    pub progress_updated: usize,
    pub sources_added: usize,
    pub unmatched_entries: usize,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RemoteCatalogBundle {
    pub schema_version: u32,
    pub updated_at: Option<String>,
    pub sources: Vec<VideoSource>,
}
