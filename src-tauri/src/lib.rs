pub mod catalog;
pub mod codex;
pub mod commands;
pub mod db;
pub mod encyclopedia;
pub mod importer;
pub mod models;
pub mod providers;
pub mod verifier;

use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{Emitter, Manager};

use crate::commands::AppState;
use crate::db::Database;
use crate::verifier::{needs_daily_check, run_maintenance};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve OS app data directory");
            let db_path = app_data_dir.join("spinjitzu_atlas.db");
            let database = Database::open(&db_path).expect("failed to initialize SQLite database");
            let db_arc = Arc::new(Mutex::new(database));

            app.manage(AppState {
                db: Arc::clone(&db_arc),
            });

            // Non-blocking daily catalog update & broken-link check loop.
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                loop {
                    let should_run = {
                        let db_clone = Arc::clone(&db_arc);
                        tokio::task::spawn_blocking(move || {
                            let Ok(guard) = db_clone.lock() else {
                                return false;
                            };
                            let auto_enabled = guard
                                .get_preferences()
                                .map(|p| p.auto_daily_check)
                                .unwrap_or(false);
                            if !auto_enabled {
                                return false;
                            }
                            let last = guard.get_last_verified_at().ok().flatten();
                            needs_daily_check(last.as_deref())
                        })
                        .await
                        .unwrap_or(false)
                    };

                    if should_run {
                        if let Ok(report) = run_maintenance(Arc::clone(&db_arc)).await {
                            let _ = handle.emit("catalog-maintenance-complete", report);
                        }
                    }

                    tokio::time::sleep(Duration::from_secs(60 * 60)).await;
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_dashboard,
            commands::query_episodes,
            commands::get_episode_detail,
            commands::save_watch_progress,
            commands::set_watched,
            commands::set_collection_watched,
            commands::mark_watched_up_to_collection,
            commands::mark_watched_before_episode,
            commands::set_local_file_path,
            commands::update_preferences,
            commands::run_catalog_maintenance,
            commands::import_timeline_text,
            commands::import_timeline_url,
            commands::export_progress_json,
            commands::open_official_source,
            commands::save_episode_links,
            commands::reset_episode_links,
            commands::export_link_edits_json,
            commands::list_characters,
            commands::get_character_detail,
            commands::get_mind_map,
            commands::get_universe_codex,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Spinjitzu Atlas");
}
