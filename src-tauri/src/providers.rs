use url::Url;

use crate::verifier::validate_https_public_url;

pub struct Provider {
    pub key: &'static str,
    pub name: &'static str,
    hosts: &'static [&'static str],
    episode_url: Option<&'static str>,
}

const PROVIDERS: &[Provider] = &[
    Provider {
        key: "youtube",
        name: "YouTube",
        hosts: &["youtube.com", "youtu.be"],
        episode_url: Some("https://www.youtube.com/watch?v="),
    },
    Provider {
        key: "netflix",
        name: "Netflix",
        hosts: &["netflix.com"],
        episode_url: Some("https://www.netflix.com/watch/"),
    },
    Provider {
        key: "tubi",
        name: "Tubi",
        hosts: &["tubitv.com"],
        episode_url: Some("https://tubitv.com/tv-shows/"),
    },
    Provider {
        key: "peacock",
        name: "Peacock",
        hosts: &["peacocktv.com"],
        episode_url: None,
    },
    Provider {
        key: "prime",
        name: "Prime Video",
        hosts: &["primevideo.com", "amazon.com", "amazon.ca", "amazon.co.uk"],
        episode_url: None,
    },
    Provider {
        key: "apple",
        name: "Apple TV",
        hosts: &["tv.apple.com"],
        episode_url: None,
    },
    Provider {
        key: "pluto",
        name: "Pluto TV",
        hosts: &["pluto.tv"],
        episode_url: None,
    },
    Provider {
        key: "crave",
        name: "Crave",
        hosts: &["crave.ca"],
        episode_url: None,
    },
    Provider {
        key: "roku",
        name: "The Roku Channel",
        hosts: &["therokuchannel.roku.com"],
        episode_url: None,
    },
    Provider {
        key: "itvx",
        name: "ITVX",
        hosts: &["itv.com"],
        episode_url: None,
    },
    Provider {
        key: "lego",
        name: "LEGO.com",
        hosts: &["lego.com"],
        episode_url: None,
    },
];

pub fn find_provider(key: &str) -> Option<&'static Provider> {
    PROVIDERS.iter().find(|p| p.key == key)
}

pub fn provider_names() -> String {
    PROVIDERS
        .iter()
        .map(|p| p.name)
        .collect::<Vec<_>>()
        .join(", ")
}

impl Provider {
    pub fn url_for_episode(&self, id: &str) -> Option<String> {
        let safe = !id.is_empty()
            && id.len() <= 64
            && id
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_');
        self.episode_url
            .filter(|_| safe)
            .map(|base| format!("{base}{id}"))
    }
}

pub fn resolve_provider_url(raw: &str) -> Result<(&'static Provider, Url), String> {
    let parsed = validate_https_public_url(raw)?;
    let host = parsed.host_str().unwrap_or_default().to_lowercase();
    let mut segments = parsed.path_segments().into_iter().flatten().filter(|s| !s.is_empty()).peekable();
    if segments.peek().is_none() || segments.any(|s| s.eq_ignore_ascii_case("search")) {
        return Err("Use the link of the episode itself, not a search or home page.".to_string());
    }
    PROVIDERS
        .iter()
        .find(|p| {
            p.hosts
                .iter()
                .any(|h| host == *h || host.strip_suffix(h).is_some_and(|sub| sub.ends_with('.')))
        })
        .map(|p| (p, parsed))
        .ok_or_else(|| {
            format!(
                "'{host}' is not a supported official service. Use a link from {}.",
                provider_names()
            )
        })
}

pub fn parse_youtube_id(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    let candidate = match Url::parse(trimmed) {
        Err(_) => trimmed.to_string(),
        Ok(url) => {
            let host = url.host_str()?.to_lowercase();
            let mut segments = url.path_segments()?;
            if host == "youtu.be" {
                segments.next()?.to_string()
            } else if host == "youtube.com" || host.ends_with(".youtube.com") {
                match url.query_pairs().find(|(k, _)| k == "v") {
                    Some((_, v)) => v.into_owned(),
                    None => {
                        let kind = segments.next()?;
                        if !matches!(kind, "embed" | "shorts" | "live") {
                            return None;
                        }
                        segments.next()?.to_string()
                    }
                }
            } else {
                return None;
            }
        }
    };
    crate::verifier::is_valid_youtube_id(&candidate).then_some(candidate)
}
