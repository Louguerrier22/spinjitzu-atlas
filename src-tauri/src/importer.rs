use chrono::Utc;
use serde_json::Value;

use crate::db::Database;
use crate::models::{ImportReport, VideoSource};
use crate::verifier::{is_official_channel, is_valid_youtube_id};

const MAX_IMPORT_BYTES: usize = 5 * 1024 * 1024;

pub fn import_payload(db: &Database, raw: &str) -> Result<ImportReport, String> {
    if raw.len() > MAX_IMPORT_BYTES {
        return Err("Import payload exceeds 5 MB limit.".to_string());
    }
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Import payload is empty.".to_string());
    }

    if trimmed.starts_with('{') || trimmed.starts_with('[') {
        import_json(db, trimmed)
    } else {
        import_csv(db, trimmed)
    }
}

fn import_json(db: &Database, raw: &str) -> Result<ImportReport, String> {
    let value: Value = serde_json::from_str(raw).map_err(|e| format!("Invalid JSON: {e}"))?;
    let mut report = ImportReport {
        format_detected: "json".to_string(),
        episodes_matched: 0,
        progress_updated: 0,
        sources_added: 0,
        unmatched_entries: 0,
        warnings: Vec::new(),
    };

    match &value {
        Value::Array(items) => {
            report.format_detected = "ninjago_timeline_array_json".to_string();
            for item in items {
                apply_item(db, item, &mut report)?;
            }
        }
        Value::Object(map) => {
            if let Some(arr) = map.get("progress").and_then(Value::as_array) {
                report.format_detected = "spinjitzu_atlas_json".to_string();
                for item in arr {
                    apply_item(db, item, &mut report)?;
                }
            }
            if let Some(arr) = map.get("episodes").and_then(Value::as_array) {
                report.format_detected = "ninjago_timeline_catalog_json".to_string();
                for item in arr {
                    apply_item(db, item, &mut report)?;
                }
            }
            if let Some(arr) = map.get("timeline").and_then(Value::as_array) {
                report.format_detected = "ninjago_timeline_json".to_string();
                for item in arr {
                    apply_item(db, item, &mut report)?;
                }
            }
            if let Some(arr) = map.get("sources").and_then(Value::as_array) {
                for src_val in arr {
                    apply_source_value(db, src_val, None, &mut report)?;
                }
            }
            if let Some(arr) = map.get("watched").and_then(Value::as_array) {
                report.format_detected = "ninjago_timeline_watched_list".to_string();
                for entry in arr {
                    if let Some(hint) = entry.as_str() {
                        match db.find_episode_id_by_hint(hint).map_err(|e| e.to_string())? {
                            Some(ep_id) => {
                                db.set_watched(&ep_id, true).map_err(|e| e.to_string())?;
                                report.episodes_matched += 1;
                                report.progress_updated += 1;
                            }
                            None => report.unmatched_entries += 1,
                        }
                    }
                }
            }
            // Also support flat localStorage key->bool or key->number maps (e.g. {"S01E01": true})
            let has_known_section = ["progress", "episodes", "timeline", "sources", "watched"]
                .iter()
                .any(|k| map.contains_key(*k));
            if !has_known_section {
                report.format_detected = "localstorage_map_json".to_string();
                for (k, v) in map {
                    match db.find_episode_id_by_hint(k).map_err(|e| e.to_string())? {
                        Some(ep_id) => {
                            report.episodes_matched += 1;
                            if let Some(b) = v.as_bool() {
                                db.set_watched(&ep_id, b).map_err(|e| e.to_string())?;
                                report.progress_updated += 1;
                            } else if let Some(sec) = v.as_i64() {
                                db.save_watch_progress(&ep_id, sec, None)
                                    .map_err(|e| e.to_string())?;
                                report.progress_updated += 1;
                            }
                        }
                        None => report.unmatched_entries += 1,
                    }
                }
            }
        }
        _ => return Err("Expected a JSON object or array.".to_string()),
    }

    Ok(report)
}

fn apply_item(db: &Database, item: &Value, report: &mut ImportReport) -> Result<(), String> {
    if let Some(hint) = item.as_str() {
        match db.find_episode_id_by_hint(hint).map_err(|e| e.to_string())? {
            Some(ep_id) => {
                db.set_watched(&ep_id, true).map_err(|e| e.to_string())?;
                report.episodes_matched += 1;
                report.progress_updated += 1;
            }
            None => report.unmatched_entries += 1,
        }
        return Ok(());
    }

    let Some(obj) = item.as_object() else {
        report.unmatched_entries += 1;
        return Ok(());
    };

    let hint = ["episode_id", "id", "code", "title", "name"]
        .iter()
        .find_map(|k| obj.get(*k).and_then(Value::as_str))
        .unwrap_or("");

    let Some(ep_id) = db.find_episode_id_by_hint(hint).map_err(|e| e.to_string())? else {
        report.unmatched_entries += 1;
        return Ok(());
    };

    report.episodes_matched += 1;

    let watched = obj
        .get("watched")
        .or_else(|| obj.get("completed"))
        .and_then(Value::as_bool);
    let pos = obj
        .get("position_sec")
        .or_else(|| obj.get("timestamp"))
        .or_else(|| obj.get("progress_sec"))
        .and_then(Value::as_i64);

    if let Some(w) = watched {
        db.set_watched(&ep_id, w).map_err(|e| e.to_string())?;
        report.progress_updated += 1;
    }
    if let Some(p) = pos {
        db.save_watch_progress(&ep_id, p, None)
            .map_err(|e| e.to_string())?;
        if watched.is_none() {
            report.progress_updated += 1;
        }
    }

    if obj.contains_key("youtube_id") || obj.contains_key("videoId") {
        apply_source_value(db, item, Some(&ep_id), report)?;
    }

    Ok(())
}

fn apply_source_value(
    db: &Database,
    val: &Value,
    fallback_ep_id: Option<&str>,
    report: &mut ImportReport,
) -> Result<(), String> {
    let Some(obj) = val.as_object() else {
        return Ok(());
    };
    let Some(yt_id) = obj
        .get("youtube_id")
        .or_else(|| obj.get("videoId"))
        .and_then(Value::as_str)
    else {
        return Ok(());
    };
    if !is_valid_youtube_id(yt_id) {
        report
            .warnings
            .push(format!("Rejected invalid YouTube ID '{yt_id}'."));
        return Ok(());
    }
    let channel = obj
        .get("channel_name")
        .or_else(|| obj.get("channel"))
        .and_then(Value::as_str)
        .unwrap_or("");
    if !is_official_channel(channel) {
        report.warnings.push(format!(
            "Skipped YouTube source '{yt_id}': channel '{channel}' is not on the official allowlist."
        ));
        return Ok(());
    }
    let ep_id = if let Some(id) = fallback_ep_id {
        id.to_string()
    } else if let Some(hint) = obj.get("episode_id").and_then(Value::as_str) {
        match db.find_episode_id_by_hint(hint).map_err(|e| e.to_string())? {
            Some(found) => found,
            None => {
                report.unmatched_entries += 1;
                return Ok(());
            }
        }
    } else {
        return Ok(());
    };

    let start_sec = obj.get("start_sec").and_then(Value::as_i64).unwrap_or(0).max(0);
    let end_sec = obj.get("end_sec").and_then(Value::as_i64).filter(|e| *e > start_sec);
    let language = obj
        .get("language")
        .and_then(Value::as_str)
        .unwrap_or("en")
        .to_lowercase();
    let is_compilation = obj
        .get("is_compilation")
        .and_then(Value::as_bool)
        .unwrap_or(end_sec.is_some());

    let src = VideoSource {
        id: format!("imp-{ep_id}-{yt_id}-{start_sec}"),
        episode_id: ep_id,
        youtube_id: yt_id.to_string(),
        channel_name: channel.to_string(),
        language,
        is_official: true,
        is_compilation,
        start_sec,
        end_sec,
        status: "available".to_string(),
        last_verified_at: Some(Utc::now().to_rfc3339()),
        priority: 50,
    };

    if db.upsert_video_source(&src).map_err(|e| e.to_string())? {
        report.sources_added += 1;
    }
    Ok(())
}

fn import_csv(db: &Database, raw: &str) -> Result<ImportReport, String> {
    let mut report = ImportReport {
        format_detected: "csv".to_string(),
        episodes_matched: 0,
        progress_updated: 0,
        sources_added: 0,
        unmatched_entries: 0,
        warnings: Vec::new(),
    };

    for (idx, line) in raw.lines().enumerate() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let parts: Vec<&str> = line.split(',').map(str::trim).collect();
        if idx == 0
            && parts
                .first()
                .is_some_and(|h| h.eq_ignore_ascii_case("episode") || h.eq_ignore_ascii_case("code") || h.eq_ignore_ascii_case("id"))
        {
            continue;
        }
        let hint = parts.first().copied().unwrap_or("");
        let Some(ep_id) = db.find_episode_id_by_hint(hint).map_err(|e| e.to_string())? else {
            report.unmatched_entries += 1;
            continue;
        };
        report.episodes_matched += 1;
        let watched = parts
            .get(1)
            .map(|v| matches!(v.to_lowercase().as_str(), "true" | "1" | "yes" | "watched"))
            .unwrap_or(true);
        let pos = parts.get(2).and_then(|v| v.parse::<i64>().ok());
        db.set_watched(&ep_id, watched).map_err(|e| e.to_string())?;
        if let Some(p) = pos {
            db.save_watch_progress(&ep_id, p, None)
                .map_err(|e| e.to_string())?;
        }
        report.progress_updated += 1;
    }

    Ok(report)
}
