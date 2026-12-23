use std::collections::{BTreeSet, HashMap};
use std::net::IpAddr;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use chrono::{DateTime, Utc};
use serde::Deserialize;
use tokio::sync::Semaphore;
use url::{Host, Url};

use crate::catalog::{CatalogFile, DEFAULT_CATALOG_URL};
use crate::db::{Database, USER_SOURCE_PREFIX};
use crate::models::{MaintenanceReport, RemoteCatalogBundle};

const MAX_CONCURRENT_CHECKS: usize = 6;
const REQUEST_TIMEOUT_SECS: u64 = 8;
const MAX_REMOTE_BYTES: usize = 5 * 1024 * 1024;

const OFFICIAL_CHANNELS: &[&str] = &[
    "lego",
    "wildbrain",
    "wildbrain kids",
    "wildbrain - cartoon super heroes",
    "cartoon network",
    "netflix after school",
    "peacock kids",
    "ninjago",
];

#[derive(Debug, Deserialize)]
struct YoutubeOEmbed {
    author_name: Option<String>,
}

pub fn is_valid_youtube_id(id: &str) -> bool {
    id.len() == 11
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

pub fn is_official_channel(channel: &str) -> bool {
    let lower = channel.trim().to_lowercase();
    OFFICIAL_CHANNELS
        .iter()
        .any(|allowed| lower == *allowed || lower.starts_with(&format!("{} ", allowed)))
}

pub fn validate_https_public_url(raw: &str) -> Result<Url, String> {
    let parsed = Url::parse(raw.trim()).map_err(|e| format!("Invalid URL: {e}"))?;
    if parsed.scheme() != "https" {
        return Err("Only https:// URLs are allowed.".to_string());
    }
    match parsed.host() {
        Some(Host::Domain(domain)) => {
            let d = domain.to_lowercase();
            if d == "localhost" || d.ends_with(".local") || d.ends_with(".internal") {
                return Err("Local or internal hostnames are not allowed.".to_string());
            }
        }
        Some(Host::Ipv4(ip)) => {
            if ip.is_private()
                || ip.is_loopback()
                || ip.is_link_local()
                || ip.is_unspecified()
                || ip.is_broadcast()
            {
                return Err("Private or loopback IPv4 addresses are not allowed.".to_string());
            }
        }
        Some(Host::Ipv6(ip)) => {
            if ip.is_loopback() || ip.is_unspecified() || is_private_ipv6(ip.into()) {
                return Err("Private or loopback IPv6 addresses are not allowed.".to_string());
            }
        }
        None => return Err("URL must include a valid host.".to_string()),
    }
    Ok(parsed)
}

fn is_private_ipv6(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V6(v6) => {
            if let Some(v4) = v6.to_ipv4_mapped() {
                return v4.is_private()
                    || v4.is_loopback()
                    || v4.is_link_local()
                    || v4.is_unspecified()
                    || v4.is_broadcast();
            }
            let seg0 = v6.segments()[0];
            (seg0 & 0xfe00) == 0xfc00 || (seg0 & 0xffc0) == 0xfe80
        }
        IpAddr::V4(_) => false,
    }
}

pub fn build_safe_http_client(timeout_secs: u64) -> Result<reqwest::Client, String> {
    let policy = reqwest::redirect::Policy::custom(|attempt| {
        if attempt.previous().len() >= 5 {
            return attempt.error("Too many redirects");
        }
        if let Err(reason) = validate_https_public_url(attempt.url().as_str()) {
            return attempt.error(reason);
        }
        attempt.follow()
    });
    reqwest::Client::builder()
        .timeout(Duration::from_secs(timeout_secs))
        .redirect(policy)
        .user_agent("SpinjitzuAtlas/0.1")
        .build()
        .map_err(|e| e.to_string())
}

pub fn needs_daily_check(last_verified_at: Option<&str>) -> bool {
    let Some(ts) = last_verified_at else {
        return true;
    };
    let Ok(parsed) = DateTime::parse_from_rfc3339(ts) else {
        return true;
    };
    let elapsed = Utc::now().signed_duration_since(parsed.with_timezone(&Utc));
    elapsed.num_hours() >= 24
}

pub async fn fetch_capped_text(client: &reqwest::Client, url: &Url) -> Result<String, String> {
    let mut resp = client
        .get(url.clone())
        .send()
        .await
        .map_err(|e| format!("Network error: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("Remote server returned HTTP {}", resp.status()));
    }
    if let Some(len) = resp.content_length() {
        if len as usize > MAX_REMOTE_BYTES {
            return Err("Remote payload exceeds the 5 MB safety limit.".to_string());
        }
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = resp
        .chunk()
        .await
        .map_err(|e| format!("Failed reading response body: {e}"))?
    {
        if bytes.len() + chunk.len() > MAX_REMOTE_BYTES {
            return Err("Remote payload exceeds the 5 MB safety limit.".to_string());
        }
        bytes.extend_from_slice(&chunk);
    }
    String::from_utf8(bytes).map_err(|_| "Remote payload is not valid UTF-8.".to_string())
}

pub async fn run_maintenance(db: Arc<Mutex<Database>>) -> Result<MaintenanceReport, String> {
    let (remote_url, sources) = tokio::task::spawn_blocking({
        let db = Arc::clone(&db);
        move || {
            let guard = db.lock().map_err(|_| "Database lock poisoned".to_string())?;
            let prefs = guard.get_preferences().map_err(|e| e.to_string())?;
            let sources = guard.list_all_sources().map_err(|e| e.to_string())?;
            Ok::<_, String>((prefs.remote_catalog_url, sources))
        }
    })
    .await
    .map_err(|e| e.to_string())??;

    let client = build_safe_http_client(REQUEST_TIMEOUT_SECS)?;

    let mut notes: Vec<String> = Vec::new();
    let mut catalog_updated_count = 0usize;

    let mut catalog_reachable = true;
    let custom_feed = Some(remote_url.trim()).filter(|u| !u.is_empty() && *u != DEFAULT_CATALOG_URL);
    for feed in std::iter::once(DEFAULT_CATALOG_URL).chain(custom_feed) {
        match sync_feed(&client, &db, feed).await {
            Ok(0) => {}
            Ok(updated) => {
                catalog_updated_count += updated;
                notes.push(format!("Updated {updated} catalog entries from {feed}."));
            }
            Err(e) => {
                catalog_reachable = false;
                notes.push(format!("Catalog update skipped ({feed}): {e}"));
            }
        }
    }

    let sources_to_check = if catalog_updated_count > 0 {
        tokio::task::spawn_blocking({
            let db = Arc::clone(&db);
            move || {
                let guard = db.lock().map_err(|_| "Database lock poisoned".to_string())?;
                guard.list_all_sources().map_err(|e| e.to_string())
            }
        })
        .await
        .map_err(|e| e.to_string())??
    } else {
        sources
    };

    let video_ids: BTreeSet<&str> = sources_to_check.iter().map(|s| s.youtube_id.as_str()).collect();
    let sem = Arc::new(Semaphore::new(MAX_CONCURRENT_CHECKS));
    let mut handles = Vec::with_capacity(video_ids.len());
    for video_id in video_ids {
        let sem = Arc::clone(&sem);
        let client = client.clone();
        let video_id = video_id.to_string();
        handles.push(tokio::spawn(async move {
            let _permit = sem.acquire_owned().await.ok();
            let state = check_youtube_oembed(&client, &video_id).await;
            (video_id, state)
        }));
    }

    let mut states: HashMap<String, LinkCheck> = HashMap::new();
    for h in handles {
        if let Ok((video_id, state)) = h.await {
            states.insert(video_id, state);
        }
    }

    let results: Vec<(String, LinkCheck)> = sources_to_check
        .into_iter()
        .filter_map(|src| states.get(&src.youtube_id).map(|state| (src.id, *state)))
        .collect();
    let count = |wanted: LinkCheck| results.iter().filter(|(_, state)| *state == wanted).count();
    let checked_sources = results.len();
    let healthy_sources = count(LinkCheck::Healthy);
    let broken_sources = count(LinkCheck::Broken);

    let checked_at = Utc::now().to_rfc3339();
    let checked_at_clone = checked_at.clone();
    tokio::task::spawn_blocking(move || {
        let guard = db.lock().map_err(|_| "Database lock poisoned".to_string())?;
        for (id, state) in results {
            match state {
                LinkCheck::Healthy => {
                    guard
                        .update_source_status(&id, "available", &checked_at_clone)
                        .map_err(|e| e.to_string())?;
                }
                LinkCheck::Broken => {
                    guard
                        .update_source_status(&id, "broken", &checked_at_clone)
                        .map_err(|e| e.to_string())?;
                }
                LinkCheck::NetworkError => {
                }
            }
        }
        guard
            .set_last_verified_at(&checked_at_clone)
            .map_err(|e| e.to_string())?;
        Ok::<_, String>(())
    })
    .await
    .map_err(|e| e.to_string())??;

    if checked_sources == 0 {
        notes.push(
            "No official YouTube video sources indexed yet; unavailable episodes remain clearly marked."
                .to_string(),
        );
    }

    Ok(MaintenanceReport {
        checked_sources,
        healthy_sources,
        broken_sources,
        catalog_updated_count,
        catalog_reachable,
        checked_at,
        notes,
    })
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum LinkCheck {
    Healthy,
    Broken,
    NetworkError,
}

async fn check_youtube_oembed(client: &reqwest::Client, youtube_id: &str) -> LinkCheck {
    match fetch_channel(client, youtube_id).await {
        Ok(Some(channel)) if is_official_channel(&channel) => LinkCheck::Healthy,
        Ok(_) => LinkCheck::Broken,
        Err(_) => LinkCheck::NetworkError,
    }
}

async fn fetch_channel(client: &reqwest::Client, youtube_id: &str) -> Result<Option<String>, String> {
    if !is_valid_youtube_id(youtube_id) {
        return Ok(None);
    }
    let resp = client
        .get(format!(
            "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={youtube_id}&format=json"
        ))
        .send()
        .await
        .map_err(|e| format!("Could not reach YouTube: {e}"))?;
    let status = resp.status();
    if status.is_server_error() || status == reqwest::StatusCode::TOO_MANY_REQUESTS {
        return Err("YouTube is busy right now. Try again in a minute.".to_string());
    }
    if !status.is_success() {
        return Ok(None);
    }
    Ok(resp.json::<YoutubeOEmbed>().await.ok().and_then(|o| o.author_name))
}

pub async fn fetch_official_channel(
    client: &reqwest::Client,
    youtube_id: &str,
) -> Result<String, String> {
    match fetch_channel(client, youtube_id).await? {
        Some(channel) if is_official_channel(&channel) => Ok(channel),
        Some(channel) => Err(format!(
            "That video is from '{channel}', which is not an official Ninjago channel."
        )),
        None => Err("YouTube says that video does not exist or cannot be embedded.".to_string()),
    }
}

async fn sync_feed(
    client: &reqwest::Client,
    db: &Arc<Mutex<Database>>,
    feed: &str,
) -> Result<usize, String> {
    let url = validate_https_public_url(feed)?;
    let text = fetch_capped_text(client, &url).await?;
    let db = Arc::clone(db);
    tokio::task::spawn_blocking(move || {
        let mut guard = db.lock().map_err(|_| "Database lock poisoned".to_string())?;
        apply_feed(&mut guard, &text)
    })
    .await
    .map_err(|e| e.to_string())?
}

pub fn apply_feed(db: &mut Database, text: &str) -> Result<usize, String> {
    if let Ok(bundle) = serde_json::from_str::<RemoteCatalogBundle>(text) {
        let mut count = 0;
        for src in bundle.sources.iter().filter(|s| {
            s.is_official
                && !s.id.starts_with(USER_SOURCE_PREFIX)
                && is_valid_youtube_id(&s.youtube_id)
                && is_official_channel(&s.channel_name)
        }) {
            let mut src = src.clone();
            src.priority = src.priority.max(0);
            count += usize::from(db.upsert_video_source(&src).map_err(|e| e.to_string())?);
        }
        return Ok(count);
    }
    let file = CatalogFile::parse(text)?;
    let newest_allowed: i64 = (Utc::now() + chrono::Duration::days(2))
        .format("%Y%m%d99")
        .to_string()
        .parse()
        .unwrap_or(i64::MAX);
    if file.revision > newest_allowed {
        return Err(format!("Catalog revision {} is in the future.", file.revision));
    }
    let applied = db.apply_catalog(&file).map_err(|e| e.to_string())?;
    Ok(if applied { file.episode_count() } else { 0 })
}
