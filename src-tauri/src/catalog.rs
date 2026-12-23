use std::collections::HashSet;
use std::sync::OnceLock;

use serde::Deserialize;

use crate::models::{
    ArcConnection, Collection, EpisodeSeed, EraSummary, OfficialFallbackLink, VideoSource,
};
use crate::providers::{find_provider, resolve_provider_url};
use crate::verifier::is_valid_youtube_id;

pub const CATALOG_SCHEMA_VERSION: u32 = 2;
pub const DEFAULT_CATALOG_URL: &str =
    "https://raw.githubusercontent.com/Louguerrier22/spinjitzu-atlas/main/catalog/atlas-catalog.json";
pub const CATALOG_SOURCE_PREFIX: &str = "official-";

const PRIORITY_STANDALONE: i32 = 50;
const PRIORITY_CHAPTER: i32 = 100;
const PRIORITY_REGIONAL: i32 = 200;

#[derive(Debug, Deserialize)]
pub struct CatalogFile {
    pub schema_version: u32,
    pub revision: i64,
    pub updated_at: String,
    eras: Vec<CatalogEra>,
    collections: Vec<CatalogCollection>,
    connections: Vec<CatalogConnection>,
}

#[derive(Debug, Deserialize)]
struct CatalogEra {
    id: String,
    name: String,
    years: String,
    description: String,
    sort_order: i32,
}

#[derive(Debug, Deserialize)]
struct CatalogCollection {
    id: String,
    era_id: String,
    title: String,
    code: String,
    kind: String,
    release_year: i32,
    canon_status: String,
    synopsis: String,
    story_rank: i32,
    duration_sec: i64,
    episodes: Vec<CatalogEpisode>,
}

#[derive(Debug, Deserialize)]
struct CatalogEpisode {
    id: String,
    title: String,
    aired: String,
    duration_sec: Option<i64>,
    #[serde(default)]
    youtube: Vec<CatalogVideo>,
    #[serde(default)]
    streams: Vec<CatalogStream>,
}

#[derive(Debug, Deserialize)]
struct CatalogVideo {
    id: String,
    start: Option<i64>,
    end: Option<i64>,
    #[serde(default)]
    regional: bool,
}

#[derive(Debug, Deserialize)]
struct CatalogStream {
    on: String,
    id: Option<String>,
    url: Option<String>,
    note: Option<String>,
}

#[derive(Debug, Deserialize)]
struct CatalogConnection {
    id: String,
    from: String,
    to: String,
    relation: String,
    summary: String,
}

pub struct SeedCatalog {
    pub eras: Vec<EraSummary>,
    pub collections: Vec<Collection>,
    pub episodes: Vec<EpisodeSeed>,
    pub sources: Vec<VideoSource>,
    pub connections: Vec<ArcConnection>,
}

pub fn bundled_catalog() -> &'static CatalogFile {
    static CATALOG: OnceLock<CatalogFile> = OnceLock::new();
    CATALOG.get_or_init(|| {
        CatalogFile::parse(include_str!("../../catalog/atlas-catalog.json"))
            .expect("bundled catalog/atlas-catalog.json is invalid")
    })
}

impl CatalogStream {
    fn resolve(&self) -> Result<OfficialFallbackLink, String> {
        let provider =
            find_provider(&self.on).ok_or_else(|| format!("unknown service '{}'", self.on))?;
        let url = match (&self.id, &self.url) {
            (Some(id), None) => provider
                .url_for_episode(id)
                .ok_or_else(|| format!("invalid {} id '{id}'", provider.name))?,
            (None, Some(url)) => {
                let (found, parsed) = resolve_provider_url(url)?;
                if found.key != provider.key {
                    return Err(format!("'{url}' is not a {} link", provider.name));
                }
                parsed.to_string()
            }
            _ => return Err(format!("{} link needs one of id or url", provider.name)),
        };
        Ok(OfficialFallbackLink::new(provider, url, self.note.clone()))
    }
}

impl CatalogFile {
    pub fn parse(text: &str) -> Result<Self, String> {
        let file: CatalogFile =
            serde_json::from_str(text).map_err(|e| format!("Catalog JSON invalid: {e}"))?;
        file.validate()?;
        Ok(file)
    }

    fn validate(&self) -> Result<(), String> {
        if self.schema_version != CATALOG_SCHEMA_VERSION {
            return Err(format!(
                "Unsupported catalog schema version {}.",
                self.schema_version
            ));
        }
        if self.revision <= 0 || self.eras.is_empty() || self.collections.is_empty() {
            return Err("Catalog is missing its revision, eras or collections.".to_string());
        }
        let eras: HashSet<&str> = self.eras.iter().map(|e| e.id.as_str()).collect();
        let mut collections: HashSet<&str> = HashSet::new();
        let mut episodes: HashSet<&str> = HashSet::new();
        for col in &self.collections {
            if !collections.insert(&col.id) {
                return Err(format!("Duplicate collection '{}'.", col.id));
            }
            if !eras.contains(col.era_id.as_str()) {
                return Err(format!("Collection '{}' has an unknown era.", col.id));
            }
            for (idx, ep) in col.episodes.iter().enumerate() {
                let at = format!("{} episode {}", col.id, idx + 1);
                if ep.id.is_empty() || !episodes.insert(&ep.id) {
                    return Err(format!("{at}: missing or repeated id '{}'.", ep.id));
                }
                for video in &ep.youtube {
                    let start = video.start.unwrap_or(0);
                    if !is_valid_youtube_id(&video.id)
                        || start < 0
                        || video.end.is_some_and(|end| end <= start)
                    {
                        return Err(format!("{at}: invalid YouTube entry '{}'.", video.id));
                    }
                }
                for stream in &ep.streams {
                    stream.resolve().map_err(|e| format!("{at}: {e}"))?;
                }
            }
        }
        for link in &self.connections {
            if !collections.contains(link.from.as_str()) || !collections.contains(link.to.as_str())
            {
                return Err(format!("Connection '{}' has an unknown end.", link.id));
            }
        }
        Ok(())
    }

    pub fn episode_count(&self) -> usize {
        self.collections.iter().map(|c| c.episodes.len()).sum()
    }

    pub fn to_seed(&self) -> SeedCatalog {
        let mut story_order: Vec<&CatalogCollection> = self.collections.iter().collect();
        story_order.sort_by_key(|c| c.story_rank);
        let mut release_order = story_order.clone();
        release_order.sort_by_key(|c| c.episodes.iter().map(|e| e.aired.as_str()).min());

        let mut collections = Vec::with_capacity(story_order.len());
        let mut episodes = Vec::new();
        let mut sources = Vec::new();

        for col in &story_order {
            let release_rank = release_order.iter().position(|c| c.id == col.id).unwrap_or(0) + 1;
            collections.push(Collection {
                id: col.id.clone(),
                era_id: col.era_id.clone(),
                title: col.title.clone(),
                code: col.code.clone(),
                kind: col.kind.clone(),
                release_year: col.release_year,
                canon_status: col.canon_status.clone(),
                synopsis: col.synopsis.clone(),
                chronological_rank: col.story_rank,
                release_rank: release_rank as i32,
                total_episodes: col.episodes.len() as i64,
                watched_episodes: 0,
            });

            for (idx, ep) in col.episodes.iter().enumerate() {
                let number = idx as i32 + 1;
                let id = ep.id.clone();
                sources.extend(ep.youtube.iter().map(|v| v.to_source(&id, &self.updated_at)));
                episodes.push(EpisodeSeed {
                    collection_id: col.id.clone(),
                    era_id: col.era_id.clone(),
                    episode_number: number,
                    code: format!("{}E{number:02}", col.code),
                    title: ep.title.clone(),
                    synopsis: col.synopsis.clone(),
                    kind: col.kind.clone(),
                    canon_status: col.canon_status.clone(),
                    release_date: ep.aired.clone(),
                    duration_sec: ep.duration_sec.unwrap_or(col.duration_sec),
                    chronological_order: episodes.len() as i32 + 1,
                    release_order: 0,
                    availability_note: String::new(),
                    official_links: ep.streams.iter().filter_map(|s| s.resolve().ok()).collect(),
                    id,
                });
            }
        }

        let mut by_release: Vec<usize> = (0..episodes.len()).collect();
        by_release.sort_by(|&a, &b| episodes[a].release_date.cmp(&episodes[b].release_date));
        for (rank, idx) in by_release.into_iter().enumerate() {
            episodes[idx].release_order = rank as i32 + 1;
        }

        SeedCatalog {
            eras: self
                .eras
                .iter()
                .map(|e| EraSummary {
                    id: e.id.clone(),
                    name: e.name.clone(),
                    years: e.years.clone(),
                    description: e.description.clone(),
                    sort_order: e.sort_order,
                    total_episodes: 0,
                    watched_episodes: 0,
                })
                .collect(),
            collections,
            episodes,
            sources,
            connections: self
                .connections
                .iter()
                .map(|c| ArcConnection {
                    id: c.id.clone(),
                    from_collection_id: c.from.clone(),
                    to_collection_id: c.to.clone(),
                    relation: c.relation.clone(),
                    summary: c.summary.clone(),
                })
                .collect(),
        }
    }
}

impl CatalogVideo {
    fn to_source(&self, episode_id: &str, verified_at: &str) -> VideoSource {
        let is_chapter = self.end.is_some();
        VideoSource {
            id: format!("{CATALOG_SOURCE_PREFIX}{episode_id}-{}", self.id),
            episode_id: episode_id.to_string(),
            youtube_id: self.id.clone(),
            channel_name: "LEGO".to_string(),
            language: "en".to_string(),
            is_official: true,
            is_compilation: is_chapter,
            start_sec: self.start.unwrap_or(0),
            end_sec: self.end,
            status: "available".to_string(),
            last_verified_at: Some(verified_at.to_string()),
            priority: if self.regional {
                PRIORITY_REGIONAL
            } else if is_chapter {
                PRIORITY_CHAPTER
            } else {
                PRIORITY_STANDALONE
            },
        }
    }
}
