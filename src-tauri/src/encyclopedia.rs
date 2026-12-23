use crate::models::{Character, CharacterRelation, };

pub struct SeedEncyclopedia {
    pub characters: Vec<Character>,
    pub collection_cast: Vec<(&'static str, &'static str, &'static str)>,
    pub relations: Vec<CharacterRelation>,
}

pub fn build_seed_encyclopedia() -> SeedEncyclopedia {
    let characters = vec![
        Character {
            id: "kai".into(),
            name: "Kai".into(),
            title: "Master of Fire".into(),
            element: "Fire".into(),
            faction: "Ninja".into(),
            voice_actor: "Vincent Tong".into(),
            first_appearance: "PE01 — Way of the Ninja".into(),
            accent_color: "#EF4444".into(),
            bio: "Hot-headed former blacksmith turned Red Ninja of Fire and older brother to Nya.".into(),
        },
        Character {
            id: "jay".into(),
            name: "Jay Walker".into(),
            title: "Master of Lightning".into(),
            element: "Lightning".into(),
            faction: "Ninja".into(),
            voice_actor: "Michael Adamthwaite".into(),
            first_appearance: "PE01 — Way of the Ninja".into(),
            accent_color: "#3B82F6".into(),
            bio: "Quick-witted inventor and Blue Ninja of Lightning raised at Ed & Edna's Scrap N Junk.".into(),
        },
        Character {
            id: "zane".into(),
            name: "Zane Julien".into(),
            title: "Master of Ice / Titanium Ninja".into(),
            element: "Ice".into(),
            faction: "Ninja".into(),
            voice_actor: "Brent Miller".into(),
            first_appearance: "PE01 — Way of the Ninja".into(),
            accent_color: "#38BDF8".into(),
            bio: "Analytical Nindroid built by Dr. Julien to protect those who cannot protect themselves.".into(),
        },
        Character {
            id: "cole".into(),
            name: "Cole Brookstone".into(),
            title: "Master of Earth".into(),
            element: "Earth".into(),
            faction: "Ninja".into(),
            voice_actor: "Kirby Morrow (2011–2020) / Andrew Francis (2021–present)".into(),
            first_appearance: "PE01 — Way of the Ninja".into(),
            accent_color: "#A16207".into(),
            bio: "Steadfast Black Ninja of Earth, Spinjitzu Burst wielder, and anchor of the team.".into(),
        },
        Character {
            id: "lloyd".into(),
            name: "Lloyd Garmadon".into(),
            title: "Green Ninja / Master of Energy".into(),
            element: "Energy".into(),
            faction: "Ninja".into(),
            voice_actor: "Jillian Michaels (S1–S7) / Sam Vincent (S8–present)".into(),
            first_appearance: "S01E01 — Rise of the Snakes".into(),
            accent_color: "#22C55E".into(),
            bio: "Son of Garmadon and Misako, prophesied Green Ninja, and later Master of the Merged Realms team.".into(),
        },
        Character {
            id: "nya".into(),
            name: "Nya".into(),
            title: "Master of Water / Samurai X".into(),
            element: "Water".into(),
            faction: "Ninja".into(),
            voice_actor: "Kelly Metzger".into(),
            first_appearance: "PE01 — Way of the Ninja".into(),
            accent_color: "#06B6D4".into(),
            bio: "Brilliant engineer who fought as Samurai X before unlocking her True Potential as Master of Water.".into(),
        },
        Character {
            id: "wu".into(),
            name: "Master Wu".into(),
            title: "Master of Creation".into(),
            element: "Creation".into(),
            faction: "Monastery".into(),
            voice_actor: "Paul Dobson".into(),
            first_appearance: "PE01 — Way of the Ninja".into(),
            accent_color: "#F5A623".into(),
            bio: "Younger son of the First Spinjitzu Master and mentor who assembled the Ninja.".into(),
        },
        Character {
            id: "garmadon".into(),
            name: "Lord Garmadon".into(),
            title: "Master of Destruction".into(),
            element: "Destruction".into(),
            faction: "Villains / Anti-Hero".into(),
            voice_actor: "Mark Oliver".into(),
            first_appearance: "PE01 — Way of the Ninja".into(),
            accent_color: "#A855F7".into(),
            bio: "Wu's older brother corrupted by the Great Devourer, swinging between conqueror, redeemed Sensei, and Oni warlord.".into(),
        },
        Character {
            id: "pixal".into(),
            name: "P.I.X.A.L.".into(),
            title: "Samurai X II".into(),
            element: "Technology".into(),
            faction: "Ninja".into(),
            voice_actor: "Jennifer Hayward".into(),
            first_appearance: "S03E01 — The Surge".into(),
            accent_color: "#C084FC".into(),
            bio: "Primary Interactive X-ternal Assistant Life-Form built by Cyrus Borg; Zane's partner and the second Samurai X.".into(),
        },
        Character {
            id: "misako".into(),
            name: "Misako".into(),
            title: "Ninjago Historian".into(),
            element: "None".into(),
            faction: "Monastery".into(),
            voice_actor: "Kathleen Barr".into(),
            first_appearance: "S02E07 — The Stone Army".into(),
            accent_color: "#94A3B8".into(),
            bio: "Scholar of ancient Ninjago prophecies and mother of Lloyd Garmadon.".into(),
        },
        Character {
            id: "arin".into(),
            name: "Arin".into(),
            title: "Self-Taught Spinjitzu Ninja".into(),
            element: "Object Spinjitzu".into(),
            faction: "Dragons Rising".into(),
            voice_actor: "Deven Mack".into(),
            first_appearance: "DR1E01 — The Merge: Part 1".into(),
            accent_color: "#F97316".into(),
            bio: "Crossroads teen who taught himself Spinjitzu after The Merge and searches for his missing parents.".into(),
        },
        Character {
            id: "sora".into(),
            name: "Sora".into(),
            title: "Master of Technology".into(),
            element: "Technology".into(),
            faction: "Dragons Rising".into(),
            voice_actor: "Sabrina Pitre".into(),
            first_appearance: "DR1E01 — The Merge: Part 1".into(),
            accent_color: "#EC4899".into(),
            bio: "Former Imperium prodigy who awakens the Elemental Power of Technology to rebuild mechs on the fly.".into(),
        },
        Character {
            id: "wyldfyre".into(),
            name: "Wyldfyre".into(),
            title: "Master of Heat".into(),
            element: "Heat".into(),
            faction: "Dragons Rising".into(),
            voice_actor: "Kazumi Evans".into(),
            first_appearance: "DR1E07 — Mindless Beasts".into(),
            accent_color: "#FB7185".into(),
            bio: "Fierce warrior raised by a dragon in the Wyldness and trained by Kai.".into(),
        },
        Character {
            id: "riyu".into(),
            name: "Riyu".into(),
            title: "Young Dragon of the Merged Realms".into(),
            element: "Dragon Energy".into(),
            faction: "Dragons Rising".into(),
            voice_actor: "Brian Drummond".into(),
            first_appearance: "DR1E01 — The Merge: Part 1".into(),
            accent_color: "#60A5FA".into(),
            bio: "Special young dragon bonded to Arin and Sora whose sparks amplify elemental powers.".into(),
        },
        Character {
            id: "pythor".into(),
            name: "Pythor P. Chumsworth".into(),
            title: "Last of the Anacondrai".into(),
            element: "None".into(),
            faction: "Villains".into(),
            voice_actor: "Michael Dobson".into(),
            first_appearance: "S01E04 — Never Trust a Snake".into(),
            accent_color: "#9333EA".into(),
            bio: "Scheming Anacondrai general who awakened the Great Devourer and later joined the Crystal Council.".into(),
        },
        Character {
            id: "overlord".into(),
            name: "The Overlord / Crystal King".into(),
            title: "Embodiment of Darkness".into(),
            element: "Darkness".into(),
            faction: "Villains".into(),
            voice_actor: "Scott McNeil".into(),
            first_appearance: "S02E09 — The Last Voyage".into(),
            accent_color: "#7C3AED".into(),
            bio: "Primordial dark counterpart to the First Spinjitzu Master, returning as Golden Master and Crystal King.".into(),
        },
        Character {
            id: "chen".into(),
            name: "Master Chen".into(),
            title: "Host of the Tournament of Elements".into(),
            element: "Stolen Elements (Staff)".into(),
            faction: "Villains".into(),
            voice_actor: "Ian James Corlett".into(),
            first_appearance: "S04E01 — The Invitation".into(),
            accent_color: "#DC2626".into(),
            bio: "Noodle-empire tycoon and Anacondrai cult leader who sought to steal every Elemental Power.".into(),
        },
        Character {
            id: "morro".into(),
            name: "Morro".into(),
            title: "Former Master of Wind".into(),
            element: "Wind".into(),
            faction: "Villains".into(),
            voice_actor: "Andrew Francis".into(),
            first_appearance: "S05E01 — Winds of Change".into(),
            accent_color: "#10B981".into(),
            bio: "Master Wu's first student who returned from the Cursed Realm believing he was meant to be the Green Ninja.".into(),
        },
        Character {
            id: "nadakhan".into(),
            name: "Nadakhan".into(),
            title: "Djinn Prince of Djinjago".into(),
            element: "Wish Magic".into(),
            faction: "Villains".into(),
            voice_actor: "Scott McNeil".into(),
            first_appearance: "S06E01 — Infamous".into(),
            accent_color: "#EA580C".into(),
            bio: "Four-armed Djinn captain of Misfortune's Keep who twists wishes to steal souls into the Djinn Blade.".into(),
        },
        Character {
            id: "harumi".into(),
            name: "Harumi".into(),
            title: "The Quiet One".into(),
            element: "None".into(),
            faction: "Villains".into(),
            voice_actor: "Britt McKillip".into(),
            first_appearance: "S08E02 — The Jade Princess".into(),
            accent_color: "#E11D48".into(),
            bio: "Orphaned during the Great Devourer attack who orchestrated the Sons of Garmadon and later aided the Crystal King.".into(),
        },
        Character {
            id: "aspheera".into(),
            name: "Aspheera".into(),
            title: "Hypnobrai Sorceress".into(),
            element: "Forbidden Spinjitzu".into(),
            faction: "Villains".into(),
            voice_actor: "Pauline Newstone / Ashleigh Ball".into(),
            first_appearance: "S11FE04 — The Belly of the Beast".into(),
            accent_color: "#F59E0B".into(),
            bio: "Ancient Serpentine sorceress obsessed with revenge against Master Wu.".into(),
        },
        Character {
            id: "kalmaar".into(),
            name: "Prince Kalmaar".into(),
            title: "Usurper King of Merlopia".into(),
            element: "Trident / Sea Magic".into(),
            faction: "Villains".into(),
            voice_actor: "Giles Panton".into(),
            first_appearance: "S14E05 — The Wrath of Kalmaar".into(),
            accent_color: "#2563EB".into(),
            bio: "Ruthless Merlopian prince who awakened the ancient sea serpent Wojira.".into(),
        },
        Character {
            id: "ras".into(),
            name: "Lord Ras".into(),
            title: "Commander of the Wolf Mask Clan".into(),
            element: "Shatterspin".into(),
            faction: "Villains".into(),
            voice_actor: "Brian Drummond".into(),
            first_appearance: "DR1E01 — The Merge: Part 1".into(),
            accent_color: "#D97706".into(),
            bio: "Tactician serving a mysterious Master, manipulating the Blood Moon ritual and mentoring Arin.".into(),
        },
    ];

    let core_six = ["kai", "jay", "zane", "cole", "lloyd", "nya"];
    let mut collection_cast: Vec<(&'static str, &'static str, &'static str)> = Vec::new();

    // Pilots & 2011 Mini-Movies: original four + Nya + Wu + Garmadon
    for col in ["pilots", "mini_movies_2011"] {
        for ch in ["kai", "jay", "zane", "cole", "nya", "wu"] {
            collection_cast.push((col, ch, "Main"));
        }
        collection_cast.push((col, "garmadon", "Antagonist"));
    }

    // Classic & WildBrain Seasons 1-15 + Specials/Shorts
    let classic_to_wb = [
        "s01", "s02", "s03", "s04", "chen_shorts", "s05", "s06", "tall_tales",
        "day_of_departed", "s07", "wus_teas", "decoded", "s08", "s09",
        "monastery_tales", "s10", "s11_fire", "s11_ice", "prime_shorts",
        "s12", "s13", "the_island", "s14", "virtues", "s15",
    ];
    for col in classic_to_wb {
        for ch in core_six {
            collection_cast.push((col, ch, "Main"));
        }
        collection_cast.push((col, "wu", "Mentor"));
    }

    // Era / Season-specific key cast & villains
    let extras: &[(&'static str, &'static str, &'static str)] = &[
        ("s01", "pythor", "Antagonist"),
        ("s01", "garmadon", "Featured"),
        ("s02", "garmadon", "Antagonist"),
        ("s02", "overlord", "Antagonist"),
        ("s02", "misako", "Ally"),
        ("s03", "pixal", "Ally"),
        ("s03", "overlord", "Antagonist"),
        ("s03", "pythor", "Antagonist"),
        ("s04", "chen", "Antagonist"),
        ("s04", "garmadon", "Mentor"),
        ("chen_shorts", "chen", "Featured"),
        ("s05", "morro", "Antagonist"),
        ("s05", "misako", "Ally"),
        ("s06", "nadakhan", "Antagonist"),
        ("tall_tales", "nadakhan", "Featured"),
        ("day_of_departed", "morro", "Featured"),
        ("day_of_departed", "pythor", "Antagonist"),
        ("day_of_departed", "chen", "Antagonist"),
        ("s07", "pixal", "Ally"),
        ("s08", "harumi", "Antagonist"),
        ("s08", "garmadon", "Antagonist"),
        ("s08", "pixal", "Ally"),
        ("s09", "garmadon", "Antagonist"),
        ("s09", "harumi", "Antagonist"),
        ("s10", "garmadon", "Ally"),
        ("s11_fire", "aspheera", "Antagonist"),
        ("s11_ice", "pixal", "Ally"),
        ("s12", "pixal", "Ally"),
        ("s14", "kalmaar", "Antagonist"),
        ("s14", "pixal", "Ally"),
        ("s15", "overlord", "Antagonist"),
        ("s15", "harumi", "Antagonist"),
        ("s15", "pythor", "Antagonist"),
        ("s15", "aspheera", "Antagonist"),
        ("s15", "garmadon", "Ally"),
    ];
    collection_cast.extend_from_slice(extras);

    // Dragons Rising Era
    for col in ["dr_s01", "elemental_mechs", "dr_s02", "dr_s03"] {
        for ch in ["lloyd", "arin", "sora", "riyu", "kai", "nya", "wyldfyre"] {
            collection_cast.push((col, ch, "Main"));
        }
        collection_cast.push((col, "ras", "Antagonist"));
    }
    for ch in ["lloyd", "arin", "sora", "riyu", "kai", "nya", "wyldfyre"] {
        collection_cast.push(("dr_s04", ch, "Main"));
    }
    collection_cast.push(("dr_s01", "zane", "Featured"));
    collection_cast.push(("dr_s01", "cole", "Featured"));
    collection_cast.push(("dr_s02", "cole", "Featured"));
    collection_cast.push(("dr_s02", "jay", "Featured"));
    collection_cast.push(("dr_s03", "zane", "Featured"));
    collection_cast.push(("dr_s03", "jay", "Featured"));

    let relations = vec![
        CharacterRelation { from_character_id: "wu".into(), to_character_id: "garmadon".into(), relation: "Brothers".into() },
        CharacterRelation { from_character_id: "garmadon".into(), to_character_id: "lloyd".into(), relation: "Father & Son".into() },
        CharacterRelation { from_character_id: "misako".into(), to_character_id: "lloyd".into(), relation: "Mother & Son".into() },
        CharacterRelation { from_character_id: "kai".into(), to_character_id: "nya".into(), relation: "Siblings".into() },
        CharacterRelation { from_character_id: "jay".into(), to_character_id: "nya".into(), relation: "Yin & Yang".into() },
        CharacterRelation { from_character_id: "zane".into(), to_character_id: "pixal".into(), relation: "Partners".into() },
        CharacterRelation { from_character_id: "wu".into(), to_character_id: "morro".into(), relation: "Former Mentor".into() },
        CharacterRelation { from_character_id: "lloyd".into(), to_character_id: "harumi".into(), relation: "Rivals".into() },
        CharacterRelation { from_character_id: "lloyd".into(), to_character_id: "arin".into(), relation: "Master & Student".into() },
        CharacterRelation { from_character_id: "lloyd".into(), to_character_id: "sora".into(), relation: "Master & Student".into() },
        CharacterRelation { from_character_id: "kai".into(), to_character_id: "wyldfyre".into(), relation: "Mentor & Student".into() },
        CharacterRelation { from_character_id: "arin".into(), to_character_id: "riyu".into(), relation: "Bonded".into() },
        CharacterRelation { from_character_id: "ras".into(), to_character_id: "arin".into(), relation: "Corrupting Mentor".into() },
        CharacterRelation { from_character_id: "overlord".into(), to_character_id: "lloyd".into(), relation: "Arch-Nemesis".into() },
    ];

    SeedEncyclopedia {
        characters,
        collection_cast,
        relations,
    }
}
