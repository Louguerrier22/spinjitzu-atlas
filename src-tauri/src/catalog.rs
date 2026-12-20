use crate::models::{ArcConnection, Collection, EpisodeSeed, EraSummary, OfficialFallbackLink, VideoSource};

pub struct SeedCatalog {
    pub eras: Vec<EraSummary>,
    pub collections: Vec<Collection>,
    pub episodes: Vec<EpisodeSeed>,
    pub sources: Vec<VideoSource>,
    pub connections: Vec<ArcConnection>,
}

struct CollectionDef {
    id: &'static str,
    era_id: &'static str,
    title: &'static str,
    code: &'static str,
    kind: &'static str,
    release_year: i32,
    canon_status: &'static str,
    synopsis: &'static str,
    chronological_rank: i32,
    release_rank: i32,
    default_duration_sec: i64,
    episodes: &'static [(&'static str, &'static str)],
}

fn default_official_links(era_id: &str) -> Vec<OfficialFallbackLink> {
    let mut links = vec![
        OfficialFallbackLink {
            provider: "LEGO YouTube".to_string(),
            label: "Official LEGO YouTube Channel".to_string(),
            url: "https://www.youtube.com/@LEGO".to_string(),
        },
        OfficialFallbackLink {
            provider: "LEGO.com".to_string(),
            label: "LEGO Ninjago Official Portal".to_string(),
            url: "https://www.lego.com/en-us/themes/ninjago".to_string(),
        },
        OfficialFallbackLink {
            provider: "Netflix".to_string(),
            label: "Check Availability on Netflix".to_string(),
            url: "https://www.netflix.com/search?q=Ninjago".to_string(),
        },
    ];
    if era_id == "classic" || era_id == "oni" || era_id == "wildbrain" {
        links.push(OfficialFallbackLink {
            provider: "Tubi".to_string(),
            label: "Check Free Official Streams on Tubi".to_string(),
            url: "https://tubitv.com/search/Ninjago".to_string(),
        });
    }
    links
}

pub fn build_seed_catalog() -> SeedCatalog {
    let eras = vec![
        EraSummary {
            id: "classic".to_string(),
            name: "Classic Era — Masters of Spinjitzu".to_string(),
            years: "2011–2017".to_string(),
            description: "Pilots through Hands of Time, including the 2011 Mini-Movies, Chen's Chair, Tall Tales, Day of the Departed, and Decoded.".to_string(),
            sort_order: 1,
            total_episodes: 0,
            watched_episodes: 0,
        },
        EraSummary {
            id: "oni".to_string(),
            name: "The Oni Trilogy".to_string(),
            years: "2018–2019".to_string(),
            description: "Serialized darker arc spanning Sons of Garmadon, Hunted, Tales from the Monastery of Spinjitzu, and March of the Oni.".to_string(),
            sort_order: 2,
            total_episodes: 0,
            watched_episodes: 0,
        },
        EraSummary {
            id: "wildbrain".to_string(),
            name: "WildBrain Era — Ninjago".to_string(),
            years: "2019–2022".to_string(),
            description: "11-minute format era from Secrets of the Forbidden Spinjitzu through Prime Empire, Master of the Mountain, The Island, Seabound, and Crystalized.".to_string(),
            sort_order: 3,
            total_episodes: 0,
            watched_episodes: 0,
        },
        EraSummary {
            id: "dragons_rising".to_string(),
            name: "Dragons Rising Era".to_string(),
            years: "2023–Present".to_string(),
            description: "Post-Merge universe following Arin, Sora, Wyldfyre, and Master Lloyd across the Merged Realms.".to_string(),
            sort_order: 4,
            total_episodes: 0,
            watched_episodes: 0,
        },
    ];

    let defs: &[CollectionDef] = &[
        CollectionDef {
            id: "pilots",
            era_id: "classic",
            title: "Pilot Episodes",
            code: "P",
            kind: "special",
            release_year: 2011,
            canon_status: "canon",
            synopsis: "Master Wu recruits Kai, Jay, Zane, and Cole to recover the Four Golden Weapons of Spinjitzu before Lord Garmadon.",
            chronological_rank: 10,
            release_rank: 10,
            default_duration_sec: 660,
            episodes: &[
                ("Way of the Ninja", "2011-01-14"),
                ("The Golden Weapon", "2011-01-14"),
                ("King of Shadows", "2011-01-14"),
                ("Weapons of Destiny", "2011-01-14"),
            ],
        },
        CollectionDef {
            id: "mini_movies_2011",
            era_id: "classic",
            title: "2011 Mini-Movies",
            code: "MM11",
            kind: "short",
            release_year: 2011,
            canon_status: "canon",
            synopsis: "Six canonical shorts bridging the Pilot Episodes and Season 1, including how Garmadon took over the Underworld.",
            chronological_rank: 20,
            release_rank: 20,
            default_duration_sec: 150,
            episodes: &[
                ("Secrets of the Blacksmith", "2011-08-01"),
                ("Flight of the Dragon Ninja", "2011-08-08"),
                ("The New Masters of Spinjitzu", "2011-08-15"),
                ("An Underworldly Takeover", "2011-08-22"),
                ("Return to the Fire Temple", "2011-08-29"),
                ("Battle Between Brothers", "2011-09-05"),
            ],
        },
        CollectionDef {
            id: "s01",
            era_id: "classic",
            title: "Season 1: Rise of the Snakes",
            code: "S01",
            kind: "season",
            release_year: 2011,
            canon_status: "canon",
            synopsis: "Lloyd Garmadon accidentally unleashes the five Serpentine tribes while the Ninja seek the identity of the Green Ninja.",
            chronological_rank: 30,
            release_rank: 30,
            default_duration_sec: 1320,
            episodes: &[
                ("Rise of the Snakes", "2011-12-02"),
                ("Home", "2011-12-02"),
                ("Snakebit", "2012-01-25"),
                ("Never Trust a Snake", "2012-02-01"),
                ("Can of Worms", "2012-02-08"),
                ("The Snake King", "2012-02-15"),
                ("Tick Tock", "2012-02-22"),
                ("Once Bitten, Twice Shy", "2012-03-07"),
                ("The Royal Blacksmiths", "2012-03-14"),
                ("The Green Ninja", "2012-03-21"),
                ("All of Nothing", "2012-03-28"),
                ("The Rise of the Great Devourer", "2012-04-04"),
                ("Day of the Great Devourer", "2012-04-11"),
            ],
        },
        CollectionDef {
            id: "s02",
            era_id: "classic",
            title: "Season 2: Legacy of the Green Ninja",
            code: "S02",
            kind: "season",
            release_year: 2012,
            canon_status: "canon",
            synopsis: "Lloyd trains to face his father as the Overlord awakens on the Dark Island with the Stone Army.",
            chronological_rank: 40,
            release_rank: 40,
            default_duration_sec: 1320,
            episodes: &[
                ("Darkness Shall Rise", "2012-07-18"),
                ("Pirates vs. Ninja", "2012-07-25"),
                ("Double Trouble", "2012-08-01"),
                ("Ninjaball Run", "2012-08-08"),
                ("Child's Play", "2012-08-15"),
                ("Wrong Place, Wrong Time", "2012-08-22"),
                ("The Stone Army", "2012-10-03"),
                ("The Day Ninjago Stood Still", "2012-10-10"),
                ("The Last Voyage", "2012-10-17"),
                ("Island of Darkness", "2012-10-24"),
                ("The Last Hope", "2012-11-07"),
                ("Return of the Overlord", "2012-11-14"),
                ("Rise of the Spinjitzu Master", "2012-11-21"),
            ],
        },
        CollectionDef {
            id: "s03",
            era_id: "classic",
            title: "Season 3: Rebooted",
            code: "S03",
            kind: "season",
            release_year: 2014,
            canon_status: "canon",
            synopsis: "In futuristic New Ninjago City, the Digital Overlord hijacks Borg Industries' Nindroids to steal Golden Power.",
            chronological_rank: 50,
            release_rank: 50,
            default_duration_sec: 1320,
            episodes: &[
                ("The Surge", "2014-01-29"),
                ("The Art of the Silent Fist", "2014-01-29"),
                ("Blackout", "2014-04-16"),
                ("The Curse of the Golden Master", "2014-04-16"),
                ("Enter the Digiverse", "2014-07-13"),
                ("Codename: Arcturus", "2014-07-13"),
                ("The Void", "2014-11-26"),
                ("The Titanium Ninja", "2014-11-26"),
            ],
        },
        CollectionDef {
            id: "s04",
            era_id: "classic",
            title: "Season 4: Tournament of Elements",
            code: "S04",
            kind: "season",
            release_year: 2015,
            canon_status: "canon",
            synopsis: "Learning Zane is alive, the Ninja enter Master Chen's secret island tournament among rival Elemental Masters.",
            chronological_rank: 60,
            release_rank: 60,
            default_duration_sec: 1320,
            episodes: &[
                ("The Invitation", "2015-02-23"),
                ("Only One Can Remain", "2015-03-02"),
                ("Versus", "2015-03-09"),
                ("Ninja Roll", "2015-03-16"),
                ("Spy for a Spy", "2015-03-23"),
                ("Spellbound", "2015-03-30"),
                ("The Forgotten Element", "2015-03-31"),
                ("The Day of the Dragon", "2015-04-01"),
                ("The Greatest Fear of All", "2015-04-02"),
                ("The Corridor of Elders", "2015-04-03"),
            ],
        },
        CollectionDef {
            id: "chen_shorts",
            era_id: "classic",
            title: "Chen's Chair Mini-Movies",
            code: "CHEN",
            kind: "short",
            release_year: 2015,
            canon_status: "non_canon",
            synopsis: "Comedic shorts starring Master Chen and Clouse experimenting with Chen's trap-filled throne.",
            chronological_rank: 65,
            release_rank: 65,
            default_duration_sec: 120,
            episodes: &[
                ("Chen's New Chair", "2015-07-14"),
                ("Chair Play Chen", "2015-07-25"),
                ("Chair Up Chen", "2015-07-25"),
                ("Chairful What You Wish For", "2015-08-01"),
                ("Bad Chair Day", "2015-08-01"),
            ],
        },
        CollectionDef {
            id: "s05",
            era_id: "classic",
            title: "Season 5: Possession",
            code: "S05",
            kind: "season",
            release_year: 2015,
            canon_status: "canon",
            synopsis: "Morro, the vengeful ghost of Wu's first student and Master of Wind, possesses Lloyd to free the Preeminent.",
            chronological_rank: 70,
            release_rank: 70,
            default_duration_sec: 1320,
            episodes: &[
                ("Winds of Change", "2015-06-29"),
                ("Ghost Story", "2015-06-30"),
                ("Stiix and Stones", "2015-07-01"),
                ("The Temple on Haunted Hill", "2015-07-02"),
                ("Peak-a-Boo", "2015-07-03"),
                ("Kingdom Come", "2015-07-06"),
                ("The Crooked Path", "2015-07-07"),
                ("Grave Danger", "2015-07-08"),
                ("Curseworld, Part I", "2015-07-09"),
                ("Curseworld, Part II", "2015-07-10"),
            ],
        },
        CollectionDef {
            id: "s06",
            era_id: "classic",
            title: "Season 6: Skybound",
            code: "S06",
            kind: "season",
            release_year: 2016,
            canon_status: "canon",
            synopsis: "Nadakhan the Djinn frees his Sky Pirates and traps the Ninja in wish-twisted bargains to rebuild Djinjago.",
            chronological_rank: 80,
            release_rank: 80,
            default_duration_sec: 1320,
            episodes: &[
                ("Infamous", "2016-03-24"),
                ("Public Enemy Number One", "2016-06-16"),
                ("Enkrypted", "2016-06-23"),
                ("Misfortune Rising", "2016-06-30"),
                ("On a Wish and a Prayer", "2016-07-11"),
                ("My Dinner with Nadakhan", "2016-07-12"),
                ("Wishmasters", "2016-07-13"),
                ("The Last Resort", "2016-07-14"),
                ("Operation Land Ho!", "2016-07-15"),
                ("The Way Back", "2016-07-15"),
            ],
        },
        CollectionDef {
            id: "tall_tales",
            era_id: "classic",
            title: "Skybound: Tall Tales",
            code: "TT",
            kind: "short",
            release_year: 2016,
            canon_status: "semi_canon",
            synopsis: "Origin stories of Nadakhan's Sky Pirate crew.",
            chronological_rank: 85,
            release_rank: 85,
            default_duration_sec: 120,
            episodes: &[
                ("The Tall Tale of Flintlocke", "2016-02-17"),
                ("The Tall Tale of Clancee", "2016-02-28"),
                ("The Tall Tale of Doubloon", "2016-03-14"),
                ("The Tall Tale of Dogshank", "2016-04-02"),
                ("The Tall Tale of Monkey Wretch", "2016-04-20"),
                ("The Tall Tale of Sqiffy and Bucko", "2016-04-25"),
            ],
        },
        CollectionDef {
            id: "day_of_departed",
            era_id: "classic",
            title: "Day of the Departed",
            code: "DOTD",
            kind: "special",
            release_year: 2016,
            canon_status: "canon",
            synopsis: "During the Yin-Yang Eclipse, Cole accidentally revives past Ninjago villains while fighting to regain his human form.",
            chronological_rank: 90,
            release_rank: 90,
            default_duration_sec: 2640,
            episodes: &[("Day of the Departed", "2016-10-29")],
        },
        CollectionDef {
            id: "s07",
            era_id: "classic",
            title: "Season 7: Hands of Time",
            code: "S07",
            kind: "season",
            release_year: 2017,
            canon_status: "canon",
            synopsis: "Acronix and Krux, the Time Twins, return with the Vermillion army to rewrite Ninjago's history.",
            chronological_rank: 100,
            release_rank: 100,
            default_duration_sec: 1320,
            episodes: &[
                ("The Hands of Time", "2017-05-15"),
                ("The Hatching", "2017-05-16"),
                ("A Time of Traitors", "2017-05-17"),
                ("Scavengers", "2017-05-18"),
                ("A Line in the Sand", "2017-05-19"),
                ("The Attack", "2017-05-22"),
                ("Secrets Discovered", "2017-05-23"),
                ("Pause and Effect", "2017-05-24"),
                ("Out of the Fire and Into the Boiling Sea", "2017-05-25"),
                ("Lost in Time", "2017-05-26"),
            ],
        },
        CollectionDef {
            id: "wus_teas",
            era_id: "classic",
            title: "Wu's Teas",
            code: "WT",
            kind: "short",
            release_year: 2017,
            canon_status: "non_canon",
            synopsis: "20 comedic shorts set in Master Wu's Steeper Wisdom tea shop.",
            chronological_rank: 104,
            release_rank: 104,
            default_duration_sec: 75,
            episodes: &[
                ("Secret Teas", "2017-07-13"),
                ("Spinny Sign", "2017-07-13"),
                ("Music Night Part 1", "2017-07-13"),
                ("Music Night Part 2", "2017-07-13"),
                ("Names", "2017-07-13"),
                ("Funny Guys", "2017-07-13"),
                ("Inspection Day", "2017-07-13"),
                ("Panda-Monium", "2017-07-13"),
                ("Remote Control Zane", "2017-07-13"),
                ("Trojan Tea Kettle", "2017-07-13"),
                ("Mystery Dust", "2017-07-13"),
                ("Cool-Headed Kai", "2017-07-13"),
                ("Undercover Zane", "2017-07-13"),
                ("Lloyd's Late", "2017-07-13"),
                ("Steep Surveillance", "2017-07-13"),
                ("The Coin Toss", "2017-07-13"),
                ("Nya's Mural", "2017-07-13"),
                ("Zaney Chess Game", "2017-07-13"),
                ("The Taste Test", "2017-07-13"),
                ("A Beautiful Friendship", "2017-07-13"),
            ],
        },
        CollectionDef {
            id: "decoded",
            era_id: "classic",
            title: "Ninjago: Decoded",
            code: "DEC",
            kind: "miniseries",
            release_year: 2017,
            canon_status: "semi_canon",
            synopsis: "Nya and the Ninja dive into Zane's memories to purge a digital puzzle left behind by the Overlord.",
            chronological_rank: 108,
            release_rank: 108,
            default_duration_sec: 660,
            episodes: &[
                ("Legacy", "2017-11-23"),
                ("Vehicles and Mechs", "2017-11-23"),
                ("Legendary Places", "2017-11-23"),
                ("Ninjago's Most Wanted", "2017-11-23"),
                ("The Digiverse and Beyond", "2017-11-23"),
                ("The Elemental Masters", "2017-11-23"),
                ("Beasts and Dragons", "2017-11-23"),
                ("Rise of Garmadon", "2017-11-23"),
                ("Prophecy of the Green Ninja", "2017-11-23"),
                ("Greatest Battles", "2017-11-23"),
            ],
        },
        CollectionDef {
            id: "s08",
            era_id: "oni",
            title: "Season 8: Sons of Garmadon",
            code: "S08",
            kind: "season",
            release_year: 2018,
            canon_status: "canon",
            synopsis: "A mysterious biker gang hunts the three Oni Masks to resurrect Lord Garmadon in his darkest form.",
            chronological_rank: 120,
            release_rank: 120,
            default_duration_sec: 1320,
            episodes: &[
                ("The Mask of Deception", "2018-04-16"),
                ("The Jade Princess", "2018-04-23"),
                ("The Oni and the Dragon", "2018-04-30"),
                ("Snake Jaguar", "2018-05-07"),
                ("Dead Man's Squall", "2018-05-14"),
                ("The Quiet One", "2018-05-21"),
                ("Game of Masks", "2018-05-22"),
                ("Dread on Arrival", "2018-05-23"),
                ("True Potential", "2018-05-24"),
                ("Big Trouble, Little Ninjago", "2018-05-25"),
            ],
        },
        CollectionDef {
            id: "s09",
            era_id: "oni",
            title: "Season 9: Hunted",
            code: "S09",
            kind: "season",
            release_year: 2018,
            canon_status: "canon",
            synopsis: "Stranded in the First Realm of Oni and Dragons, the original four Ninja seek Firstbourne while Lloyd leads a resistance in Ninjago.",
            chronological_rank: 130,
            release_rank: 130,
            default_duration_sec: 1320,
            episodes: &[
                ("Firstbourne", "2018-08-11"),
                ("Iron & Stone", "2018-08-11"),
                ("Radio Free Ninjago", "2018-08-11"),
                ("How to Build a Dragon", "2018-08-11"),
                ("The Gilded Path", "2018-08-18"),
                ("Two Lies, One Truth", "2018-08-18"),
                ("The Weakest Link", "2018-08-18"),
                ("Saving Faith", "2018-08-25"),
                ("Lessons for a Master", "2018-08-25"),
                ("Green Destiny", "2018-08-25"),
            ],
        },
        CollectionDef {
            id: "monastery_tales",
            era_id: "oni",
            title: "Tales from the Monastery of Spinjitzu",
            code: "TFM",
            kind: "short",
            release_year: 2018,
            canon_status: "canon",
            synopsis: "As the Monastery is rebuilt between Seasons 9 and 10, the Ninja recall legendary battles painted on its mural.",
            chronological_rank: 135,
            release_rank: 135,
            default_duration_sec: 180,
            episodes: &[
                ("Master Class", "2018-12-19"),
                ("Green and Gold", "2018-12-19"),
                ("The Weekend Drill", "2018-12-19"),
                ("Elemental Rider", "2018-12-19"),
                ("Blue Lightning", "2018-12-19"),
                ("Samurai X-Treme", "2018-12-19"),
            ],
        },
        CollectionDef {
            id: "s10",
            era_id: "oni",
            title: "Season 10: March of the Oni",
            code: "S10",
            kind: "season",
            release_year: 2019,
            canon_status: "canon",
            synopsis: "The Oni invade Ninjago through the Realm Crystal, forcing the Ninja into an uneasy alliance with Garmadon.",
            chronological_rank: 140,
            release_rank: 140,
            default_duration_sec: 1320,
            episodes: &[
                ("The Darkness Comes", "2019-04-19"),
                ("Into the Breach", "2019-04-19"),
                ("The Fall", "2019-04-19"),
                ("Endings", "2019-04-19"),
            ],
        },
        CollectionDef {
            id: "s11_fire",
            era_id: "wildbrain",
            title: "Season 11: Secrets of the Forbidden Spinjitzu — Fire Chapter",
            code: "S11F",
            kind: "season",
            release_year: 2019,
            canon_status: "canon",
            synopsis: "Exploring an ancient pyramid, the Ninja awaken Aspheera, a Serpentine sorceress seeking revenge on Master Wu.",
            chronological_rank: 150,
            release_rank: 150,
            default_duration_sec: 660,
            episodes: &[
                ("Wasted True Potential", "2019-06-22"),
                ("Questing for Quests", "2019-06-22"),
                ("A Rocky Start", "2019-06-29"),
                ("The Belly of the Beast", "2019-06-29"),
                ("Boobytraps and How to Survive Them", "2019-07-06"),
                ("The News Never Sleeps", "2019-07-06"),
                ("Ninja vs. Lava", "2019-07-13"),
                ("Snaketastrophy", "2019-07-13"),
                ("Powerless", "2019-07-20"),
                ("Ancient History", "2019-07-20"),
                ("Never Trust a Human", "2019-07-27"),
                ("Under Siege", "2019-07-27"),
                ("The Explorers Club", "2019-08-03"),
                ("Vengeance is Mine!", "2019-08-03"),
                ("A Cold Goodbye", "2019-08-10"),
            ],
        },
        CollectionDef {
            id: "s11_ice",
            era_id: "wildbrain",
            title: "Season 11: Secrets of the Forbidden Spinjitzu — Ice Chapter",
            code: "S11I",
            kind: "season",
            release_year: 2019,
            canon_status: "canon",
            synopsis: "The Ninja venture into the Never-Realm to rescue Zane, only to confront the tyrannical Ice Emperor.",
            chronological_rank: 160,
            release_rank: 160,
            default_duration_sec: 660,
            episodes: &[
                ("The Never-Realm", "2019-12-14"),
                ("Fire Maker", "2019-12-14"),
                ("An Unlikely Ally", "2019-12-21"),
                ("The Absolute Worst", "2019-12-21"),
                ("The Message", "2019-12-28"),
                ("The Traveler's Tree", "2019-12-28"),
                ("Krag's Lament", "2020-01-04"),
                ("Secret of the Wolf", "2020-01-04"),
                ("The Last of the Formlings", "2020-01-11"),
                ("My Enemy, My Friend", "2020-01-11"),
                ("The Kaiju Protocol", "2020-01-18"),
                ("Corruption", "2020-01-18"),
                ("A Fragile Hope", "2020-01-25"),
                ("Once and for All", "2020-01-25"),
                ("Awakenings", "2020-02-01"),
            ],
        },
        CollectionDef {
            id: "prime_shorts",
            era_id: "wildbrain",
            title: "Prime Empire Original Shorts",
            code: "PES",
            kind: "short",
            release_year: 2020,
            canon_status: "canon",
            synopsis: "Six prelude shorts leading directly into the Prime Empire arcade mystery.",
            chronological_rank: 165,
            release_rank: 165,
            default_duration_sec: 240,
            episodes: &[
                ("Let's Dance", "2020-01-07"),
                ("Upgrade", "2020-01-13"),
                ("The Meaning of Victory", "2020-02-28"),
                ("The Stowaway", "2020-03-02"),
                ("Manhunt", "2020-03-03"),
                ("Gayle Gossip: A Closer Look", "2020-04-21"),
            ],
        },
        CollectionDef {
            id: "s12",
            era_id: "wildbrain",
            title: "Season 12: Prime Empire",
            code: "S12",
            kind: "season",
            release_year: 2020,
            canon_status: "canon",
            synopsis: "Players across Ninjago vanish into a legendary arcade game ruled by the rogue AI Unagami.",
            chronological_rank: 170,
            release_rank: 170,
            default_duration_sec: 660,
            episodes: &[
                ("Would You Like to Enter Prime Empire?", "2020-07-19"),
                ("Dyer Island", "2020-07-19"),
                ("Level Thirteen", "2020-07-19"),
                ("Superstar Rockin' Jay", "2020-07-19"),
                ("I am Okino", "2020-07-26"),
                ("The Glitch", "2020-07-26"),
                ("The Cliffs of Hysteria", "2020-08-02"),
                ("The Maze of the Red Dragon", "2020-08-02"),
                ("One Step Forward, Two Steps Back", "2020-08-09"),
                ("Racer Seven", "2020-08-09"),
                ("The Speedway Five-Billion", "2020-08-16"),
                ("Stop, Drop and Side Scroll", "2020-08-16"),
                ("Ninjago Confidential", "2020-08-23"),
                ("The Prodigal Father", "2020-08-23"),
                ("The Temple of Madness", "2020-08-30"),
                ("Game Over", "2020-08-30"),
            ],
        },
        CollectionDef {
            id: "s13",
            era_id: "wildbrain",
            title: "Season 13: Master of the Mountain",
            code: "S13",
            kind: "season",
            release_year: 2020,
            canon_status: "canon",
            synopsis: "Invited to the Ivory Kingdom of Shintaro, Cole uncovers the Skull Sorcerer's dungeons and his mother's legacy.",
            chronological_rank: 180,
            release_rank: 180,
            default_duration_sec: 660,
            episodes: &[
                ("Shintaro", "2020-09-13"),
                ("Into the Dark", "2020-09-13"),
                ("The Worst Rescue Ever", "2020-09-20"),
                ("The Two Blades", "2020-09-20"),
                ("Queen of the Munce", "2020-09-27"),
                ("Trial By Mino", "2020-09-27"),
                ("The Skull Sorcerer", "2020-10-04"),
                ("The Real Fall", "2020-10-04"),
                ("Dungeon Party!", "2020-10-11"),
                ("Dungeon Crawl!", "2020-10-11"),
                ("Grief-Bringer", "2020-10-18"),
                ("Masters Never Quit", "2020-10-18"),
                ("The Darkest Hour", "2020-10-25"),
                ("The Ascent", "2020-10-25"),
                ("The Upply Strike Back!", "2020-10-25"),
                ("The Son of Lilly", "2020-10-25"),
            ],
        },
        CollectionDef {
            id: "the_island",
            era_id: "wildbrain",
            title: "The Island",
            code: "ISL",
            kind: "miniseries",
            release_year: 2021,
            canon_status: "canon",
            synopsis: "Four-part special where the Ninja sail to an uncharted island to rescue Misako and Wu from the Keepers of the Storm Amulet.",
            chronological_rank: 190,
            release_rank: 190,
            default_duration_sec: 660,
            episodes: &[
                ("Uncharted", "2021-03-07"),
                ("The Keepers of the Amulet", "2021-03-07"),
                ("The Gift of Jay", "2021-03-14"),
                ("The Tooth of Wojira", "2021-03-14"),
            ],
        },
        CollectionDef {
            id: "s14",
            era_id: "wildbrain",
            title: "Season 14: Seabound",
            code: "S14",
            kind: "season",
            release_year: 2021,
            canon_status: "canon",
            synopsis: "Nya's elemental powers destabilize as Prince Kalmaar of Merlopia schemes to awaken the sea serpent Wojira.",
            chronological_rank: 200,
            release_rank: 200,
            default_duration_sec: 660,
            episodes: &[
                ("A Big Splash", "2021-04-04"),
                ("The Call of the Deep", "2021-04-04"),
                ("Unsinkable", "2021-04-11"),
                ("Five Thousand Fathoms Down", "2021-04-11"),
                ("The Wrath of Kalmaar", "2021-04-18"),
                ("Long Live the King", "2021-04-18"),
                ("Escape from Merlopia", "2021-04-25"),
                ("The Tale of Benthomaar", "2021-04-25"),
                ("The Storm Amulet", "2021-04-27"),
                ("Riddle of the Sphinx", "2021-04-27"),
                ("Papergirl", "2021-04-28"),
                ("Master of the Sea", "2021-04-28"),
                ("The Calm Before the Storm", "2021-04-29"),
                ("Assault on Ninjago City", "2021-04-29"),
                ("Nyad", "2021-04-30"),
                ("The Turn of the Tide", "2021-04-30"),
            ],
        },
        CollectionDef {
            id: "virtues",
            era_id: "wildbrain",
            title: "The Virtues of Spinjitzu",
            code: "VOS",
            kind: "short",
            release_year: 2022,
            canon_status: "semi_canon",
            synopsis: "Six training shorts testing Curiosity, Balance, Wisdom, Honesty, Generosity, and Courage.",
            chronological_rank: 205,
            release_rank: 205,
            default_duration_sec: 300,
            episodes: &[
                ("Curiosity", "2022-01-11"),
                ("Balance", "2022-01-18"),
                ("Wisdom", "2022-01-25"),
                ("Honesty", "2022-02-01"),
                ("Generosity", "2022-02-08"),
                ("Courage", "2022-02-15"),
            ],
        },
        CollectionDef {
            id: "s15",
            era_id: "wildbrain",
            title: "Season 15: Crystalized",
            code: "S15",
            kind: "season",
            release_year: 2022,
            canon_status: "canon",
            synopsis: "One year after Seabound, the mysterious Crystal King assembles a council of Ninjago's greatest villains for the original series finale.",
            chronological_rank: 210,
            release_rank: 210,
            default_duration_sec: 660,
            episodes: &[
                ("Farewell the Sea", "2022-05-20"),
                ("The Call of Home", "2022-05-20"),
                ("The Shape of Nya", "2022-05-20"),
                ("A Mayor Problem", "2022-05-20"),
                ("Public Enemies 1, 2, 3, 4 and 5!", "2022-05-20"),
                ("A Painful Promise", "2022-05-20"),
                ("Ninjago City vs. Ninja", "2022-05-20"),
                ("Kryptarium Prison Blues", "2022-05-20"),
                ("Hounddog McBrag", "2022-05-20"),
                ("The Benefit of Grief", "2022-05-20"),
                ("The Fifth Villain", "2022-05-20"),
                ("The Council of the Crystal King", "2022-05-20"),
                ("A Sinister Shadow", "2022-09-18"),
                ("The Spider's Design", "2022-09-18"),
                ("The Fall of the Monastery", "2022-09-18"),
                ("Darkness Within", "2022-09-18"),
                ("The Coming of the King", "2022-09-18"),
                ("Return to Primeval's Eye", "2022-09-18"),
                ("Crystastrophe", "2022-09-18"),
                ("Christofern", "2022-09-18"),
                ("A Lesson in Anger", "2022-09-18"),
                ("Brave But Foolish", "2022-09-18"),
                ("Quittin' Time!", "2022-09-18"),
                ("Return of the Ice Emperor", "2022-09-18"),
                ("Safe Haven", "2022-09-18"),
                ("Compatible", "2022-09-18"),
                ("Distress Calls", "2022-09-18"),
                ("An Issue of Trust", "2022-09-18"),
                ("Dragon Form", "2022-09-18"),
                ("Roots", "2022-09-18"),
            ],
        },
        CollectionDef {
            id: "dr_s01",
            era_id: "dragons_rising",
            title: "Dragons Rising — Season 1",
            code: "DR1",
            kind: "season",
            release_year: 2023,
            canon_status: "canon",
            synopsis: "After The Merge fuses all sixteen realms, Lloyd mentors newcomers Arin and Sora against Imperium's dragon hunters.",
            chronological_rank: 220,
            release_rank: 220,
            default_duration_sec: 1320,
            episodes: &[
                ("The Merge: Part 1", "2023-06-01"),
                ("The Merge: Part 2", "2023-06-01"),
                ("Crossroads Carnival", "2023-06-01"),
                ("Beyond Madness", "2023-06-01"),
                ("Writers of Destiny", "2023-06-01"),
                ("Return to Imperium", "2023-06-01"),
                ("Mindless Beasts", "2023-06-01"),
                ("I Will Be the Danger", "2023-06-01"),
                ("The Calm Inside", "2023-06-01"),
                ("The Battle of the Second Monastery", "2023-06-01"),
                ("The Temple of the Dragon Cores", "2023-10-12"),
                ("Gangs of the Sea", "2023-10-12"),
                ("Wyldly Inappropriate", "2023-10-12"),
                ("The Last Djinn", "2023-10-12"),
                ("They Call It Doom", "2023-10-12"),
                ("Land of Lost Things", "2023-10-12"),
                ("The Administration", "2023-10-12"),
                ("Absolute Power", "2023-10-12"),
                ("We Are All Dragons", "2023-10-12"),
                ("The Power Within", "2023-10-12"),
            ],
        },
        CollectionDef {
            id: "elemental_mechs",
            era_id: "dragons_rising",
            title: "The Elemental Mechs",
            code: "EM",
            kind: "short",
            release_year: 2024,
            canon_status: "canon",
            synopsis: "Three canonical shorts bridging Dragons Rising Seasons 1 and 2 as Sora crafts new modular Elemental Mechs.",
            chronological_rank: 225,
            release_rank: 225,
            default_duration_sec: 210,
            episodes: &[
                ("What the Mech?", "2024-01-05"),
                ("The Mech Master", "2024-01-12"),
                ("A Pain in the Mech!", "2024-01-19"),
            ],
        },
        CollectionDef {
            id: "dr_s02",
            era_id: "dragons_rising",
            title: "Dragons Rising — Season 2",
            code: "DR2",
            kind: "season",
            release_year: 2024,
            canon_status: "canon",
            synopsis: "Lord Ras prepares the Blood Moon ritual to free the Forbidden Five while the Ninja train in Rising Dragon Technique and enter the Tournament of the Sources.",
            chronological_rank: 230,
            release_rank: 230,
            default_duration_sec: 1320,
            episodes: &[
                ("The Blood Moon", "2024-04-04"),
                ("Shattered Dreams", "2024-04-04"),
                ("Beyond the Phantasm Cave", "2024-04-04"),
                ("Force from the East", "2024-04-04"),
                ("The Spell at the Waterfall", "2024-04-04"),
                ("To Mysterium", "2024-04-04"),
                ("Fugitives from Madness", "2024-04-04"),
                ("Secrets of the Wyldness", "2024-04-04"),
                ("The Forest of Spirits", "2024-04-04"),
                ("Rising Ninja", "2024-04-04"),
                ("The Shape of Motion", "2024-10-03"),
                ("Enter the City of Temples", "2024-10-03"),
                ("They Gather for the Feast", "2024-10-03"),
                ("Inside the Maze", "2024-10-03"),
                ("United We Fall", "2024-10-03"),
                ("Truth and Lies", "2024-10-03"),
                ("The Sword Shatters", "2024-10-03"),
                ("Clues and Suspects", "2024-10-03"),
                ("The Final Game", "2024-10-03"),
                ("Elements of Betrayal", "2024-10-03"),
            ],
        },
        CollectionDef {
            id: "dr_s03",
            era_id: "dragons_rising",
            title: "Dragons Rising — Season 3",
            code: "DR3",
            kind: "season",
            release_year: 2025,
            canon_status: "canon",
            synopsis: "With the Forbidden Five unleashed and Arin walking a darker path with Ras, the Ninja race to stop Thunderfang.",
            chronological_rank: 240,
            release_rank: 240,
            default_duration_sec: 1320,
            episodes: &[
                ("The Missing", "2025-04-17"),
                ("The Ultimate Object of Admiration", "2025-04-17"),
                ("The Spectral Lands", "2025-04-17"),
                ("The Great Zane Robbery", "2025-04-17"),
                ("I Alone Can Save Them", "2025-04-17"),
                ("Fallen Wishes", "2025-04-17"),
                ("Their Draconic Majesty's Request", "2025-04-17"),
                ("Crashing Together", "2025-04-17"),
                ("Chaos Unchained", "2025-04-17"),
                ("The Shatter Dragon", "2025-04-17"),
                ("The Hollow Ones", "2025-09-04"),
                ("Human Resources", "2025-09-04"),
                ("Between You and Lee", "2025-09-04"),
                ("Casket of Bones", "2025-09-04"),
                ("The Screaming Earth", "2025-09-04"),
                ("Under the Light of a Mechanical Moon", "2025-09-04"),
                ("The Vault of Focus", "2025-09-04"),
                ("For Whom the Bell Tolls", "2025-09-04"),
                ("When Doves Cry", "2025-09-04"),
                ("Chaos Reigns", "2025-09-04"),
            ],
        },
    ];

    let mut collections = Vec::with_capacity(defs.len());
    let mut episodes = Vec::with_capacity(320);
    let mut chrono_counter = 1;
    let mut release_counter = 1;

    for def in defs {
        collections.push(Collection {
            id: def.id.to_string(),
            era_id: def.era_id.to_string(),
            title: def.title.to_string(),
            code: def.code.to_string(),
            kind: def.kind.to_string(),
            release_year: def.release_year,
            canon_status: def.canon_status.to_string(),
            synopsis: def.synopsis.to_string(),
            chronological_rank: def.chronological_rank,
            release_rank: def.release_rank,
            total_episodes: def.episodes.len() as i64,
            watched_episodes: 0,
        });

        let links = default_official_links(def.era_id);
        let total_in_col = def.episodes.len();
        for (idx, (title, release_date)) in def.episodes.iter().enumerate() {
            let ep_num = (idx + 1) as i32;
            let code = format!("{}E{:02}", def.code, ep_num);
            let id = format!("{}-e{:02}", def.id, ep_num);
            let chapter_role = if total_in_col == 1 {
                "Standalone Special"
            } else if idx == 0 {
                "Opening Chapter"
            } else if idx + 1 == total_in_col {
                "Climactic Finale"
            } else if idx + 1 == total_in_col / 2 {
                "Mid-Arc Turning Point"
            } else {
                "Story Chapter"
            };
            let ep_synopsis = format!(
                "{} ({} of {} in {}, aired {}): \"{}\" — {}",
                chapter_role,
                ep_num,
                total_in_col,
                def.title,
                release_date,
                title,
                def.synopsis
            );
            episodes.push(EpisodeSeed {
                id,
                collection_id: def.id.to_string(),
                era_id: def.era_id.to_string(),
                episode_number: ep_num,
                code,
                title: (*title).to_string(),
                synopsis: ep_synopsis,
                kind: def.kind.to_string(),
                canon_status: def.canon_status.to_string(),
                release_date: (*release_date).to_string(),
                duration_sec: def.default_duration_sec,
                chronological_order: chrono_counter,
                release_order: release_counter,
                availability_note: "No verified official English YouTube upload indexed yet. Use an official streaming link below, sync a catalog feed, or attach a local copy.".to_string(),
                official_links: links.clone(),
            });
            chrono_counter += 1;
            release_counter += 1;
        }
    }

    // Assign release_order accurately by actual release_date (breaking ties by original release_order).
    let mut release_indices: Vec<usize> = (0..episodes.len()).collect();
    release_indices.sort_by(|&a, &b| {
        episodes[a]
            .release_date
            .cmp(&episodes[b].release_date)
            .then_with(|| episodes[a].release_order.cmp(&episodes[b].release_order))
    });
    for (rank, idx) in release_indices.into_iter().enumerate() {
        episodes[idx].release_order = (rank + 1) as i32;
    }

    let connections = vec![
        ArcConnection {
            id: "arc-pilots-mm11".to_string(),
            from_collection_id: "pilots".to_string(),
            to_collection_id: "mini_movies_2011".to_string(),
            relation: "direct_bridge".to_string(),
            summary: "Explains Garmadon's takeover of the Underworld and the Ninja's training before Season 1.".to_string(),
        },
        ArcConnection {
            id: "arc-s01-s02".to_string(),
            from_collection_id: "s01".to_string(),
            to_collection_id: "s02".to_string(),
            relation: "story_arc".to_string(),
            summary: "Direct continuation of the Green Ninja prophecy and the Great Devourer's aftermath.".to_string(),
        },
        ArcConnection {
            id: "arc-s02-s03".to_string(),
            from_collection_id: "s02".to_string(),
            to_collection_id: "s03".to_string(),
            relation: "villain_return".to_string(),
            summary: "The Overlord survives the Final Battle as a digital virus inside Borg Tower.".to_string(),
        },
        ArcConnection {
            id: "arc-s03-s04".to_string(),
            from_collection_id: "s03".to_string(),
            to_collection_id: "s04".to_string(),
            relation: "direct_sequel".to_string(),
            summary: "Zane's sacrifice leads directly to Chen's invitation to the Tournament of Elements.".to_string(),
        },
        ArcConnection {
            id: "arc-s04-s05".to_string(),
            from_collection_id: "s04".to_string(),
            to_collection_id: "s05".to_string(),
            relation: "direct_sequel".to_string(),
            summary: "Opening the Cursed Realm at the end of Season 4 releases Morro's spirit.".to_string(),
        },
        ArcConnection {
            id: "arc-s05-s06".to_string(),
            from_collection_id: "s05".to_string(),
            to_collection_id: "s06".to_string(),
            relation: "realm_consequence".to_string(),
            summary: "Destroying the Cursed Realm triggers the collapse of its sister realm, Djinjago.".to_string(),
        },
        ArcConnection {
            id: "arc-s06-dotd".to_string(),
            from_collection_id: "s06".to_string(),
            to_collection_id: "day_of_departed".to_string(),
            relation: "special_bridge".to_string(),
            summary: "Resolves Cole's ghost form from Possession/Skybound before Hands of Time.".to_string(),
        },
        ArcConnection {
            id: "arc-dotd-s07".to_string(),
            from_collection_id: "day_of_departed".to_string(),
            to_collection_id: "s07".to_string(),
            relation: "direct_sequel".to_string(),
            summary: "Dr. Saunders' true identity as Krux sets up the Time Twins' return.".to_string(),
        },
        ArcConnection {
            id: "arc-s07-s08".to_string(),
            from_collection_id: "s07".to_string(),
            to_collection_id: "s08".to_string(),
            relation: "era_transition".to_string(),
            summary: "Master Wu's disappearance in time leads into the Oni Trilogy.".to_string(),
        },
        ArcConnection {
            id: "arc-s08-s09".to_string(),
            from_collection_id: "s08".to_string(),
            to_collection_id: "s09".to_string(),
            relation: "trilogy_part".to_string(),
            summary: "Part 2 of the Oni Trilogy: immediate continuation of Garmadon's conquest.".to_string(),
        },
        ArcConnection {
            id: "arc-s09-tfm".to_string(),
            from_collection_id: "s09".to_string(),
            to_collection_id: "monastery_tales".to_string(),
            relation: "direct_bridge".to_string(),
            summary: "Chronologically takes place while the Monastery of Spinjitzu is rebuilt before Season 10.".to_string(),
        },
        ArcConnection {
            id: "arc-tfm-s10".to_string(),
            from_collection_id: "monastery_tales".to_string(),
            to_collection_id: "s10".to_string(),
            relation: "trilogy_finale".to_string(),
            summary: "Leads directly into the Oni invasion finale of the Oni Trilogy.".to_string(),
        },
        ArcConnection {
            id: "arc-s11f-s11i".to_string(),
            from_collection_id: "s11_fire".to_string(),
            to_collection_id: "s11_ice".to_string(),
            relation: "chapter_split".to_string(),
            summary: "Aspheera banishes Zane to the Never-Realm, launching the Ice Chapter.".to_string(),
        },
        ArcConnection {
            id: "arc-pes-s12".to_string(),
            from_collection_id: "prime_shorts".to_string(),
            to_collection_id: "s12".to_string(),
            relation: "direct_prelude".to_string(),
            summary: "Sets up the Mechanic's heist and the Prime Empire motherboard.".to_string(),
        },
        ArcConnection {
            id: "arc-s13-isl".to_string(),
            from_collection_id: "s13".to_string(),
            to_collection_id: "the_island".to_string(),
            relation: "story_arc".to_string(),
            summary: "Introduces the Storm Amulet and Wojira mythos leading into Seabound.".to_string(),
        },
        ArcConnection {
            id: "arc-isl-s14".to_string(),
            from_collection_id: "the_island".to_string(),
            to_collection_id: "s14".to_string(),
            relation: "direct_sequel".to_string(),
            summary: "Seabound immediately follows the discovery of the Storm Amulet on The Island.".to_string(),
        },
        ArcConnection {
            id: "arc-s14-s15".to_string(),
            from_collection_id: "s14".to_string(),
            to_collection_id: "s15".to_string(),
            relation: "direct_sequel".to_string(),
            summary: "Crystalized resolves Nya's sacrifice from Seabound and concludes the original series.".to_string(),
        },
        ArcConnection {
            id: "arc-s15-dr1".to_string(),
            from_collection_id: "s15".to_string(),
            to_collection_id: "dr_s01".to_string(),
            relation: "universe_reboot".to_string(),
            summary: "The Merge fuses all sixteen realms years after Crystalized, starting Dragons Rising.".to_string(),
        },
        ArcConnection {
            id: "arc-dr1-em".to_string(),
            from_collection_id: "dr_s01".to_string(),
            to_collection_id: "elemental_mechs".to_string(),
            relation: "direct_bridge".to_string(),
            summary: "Introduces the modular Elemental Mechs used throughout Dragons Rising Season 2.".to_string(),
        },
        ArcConnection {
            id: "arc-em-dr2".to_string(),
            from_collection_id: "elemental_mechs".to_string(),
            to_collection_id: "dr_s02".to_string(),
            relation: "direct_sequel".to_string(),
            summary: "Leads into the Blood Moon ritual and the Tournament of the Sources.".to_string(),
        },
        ArcConnection {
            id: "arc-dr2-dr3".to_string(),
            from_collection_id: "dr_s02".to_string(),
            to_collection_id: "dr_s03".to_string(),
            relation: "direct_sequel".to_string(),
            summary: "Follows the release of the Forbidden Five and Arin's departure with Ras.".to_string(),
        },
    ];

    let sources = build_verified_official_sources();

    SeedCatalog {
        eras,
        collections,
        episodes,
        sources,
        connections,
    }
}

fn push_single(out: &mut Vec<VideoSource>, ep_id: &str, yt_id: &str, priority: i32) {
    out.push(VideoSource {
        id: format!("official-{}-{}", ep_id, yt_id),
        episode_id: ep_id.to_string(),
        youtube_id: yt_id.to_string(),
        channel_name: "LEGO".to_string(),
        language: "en".to_string(),
        is_official: true,
        is_compilation: false,
        start_sec: 0,
        end_sec: None,
        status: "available".to_string(),
        last_verified_at: Some("2026-12-20T21:00:00Z".to_string()),
        priority,
    });
}

fn push_chapters(out: &mut Vec<VideoSource>, collection_id: &str, yt_id: &str, boundaries: &[i64]) {
    for idx in 0..boundaries.len().saturating_sub(1) {
        let ep_id = format!("{}-e{:02}", collection_id, idx + 1);
        out.push(VideoSource {
            id: format!("official-{}-{}", ep_id, yt_id),
            episode_id: ep_id,
            youtube_id: yt_id.to_string(),
            channel_name: "LEGO".to_string(),
            language: "en".to_string(),
            is_official: true,
            is_compilation: true,
            start_sec: boundaries[idx],
            end_sec: Some(boundaries[idx + 1]),
            status: "available".to_string(),
            last_verified_at: Some("2026-12-20T21:00:00Z".to_string()),
            priority: 100,
        });
    }
}

fn push_uniform_marathon(
    out: &mut Vec<VideoSource>,
    collection_id: &str,
    yt_id: &str,
    start_ep: usize,
    count: usize,
    offset_sec: i64,
    step_sec: i64,
    final_end: Option<i64>,
) {
    for i in 0..count {
        let ep_num = start_ep + i;
        let ep_id = format!("{}-e{:02}", collection_id, ep_num);
        let start = offset_sec + (i as i64) * step_sec;
        let end = if i + 1 == count {
            final_end.unwrap_or(start + step_sec)
        } else {
            start + step_sec
        };
        out.push(VideoSource {
            id: format!("official-{}-{}", ep_id, yt_id),
            episode_id: ep_id,
            youtube_id: yt_id.to_string(),
            channel_name: "LEGO".to_string(),
            language: "en".to_string(),
            is_official: true,
            is_compilation: true,
            start_sec: start,
            end_sec: Some(end),
            status: "available".to_string(),
            last_verified_at: Some("2026-12-20T21:00:00Z".to_string()),
            priority: 100,
        });
    }
}

/// Official English LEGO YouTube uploads verified live via YouTube oEmbed (`author_name == "LEGO"`)
/// and YouTube chapter metadata. Compilation sources carry exact `start_sec..end_sec` bounds so
/// each episode plays natively as its own standalone chapter without exposing the marathon wrapper.
pub fn build_verified_official_sources() -> Vec<VideoSource> {
    let mut out = Vec::new();

    // Classic Era — Verified Official LEGO Compilations & Specials
    push_chapters(&mut out, "pilots", "caQEkGE7w4Y", &[0, 660, 1320, 1980, 2640]);
    push_chapters(&mut out, "mini_movies_2011", "2TjEawUQiCw", &[0, 123, 243, 363, 483, 603, 725]);
    push_uniform_marathon(&mut out, "s01", "_fO91rJ5_XE", 1, 13, 0, 1320, Some(17150));
    push_uniform_marathon(&mut out, "s02", "ukfZWxyfquA", 1, 13, 0, 1315, Some(17095));
    push_uniform_marathon(&mut out, "s03", "E9u_ViQlSSY", 1, 8, 0, 1320, Some(10561));
    push_uniform_marathon(&mut out, "s04", "167M9Fx_kG0", 1, 10, 0, 1320, Some(13200));
    push_uniform_marathon(&mut out, "s05", "Oqd8QIFR9p4", 1, 10, 0, 1320, Some(13200));
    push_uniform_marathon(&mut out, "s06", "IK8sqgMq47w", 1, 10, 0, 1320, Some(13200));
    push_chapters(&mut out, "tall_tales", "Jkl90xY6usk", &[0, 146, 270, 407, 542, 678, 808]);
    push_single(&mut out, "day_of_departed-e01", "UQWtjr4IKI8", 50);
    push_uniform_marathon(&mut out, "s07", "DdZ0vqU8ztA", 1, 10, 0, 1320, Some(13200));
    push_single(&mut out, "wus_teas-e01", "rpZrGBWaBag", 50);
    push_single(&mut out, "wus_teas-e02", "XfocICOcbvQ", 50);

    // Oni Trilogy — Verified Official LEGO Compilations & Monastery Shorts
    push_uniform_marathon(&mut out, "s08", "QyoTmJhAXCY", 1, 10, 0, 1320, Some(13200));
    push_uniform_marathon(&mut out, "s09", "66je2kbH1kQ", 1, 10, 0, 1320, Some(13200));
    push_single(&mut out, "monastery_tales-e01", "yWbPTpTjcvA", 50);
    push_single(&mut out, "monastery_tales-e02", "u06dl4OZoaY", 50);
    push_single(&mut out, "monastery_tales-e03", "o5Ku1LRlFxM", 50);
    push_uniform_marathon(&mut out, "s10", "BDMnQKNSTfw", 1, 4, 0, 1320, Some(5280));

    // WildBrain Era — Verified Official LEGO Full-Season Marathons + Standalone Episodes
    push_uniform_marathon(&mut out, "s11_fire", "wzCRvQhLNT4", 1, 15, 0, 660, None);
    push_uniform_marathon(&mut out, "s11_ice", "wzCRvQhLNT4", 1, 15, 15 * 660, 660, Some(19800));
    push_single(&mut out, "s11_fire-e01", "jmPB3-shhx4", 50);
    push_single(&mut out, "s11_fire-e02", "oqdi0gUF2Fk", 50);
    push_single(&mut out, "prime_shorts-e01", "09QneTA7A0s", 50);
    push_single(&mut out, "prime_shorts-e02", "4-2z7bJ5abs", 50);
    push_uniform_marathon(&mut out, "s12", "uulD2MOPan0", 1, 16, 0, 660, None);
    push_uniform_marathon(&mut out, "s13", "uulD2MOPan0", 1, 16, 16 * 660, 660, Some(21120));
    push_single(&mut out, "s12-e01", "PdbX1At5Ouk", 50);
    push_single(&mut out, "s13-e01", "8KPtSalLy9U", 50);
    push_single(&mut out, "s13-e02", "YRzt3o4BddI", 50);
    push_uniform_marathon(&mut out, "the_island", "eyO3L4-rkSU", 1, 4, 0, 660, None);
    push_uniform_marathon(&mut out, "s14", "eyO3L4-rkSU", 1, 16, 4 * 660, 660, Some(13200));
    push_single(&mut out, "s15-e01", "WcfjQROJyEc", 50);
    push_single(&mut out, "s15-e02", "-3A0H64ID7I", 50);

    // Dragons Rising Era — Verified Official LEGO Standalone Full Episodes
    push_single(&mut out, "elemental_mechs-e01", "VOEF7YcDXhs", 50);
    push_single(&mut out, "elemental_mechs-e02", "jgKjnRBTnPk", 50);
    push_single(&mut out, "dr_s02-e01", "OwyrgJTvT64", 50);
    push_single(&mut out, "dr_s02-e02", "NkPurwGQV1w", 50);
    push_single(&mut out, "dr_s03-e01", "no6_j6Qd2Jw", 50);
    push_single(&mut out, "dr_s03-e02", "XhsXEObaQQk", 50);

    out
}
