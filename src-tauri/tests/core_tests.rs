use spinjitzu_atlas_lib::db::Database;
use spinjitzu_atlas_lib::importer::import_payload;
use spinjitzu_atlas_lib::catalog::{bundled_catalog, CatalogFile};
use spinjitzu_atlas_lib::models::{CatalogQuery, OfficialFallbackLink, OrderMode, UserLinkEdit, UserVideo, VideoSource};
use spinjitzu_atlas_lib::providers::{find_provider, parse_youtube_id, resolve_provider_url};
use spinjitzu_atlas_lib::verifier::{
    apply_feed, is_official_channel, is_valid_youtube_id, needs_daily_check, validate_https_public_url,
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

    for s in &spinjitzu_atlas_lib::catalog::bundled_catalog().to_seed().sources {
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

    let mid = db
        .save_watch_progress("s01-e01", 400, Some(1320))
        .expect("save mid");
    assert_eq!(mid.position_sec, 400);
    assert!(!mid.watched);
    assert!(!mid.auto_marked_watched);

    let dash = db.get_dashboard().expect("dashboard");
    assert_eq!(dash.continue_watching.len(), 1);
    assert_eq!(dash.continue_watching[0].id, "s01-e01");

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

    assert!(resolve_provider_url("https://www.netflix.com/watch/81610718").is_ok());
    assert!(resolve_provider_url("https://evil.example.com/phish").is_err());
    assert!(resolve_provider_url("https://netflix.com.evil.example/watch/1").is_err());
    assert!(resolve_provider_url("https://notnetflix.com/watch/1").is_err());
    assert!(resolve_provider_url("https://user@evil.example/netflix.com").is_err());
    assert!(resolve_provider_url("javascript:alert(1)").is_err());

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
fn encyclopedia_provides_episode_cast_voice_actors_and_mind_map() {
    let db = Database::open_in_memory().expect("open in-memory db");

    let detail = db
        .get_episode_detail("s05-e01", OrderMode::Chronological)
        .expect("s05-e01 detail");
    assert!(
        detail.cast.iter().any(|m| m.character.id == "morro" && m.character.voice_actor.contains("Andrew Francis")),
        "Season 5 episode must feature Morro with his voice actor"
    );

    let found = db
        .list_characters(Some("Vincent Tong"), None)
        .expect("search by VA");
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].character.id, "kai");

    let lloyd = db.get_character_detail("lloyd").expect("lloyd detail");
    assert!(!lloyd.collections.is_empty());
    assert!(lloyd.relations.iter().any(|r| r.target_id == "garmadon"));

    let map = db.get_mind_map().expect("mind map");
    assert!(map.nodes.iter().any(|n| n.kind == "root"));
    assert!(map.nodes.iter().any(|n| n.kind == "era"));
    assert!(map.nodes.iter().any(|n| n.kind == "collection"));
    assert!(map.nodes.iter().any(|n| n.kind == "character"));
    assert!(map.edges.iter().any(|e| e.kind == "story_bridge"));
    assert!(map.edges.iter().any(|e| e.kind == "character_relation"));

    assert!(!lloyd.unlocked);
    assert_eq!(lloyd.level, 0);
    db.set_watched("s01-e01", true).expect("watch s01e01");
    db.set_watched("s01-e02", true).expect("watch s01e02");
    db.set_watched("s01-e03", true).expect("watch s01e03");
    let lloyd_after = db.get_character_detail("lloyd").expect("lloyd after");
    assert!(lloyd_after.unlocked);
    assert_eq!(lloyd_after.watched_appearances, 3);
    assert_eq!(lloyd_after.level, 2);

    let codex = spinjitzu_atlas_lib::codex::build_universe_codex();
    assert_eq!(codex.realms.len(), 16);
}

const CATALOG_JSON: &str = include_str!("../../catalog/atlas-catalog.json");

fn next_revision(edit: impl Fn(&mut serde_json::Value)) -> String {
    let mut value: serde_json::Value = serde_json::from_str(CATALOG_JSON).expect("catalog json");
    value["revision"] = (bundled_catalog().revision + 1).into();
    edit(&mut value);
    value.to_string()
}

fn netflix(id: &str) -> OfficialFallbackLink {
    let provider = find_provider("netflix").expect("netflix");
    OfficialFallbackLink::new(provider, provider.url_for_episode(id).expect("url"), None)
}

#[test]
fn every_episode_opens_an_exact_episode_page_never_a_search_page() {
    let seed = bundled_catalog().to_seed();
    for ep in &seed.episodes {
        let has_video = seed.sources.iter().any(|s| s.episode_id == ep.id);
        assert!(has_video || !ep.official_links.is_empty(), "{} has no way to watch it", ep.id);
        for link in &ep.official_links {
            assert!(!link.url.contains("search"), "{} uses a search page: {}", ep.id, link.url);
            assert!(resolve_provider_url(&link.url).is_ok(), "{}", link.url);
        }
    }
    let find = |id: &str| seed.episodes.iter().find(|e| e.id == id).expect("episode");
    assert_eq!(find("dr_s01-e01").official_links[0].url, "https://www.netflix.com/watch/81610718");
    assert_eq!(find("dr_s04-e10").official_links[0].url, "https://www.netflix.com/watch/82047866");
    assert!(find("s15-e09").official_links.iter().any(|l| l.url == "https://tubitv.com/tv-shows/200326815"));
}

#[test]
fn no_two_episodes_share_the_same_video_segment_or_netflix_page() {
    let seed = bundled_catalog().to_seed();
    let mut seen = std::collections::HashMap::new();
    for s in &seed.sources {
        if let Some(other) = seen.insert((s.youtube_id.clone(), s.start_sec), s.episode_id.clone()) {
            panic!("{} and {other} share video {}", s.episode_id, s.youtube_id);
        }
    }
    let mut pages = std::collections::HashMap::new();
    for ep in &seed.episodes {
        for link in ep.official_links.iter().filter(|l| l.key == "netflix") {
            if let Some(other) = pages.insert(link.url.clone(), ep.id.clone()) {
                panic!("{} and {other} share {}", ep.id, link.url);
            }
        }
    }
}

#[test]
fn virtues_shorts_play_on_youtube_between_the_island_and_seabound() {
    let db = Database::open_in_memory().expect("db");
    let get = |id: &str| db.get_episode_detail(id, OrderMode::Chronological).expect(id).episode;
    let virtues = get("virtues-e01");
    assert_eq!(virtues.primary_youtube_id.as_deref(), Some("Qfo0USvZPqc"));
    assert_eq!(virtues.chronological_order, get("the_island-e04").chronological_order + 1);
    assert_eq!(get("virtues-e06").chronological_order + 1, get("s14-e01").chronological_order);
    assert!(virtues.release_order > get("s14-e16").release_order);
}

#[test]
fn story_and_release_numbers_are_unique_and_gapless() {
    let seed = bundled_catalog().to_seed();
    let expected: Vec<i32> = (1..=seed.episodes.len() as i32).collect();
    let mut release: Vec<i32> = seed.episodes.iter().map(|e| e.release_order).collect();
    release.sort();
    let story: Vec<i32> = seed.episodes.iter().map(|e| e.chronological_order).collect();
    assert_eq!(release, expected);
    assert_eq!(story, expected);
}

#[test]
fn catalog_update_keeps_watch_progress_and_personal_link_edits() {
    let mut db = Database::open_in_memory().expect("db");
    db.set_watched("s01-e01", true).expect("watch");
    db.save_watch_progress("virtues-e02", 60, Some(206)).expect("progress");
    db.set_local_file_path("s02-e01", Some("D:/v.mp4")).expect("local");
    db.save_user_links("s01-e02", &UserLinkEdit { youtube: None, streams: vec![netflix("123")] })
        .expect("edit");

    let update = next_revision(|v| {
        v["collections"][2]["episodes"][1]["title"] = "Home (fixed)".into();
        v["collections"][2]["episodes"][1]["streams"] = serde_json::json!([]);
    });
    assert_eq!(apply_feed(&mut db, &update).expect("apply"), 363);
    assert_eq!(apply_feed(&mut db, &update).expect("reapply"), 0);

    let get = |id: &str| db.get_episode_detail(id, OrderMode::Chronological).expect(id);
    assert!(get("s01-e01").episode.watched);
    assert_eq!(get("virtues-e02").episode.position_sec, 60);
    assert_eq!(get("s02-e01").episode.local_file_path.as_deref(), Some("D:/v.mp4"));
    let edited = get("s01-e02");
    assert_eq!(edited.episode.title, "Home (fixed)");
    assert!(edited.episode.links_edited);
    assert_eq!(edited.official_links, vec![netflix("123")]);

    db.reset_user_links("s01-e02").expect("reset");
    let restored = db.get_episode_detail("s01-e02", OrderMode::Chronological).expect("restored");
    assert!(!restored.episode.links_edited);
    assert!(restored.official_links.is_empty());
}

#[test]
fn upgrading_an_old_install_replaces_its_catalog_and_keeps_progress() {
    let dir = tempfile::tempdir().expect("dir");
    let path = dir.path().join("atlas.db");
    drop(Database::open(&path).expect("create"));
    {
        let raw = rusqlite::Connection::open(&path).expect("raw");
        raw.execute_batch(
            "DELETE FROM maintenance_meta WHERE key LIKE 'catalog_%';
             DELETE FROM arc_connections;
             DELETE FROM video_sources WHERE episode_id LIKE 'virtues%';
             DELETE FROM episodes WHERE collection_id = 'dr_s04';
             DELETE FROM collection_characters WHERE collection_id = 'dr_s04';
             DELETE FROM collections WHERE id = 'dr_s04';
             UPDATE episodes SET official_links_json = '[{\"provider\":\"Netflix\",\"label\":\"x\",\"url\":\"https://www.netflix.com/search?q=Ninjago\"}]';
             INSERT INTO watch_progress (episode_id, position_sec, watched) VALUES ('virtues-e01', 0, 1), ('dr_s01-e03', 300, 0);",
        )
        .expect("age the database");
    }
    let db = Database::open(&path).expect("upgrade");
    let virtues = db.get_episode_detail("virtues-e01", OrderMode::Chronological).expect("virtues");
    assert!(virtues.episode.watched);
    assert_eq!(virtues.episode.availability_status, "available");
    let dragons = db.get_episode_detail("dr_s01-e03", OrderMode::Chronological).expect("dragons");
    assert_eq!(dragons.episode.position_sec, 300);
    assert_eq!(dragons.official_links[0].url, "https://www.netflix.com/watch/81610720");
    assert!(!db.get_episode_detail("dr_s04-e20", OrderMode::Release).expect("s4").cast.is_empty());
}

#[test]
fn personal_video_wins_until_reset_and_shows_in_the_edited_filter_and_export() {
    let mut db = Database::open_in_memory().expect("db");
    let video = UserVideo { youtube_id: "abcdefghijk".into(), channel_name: "LEGO".into(), start_sec: 5, end_sec: Some(90) };
    let defaults = db.get_episode_detail("s01-e01", OrderMode::Release).expect("d").official_links;
    db.save_user_links("s01-e01", &UserLinkEdit { youtube: Some(video), streams: defaults }).expect("save");
    let ep = db.get_episode_detail("s01-e01", OrderMode::Release).expect("ep").episode;
    assert_eq!(ep.primary_youtube_id.as_deref(), Some("abcdefghijk"));
    assert_eq!((ep.primary_start_sec, ep.primary_end_sec), (5, Some(90)));
    assert_eq!(ep.platforms, vec!["youtube", "netflix", "tubi"]);
    assert_eq!(db.get_dashboard().expect("dash").edited_links, 1);

    let edited = db
        .query_episodes(&CatalogQuery {
            search: None,
            era_id: None,
            collection_id: None,
            kind: None,
            watched_filter: Some("edited".into()),
            order_mode: OrderMode::Chronological,
            page: 1,
            page_size: 10,
        })
        .expect("query");
    assert_eq!(edited.items.iter().map(|e| e.id.as_str()).collect::<Vec<_>>(), ["s01-e01"]);
    let export: serde_json::Value = serde_json::from_str(&db.export_link_edits_json().expect("export")).expect("json");
    assert_eq!(export["episodes"]["s01-e01"]["youtube"]["id"], "abcdefghijk");
    assert!(export["episodes"]["s01-e01"].get("streams").is_none());

    db.reset_user_links("s01-e01").expect("reset");
    assert_eq!(db.get_dashboard().expect("dash").edited_links, 0);
}

#[test]
fn unsafe_or_broken_catalog_updates_are_rejected_whole() {
    let mut db = Database::open_in_memory().expect("db");
    let before = db.catalog_revision().expect("rev");
    for bad in [
        next_revision(|v| v["collections"][0]["episodes"][0]["youtube"][0]["id"] = "../evil".into()),
        next_revision(|v| v["collections"][2]["episodes"][0]["streams"] = serde_json::json!([{ "on": "netflix", "url": "https://evil.example/x" }])),
        next_revision(|v| v["collections"][2]["episodes"][0]["streams"] = serde_json::json!([{ "on": "netflix", "id": "1/../../x" }])),
        next_revision(|v| v["collections"][0]["era_id"] = "nope".into()),
        next_revision(|v| v["schema_version"] = 9.into()),
        "not json".to_string(),
    ] {
        assert!(apply_feed(&mut db, &bad).is_err());
        assert!(CatalogFile::parse(&bad).is_err());
    }
    assert_eq!(db.catalog_revision().expect("rev"), before);
}

#[test]
fn youtube_links_are_read_from_every_common_shape() {
    for raw in [
        "Qfo0USvZPqc",
        " https://www.youtube.com/watch?v=Qfo0USvZPqc&t=10s ",
        "https://youtu.be/Qfo0USvZPqc?si=abc",
        "https://m.youtube.com/watch?v=Qfo0USvZPqc",
        "https://www.youtube.com/embed/Qfo0USvZPqc",
        "https://www.youtube.com/shorts/Qfo0USvZPqc",
    ] {
        assert_eq!(parse_youtube_id(raw).as_deref(), Some("Qfo0USvZPqc"), "{raw}");
    }
    for raw in ["", "https://evil.example/watch?v=Qfo0USvZPqc", "https://www.youtube.com/@LEGO", "https://youtube.com.evil.example/watch?v=Qfo0USvZPqc"] {
        assert_eq!(parse_youtube_id(raw), None, "{raw}");
    }
}

#[test]
fn progress_follows_an_episode_when_a_new_catalog_reorders_the_season() {
    let mut db = Database::open_in_memory().expect("db");
    db.set_watched("s01-e02", true).expect("watch");
    let update = next_revision(|v| {
        let season = v["collections"].as_array_mut().unwrap().iter_mut().find(|c| c["id"] == "s01").unwrap();
        season["episodes"].as_array_mut().unwrap().swap(1, 2);
    });
    apply_feed(&mut db, &update).expect("apply");
    let ep = db.get_episode_detail("s01-e02", OrderMode::Chronological).expect("ep").episode;
    assert_eq!((ep.title.as_str(), ep.watched, ep.episode_number), ("Home", true, 3));
}

#[test]
fn removed_episodes_disappear_and_get_their_progress_back_if_they_return() {
    let mut db = Database::open_in_memory().expect("db");
    db.set_watched("s01-e13", true).expect("watch");
    let own = UserVideo { youtube_id: "abcdefghijk".into(), channel_name: "LEGO".into(), start_sec: 0, end_sec: None };
    db.save_user_links("s01-e13", &UserLinkEdit { youtube: Some(own), streams: vec![netflix("123")] }).expect("edit");
    let removed = next_revision(|v| {
        let season = v["collections"].as_array_mut().unwrap().iter_mut().find(|c| c["id"] == "s01").unwrap();
        season["episodes"].as_array_mut().unwrap().pop();
    });
    apply_feed(&mut db, &removed).expect("remove");
    assert_eq!(db.get_dashboard().expect("dash").total_episodes, 362);
    assert!(db.get_episode_detail("s01-e13", OrderMode::Chronological).is_err());

    let returned = next_revision(|v| v["revision"] = (bundled_catalog().revision + 2).into());
    apply_feed(&mut db, &returned).expect("return");
    let back = db.get_episode_detail("s01-e13", OrderMode::Chronological).expect("back");
    assert!(back.episode.watched);
    assert_eq!(back.episode.primary_youtube_id.as_deref(), Some("abcdefghijk"));
    assert_eq!(back.official_links.len(), 1);
    assert_eq!(db.get_dashboard().expect("dash").edited_links, 1);
}

#[test]
fn feeds_cannot_replace_personal_videos_or_block_future_updates() {
    let mut db = Database::open_in_memory().expect("db");
    let bundle = r#"{"schema_version":1,"updated_at":null,"sources":[{"id":"user-s01-e01","episode_id":"s01-e01","youtube_id":"abcdefghijk","channel_name":"LEGO","language":"en","is_official":true,"is_compilation":false,"start_sec":0,"end_sec":null,"status":"available","last_verified_at":null,"priority":1}]}"#;
    assert_eq!(apply_feed(&mut db, bundle).expect("bundle"), 0);
    let own = UserVideo { youtube_id: "abcdefghijk".into(), channel_name: "LEGO".into(), start_sec: 0, end_sec: None };
    db.save_user_links("s01-e02", &UserLinkEdit { youtube: Some(own), streams: vec![] }).expect("edit");
    let pushy = bundle
        .replace("user-s01-e01", "x")
        .replace("s01-e01", "s01-e02")
        .replace("abcdefghijk", "zzzzzzzzzzz")
        .replace("\"priority\":1", "\"priority\":-100000");
    assert_eq!(apply_feed(&mut db, &pushy).expect("pushy"), 1);
    let ep = db.get_episode_detail("s01-e02", OrderMode::Release).expect("ep").episode;
    assert_eq!(ep.primary_youtube_id.as_deref(), Some("abcdefghijk"));
    let far_future = next_revision(|v| v["revision"] = 9_999_999_999i64.into());
    assert!(apply_feed(&mut db, &far_future).is_err());
}

#[test]
fn search_and_home_pages_are_not_episode_links() {
    for raw in ["https://www.netflix.com/search?q=ninjago", "https://tubitv.com/search/ninjago", "https://www.netflix.com/", "https://www.netflix.com"] {
        assert!(resolve_provider_url(raw).is_err(), "{raw}");
    }
}

#[test]
fn preferred_services_keep_their_order() {
    let mut db = Database::open_in_memory().expect("db");
    let mut prefs = db.get_preferences().expect("prefs");
    assert!(prefs.preferred_services.is_empty());
    prefs.preferred_services = vec!["tubi".into(), "netflix".into()];
    db.save_preferences(&prefs).expect("save");
    assert_eq!(db.get_preferences().expect("again").preferred_services, ["tubi", "netflix"]);
}

#[test]
fn opens_after_an_app_update_when_a_newer_catalog_dropped_a_collection() {
    let path = std::env::temp_dir().join(format!("atlas-reopen-{}.db", std::process::id()));
    let mut db = Database::open(&path).expect("first open");
    db.set_watched("s01-e02", true).expect("watch");
    let smaller = next_revision(|v| {
        v["collections"].as_array_mut().unwrap().retain(|c| c["id"] != "mini_movies_2011");
        v["connections"] = serde_json::json!([]);
    });
    apply_feed(&mut db, &smaller).expect("apply");
    drop(db);
    let raw = rusqlite::Connection::open(&path).expect("raw");
    raw.execute("UPDATE maintenance_meta SET value = 'older app' WHERE key = 'encyclopedia_release'", []).expect("older");
    drop(raw);
    let reopened = Database::open(&path).map(|db| db.get_episode_detail("s01-e02", OrderMode::Release).expect("ep").episode.watched);
    for ending in ["", "-wal", "-shm"] {
        let _ = std::fs::remove_file(format!("{}{ending}", path.display()));
    }
    assert!(reopened.expect("reopen"));
}
