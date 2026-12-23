import type { CodexEntry, CodexSection } from "./types";

function place(id: string, name: string, detail: string, text: string, rest: Partial<CodexEntry> = {}): CodexEntry {
  return { id: `place-${id}`, name, detail, text, accent: "#0284c7", ...rest };
}

function moment(id: string, name: string, detail: string, text: string, episode?: string): CodexEntry {
  return { id: `event-${id}`, name, detail, text, episode, accent: "#d97706" };
}

export const PLACES: CodexSection = {
  id: "places",
  label: "Places & events",
  icon: "tree",
  groups: [
    {
      title: "Places to know",
      note: "The whole realms have their own map on the Realms page.",
      entries: [
        place("monastery", "Monastery of Spinjitzu", "The ninja's home", "A temple on the highest mountain in the south. It has been destroyed and rebuilt more than once.", { art: "/assets/hero/monastery-hero.jpg", episode: "pilots-e01" }),
        place("city", "Ninjago City", "Capital city", "The big modern city where many battles happen."),
        place("golden-peaks", "Golden Peaks", "Mountains of gold", "The gold for the Golden Weapons came from here, and Garmadon forges the Mega Weapon here.", { episode: "s02-e01" }),
        place("caves", "Caves of Despair", "Deep tunnels", "Where the Scythe of Quakes and Rocky were hidden.", { episode: "pilots-e02" }),
        place("ouroboros", "Lost City of Ouroboros", "Serpentine city", "A snake city buried under the Sea of Sand, with the Great Devourer beneath it.", { episode: "s01-e06" }),
        place("temple-of-light", "Temple of Light", "Dark Island", "A hidden temple on a mountain, where the ninja regain their powers.", { episode: "s02-e10" }),
        place("borg-tower", "Borg Tower", "Cyrus Borg's headquarters", "The tallest tower in the city, home of Borg Industries.", { episode: "s03-e01" }),
        place("chen-island", "Chen's Island", "Tournament ground", "The hidden island where the Tournament of Elements is held.", { characterId: "chen", episode: "s04-e01" }),
        place("stiix", "Stiix", "City on stilts", "A rough port town built over the sea.", { episode: "s05-e03" }),
        place("airjitzu-temple", "Temple of Airjitzu", "Master Yang's temple", "Once Yang's haunted temple. It now floats in the sky.", { episode: "s05-e04" }),
        place("kryptarium", "Kryptarium Prison", "Jail in the desert", "Where many of the villains end up."),
        place("shintaro", "Shintaro", "Mountain kingdom", "A kingdom in a great mountain, with deep dungeons below.", { episode: "s13-e01" }),
        place("merlopia", "Merlopia", "Underwater kingdom", "Home of the Merlopians at the bottom of the Endless Sea.", { episode: "s14-e07" }),
        place("imperium", "Imperium", "Desert land", "A land that joins Ninjago in the Merge, ruled at first by Empress Beatrix.", { episode: "dr_s01-e06" }),
        place("crossroads", "Crossroads", "Town after the Merge", "A neighborhood near Ninjago City for people with nowhere else to go.", { art: "/assets/codex/the-merge.jpg", episode: "dr_s01-e03" }),
      ],
    },
    {
      title: "Big events in order",
      note: "A short history. The later steps give away endings.",
      layout: "steps",
      entries: [
        moment("creation", "Ninjago is created", "Long ago", "The First Spinjitzu Master raises Ninjago using the four Golden Weapons."),
        moment("serpentine-war", "The Serpentine War", "Before the show", "Wu, Garmadon and the Elemental Alliance defeat the snake tribes."),
        moment("first-quest", "The first four ninja", "Pilot episodes", "Master Wu gathers Kai, Jay, Zane and Cole to find the Golden Weapons.", "pilots-e01"),
        moment("devourer", "The Great Devourer falls", "Season 1", "The giant snake wakes and is destroyed.", "s01-e13"),
        moment("golden-ninja", "The first Final Battle", "Season 2", "Lloyd becomes the Golden Ninja and defeats the Overlord.", "s02-e13"),
        moment("zane-sacrifice", "Zane's sacrifice", "Season 3", "Zane gives everything to stop the Golden Master.", "s03-e08"),
        moment("tournament", "The end of the tournament", "Season 4", "Chen and his cultists are banished.", "s04-e10"),
        moment("cursed", "The Cursed Realm ends", "Season 5", "Nya unlocks her True Potential and destroys the Preeminent.", "s05-e10"),
        moment("last-wish", "Jay's last wish", "Season 6", "Nadakhan's whole adventure is undone.", "s06-e10"),
        moment("lost-in-time", "Wu is lost in time", "Season 7", "The Time Twins are beaten, but Wu is swept away.", "s07-e10"),
        moment("garmadon-back", "Garmadon returns", "Season 8", "Harumi uses the Oni Masks to bring him back.", "s08-e08"),
        moment("oni", "The Oni are stopped", "Season 10", "The team uses the Tornado of Creation.", "s10-e04"),
        moment("zane-free", "Zane is freed", "Season 11", "The Ice Emperor remembers who he is.", "s11_ice-e14"),
        moment("burst", "Cole frees Shintaro", "Season 13", "His Spinjitzu Burst destroys the Skull Sorcerer's magic.", "s13-e16"),
        moment("sea", "Nya becomes the sea", "Season 14", "To stop Wojira, Nya becomes one with the ocean.", "s14-e16"),
        moment("nya-back", "Nya comes back", "Season 15", "She takes human form again.", "s15-e03"),
        moment("overlord-end", "The Overlord's end", "Season 15", "The Golden Ultra Dragon destroys him for good.", "s15-e30"),
        moment("merge", "The Merge", "Dragons Rising", "The realms crash together into one world.", "dr_s01-e01"),
      ],
    },
  ],
};
