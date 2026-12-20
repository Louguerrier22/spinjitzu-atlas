use spinjitzu_atlas_lib::db::Database;
use spinjitzu_atlas_lib::importer::import_payload;
use spinjitzu_atlas_lib::models::{CatalogQuery, OrderMode, VideoSource};
use spinjitzu_atlas_lib::verifier::{
    is_official_channel, is_valid_youtube_id, needs_daily_check, validate_https_public_url,
    validate_official_external_url,
};

#[test]
fn seeds_complete_universe_with_verified_official_sources() {
    let db = Database::open_in_memory().expect("open in-memory db");
    let dash = db.get_dashboard().expect("dashboard");

    assert_eq!(dash.eras.len(), 4);
    assert!(dash.collections.len() >= 25);
    assert!(dash.total_episodes >= 300);
    assert_eq!(dash.watched_episodes, 0);
    assert!(
        dash.available_episodes >= 200,
        "verified official LEGO YouTube sources should make 200+ episodes playable out of the box"
    );
    assert_eq!(
        dash.next_unwatched.as_ref().map(|e| e.code.as_str()),
        Some("PE01")
    );

    // Every seeded source must be a valid 11-char YouTube ID from an official channel
    let sources = spinjitzu_atlas_lib::catalog::build_verified_official_sources();
    assert!(!sources.is_empty());
    for s in &sources {
        assert!(is_valid_youtube_id(&s.youtube_id), "invalid id {}", s.youtube_id);
        assert!(is_official_channel(&s.channel_name), "unofficial channel {}", s.channel_name);
    }
}

#[test]
fn chronology_and_release_order_differ_for_out_of_order_shorts() {
    let db = Database::open_in_memory().expect("open in-memory db");
    let tt_detail = db
        .get_episode_detail("tall_tales-e01", OrderMode::Chronological)
        .expect("tall tales e01");
    assert_ne!(
        tt_detail.episode.chronological_order,
        tt_detail.episode.release_order,
        "Tall Tales aired before Season 6 finished, so release_order and chronological_order must differ"
    );
}

#[test]
fn progress_resume_and_auto_watched_detection() {
    let db = Database::open_in_memory().expect("open in-memory db");

    // Partial watch -> Continue Watching, not watched yet
    let mid = db
        .save_watch_progress("s01-e01", 400, Some(1320))
        .expect("save mid");
    assert_eq!(mid.position_sec, 400);
    assert!(!mid.watched);
    assert!(!mid.auto_marked_watched);

    let dash = db.get_dashboard().expect("dashboard");
    assert_eq!(dash.continue_watching.len(), 1);
    assert_eq!(dash.continue_watching[0].id, "s01-e01");

    // Near end (>= 90% or within 30s) -> auto-marks watched
    let end = db
        .save_watch_progress("s01-e01", 1295, Some(1320))
        .expect("save end");
    assert!(end.watched);
    assert!(end.auto_marked_watched);

    let dash_after = db.get_dashboard().expect("dashboard after");
    assert_eq!(dash_after.continue_watching.len(), 0);
    assert_eq!(dash_after.watched_episodes, 1);
}

#[test]
fn english_official_source_prioritized_and_compilation_bounds_preserved() {
    let db = Database::open_in_memory().expect("open in-memory db");

    let fr_src = VideoSource {
        id: "src-fr".to_string(),
        episode_id: "dr_s01-e01".to_string(),
        youtube_id: "abcdefghijk".to_string(),
        channel_name: "LEGO".to_string(),
        language: "fr".to_string(),
        is_official: true,
        is_compilation: false,
        start_sec: 0,
        end_sec: None,
        status: "available".to_string(),
        last_verified_at: None,
        priority: 10,
    };
    let en_comp = VideoSource {
        id: "src-en-comp".to_string(),
        episode_id: "dr_s01-e01".to_string(),
        youtube_id: "1234567890A".to_string(),
        channel_name: "LEGO".to_string(),
        language: "en".to_string(),
        is_official: true,
        is_compilation: true,
        start_sec: 600,
        end_sec: Some(1260),
        status: "available".to_string(),
        last_verified_at: None,
        priority: 50,
    };

    db.upsert_video_source(&fr_src).expect("insert fr");
    db.upsert_video_source(&en_comp).expect("insert en");

    let detail = db
        .get_episode_detail("dr_s01-e01", OrderMode::Chronological)
        .expect("detail");
    assert_eq!(
        detail.episode.primary_youtube_id.as_deref(),
        Some("1234567890A"),
        "English official source must take priority over French even with higher numeric priority"
    );
    assert!(detail.episode.is_compilation);
    assert_eq!(detail.episode.primary_start_sec, 600);
    assert_eq!(detail.episode.primary_end_sec, Some(1260));
    assert_eq!(detail.episode.availability_status, "available");
    assert!(!detail.connections.is_empty());
}

#[test]
fn filtered_paginated_query_and_local_file_support() {
    let db = Database::open_in_memory().expect("open in-memory db");
    db.set_local_file_path("dr_s01-e01", Some("D:\\Videos\\Ninjago\\DRS01E01.mp4"))
        .expect("set local file");

    let page = db
        .query_episodes(&CatalogQuery {
            search: Some("Merge: Part 1".to_string()),
            era_id: Some("dragons_rising".to_string()),
            collection_id: None,
            kind: Some("season".to_string()),
            watched_filter: Some("available".to_string()),
            order_mode: OrderMode::Chronological,
            page: 1,
            page_size: 10,
        })
        .expect("query");

    assert_eq!(page.total, 1);
    assert_eq!(page.items[0].id, "dr_s01-e01");
    assert_eq!(page.items[0].availability_status, "local_only");
}

#[test]
fn importer_handles_timeline_json_csv_and_rejects_unofficial_channels() {
    let db = Database::open_in_memory().expect("open in-memory db");

    let json_payload = r#"{
        "timeline": [
            {
                "code": "PE01",
                "watched": true,
                "youtube_id": "ValidId1234",
                "channel_name": "LEGO",
                "language": "en",
                "start_sec": 0,
                "end_sec": 660
            },
            {
                "code": "PE02",
                "watched": false,
                "position_sec": 120,
                "youtube_id": "FanUpload99",
                "channel_name": "RandomFanReuploads",
                "language": "en"
            }
        ]
    }"#;

    let report = import_payload(&db, json_payload).expect("import json");
    assert_eq!(report.episodes_matched, 2);
    assert_eq!(report.sources_added, 1, "unofficial fan channel must be rejected");
    assert!(!report.warnings.is_empty());

    let csv_payload = "code,watched,position_sec\nS01E01,true,1320\nS01E02,false,250\n";
    let csv_report = import_payload(&db, csv_payload).expect("import csv");
    assert_eq!(csv_report.episodes_matched, 2);

    // Regression: watched=false with position_sec > 0 must preserve resume timestamp
    let s01e02 = db
        .get_episode_detail("s01-e02", OrderMode::Chronological)
        .expect("s01-e02");
    assert!(!s01e02.episode.watched);
    assert_eq!(s01e02.episode.position_sec, 250);

    let pe02 = db
        .get_episode_detail("pilots-e02", OrderMode::Chronological)
        .expect("pilots-e02");
    assert!(!pe02.episode.watched);
    assert_eq!(pe02.episode.position_sec, 120);

    let exported = db.export_progress_json().expect("export");
    assert!(exported.contains("S01E01"));
    assert!(exported.contains("PE01"));
    let reimport = import_payload(&db, &exported).expect("reimport");
    assert_eq!(reimport.format_detected, "spinjitzu_atlas_json");
}

#[test]
fn security_validators_block_ssrf_and_invalid_ids() {
    assert!(validate_https_public_url("http://example.com/data.json").is_err());
    assert!(validate_https_public_url("file:///C:/Windows/win.ini").is_err());
    assert!(validate_https_public_url("https://localhost/api").is_err());
    assert!(validate_https_public_url("https://127.0.0.1/api").is_err());
    assert!(validate_https_public_url("https://192.168.1.10/api").is_err());
    assert!(validate_https_public_url("https://[::ffff:127.0.0.1]/api").is_err());
    assert!(validate_https_public_url("https://[::ffff:169.254.169.254]/latest").is_err());
    assert!(validate_https_public_url("https://example.com/catalog.json").is_ok());

    assert!(validate_official_external_url("https://www.youtube.com/@LEGO").is_ok());
    assert!(validate_official_external_url("https://www.netflix.com/search?q=Ninjago").is_ok());
    assert!(validate_official_external_url("https://evil.example.com/phish").is_err());

    assert!(is_valid_youtube_id("dQw4w9WgXcQ"));
    assert!(!is_valid_youtube_id("short"));
    assert!(!is_valid_youtube_id("bad/id?x=12"));

    assert!(is_official_channel("LEGO"));
    assert!(is_official_channel("WildBrain Kids"));
    assert!(!is_official_channel("FreeNinjagoEpisodesHD"));

    assert!(needs_daily_check(None));
    assert!(needs_daily_check(Some("2020-01-01T00:00:00Z")));
}

#[test]
fn encyclopedia_provides_episode_cast_voice_actors_minifigures_and_mind_map() {
    let db = Database::open_in_memory().expect("open in-memory db");

    // Episode detail includes cast with voice actors and minifigures
    let detail = db
        .get_episode_detail("s05-e01", OrderMode::Chronological)
        .expect("s05-e01 detail");
    assert!(
        detail.cast.iter().any(|m| m.character.id == "morro" && m.character.voice_actor.contains("Andrew Francis")),
        "Season 5 episode must feature Morro with his voice actor"
    );
    assert!(
        detail.cast.iter().any(|m| m.character.id == "kai" && !m.minifigures.is_empty()),
        "Featured Ninja must include official LEGO minifigures"
    );

    // Character encyclopedia search by voice actor
    let found = db
        .list_characters(Some("Vincent Tong"), None)
        .expect("search by VA");
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].character.id, "kai");
    assert!(found[0].minifigure_count >= 3);

    // Character detail includes relations and collections
    let lloyd = db.get_character_detail("lloyd").expect("lloyd detail");
    assert!(!lloyd.minifigures.is_empty());
    assert!(!lloyd.collections.is_empty());
    assert!(lloyd.relations.iter().any(|r| r.target_id == "garmadon"));

    // Mind map graph includes eras, collections, characters, and edges
    let map = db.get_mind_map().expect("mind map");
    assert!(map.nodes.iter().any(|n| n.kind == "root"));
    assert!(map.nodes.iter().any(|n| n.kind == "era"));
    assert!(map.nodes.iter().any(|n| n.kind == "collection"));
    assert!(map.nodes.iter().any(|n| n.kind == "character"));
    assert!(map.edges.iter().any(|e| e.kind == "story_bridge"));
    assert!(map.edges.iter().any(|e| e.kind == "character_relation"));

    // Character progression: watching episodes unlocks & levels up featured characters
    assert!(!lloyd.unlocked);
    assert_eq!(lloyd.level, 0);
    db.set_watched("s01-e01", true).expect("watch s01e01");
    db.set_watched("s01-e02", true).expect("watch s01e02");
    db.set_watched("s01-e03", true).expect("watch s01e03");
    let lloyd_after = db.get_character_detail("lloyd").expect("lloyd after");
    assert!(lloyd_after.unlocked);
    assert_eq!(lloyd_after.watched_appearances, 3);
    assert_eq!(lloyd_after.level, 2);

    // Universe Codex provides all 16 Realms, Artifacts, Elemental Powers, and Factions
    let codex = spinjitzu_atlas_lib::codex::build_universe_codex();
    assert_eq!(codex.realms.len(), 16);
    assert!(codex.artifacts.len() >= 12);
    assert!(codex.powers.len() >= 15);
    assert!(codex.factions.len() >= 10);
}
