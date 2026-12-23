import type { CodexEntry, CodexSection } from "./types";

function foe(id: string, name: string, detail: string, text: string, rest: Partial<CodexEntry> = {}): CodexEntry {
  return { id: `foe-${id}`, name, detail, text, accent: "#991b1b", ...rest };
}

export const VILLAINS: CodexSection = {
  id: "villains",
  label: "Villains & teams",
  icon: "skull",
  groups: [
    {
      title: "Teams",
      entries: [
        {
          id: "team-ninja",
          name: "The Ninja",
          detail: "Led by Lloyd, trained by Wu",
          text: "Kai, Jay, Zane, Cole, Nya and Lloyd. In Dragons Rising they are joined by new students such as Arin and Sora.",
          accent: "#16a34a",
          characterId: "lloyd",
          episode: "pilots-e01",
        },
        {
          id: "team-alliance",
          name: "The Elemental Alliance",
          detail: "Led by Wu and Garmadon",
          text: "Elemental masters who teamed up long ago to fight the Serpentine War.",
          accent: "#d97706",
          characterId: "wu",
        },
        {
          id: "team-dragon-masters",
          name: "The Dragon Masters",
          detail: "Egalt and Rontu",
          text: "Ancient dragon teachers who beat the Forbidden Five and later train the ninja.",
          accent: "#dc2626",
          episode: "dr_s02-e05",
        },
      ],
    },
    {
      title: "Villains and their armies",
      note: "In the order the story meets them. Later entries give away surprises from later seasons.",
      entries: [
        foe("samukai", "Samukai and the Skulkin", "Skeleton army", "The four-armed king of the Underworld. Holding all four Golden Weapons at once destroys him.", { episode: "pilots-e01" }),
        foe("pythor", "Pythor and the Serpentine", "Snake tribes", "Lloyd wakes the last Anacondrai, who unites the snake tribes to unleash the Great Devourer.", { characterId: "pythor", episode: "s01-e04" }),
        foe("devourer", "The Great Devourer", "Giant snake", "A snake poisoned by the Overlord's evil. Its bite changed Garmadon as a child. The ninja and Garmadon bring it down in Season 1.", { episode: "s01-e12" }),
        foe("stone-army", "The Stone Army", "Stone warriors", "Nearly unbreakable soldiers the Overlord made from Dark Matter.", { episode: "s02-e07" }),
        foe("overlord", "The Overlord", "Source of darkness", "The oldest evil in Ninjago. Lloyd beats him as the Golden Ninja, he returns again and again, and he is finally destroyed in Season 15.", { characterId: "overlord", also: "dark lord golden master crystal king", episode: "s02-e07" }),
        foe("nindroids", "The Nindroids", "Robot army", "Android soldiers copied from the design of Zane, led by General Cryptor.", { also: "cryptor", episode: "s03-e01" }),
        foe("chen", "Master Chen", "Snake-worshipping cult", "Runs a noodle business and a secret cult. He holds a tournament to steal elemental powers, and ends up banished.", { characterId: "chen", also: "anacondrai cultists clouse", episode: "s04-e01" }),
        foe("morro", "Morro and the Ghost Warriors", "Wu's former student", "A wind master who thought he should be the Green Ninja. As a ghost he takes over Lloyd's body.", { characterId: "morro", episode: "s05-e01" }),
        foe("preeminent", "The Preeminent", "Queen of the Cursed Realm", "A monster that is the Cursed Realm itself. Water beats ghosts, and Nya's wave destroys it.", { episode: "s05-e10" }),
        foe("nadakhan", "Nadakhan and the Sky Pirates", "Djinn captain", "He grants wishes that trap people. Jay's last wish undoes the whole adventure.", { characterId: "nadakhan", also: "djinn flintlocke", episode: "s06-e01" }),
        foe("time-twins", "The Time Twins", "Acronix and Krux", "Masters of Time who betrayed the Elemental Alliance and came back with the Vermillion snake warriors.", { also: "acronix krux vermillion", episode: "s07-e01" }),
        foe("harumi", "Harumi and the Sons of Garmadon", "Biker gang", "The Jade Princess secretly leads the gang as the Quiet One, and brings Garmadon back.", { characterId: "harumi", also: "quiet one oni biker", episode: "s08-e01" }),
        foe("iron-baron", "Iron Baron and the Dragon Hunters", "First Realm hunters", "He hunts Firstbourne and rules the hunters with lies, until they are rid of him.", { also: "heavy metal", episode: "s09-e01" }),
        foe("oni", "The Omega and the Oni", "Demons of Destruction", "They want to turn all life to stone. The Tornado of Creation stops them.", { episode: "s10-e01" }),
        foe("aspheera", "Aspheera and the Pyro Vipers", "Serpent sorceress", "Wu's old friend, locked in a pyramid for thousands of years. She steals Kai's fire when the ninja free her.", { characterId: "aspheera", episode: "s11_fire-e05" }),
        foe("ice-emperor", "The Ice Emperor", "Ruler of the Never-Realm", "He turns out to be Zane, who lost his memory and was taken over by a forbidden scroll. His friends free him.", { characterId: "zane", episode: "s11_ice-e14" }),
        foe("unagami", "Unagami", "Video game villain", "The angry mind of the game Prime Empire, who traps players inside. He calms down when his hurt is soothed.", { episode: "s12-e01" }),
        foe("vangelis", "The Skull Sorcerer", "King Vangelis", "Shintaro's king uses dark magic on his own people. In the end he is arrested, and his daughter Vania becomes queen.", { also: "shintaro skull", episode: "s13-e07" }),
        foe("kalmaar", "King Kalmaar", "Merlopia", "He hates people who live on land and wakes the sea serpent Wojira to drown them.", { characterId: "kalmaar", also: "wojira", episode: "s14-e05" }),
        foe("beatrix", "Empress Beatrix", "Imperium", "A ruler who took the throne by betraying her own family and uses captured dragons for power.", { also: "imperium", episode: "dr_s01-e02" }),
        foe("ras", "Lord Ras", "Wyldness tiger", "Leads the Claws of Imperium, then serves a hidden master and the Forbidden Five.", { characterId: "ras", also: "claws" }),
        foe("forbidden-five", "The Forbidden Five", "Wolf Clan founders", "Five corrupted elemental masters who were banished to the Nether-Space. Ras and Nokt set out to free them.", { also: "nokt rox wolf clan", episode: "dr_s02-e01" }),
      ],
    },
  ],
};
