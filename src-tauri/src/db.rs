use std::path::Path;
use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use thiserror::Error;

use crate::catalog::{build_seed_catalog, build_verified_official_sources, SeedCatalog};
use crate::encyclopedia::{build_seed_encyclopedia, SeedEncyclopedia};
use crate::models::{
    ArcConnectionView, CatalogPage, CatalogQuery, Character, CharacterDetail,
    CharacterRelationView, CharacterSummary, Collection, DashboardPayload, EpisodeCard,
    EpisodeCastMember, EpisodeDetail, EraSummary, MindMapEdge, MindMapNode, MindMapPayload,
    Minifigure, OfficialFallbackLink, OrderMode, Preferences, ProgressUpdateResult, VideoSource,
};

#[derive(Debug, Error)]
pub enum DbError {
    #[error("SQLite error: {0}")]
    Sqlite(#[from] rusqlite::Error),
    #[error("Serialization error: {0}")]
    Json(#[from] serde_json::Error),
    #[error("Record not found: {0}")]
    NotFound(String),
    #[error("Invalid input: {0}")]
    InvalidInput(String),
}

pub type DbResult<T> = Result<T, DbError>;

pub struct Database {
    conn: Connection,
}

impl Database {
    pub fn open(path: &Path) -> DbResult<Self> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).ok();
        }
        let conn = Connection::open(path)?;
        Self::configure_and_migrate(conn)
    }

    pub fn open_in_memory() -> DbResult<Self> {
        let conn = Connection::open_in_memory()?;
        Self::configure_and_migrate(conn)
    }

    fn configure_and_migrate(conn: Connection) -> DbResult<Self> {
        conn.execute_batch(
            "
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;
            PRAGMA foreign_keys = ON;
            PRAGMA temp_store = MEMORY;
            PRAGMA cache_size = -8000;
            ",
        )?;

        conn.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS schema_migrations (
                version INTEGER PRIMARY KEY,
                applied_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS eras (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                years TEXT NOT NULL,
                description TEXT NOT NULL,
                sort_order INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS collections (
                id TEXT PRIMARY KEY,
                era_id TEXT NOT NULL REFERENCES eras(id),
                title TEXT NOT NULL,
                code TEXT NOT NULL,
                kind TEXT NOT NULL,
                release_year INTEGER NOT NULL,
                canon_status TEXT NOT NULL,
                synopsis TEXT NOT NULL,
                chronological_rank INTEGER NOT NULL,
                release_rank INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS episodes (
                id TEXT PRIMARY KEY,
                collection_id TEXT NOT NULL REFERENCES collections(id),
                era_id TEXT NOT NULL REFERENCES eras(id),
                episode_number INTEGER NOT NULL,
                code TEXT NOT NULL,
                title TEXT NOT NULL,
                synopsis TEXT NOT NULL,
                kind TEXT NOT NULL,
                canon_status TEXT NOT NULL,
                release_date TEXT NOT NULL,
                duration_sec INTEGER NOT NULL,
                chronological_order INTEGER NOT NULL,
                release_order INTEGER NOT NULL,
                availability_note TEXT NOT NULL,
                official_links_json TEXT NOT NULL DEFAULT '[]'
            );

            CREATE TABLE IF NOT EXISTS video_sources (
                id TEXT PRIMARY KEY,
                episode_id TEXT NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
                youtube_id TEXT NOT NULL,
                channel_name TEXT NOT NULL,
                language TEXT NOT NULL,
                is_official INTEGER NOT NULL DEFAULT 1,
                is_compilation INTEGER NOT NULL DEFAULT 0,
                start_sec INTEGER NOT NULL DEFAULT 0,
                end_sec INTEGER,
                status TEXT NOT NULL DEFAULT 'available',
                last_verified_at TEXT,
                priority INTEGER NOT NULL DEFAULT 100
            );

            CREATE TABLE IF NOT EXISTS arc_connections (
                id TEXT PRIMARY KEY,
                from_collection_id TEXT NOT NULL REFERENCES collections(id),
                to_collection_id TEXT NOT NULL REFERENCES collections(id),
                relation TEXT NOT NULL,
                summary TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS watch_progress (
                episode_id TEXT PRIMARY KEY REFERENCES episodes(id) ON DELETE CASCADE,
                position_sec INTEGER NOT NULL DEFAULT 0,
                watched INTEGER NOT NULL DEFAULT 0,
                last_watched_at TEXT,
                local_file_path TEXT
            );

            CREATE TABLE IF NOT EXISTS preferences (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS maintenance_meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS characters (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                title TEXT NOT NULL,
                element TEXT NOT NULL,
                faction TEXT NOT NULL,
                voice_actor TEXT NOT NULL,
                first_appearance TEXT NOT NULL,
                accent_color TEXT NOT NULL,
                bio TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS minifigures (
                id TEXT PRIMARY KEY,
                character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
                variant_name TEXT NOT NULL,
                catalog_code TEXT NOT NULL,
                era_id TEXT NOT NULL,
                release_year INTEGER NOT NULL,
                set_reference TEXT NOT NULL,
                accessories TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS collection_characters (
                collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
                character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
                role TEXT NOT NULL,
                PRIMARY KEY (collection_id, character_id)
            );

            CREATE TABLE IF NOT EXISTS character_relations (
                from_character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
                to_character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
                relation TEXT NOT NULL,
                PRIMARY KEY (from_character_id, to_character_id, relation)
            );

            CREATE INDEX IF NOT EXISTS idx_episodes_chrono ON episodes(chronological_order);
            CREATE INDEX IF NOT EXISTS idx_episodes_release ON episodes(release_order);
            CREATE INDEX IF NOT EXISTS idx_episodes_era ON episodes(era_id);
            CREATE INDEX IF NOT EXISTS idx_episodes_collection ON episodes(collection_id);
            CREATE INDEX IF NOT EXISTS idx_sources_episode ON video_sources(episode_id, priority);
            CREATE INDEX IF NOT EXISTS idx_watch_last ON watch_progress(last_watched_at DESC);
            CREATE INDEX IF NOT EXISTS idx_minifigs_char ON minifigures(character_id, release_year);
            CREATE INDEX IF NOT EXISTS idx_col_chars_col ON collection_characters(collection_id);
            CREATE INDEX IF NOT EXISTS idx_col_chars_char ON collection_characters(character_id);
            ",
        )?;

        let mut db = Self { conn };
        db.seed_if_needed()?;
        db.seed_verified_sources_if_needed()?;
        db.seed_encyclopedia_if_needed()?;
        Ok(db)
    }

    fn seed_verified_sources_if_needed(&mut self) -> DbResult<()> {
        let applied: i64 = self.conn.query_row(
            "SELECT COUNT(*) FROM schema_migrations WHERE version = 2",
            [],
            |r| r.get(0),
        )?;
        if applied > 0 {
            return Ok(());
        }
        let sources = build_verified_official_sources();
        let tx = self.conn.transaction()?;
        for src in &sources {
            tx.execute(
                "INSERT OR IGNORE INTO video_sources
                 (id, episode_id, youtube_id, channel_name, language, is_official, is_compilation,
                  start_sec, end_sec, status, last_verified_at, priority)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
                params![
                    src.id,
                    src.episode_id,
                    src.youtube_id,
                    src.channel_name,
                    src.language,
                    src.is_official as i32,
                    src.is_compilation as i32,
                    src.start_sec,
                    src.end_sec,
                    src.status,
                    src.last_verified_at,
                    src.priority
                ],
            )?;
        }
        tx.execute(
            "INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (2, ?1)",
            params![Utc::now().to_rfc3339()],
        )?;
        tx.commit()?;
        Ok(())
    }

    fn seed_encyclopedia_if_needed(&mut self) -> DbResult<()> {
        let count: i64 = self
            .conn
            .query_row("SELECT COUNT(*) FROM characters", [], |r| r.get(0))?;
        if count > 0 {
            return Ok(());
        }
        let enc = build_seed_encyclopedia();
        self.apply_seed_encyclopedia(&enc)
    }

    fn apply_seed_encyclopedia(&mut self, enc: &SeedEncyclopedia) -> DbResult<()> {
        let tx = self.conn.transaction()?;
        for ch in &enc.characters {
            tx.execute(
                "INSERT OR REPLACE INTO characters
                 (id, name, title, element, faction, voice_actor, first_appearance, accent_color, bio)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                params![
                    ch.id,
                    ch.name,
                    ch.title,
                    ch.element,
                    ch.faction,
                    ch.voice_actor,
                    ch.first_appearance,
                    ch.accent_color,
                    ch.bio
                ],
            )?;
        }
        for fig in &enc.minifigures {
            tx.execute(
                "INSERT OR REPLACE INTO minifigures
                 (id, character_id, variant_name, catalog_code, era_id, release_year, set_reference, accessories)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![
                    fig.id,
                    fig.character_id,
                    fig.variant_name,
                    fig.catalog_code,
                    fig.era_id,
                    fig.release_year,
                    fig.set_reference,
                    fig.accessories
                ],
            )?;
        }
        for (col_id, char_id, role) in &enc.collection_cast {
            tx.execute(
                "INSERT OR IGNORE INTO collection_characters (collection_id, character_id, role)
                 VALUES (?1, ?2, ?3)",
                params![col_id, char_id, role],
            )?;
        }
        for rel in &enc.relations {
            tx.execute(
                "INSERT OR IGNORE INTO character_relations (from_character_id, to_character_id, relation)
                 VALUES (?1, ?2, ?3)",
                params![rel.from_character_id, rel.to_character_id, rel.relation],
            )?;
        }
        tx.commit()?;
        Ok(())
    }

    fn seed_if_needed(&mut self) -> DbResult<()> {
        let count: i64 = self
            .conn
            .query_row("SELECT COUNT(*) FROM episodes", [], |r| r.get(0))?;
        if count > 0 {
            return Ok(());
        }
        let seed = build_seed_catalog();
        self.apply_seed_catalog(&seed)
    }

    fn apply_seed_catalog(&mut self, seed: &SeedCatalog) -> DbResult<()> {
        let tx = self.conn.transaction()?;
        for era in &seed.eras {
            tx.execute(
                "INSERT OR REPLACE INTO eras (id, name, years, description, sort_order) VALUES (?1, ?2, ?3, ?4, ?5)",
                params![era.id, era.name, era.years, era.description, era.sort_order],
            )?;
        }
        for col in &seed.collections {
            tx.execute(
                "INSERT OR REPLACE INTO collections
                 (id, era_id, title, code, kind, release_year, canon_status, synopsis, chronological_rank, release_rank)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
                params![
                    col.id,
                    col.era_id,
                    col.title,
                    col.code,
                    col.kind,
                    col.release_year,
                    col.canon_status,
                    col.synopsis,
                    col.chronological_rank,
                    col.release_rank
                ],
            )?;
        }
        for ep in &seed.episodes {
            let links_json = serde_json::to_string(&ep.official_links)?;
            tx.execute(
                "INSERT OR REPLACE INTO episodes
                 (id, collection_id, era_id, episode_number, code, title, synopsis, kind, canon_status,
                  release_date, duration_sec, chronological_order, release_order, availability_note, official_links_json)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)",
                params![
                    ep.id,
                    ep.collection_id,
                    ep.era_id,
                    ep.episode_number,
                    ep.code,
                    ep.title,
                    ep.synopsis,
                    ep.kind,
                    ep.canon_status,
                    ep.release_date,
                    ep.duration_sec,
                    ep.chronological_order,
                    ep.release_order,
                    ep.availability_note,
                    links_json
                ],
            )?;
        }
        for src in &seed.sources {
            tx.execute(
                "INSERT OR REPLACE INTO video_sources
                 (id, episode_id, youtube_id, channel_name, language, is_official, is_compilation,
                  start_sec, end_sec, status, last_verified_at, priority)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
                params![
                    src.id,
                    src.episode_id,
                    src.youtube_id,
                    src.channel_name,
                    src.language,
                    src.is_official as i32,
                    src.is_compilation as i32,
                    src.start_sec,
                    src.end_sec,
                    src.status,
                    src.last_verified_at,
                    src.priority
                ],
            )?;
        }
        for conn in &seed.connections {
            tx.execute(
                "INSERT OR REPLACE INTO arc_connections (id, from_collection_id, to_collection_id, relation, summary)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![
                    conn.id,
                    conn.from_collection_id,
                    conn.to_collection_id,
                    conn.relation,
                    conn.summary
                ],
            )?;
        }
        tx.execute(
            "INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (1, ?1)",
            params![Utc::now().to_rfc3339()],
        )?;
        tx.commit()?;
        Ok(())
    }

    pub fn get_preferences(&self) -> DbResult<Preferences> {
        let mut prefs = Preferences::default();
        let mut stmt = self.conn.prepare("SELECT key, value FROM preferences")?;
        let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
        for row in rows {
            let (k, v) = row?;
            match k.as_str() {
                "order_mode" => prefs.order_mode = OrderMode::from_str(&v),
                "autoplay_next" => prefs.autoplay_next = v == "true",
                "auto_daily_check" => prefs.auto_daily_check = v == "true",
                "reduced_motion" => prefs.reduced_motion = v == "true",
                "remote_catalog_url" => prefs.remote_catalog_url = v,
                "preferred_language" => prefs.preferred_language = v,
                _ => {}
            }
        }
        Ok(prefs)
    }

    pub fn save_preferences(&mut self, prefs: &Preferences) -> DbResult<Preferences> {
        let pairs = [
            ("order_mode", prefs.order_mode.as_str().to_string()),
            ("autoplay_next", prefs.autoplay_next.to_string()),
            ("auto_daily_check", prefs.auto_daily_check.to_string()),
            ("reduced_motion", prefs.reduced_motion.to_string()),
            ("remote_catalog_url", prefs.remote_catalog_url.trim().to_string()),
            ("preferred_language", prefs.preferred_language.trim().to_string()),
        ];
        let tx = self.conn.transaction()?;
        for (k, v) in pairs {
            tx.execute(
                "INSERT OR REPLACE INTO preferences (key, value) VALUES (?1, ?2)",
                params![k, v],
            )?;
        }
        tx.commit()?;
        self.get_preferences()
    }

    pub fn get_last_verified_at(&self) -> DbResult<Option<String>> {
        let val = self
            .conn
            .query_row(
                "SELECT value FROM maintenance_meta WHERE key = 'last_verified_at'",
                [],
                |r| r.get::<_, String>(0),
            )
            .optional()?;
        Ok(val)
    }

    pub fn set_last_verified_at(&self, timestamp: &str) -> DbResult<()> {
        self.conn.execute(
            "INSERT OR REPLACE INTO maintenance_meta (key, value) VALUES ('last_verified_at', ?1)",
            params![timestamp],
        )?;
        Ok(())
    }

    fn base_episode_select() -> &'static str {
        "
        SELECT
            e.id,
            e.collection_id,
            c.title AS collection_title,
            e.era_id,
            er.name AS era_name,
            e.episode_number,
            e.code,
            e.title,
            e.synopsis,
            e.kind,
            e.canon_status,
            e.release_date,
            e.duration_sec,
            e.chronological_order,
            e.release_order,
            e.availability_note,
            (
                SELECT vs.youtube_id FROM video_sources vs
                WHERE vs.episode_id = e.id AND vs.is_official = 1 AND vs.status = 'available'
                ORDER BY CASE WHEN vs.language = 'en' THEN 0 ELSE 1 END, vs.priority ASC
                LIMIT 1
            ) AS primary_youtube_id,
            COALESCE((
                SELECT vs.start_sec FROM video_sources vs
                WHERE vs.episode_id = e.id AND vs.is_official = 1 AND vs.status = 'available'
                ORDER BY CASE WHEN vs.language = 'en' THEN 0 ELSE 1 END, vs.priority ASC
                LIMIT 1
            ), 0) AS primary_start_sec,
            (
                SELECT vs.end_sec FROM video_sources vs
                WHERE vs.episode_id = e.id AND vs.is_official = 1 AND vs.status = 'available'
                ORDER BY CASE WHEN vs.language = 'en' THEN 0 ELSE 1 END, vs.priority ASC
                LIMIT 1
            ) AS primary_end_sec,
            COALESCE((
                SELECT vs.is_compilation FROM video_sources vs
                WHERE vs.episode_id = e.id AND vs.is_official = 1 AND vs.status = 'available'
                ORDER BY CASE WHEN vs.language = 'en' THEN 0 ELSE 1 END, vs.priority ASC
                LIMIT 1
            ), 0) AS is_compilation,
            (
                SELECT COUNT(*) FROM video_sources vs
                WHERE vs.episode_id = e.id AND vs.status = 'broken'
            ) AS broken_count,
            wp.local_file_path,
            COALESCE(wp.position_sec, 0) AS position_sec,
            COALESCE(wp.watched, 0) AS watched,
            wp.last_watched_at
        FROM episodes e
        JOIN collections c ON c.id = e.collection_id
        JOIN eras er ON er.id = e.era_id
        LEFT JOIN watch_progress wp ON wp.episode_id = e.id
        "
    }

    fn map_episode_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<EpisodeCard> {
        let primary_youtube_id: Option<String> = r.get("primary_youtube_id")?;
        let broken_count: i64 = r.get("broken_count")?;
        let local_file_path: Option<String> = r.get("local_file_path")?;

        let availability_status = if primary_youtube_id.is_some() {
            "available".to_string()
        } else if local_file_path.as_deref().is_some_and(|s| !s.trim().is_empty()) {
            "local_only".to_string()
        } else if broken_count > 0 {
            "broken".to_string()
        } else {
            "unavailable".to_string()
        };

        Ok(EpisodeCard {
            id: r.get("id")?,
            collection_id: r.get("collection_id")?,
            collection_title: r.get("collection_title")?,
            era_id: r.get("era_id")?,
            era_name: r.get("era_name")?,
            episode_number: r.get("episode_number")?,
            code: r.get("code")?,
            title: r.get("title")?,
            synopsis: r.get("synopsis")?,
            kind: r.get("kind")?,
            canon_status: r.get("canon_status")?,
            release_date: r.get("release_date")?,
            duration_sec: r.get("duration_sec")?,
            chronological_order: r.get("chronological_order")?,
            release_order: r.get("release_order")?,
            availability_status,
            availability_note: r.get("availability_note")?,
            primary_youtube_id,
            primary_start_sec: r.get("primary_start_sec")?,
            primary_end_sec: r.get("primary_end_sec")?,
            is_compilation: r.get::<_, i32>("is_compilation")? != 0,
            local_file_path,
            position_sec: r.get("position_sec")?,
            watched: r.get::<_, i32>("watched")? != 0,
            last_watched_at: r.get("last_watched_at")?,
        })
    }

    pub fn get_dashboard(&self) -> DbResult<DashboardPayload> {
        let preferences = self.get_preferences()?;
        let order_col = match preferences.order_mode {
            OrderMode::Chronological => "e.chronological_order",
            OrderMode::Release => "e.release_order",
        };

        // Continue watching: in-progress episodes (position > 0 and not watched)
        let cw_sql = format!(
            "{} WHERE COALESCE(wp.position_sec, 0) > 0 AND COALESCE(wp.watched, 0) = 0
             ORDER BY wp.last_watched_at DESC LIMIT 6",
            Self::base_episode_select()
        );
        let mut cw_stmt = self.conn.prepare(&cw_sql)?;
        let continue_watching = cw_stmt
            .query_map([], Self::map_episode_row)?
            .collect::<Result<Vec<_>, _>>()?;

        // Next unwatched episode in the active order
        let next_sql = format!(
            "{} WHERE COALESCE(wp.watched, 0) = 0 ORDER BY {} ASC LIMIT 1",
            Self::base_episode_select(),
            order_col
        );
        let next_unwatched = self
            .conn
            .query_row(&next_sql, [], Self::map_episode_row)
            .optional()?;

        let mut era_stmt = self.conn.prepare(
            "
            SELECT
                er.id, er.name, er.years, er.description, er.sort_order,
                COUNT(e.id) AS total_episodes,
                SUM(CASE WHEN COALESCE(wp.watched, 0) = 1 THEN 1 ELSE 0 END) AS watched_episodes
            FROM eras er
            LEFT JOIN episodes e ON e.era_id = er.id
            LEFT JOIN watch_progress wp ON wp.episode_id = e.id
            GROUP BY er.id
            ORDER BY er.sort_order ASC
            ",
        )?;
        let eras = era_stmt
            .query_map([], |r| {
                Ok(EraSummary {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    years: r.get(2)?,
                    description: r.get(3)?,
                    sort_order: r.get(4)?,
                    total_episodes: r.get(5)?,
                    watched_episodes: r.get::<_, Option<i64>>(6)?.unwrap_or(0),
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        let col_order = match preferences.order_mode {
            OrderMode::Chronological => "c.chronological_rank",
            OrderMode::Release => "c.release_rank",
        };
        let mut col_stmt = self.conn.prepare(&format!(
            "SELECT c.id, c.era_id, c.title, c.code, c.kind, c.release_year, c.canon_status, c.synopsis,
                    c.chronological_rank, c.release_rank,
                    COUNT(e.id) AS total_episodes,
                    SUM(CASE WHEN COALESCE(wp.watched, 0) = 1 THEN 1 ELSE 0 END) AS watched_episodes
             FROM collections c
             LEFT JOIN episodes e ON e.collection_id = c.id
             LEFT JOIN watch_progress wp ON wp.episode_id = e.id
             GROUP BY c.id
             ORDER BY {} ASC",
            col_order
        ))?;
        let collections = col_stmt
            .query_map([], |r| {
                Ok(Collection {
                    id: r.get(0)?,
                    era_id: r.get(1)?,
                    title: r.get(2)?,
                    code: r.get(3)?,
                    kind: r.get(4)?,
                    release_year: r.get(5)?,
                    canon_status: r.get(6)?,
                    synopsis: r.get(7)?,
                    chronological_rank: r.get(8)?,
                    release_rank: r.get(9)?,
                    total_episodes: r.get(10)?,
                    watched_episodes: r.get::<_, Option<i64>>(11)?.unwrap_or(0),
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        let (total_episodes, watched_episodes, available_episodes): (i64, i64, i64) = self
            .conn
            .query_row(
                "
                SELECT
                    COUNT(*),
                    SUM(CASE WHEN COALESCE(wp.watched, 0) = 1 THEN 1 ELSE 0 END),
                    SUM(CASE WHEN EXISTS (
                        SELECT 1 FROM video_sources vs
                        WHERE vs.episode_id = e.id AND vs.is_official = 1 AND vs.status = 'available'
                    ) OR COALESCE(wp.local_file_path, '') != '' THEN 1 ELSE 0 END)
                FROM episodes e
                LEFT JOIN watch_progress wp ON wp.episode_id = e.id
                ",
                [],
                |r| Ok((r.get(0)?, r.get::<_, Option<i64>>(1)?.unwrap_or(0), r.get::<_, Option<i64>>(2)?.unwrap_or(0))),
            )?;

        Ok(DashboardPayload {
            continue_watching,
            next_unwatched,
            eras,
            collections,
            total_episodes,
            watched_episodes,
            available_episodes,
            last_verified_at: self.get_last_verified_at()?,
            preferences,
        })
    }

    pub fn query_episodes(&self, query: &CatalogQuery) -> DbResult<CatalogPage> {
        let page = query.page.max(1);
        let page_size = query.page_size.clamp(1, 50);
        let offset = ((page - 1) * page_size) as i64;

        let mut clauses: Vec<String> = Vec::new();
        let mut bind_values: Vec<rusqlite::types::Value> = Vec::new();

        if let Some(search) = query.search.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            let pattern = format!("%{}%", search.to_lowercase());
            clauses.push(
                "(LOWER(e.title) LIKE ? OR LOWER(e.code) LIKE ? OR LOWER(c.title) LIKE ? OR LOWER(e.synopsis) LIKE ?)"
                    .to_string(),
            );
            for _ in 0..4 {
                bind_values.push(rusqlite::types::Value::Text(pattern.clone()));
            }
        }

        if let Some(era_id) = query.era_id.as_deref().filter(|s| !s.is_empty() && *s != "all") {
            clauses.push("e.era_id = ?".to_string());
            bind_values.push(rusqlite::types::Value::Text(era_id.to_string()));
        }

        if let Some(collection_id) = query
            .collection_id
            .as_deref()
            .filter(|s| !s.is_empty() && *s != "all")
        {
            clauses.push("e.collection_id = ?".to_string());
            bind_values.push(rusqlite::types::Value::Text(collection_id.to_string()));
        }

        if let Some(kind) = query.kind.as_deref().filter(|s| !s.is_empty() && *s != "all") {
            clauses.push("e.kind = ?".to_string());
            bind_values.push(rusqlite::types::Value::Text(kind.to_string()));
        }

        if let Some(wf) = query.watched_filter.as_deref() {
            match wf {
                "watched" => clauses.push("COALESCE(wp.watched, 0) = 1".to_string()),
                "unwatched" => clauses.push("COALESCE(wp.watched, 0) = 0".to_string()),
                "in_progress" => {
                    clauses.push("COALESCE(wp.position_sec, 0) > 0 AND COALESCE(wp.watched, 0) = 0".to_string())
                }
                "available" => clauses.push(
                    "(EXISTS (SELECT 1 FROM video_sources vs WHERE vs.episode_id = e.id AND vs.is_official = 1 AND vs.status = 'available') OR COALESCE(wp.local_file_path, '') != '')"
                        .to_string(),
                ),
                "unavailable" => clauses.push(
                    "(NOT EXISTS (SELECT 1 FROM video_sources vs WHERE vs.episode_id = e.id AND vs.is_official = 1 AND vs.status = 'available') AND COALESCE(wp.local_file_path, '') = '')"
                        .to_string(),
                ),
                _ => {}
            }
        }

        let where_sql = if clauses.is_empty() {
            String::new()
        } else {
            format!(" WHERE {}", clauses.join(" AND "))
        };

        let count_sql = format!(
            "SELECT COUNT(*) FROM episodes e
             JOIN collections c ON c.id = e.collection_id
             LEFT JOIN watch_progress wp ON wp.episode_id = e.id
             {}",
            where_sql
        );
        let total: i64 = self.conn.query_row(
            &count_sql,
            rusqlite::params_from_iter(bind_values.iter()),
            |r| r.get(0),
        )?;

        let order_col = match query.order_mode {
            OrderMode::Chronological => "e.chronological_order",
            OrderMode::Release => "e.release_order",
        };
        let list_sql = format!(
            "{} {} ORDER BY {} ASC LIMIT ? OFFSET ?",
            Self::base_episode_select(),
            where_sql,
            order_col
        );

        let mut list_params = bind_values;
        list_params.push(rusqlite::types::Value::Integer(page_size as i64));
        list_params.push(rusqlite::types::Value::Integer(offset));

        let mut stmt = self.conn.prepare(&list_sql)?;
        let items = stmt
            .query_map(rusqlite::params_from_iter(list_params.iter()), Self::map_episode_row)?
            .collect::<Result<Vec<_>, _>>()?;

        let total_pages = if total == 0 {
            1
        } else {
            ((total as u64 + page_size as u64 - 1) / page_size as u64) as u32
        };

        Ok(CatalogPage {
            items,
            total,
            page,
            page_size,
            total_pages,
        })
    }

    pub fn get_episode_detail(&self, episode_id: &str, order_mode: OrderMode) -> DbResult<EpisodeDetail> {
        let ep_sql = format!("{} WHERE e.id = ?1", Self::base_episode_select());
        let episode = self
            .conn
            .query_row(&ep_sql, params![episode_id], Self::map_episode_row)
            .optional()?
            .ok_or_else(|| DbError::NotFound(episode_id.to_string()))?;

        let links_json: String = self.conn.query_row(
            "SELECT official_links_json FROM episodes WHERE id = ?1",
            params![episode_id],
            |r| r.get(0),
        )?;
        let official_links: Vec<OfficialFallbackLink> = serde_json::from_str(&links_json)?;

        let mut src_stmt = self.conn.prepare(
            "
            SELECT id, episode_id, youtube_id, channel_name, language, is_official, is_compilation,
                   start_sec, end_sec, status, last_verified_at, priority
            FROM video_sources
            WHERE episode_id = ?1
            ORDER BY CASE WHEN language = 'en' THEN 0 ELSE 1 END, priority ASC
            ",
        )?;
        let sources = src_stmt
            .query_map(params![episode_id], |r| {
                Ok(VideoSource {
                    id: r.get(0)?,
                    episode_id: r.get(1)?,
                    youtube_id: r.get(2)?,
                    channel_name: r.get(3)?,
                    language: r.get(4)?,
                    is_official: r.get::<_, i32>(5)? != 0,
                    is_compilation: r.get::<_, i32>(6)? != 0,
                    start_sec: r.get(7)?,
                    end_sec: r.get(8)?,
                    status: r.get(9)?,
                    last_verified_at: r.get(10)?,
                    priority: r.get(11)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        let mut conn_stmt = self.conn.prepare(
            "
            SELECT ac.relation, c.id, c.title, ac.summary
            FROM arc_connections ac
            JOIN collections c ON c.id = ac.to_collection_id
            WHERE ac.from_collection_id = ?1
            UNION ALL
            SELECT ('preceded_by:' || ac.relation), c.id, c.title, ac.summary
            FROM arc_connections ac
            JOIN collections c ON c.id = ac.from_collection_id
            WHERE ac.to_collection_id = ?1
            ",
        )?;
        let connections = conn_stmt
            .query_map(params![episode.collection_id], |r| {
                Ok(ArcConnectionView {
                    relation: r.get(0)?,
                    target_collection_id: r.get(1)?,
                    target_collection_title: r.get(2)?,
                    summary: r.get(3)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        let (order_col, current_ord) = match order_mode {
            OrderMode::Chronological => ("chronological_order", episode.chronological_order),
            OrderMode::Release => ("release_order", episode.release_order),
        };
        let prev_episode_id = self
            .conn
            .query_row(
                &format!(
                    "SELECT id FROM episodes WHERE {} < ?1 ORDER BY {} DESC LIMIT 1",
                    order_col, order_col
                ),
                params![current_ord],
                |r| r.get::<_, String>(0),
            )
            .optional()?;
        let next_episode_id = self
            .conn
            .query_row(
                &format!(
                    "SELECT id FROM episodes WHERE {} > ?1 ORDER BY {} ASC LIMIT 1",
                    order_col, order_col
                ),
                params![current_ord],
                |r| r.get::<_, String>(0),
            )
            .optional()?;

        let cast = self.get_collection_cast(&episode.collection_id, &episode.era_id)?;

        Ok(EpisodeDetail {
            episode,
            sources,
            official_links,
            connections,
            cast,
            prev_episode_id,
            next_episode_id,
        })
    }

    fn map_character(r: &rusqlite::Row<'_>) -> rusqlite::Result<Character> {
        Ok(Character {
            id: r.get("id")?,
            name: r.get("name")?,
            title: r.get("title")?,
            element: r.get("element")?,
            faction: r.get("faction")?,
            voice_actor: r.get("voice_actor")?,
            first_appearance: r.get("first_appearance")?,
            accent_color: r.get("accent_color")?,
            bio: r.get("bio")?,
        })
    }

    fn list_minifigures_for_character(&self, character_id: &str) -> DbResult<Vec<Minifigure>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, character_id, variant_name, catalog_code, era_id, release_year, set_reference, accessories
             FROM minifigures WHERE character_id = ?1 ORDER BY release_year ASC, variant_name ASC",
        )?;
        let rows = stmt
            .query_map(params![character_id], |r| {
                Ok(Minifigure {
                    id: r.get(0)?,
                    character_id: r.get(1)?,
                    variant_name: r.get(2)?,
                    catalog_code: r.get(3)?,
                    era_id: r.get(4)?,
                    release_year: r.get(5)?,
                    set_reference: r.get(6)?,
                    accessories: r.get(7)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    fn get_collection_cast(&self, collection_id: &str, era_id: &str) -> DbResult<Vec<EpisodeCastMember>> {
        let mut stmt = self.conn.prepare(
            "SELECT c.id, c.name, c.title, c.element, c.faction, c.voice_actor, c.first_appearance, c.accent_color, c.bio, cc.role
             FROM collection_characters cc
             JOIN characters c ON c.id = cc.character_id
             WHERE cc.collection_id = ?1
             ORDER BY CASE cc.role WHEN 'Main' THEN 0 WHEN 'Mentor' THEN 1 WHEN 'Antagonist' THEN 2 ELSE 3 END, c.name ASC",
        )?;
        let raw_cast: Vec<(Character, String)> = stmt
            .query_map(params![collection_id], |r| Ok((Self::map_character(r)?, r.get::<_, String>("role")?)))?
            .collect::<Result<Vec<_>, _>>()?;

        let mut cast = Vec::with_capacity(raw_cast.len());
        for (ch, role) in raw_cast {
            let mut figs = self.list_minifigures_for_character(&ch.id)?;
            // Prioritize minifigures from the episode's own era first
            figs.sort_by_key(|f| if f.era_id == era_id { 0 } else { 1 });
            cast.push(EpisodeCastMember {
                character: ch,
                role,
                minifigures: figs,
            });
        }
        Ok(cast)
    }

    pub fn list_characters(
        &self,
        search: Option<&str>,
        faction: Option<&str>,
    ) -> DbResult<Vec<CharacterSummary>> {
        let mut clauses = Vec::new();
        let mut bind: Vec<rusqlite::types::Value> = Vec::new();
        if let Some(q) = search.map(str::trim).filter(|s| !s.is_empty()) {
            let pat = format!("%{}%", q.to_lowercase());
            clauses.push("(LOWER(c.name) LIKE ? OR LOWER(c.title) LIKE ? OR LOWER(c.element) LIKE ? OR LOWER(c.voice_actor) LIKE ?)".to_string());
            for _ in 0..4 {
                bind.push(rusqlite::types::Value::Text(pat.clone()));
            }
        }
        if let Some(f) = faction.filter(|s| !s.is_empty() && *s != "all") {
            clauses.push("LOWER(c.faction) LIKE ?".to_string());
            bind.push(rusqlite::types::Value::Text(format!("%{}%", f.to_lowercase())));
        }
        let where_sql = if clauses.is_empty() {
            String::new()
        } else {
            format!("WHERE {}", clauses.join(" AND "))
        };
        let sql = format!(
            "SELECT c.id, c.name, c.title, c.element, c.faction, c.voice_actor, c.first_appearance, c.accent_color, c.bio,
                    (SELECT COUNT(*) FROM minifigures m WHERE m.character_id = c.id) AS minifigure_count,
                    (SELECT COUNT(*) FROM collection_characters cc WHERE cc.character_id = c.id) AS collection_count,
                    (SELECT COUNT(DISTINCT e.id)
                     FROM collection_characters cc
                     JOIN episodes e ON e.collection_id = cc.collection_id
                     JOIN watch_progress wp ON wp.episode_id = e.id AND wp.watched = 1
                     WHERE cc.character_id = c.id) AS watched_appearances
             FROM characters c
             {}
             ORDER BY watched_appearances DESC, c.name ASC",
            where_sql
        );
        let mut stmt = self.conn.prepare(&sql)?;
        let rows = stmt
            .query_map(rusqlite::params_from_iter(bind.iter()), |r| {
                let watched_appearances: i64 = r.get("watched_appearances")?;
                let (unlocked, level, xp_in_level, xp_for_next) =
                    Self::compute_character_progression(watched_appearances);
                Ok(CharacterSummary {
                    character: Self::map_character(r)?,
                    minifigure_count: r.get("minifigure_count")?,
                    collection_count: r.get("collection_count")?,
                    watched_appearances,
                    unlocked,
                    level,
                    xp_in_level,
                    xp_for_next,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    fn compute_character_progression(watched_appearances: i64) -> (bool, i64, i64, i64) {
        if watched_appearances <= 0 {
            return (false, 0, 0, 1);
        }
        let xp_for_next = 3;
        let level = (1 + (watched_appearances / xp_for_next)).min(20);
        let xp_in_level = watched_appearances % xp_for_next;
        (true, level, xp_in_level, xp_for_next)
    }

    pub fn get_character_detail(&self, character_id: &str) -> DbResult<CharacterDetail> {
        let character = self
            .conn
            .query_row(
                "SELECT id, name, title, element, faction, voice_actor, first_appearance, accent_color, bio
                 FROM characters WHERE id = ?1",
                params![character_id],
                Self::map_character,
            )
            .optional()?
            .ok_or_else(|| DbError::NotFound(character_id.to_string()))?;

        let watched_appearances: i64 = self.conn.query_row(
            "SELECT COUNT(DISTINCT e.id)
             FROM collection_characters cc
             JOIN episodes e ON e.collection_id = cc.collection_id
             JOIN watch_progress wp ON wp.episode_id = e.id AND wp.watched = 1
             WHERE cc.character_id = ?1",
            params![character_id],
            |r| r.get(0),
        )?;
        let (unlocked, level, xp_in_level, xp_for_next) =
            Self::compute_character_progression(watched_appearances);

        let minifigures = self.list_minifigures_for_character(character_id)?;

        let mut col_stmt = self.conn.prepare(
            "SELECT col.id, col.era_id, col.title, col.code, col.kind, col.release_year, col.canon_status, col.synopsis,
                    col.chronological_rank, col.release_rank,
                    COUNT(e.id) AS total_episodes,
                    SUM(CASE WHEN COALESCE(wp.watched, 0) = 1 THEN 1 ELSE 0 END) AS watched_episodes
             FROM collection_characters cc
             JOIN collections col ON col.id = cc.collection_id
             LEFT JOIN episodes e ON e.collection_id = col.id
             LEFT JOIN watch_progress wp ON wp.episode_id = e.id
             WHERE cc.character_id = ?1
             GROUP BY col.id
             ORDER BY col.chronological_rank ASC",
        )?;
        let collections = col_stmt
            .query_map(params![character_id], |r| {
                Ok(Collection {
                    id: r.get(0)?,
                    era_id: r.get(1)?,
                    title: r.get(2)?,
                    code: r.get(3)?,
                    kind: r.get(4)?,
                    release_year: r.get(5)?,
                    canon_status: r.get(6)?,
                    synopsis: r.get(7)?,
                    chronological_rank: r.get(8)?,
                    release_rank: r.get(9)?,
                    total_episodes: r.get(10)?,
                    watched_episodes: r.get::<_, Option<i64>>(11)?.unwrap_or(0),
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        let mut rel_stmt = self.conn.prepare(
            "SELECT cr.relation, c.id, c.name, c.accent_color
             FROM character_relations cr
             JOIN characters c ON c.id = cr.to_character_id
             WHERE cr.from_character_id = ?1
             UNION ALL
             SELECT cr.relation, c.id, c.name, c.accent_color
             FROM character_relations cr
             JOIN characters c ON c.id = cr.from_character_id
             WHERE cr.to_character_id = ?1",
        )?;
        let relations = rel_stmt
            .query_map(params![character_id], |r| {
                Ok(CharacterRelationView {
                    relation: r.get(0)?,
                    target_id: r.get(1)?,
                    target_name: r.get(2)?,
                    target_accent: r.get(3)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        Ok(CharacterDetail {
            character,
            minifigures,
            collections,
            relations,
            watched_appearances,
            unlocked,
            level,
            xp_in_level,
            xp_for_next,
        })
    }

    pub fn get_mind_map(&self) -> DbResult<MindMapPayload> {
        let mut nodes = Vec::new();
        let mut edges = Vec::new();

        let mut era_stmt = self.conn.prepare("SELECT id, name, years FROM eras ORDER BY sort_order ASC")?;
        let eras: Vec<(String, String, String)> = era_stmt
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?
            .collect::<Result<Vec<_>, _>>()?;

        let mut col_stmt = self.conn.prepare(
            "SELECT id, era_id, title, code, kind, release_year FROM collections ORDER BY chronological_rank ASC",
        )?;
        let cols: Vec<(String, String, String, String, String, i32)> = col_stmt
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?)))?
            .collect::<Result<Vec<_>, _>>()?;

        let mut ch_stmt = self.conn.prepare(
            "SELECT id, name, title, faction, accent_color FROM characters ORDER BY name ASC",
        )?;
        let chars: Vec<(String, String, String, String, String)> = ch_stmt
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)))?
            .collect::<Result<Vec<_>, _>>()?;

        nodes.push(MindMapNode {
            id: "root".into(),
            kind: "root".into(),
            label: "Ninjago Universe".into(),
            subtitle: format!(
                "{} Eras • {} Collections • {} Characters",
                eras.len(),
                cols.len(),
                chars.len()
            ),
            group: "universe".into(),
            accent: "#F5A623".into(),
            ref_id: "root".into(),
        });

        for (id, name, years) in eras {
            let node_id = format!("era:{id}");
            nodes.push(MindMapNode {
                id: node_id.clone(),
                kind: "era".into(),
                label: name,
                subtitle: years,
                group: id.clone(),
                accent: "#F5A623".into(),
                ref_id: id,
            });
            edges.push(MindMapEdge {
                from: "root".into(),
                to: node_id,
                label: "era".into(),
                kind: "hierarchy".into(),
            });
        }

        for (id, era_id, title, code, kind, year) in cols {
            let node_id = format!("col:{id}");
            nodes.push(MindMapNode {
                id: node_id.clone(),
                kind: "collection".into(),
                label: format!("{code} {title}"),
                subtitle: format!("{kind} • {year}"),
                group: era_id.clone(),
                accent: "#38BDF8".into(),
                ref_id: id,
            });
            edges.push(MindMapEdge {
                from: format!("era:{era_id}"),
                to: node_id,
                label: "contains".into(),
                kind: "hierarchy".into(),
            });
        }

        let mut ac_stmt = self.conn.prepare("SELECT from_collection_id, to_collection_id, relation FROM arc_connections")?;
        let acs: Vec<(String, String, String)> = ac_stmt
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?
            .collect::<Result<Vec<_>, _>>()?;
        for (from_id, to_id, rel) in acs {
            edges.push(MindMapEdge {
                from: format!("col:{from_id}"),
                to: format!("col:{to_id}"),
                label: rel.replace('_', " "),
                kind: "story_bridge".into(),
            });
        }

        for (id, name, title, faction, accent) in chars {
            nodes.push(MindMapNode {
                id: format!("char:{id}"),
                kind: "character".into(),
                label: name,
                subtitle: title,
                group: faction,
                accent,
                ref_id: id,
            });
        }

        let mut cr_stmt = self.conn.prepare("SELECT from_character_id, to_character_id, relation FROM character_relations")?;
        let crs: Vec<(String, String, String)> = cr_stmt
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?
            .collect::<Result<Vec<_>, _>>()?;
        for (from_id, to_id, rel) in crs {
            edges.push(MindMapEdge {
                from: format!("char:{from_id}"),
                to: format!("char:{to_id}"),
                label: rel,
                kind: "character_relation".into(),
            });
        }

        Ok(MindMapPayload { nodes, edges })
    }

    /// Saves playback position and automatically marks watched when >= 90% or within 30s of end.
    pub fn save_watch_progress(
        &self,
        episode_id: &str,
        position_sec: i64,
        segment_duration_sec: Option<i64>,
    ) -> DbResult<ProgressUpdateResult> {
        let ep_duration: i64 = self
            .conn
            .query_row(
                "SELECT duration_sec FROM episodes WHERE id = ?1",
                params![episode_id],
                |r| r.get(0),
            )
            .optional()?
            .ok_or_else(|| DbError::NotFound(episode_id.to_string()))?;

        let duration = segment_duration_sec.unwrap_or(ep_duration).max(1);
        let clamped_pos = position_sec.clamp(0, duration);

        let existing_watched: bool = self
            .conn
            .query_row(
                "SELECT watched FROM watch_progress WHERE episode_id = ?1",
                params![episode_id],
                |r| Ok(r.get::<_, i32>(0)? != 0),
            )
            .optional()?
            .unwrap_or(false);

        let near_end = (duration - clamped_pos) <= 30 || (clamped_pos * 100 / duration) >= 90;
        let watched = existing_watched || near_end;
        let auto_marked_watched = !existing_watched && near_end;
        let now = Utc::now().to_rfc3339();

        self.conn.execute(
            "
            INSERT INTO watch_progress (episode_id, position_sec, watched, last_watched_at)
            VALUES (?1, ?2, ?3, ?4)
            ON CONFLICT(episode_id) DO UPDATE SET
                position_sec = excluded.position_sec,
                watched = excluded.watched,
                last_watched_at = excluded.last_watched_at
            ",
            params![episode_id, clamped_pos, watched as i32, now],
        )?;

        Ok(ProgressUpdateResult {
            episode_id: episode_id.to_string(),
            position_sec: clamped_pos,
            watched,
            auto_marked_watched,
        })
    }

    pub fn set_watched(&self, episode_id: &str, watched: bool) -> DbResult<()> {
        let exists: bool = self
            .conn
            .query_row("SELECT 1 FROM episodes WHERE id = ?1", params![episode_id], |_| Ok(true))
            .optional()?
            .unwrap_or(false);
        if !exists {
            return Err(DbError::NotFound(episode_id.to_string()));
        }
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            "
            INSERT INTO watch_progress (episode_id, position_sec, watched, last_watched_at)
            VALUES (?1, 0, ?2, ?3)
            ON CONFLICT(episode_id) DO UPDATE SET
                watched = excluded.watched,
                position_sec = CASE WHEN excluded.watched = 1 THEN watch_progress.position_sec ELSE 0 END,
                last_watched_at = excluded.last_watched_at
            ",
            params![episode_id, watched as i32, now],
        )?;
        Ok(())
    }

    pub fn set_collection_watched(&mut self, collection_id: &str, watched: bool) -> DbResult<usize> {
        let now = Utc::now().to_rfc3339();
        let tx = self.conn.transaction()?;
        let affected = tx.execute(
            "
            INSERT INTO watch_progress (episode_id, position_sec, watched, last_watched_at)
            SELECT id, CASE WHEN ?2 = 1 THEN duration_sec ELSE 0 END, ?2, ?3 FROM episodes WHERE collection_id = ?1
            ON CONFLICT(episode_id) DO UPDATE SET
                position_sec = excluded.position_sec,
                watched = excluded.watched,
                last_watched_at = excluded.last_watched_at
            ",
            params![collection_id, watched as i32, now],
        )?;
        tx.commit()?;
        Ok(affected)
    }

    pub fn mark_watched_up_to_collection(&mut self, collection_id: &str) -> DbResult<usize> {
        let max_order: Option<i64> = self
            .conn
            .query_row(
                "SELECT MAX(chronological_order) FROM episodes WHERE collection_id = ?1",
                params![collection_id],
                |r| r.get(0),
            )
            .optional()?
            .flatten();
        let Some(cutoff) = max_order else {
            return Err(DbError::NotFound(collection_id.to_string()));
        };
        let now = Utc::now().to_rfc3339();
        let tx = self.conn.transaction()?;
        let affected = tx.execute(
            "
            INSERT INTO watch_progress (episode_id, position_sec, watched, last_watched_at)
            SELECT id, duration_sec, 1, ?2 FROM episodes WHERE chronological_order <= ?1
            ON CONFLICT(episode_id) DO UPDATE SET
                position_sec = excluded.position_sec,
                watched = 1,
                last_watched_at = excluded.last_watched_at
            ",
            params![cutoff, now],
        )?;
        tx.commit()?;
        Ok(affected)
    }

    pub fn mark_watched_before_episode(&mut self, episode_id: &str) -> DbResult<usize> {
        let cutoff: Option<i64> = self
            .conn
            .query_row(
                "SELECT chronological_order FROM episodes WHERE id = ?1",
                params![episode_id],
                |r| r.get(0),
            )
            .optional()?;
        let Some(order) = cutoff else {
            return Err(DbError::NotFound(episode_id.to_string()));
        };
        let now = Utc::now().to_rfc3339();
        let tx = self.conn.transaction()?;
        let affected = tx.execute(
            "
            INSERT INTO watch_progress (episode_id, position_sec, watched, last_watched_at)
            SELECT id, duration_sec, 1, ?2 FROM episodes WHERE chronological_order < ?1
            ON CONFLICT(episode_id) DO UPDATE SET
                position_sec = excluded.position_sec,
                watched = 1,
                last_watched_at = excluded.last_watched_at
            ",
            params![order, now],
        )?;
        tx.execute(
            "UPDATE watch_progress SET position_sec = 0, watched = 0, last_watched_at = NULL WHERE episode_id IN (SELECT id FROM episodes WHERE chronological_order >= ?1)",
            params![order],
        )?;
        tx.commit()?;
        Ok(affected)
    }

    pub fn set_local_file_path(&self, episode_id: &str, path: Option<&str>) -> DbResult<()> {
        let exists: bool = self
            .conn
            .query_row("SELECT 1 FROM episodes WHERE id = ?1", params![episode_id], |_| Ok(true))
            .optional()?
            .unwrap_or(false);
        if !exists {
            return Err(DbError::NotFound(episode_id.to_string()));
        }
        let cleaned = path.map(str::trim).filter(|s| !s.is_empty());
        self.conn.execute(
            "
            INSERT INTO watch_progress (episode_id, position_sec, watched, local_file_path)
            VALUES (?1, 0, 0, ?2)
            ON CONFLICT(episode_id) DO UPDATE SET
                local_file_path = excluded.local_file_path
            ",
            params![episode_id, cleaned],
        )?;
        Ok(())
    }

    pub fn list_all_sources(&self) -> DbResult<Vec<VideoSource>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, episode_id, youtube_id, channel_name, language, is_official, is_compilation,
                    start_sec, end_sec, status, last_verified_at, priority
             FROM video_sources",
        )?;
        let rows = stmt
            .query_map([], |r| {
                Ok(VideoSource {
                    id: r.get(0)?,
                    episode_id: r.get(1)?,
                    youtube_id: r.get(2)?,
                    channel_name: r.get(3)?,
                    language: r.get(4)?,
                    is_official: r.get::<_, i32>(5)? != 0,
                    is_compilation: r.get::<_, i32>(6)? != 0,
                    start_sec: r.get(7)?,
                    end_sec: r.get(8)?,
                    status: r.get(9)?,
                    last_verified_at: r.get(10)?,
                    priority: r.get(11)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn update_source_status(&self, source_id: &str, status: &str, checked_at: &str) -> DbResult<()> {
        self.conn.execute(
            "UPDATE video_sources SET status = ?2, last_verified_at = ?3 WHERE id = ?1",
            params![source_id, status, checked_at],
        )?;
        Ok(())
    }

    pub fn upsert_video_source(&self, src: &VideoSource) -> DbResult<bool> {
        let exists: bool = self
            .conn
            .query_row("SELECT 1 FROM episodes WHERE id = ?1", params![src.episode_id], |_| Ok(true))
            .optional()?
            .unwrap_or(false);
        if !exists {
            return Ok(false);
        }
        self.conn.execute(
            "INSERT OR REPLACE INTO video_sources
             (id, episode_id, youtube_id, channel_name, language, is_official, is_compilation,
              start_sec, end_sec, status, last_verified_at, priority)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
            params![
                src.id,
                src.episode_id,
                src.youtube_id,
                src.channel_name,
                src.language,
                src.is_official as i32,
                src.is_compilation as i32,
                src.start_sec,
                src.end_sec,
                src.status,
                src.last_verified_at,
                src.priority
            ],
        )?;
        Ok(true)
    }

    pub fn find_episode_id_by_hint(&self, hint: &str) -> DbResult<Option<String>> {
        let norm = hint.trim().to_lowercase();
        if norm.is_empty() {
            return Ok(None);
        }
        if let Some(id) = self
            .conn
            .query_row(
                "SELECT id FROM episodes WHERE LOWER(id) = ?1 OR LOWER(code) = ?1 OR LOWER(title) = ?1 LIMIT 1",
                params![norm],
                |r| r.get::<_, String>(0),
            )
            .optional()?
        {
            return Ok(Some(id));
        }
        Ok(None)
    }

    pub fn export_progress_json(&self) -> DbResult<String> {
        let mut stmt = self.conn.prepare(
            "SELECT wp.episode_id, e.code, e.title, wp.position_sec, wp.watched, wp.last_watched_at
             FROM watch_progress wp
             JOIN episodes e ON e.id = wp.episode_id
             WHERE wp.watched = 1 OR wp.position_sec > 0
             ORDER BY e.chronological_order ASC",
        )?;
        let entries: Vec<serde_json::Value> = stmt
            .query_map([], |r| {
                Ok(serde_json::json!({
                    "episode_id": r.get::<_, String>(0)?,
                    "code": r.get::<_, String>(1)?,
                    "title": r.get::<_, String>(2)?,
                    "position_sec": r.get::<_, i64>(3)?,
                    "watched": r.get::<_, i32>(4)? != 0,
                    "last_watched_at": r.get::<_, Option<String>>(5)?
                }))
            })?
            .collect::<Result<Vec<_>, _>>()?;

        let bundle = serde_json::json!({
            "schema_version": 1,
            "exported_at": Utc::now().to_rfc3339(),
            "app": "spinjitzu-atlas",
            "progress": entries
        });
        Ok(serde_json::to_string_pretty(&bundle)?)
    }
}
