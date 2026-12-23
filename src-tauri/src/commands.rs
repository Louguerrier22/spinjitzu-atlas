use std::sync::{Arc, Mutex};
use tauri::State;

use crate::codex::build_universe_codex;
use crate::db::Database;
use crate::importer::import_payload;
use crate::models::{
    CatalogPage, CatalogQuery, CharacterDetail, CharacterSummary, DashboardPayload, EpisodeDetail,
    EpisodeLinksInput, ImportReport, MaintenanceReport, MindMapPayload, OrderMode, Preferences, ProgressUpdateResult,
    UniverseCodex, UserLinkEdit, UserVideo, OfficialFallbackLink,
};
use crate::providers::{parse_youtube_id, resolve_provider_url};
use crate::verifier::{
    build_safe_http_client, fetch_capped_text, fetch_official_channel, run_maintenance, validate_https_public_url,
};

pub struct AppState {
    pub db: Arc<Mutex<Database>>,
}

async fn run_db<T, F>(state: &State<'_, AppState>, f: F) -> Result<T, String>
where
    T: Send + 'static,
    F: FnOnce(&mut Database) -> Result<T, String> + Send + 'static,
{
    let db = Arc::clone(&state.db);
    tokio::task::spawn_blocking(move || {
        let mut guard = db.lock().map_err(|_| "Database lock poisoned".to_string())?;
        f(&mut guard)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn get_dashboard(state: State<'_, AppState>) -> Result<DashboardPayload, String> {
    run_db(&state, |db| db.get_dashboard().map_err(|e| e.to_string())).await
}

#[tauri::command]
pub async fn query_episodes(
    state: State<'_, AppState>,
    query: CatalogQuery,
) -> Result<CatalogPage, String> {
    run_db(&state, move |db| {
        db.query_episodes(&query).map_err(|e| e.to_string())
    })
    .await
}

#[tauri::command]
pub async fn get_episode_detail(
    state: State<'_, AppState>,
    episode_id: String,
    order_mode: OrderMode,
) -> Result<EpisodeDetail, String> {
    run_db(&state, move |db| {
        db.get_episode_detail(&episode_id, order_mode)
            .map_err(|e| e.to_string())
    })
    .await
}

#[tauri::command]
pub async fn save_watch_progress(
    state: State<'_, AppState>,
    episode_id: String,
    position_sec: i64,
    segment_duration_sec: Option<i64>,
) -> Result<ProgressUpdateResult, String> {
    run_db(&state, move |db| {
        db.save_watch_progress(&episode_id, position_sec, segment_duration_sec)
            .map_err(|e| e.to_string())
    })
    .await
}

#[tauri::command]
pub async fn set_watched(
    state: State<'_, AppState>,
    episode_id: String,
    watched: bool,
) -> Result<(), String> {
    run_db(&state, move |db| {
        db.set_watched(&episode_id, watched)
            .map_err(|e| e.to_string())
    })
    .await
}

#[tauri::command]
pub async fn set_collection_watched(
    state: State<'_, AppState>,
    collection_id: String,
    watched: bool,
) -> Result<usize, String> {
    run_db(&state, move |db| {
        db.set_collection_watched(&collection_id, watched)
            .map_err(|e| e.to_string())
    })
    .await
}

#[tauri::command]
pub async fn mark_watched_up_to_collection(
    state: State<'_, AppState>,
    collection_id: String,
) -> Result<usize, String> {
    run_db(&state, move |db| {
        db.mark_watched_up_to_collection(&collection_id)
            .map_err(|e| e.to_string())
    })
    .await
}

#[tauri::command]
pub async fn mark_watched_before_episode(
    state: State<'_, AppState>,
    episode_id: String,
) -> Result<usize, String> {
    run_db(&state, move |db| {
        db.mark_watched_before_episode(&episode_id)
            .map_err(|e| e.to_string())
    })
    .await
}

#[tauri::command]
pub async fn set_local_file_path(
    state: State<'_, AppState>,
    episode_id: String,
    path: Option<String>,
) -> Result<(), String> {
    run_db(&state, move |db| {
        db.set_local_file_path(&episode_id, path.as_deref())
            .map_err(|e| e.to_string())
    })
    .await
}

#[tauri::command]
pub async fn update_preferences(
    state: State<'_, AppState>,
    preferences: Preferences,
) -> Result<Preferences, String> {
    if !preferences.remote_catalog_url.trim().is_empty() {
        validate_https_public_url(&preferences.remote_catalog_url)?;
    }
    run_db(&state, move |db| {
        db.save_preferences(&preferences).map_err(|e| e.to_string())
    })
    .await
}

#[tauri::command]
pub async fn run_catalog_maintenance(
    state: State<'_, AppState>,
) -> Result<MaintenanceReport, String> {
    run_maintenance(Arc::clone(&state.db)).await
}

#[tauri::command]
pub async fn import_timeline_text(
    state: State<'_, AppState>,
    payload: String,
) -> Result<ImportReport, String> {
    run_db(&state, move |db| import_payload(db, &payload)).await
}

#[tauri::command]
pub async fn import_timeline_url(
    state: State<'_, AppState>,
    url: String,
) -> Result<ImportReport, String> {
    let parsed = validate_https_public_url(&url)?;
    let client = build_safe_http_client(15)?;
    let body = fetch_capped_text(&client, &parsed).await?;
    run_db(&state, move |db| import_payload(db, &body)).await
}

#[tauri::command]
pub async fn export_progress_json(state: State<'_, AppState>) -> Result<String, String> {
    run_db(&state, |db| {
        db.export_progress_json().map_err(|e| e.to_string())
    })
    .await
}

#[tauri::command]
pub async fn open_official_source(url: String) -> Result<(), String> {
    let (_, parsed) = resolve_provider_url(&url)?;
    let target = parsed.to_string();
    tokio::task::spawn_blocking(move || {
        open::that_detached(&target).map_err(|e| format!("Could not open browser: {e}"))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn save_episode_links(
    state: State<'_, AppState>,
    episode_id: String,
    links: EpisodeLinksInput,
) -> Result<(), String> {
    let streams = links
        .streams
        .iter()
        .filter(|s| !s.url.trim().is_empty())
        .map(|s| {
            let (provider, url) = resolve_provider_url(&s.url)?;
            let note = s.note.as_deref().map(str::trim).filter(|n| !n.is_empty());
            Ok(OfficialFallbackLink::new(provider, url.to_string(), note.map(str::to_string)))
        })
        .collect::<Result<Vec<_>, String>>()?;

    let youtube = match links.youtube.as_deref().map(str::trim).filter(|v| !v.is_empty()) {
        None => None,
        Some(raw) => {
            let youtube_id = parse_youtube_id(raw)
                .ok_or("That does not look like a YouTube video link or ID.")?;
            let start_sec = links.start_sec.unwrap_or(0);
            if start_sec < 0 || links.end_sec.is_some_and(|end| end <= start_sec) {
                return Err("The end time must be after the start time.".to_string());
            }
            let client = build_safe_http_client(8)?;
            Some(UserVideo {
                channel_name: fetch_official_channel(&client, &youtube_id).await?,
                youtube_id,
                start_sec,
                end_sec: links.end_sec,
            })
        }
    };

    run_db(&state, move |db| {
        db.save_user_links(&episode_id, &UserLinkEdit { youtube, streams })
            .map_err(|e| e.to_string())
    })
    .await
}

#[tauri::command]
pub async fn reset_episode_links(
    state: State<'_, AppState>,
    episode_id: String,
) -> Result<(), String> {
    run_db(&state, move |db| db.reset_user_links(&episode_id).map_err(|e| e.to_string())).await
}

#[tauri::command]
pub async fn export_link_edits_json(state: State<'_, AppState>) -> Result<String, String> {
    run_db(&state, |db| db.export_link_edits_json().map_err(|e| e.to_string())).await
}

#[tauri::command]
pub async fn list_characters(
    state: State<'_, AppState>,
    search: Option<String>,
    faction: Option<String>,
) -> Result<Vec<CharacterSummary>, String> {
    run_db(&state, move |db| {
        db.list_characters(search.as_deref(), faction.as_deref())
            .map_err(|e| e.to_string())
    })
    .await
}

#[tauri::command]
pub async fn get_character_detail(
    state: State<'_, AppState>,
    character_id: String,
) -> Result<CharacterDetail, String> {
    run_db(&state, move |db| {
        db.get_character_detail(&character_id)
            .map_err(|e| e.to_string())
    })
    .await
}

#[tauri::command]
pub async fn get_mind_map(state: State<'_, AppState>) -> Result<MindMapPayload, String> {
    run_db(&state, |db| db.get_mind_map().map_err(|e| e.to_string())).await
}

#[tauri::command]
pub async fn get_universe_codex() -> Result<UniverseCodex, String> {
    Ok(build_universe_codex())
}
