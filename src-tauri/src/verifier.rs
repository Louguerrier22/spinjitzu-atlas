use std::net::IpAddr;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use chrono::{DateTime, Utc};
use serde::Deserialize;
use tokio::sync::Semaphore;
use url::{Host, Url};

use crate::db::Database;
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

const OFFICIAL_EXTERNAL_HOSTS: &[&str] = &[
    "youtube.com",
    "www.youtube.com",
    "youtu.be",
    "lego.com",
    "www.lego.com",
    "netflix.com",
    "www.netflix.com",
    "tubitv.com",
    "www.tubitv.com",
    "peacocktv.com",
    "www.peacocktv.com",
    "primevideo.com",
    "www.primevideo.com",
    "tv.apple.com",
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

pub fn validate_official_external_url(raw: &str) -> Result<Url, String> {
    let parsed = validate_https_public_url(raw)?;
    let host = parsed
        .host_str()
        .ok_or_else(|| "Missing host.".to_string())?
        .to_lowercase();
    if OFFICIAL_EXTERNAL_HOSTS.iter().any(|h| *h == host) {
        Ok(parsed)
    } else {
        Err(format!(
            "Host '{host}' is not on the official Ninjago streaming allowlist."
        ))
    }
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
    let resp = client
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
    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("Failed reading response body: {e}"))?;
    if bytes.len() > MAX_REMOTE_BYTES {
        return Err("Remote payload exceeds the 5 MB safety limit.".to_string());
    }
    String::from_utf8(bytes.to_vec()).map_err(|_| "Remote payload is not valid UTF-8.".to_string())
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

    if !remote_url.trim().is_empty() {
        match validate_https_public_url(&remote_url) {
            Ok(url) => match fetch_capped_text(&client, &url).await {
                Ok(text) => match serde_json::from_str::<RemoteCatalogBundle>(&text) {
                    Ok(bundle) => {
                        let valid_sources: Vec<_> = bundle
                            .sources
                            .into_iter()
                            .filter(|s| {
                                s.is_official
                                    && is_valid_youtube_id(&s.youtube_id)
                                    && is_official_channel(&s.channel_name)
                            })
                            .collect();
                        let updated = tokio::task::spawn_blocking({
                            let db = Arc::clone(&db);
                            move || {
                                let guard =
                                    db.lock().map_err(|_| "Database lock poisoned".to_string())?;
                                let mut count = 0usize;
                                for src in &valid_sources {
                                    if guard.upsert_video_source(src).map_err(|e| e.to_string())? {
                                        count += 1;
                                    }
                                }
                                Ok::<_, String>(count)
                            }
                        })
                        .await
                        .map_err(|e| e.to_string())??;
                        catalog_updated_count = updated;
                        notes.push(format!(
                            "Synced {updated} verified official sources from remote catalog."
                        ));
                    }
                    Err(e) => notes.push(format!("Remote catalog JSON invalid: {e}")),
                },
                Err(e) => notes.push(format!("Remote catalog fetch skipped: {e}")),
            },
            Err(e) => notes.push(format!("Remote catalog URL rejected: {e}")),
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

    let sem = Arc::new(Semaphore::new(MAX_CONCURRENT_CHECKS));
    let mut handles = Vec::with_capacity(sources_to_check.len());
    for src in sources_to_check {
        let sem = Arc::clone(&sem);
        let client = client.clone();
        handles.push(tokio::spawn(async move {
            let _permit = sem.acquire_owned().await.ok();
            let healthy = check_youtube_oembed(&client, &src.youtube_id).await;
            (src.id, healthy)
        }));
    }

    let mut checked_sources = 0usize;
    let mut healthy_sources = 0usize;
    let mut broken_sources = 0usize;
    let mut results: Vec<(String, LinkCheck)> = Vec::new();

    for h in handles {
        if let Ok((id, state)) = h.await {
            checked_sources += 1;
            match state {
                LinkCheck::Healthy => healthy_sources += 1,
                LinkCheck::Broken => broken_sources += 1,
                LinkCheck::NetworkError => {}
            }
            results.push((id, state));
        }
    }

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
                    // Offline or transient network error: preserve last known status.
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
    if !is_valid_youtube_id(youtube_id) {
        return LinkCheck::Broken;
    }
    let url = format!(
        "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={youtube_id}&format=json"
    );
    let Ok(resp) = client.get(url).send().await else {
        return LinkCheck::NetworkError;
    };
    if resp.status().is_server_error() {
        return LinkCheck::NetworkError;
    }
    if !resp.status().is_success() {
        return LinkCheck::Broken;
    }
    let Ok(oembed) = resp.json::<YoutubeOEmbed>().await else {
        return LinkCheck::Broken;
    };
    if oembed
        .author_name
        .as_deref()
        .is_some_and(is_official_channel)
    {
        LinkCheck::Healthy
    } else {
        LinkCheck::Broken
    }
}
