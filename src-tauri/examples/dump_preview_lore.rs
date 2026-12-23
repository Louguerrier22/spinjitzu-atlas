use spinjitzu_atlas_lib::{codex::build_universe_codex, db::Database};

fn main() {
    let db = Database::open_in_memory().expect("database");
    let characters: Vec<_> = db
        .list_characters(None, None)
        .expect("characters")
        .into_iter()
        .map(|c| db.get_character_detail(&c.character.id).expect("detail"))
        .map(|d| {
            serde_json::json!({
                "character": d.character,
                "minifigures": d.minifigures,
                "relations": d.relations,
                "collection_ids": d.collections.iter().map(|c| &c.id).collect::<Vec<_>>(),
            })
        })
        .collect();
    let lore = serde_json::json!({
        "characters": characters,
        "codex": build_universe_codex(),
        "mind_map": db.get_mind_map().expect("mind map"),
    });
    println!("{lore}");
}
