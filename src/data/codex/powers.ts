import type { CodexEntry, CodexSection } from "./types";

function power(
  id: string,
  name: string,
  master: string,
  text: string,
  accent: string,
  rest: Partial<CodexEntry> = {},
): CodexEntry {
  return { id: `power-${id}`, name, detail: `Used by ${master}`, text, accent, ...rest };
}

export const POWERS: CodexSection = {
  id: "powers",
  label: "Powers",
  icon: "flame",
  groups: [
    {
      title: "Creation, Destruction and Gold",
      entries: [
        power("creation", "Creation", "Master Wu", "The power to make and build. The Tornado of Creation is its most famous trick.", "#d97706", { characterId: "wu", episode: "pilots-e01" }),
        power("destruction", "Destruction", "Lord Garmadon and the Oni", "The power to break and unmake, the opposite of Creation.", "#7c3aed", { characterId: "garmadon", episode: "mini_movies_2011-e04" }),
        power("gold", "Golden Power", "the First Spinjitzu Master and Lloyd", "All the elements in one. It turns Lloyd into the Golden Ninja.", "#ca8a04", { characterId: "lloyd", episode: "s02-e13" }),
      ],
    },
    {
      title: "The ninja's elements",
      entries: [
        power("fire", "Fire", "Kai", "Throws flames and shrugs off heat. Kai's father Ray had it before him.", "#dc2626", { characterId: "kai", episode: "pilots-e02" }),
        power("lightning", "Lightning", "Jay", "Fast, bright electric blasts. Jay's birth mother Libber had it before him.", "#2563eb", { characterId: "jay", episode: "pilots-e02" }),
        power("ice", "Ice", "Zane", "Freezes things solid. Zane is a Nindroid built by Dr. Julien.", "#64748b", { characterId: "zane", episode: "pilots-e02" }),
        power("earth", "Earth", "Cole", "Rock-hard strength and control of the ground. Cole's mother Lilly had it before him.", "#57534e", { characterId: "cole", episode: "pilots-e02" }),
        power("water", "Water", "Nya", "Controls water, from shields to tidal waves. Nya's mother Maya had it before her.", "#0d9488", { characterId: "nya" }),
        power("energy", "Energy (Life)", "Lloyd", "The Green Ninja's power: green blasts, life energy shields and more.", "#16a34a", { characterId: "lloyd", also: "green ninja" }),
      ],
    },
    {
      title: "Masters from the Tournament of Elements",
      note: "In Season 4, Master Chen invites elemental masters from all over to his island.",
      entries: [
        power("amber", "Amber", "Skylor", "Borrows another master's power for a while.", "#d97706", { episode: "s04-e01" }),
        power("metal", "Metal", "Karlof", "Turns his body into solid metal.", "#64748b", { episode: "s04-e01" }),
        power("light", "Light", "Mr. Pale", "Shoots beams of light and can turn invisible.", "#ca8a04", { episode: "s04-e01", also: "paleman" }),
        power("speed", "Speed", "Griffin Turner", "Runs faster than anything.", "#dc2626", { episode: "s04-e01" }),
        power("smoke", "Smoke", "Ash, and later Cinder", "Turns into smoke to slip away and reappear.", "#57534e", { episode: "s04-e01" }),
        power("mind", "Mind", "Neuro", "Reads minds and guesses the next move.", "#7c3aed"),
        power("gravity", "Gravity", "Gravis", "Changes which way things fall, so he can float.", "#4f46e5", { episode: "s04-e01" }),
        power("nature", "Nature", "Bolobo", "Grows plants to trap or protect.", "#15803d", { episode: "s04-e01" }),
        power("sound", "Sound", "Jacob Pevsner", "Makes blasts of sound.", "#0284c7", { episode: "s04-e01" }),
        power("poison", "Poison", "Tox", "Makes toxic clouds.", "#65a30d", { episode: "s04-e01" }),
        power("shadow", "Shadow", "Shade", "Hides in shadows and travels through them.", "#334155", { episode: "s04-e01" }),
        power("form", "Form", "Chamille", "Changes shape to look like someone else.", "#db2777"),
      ],
    },
    {
      title: "More elements",
      entries: [
        power("wind", "Wind", "Morro, and later Euphrasia", "Flies on the wind and whips up storms and tornadoes.", "#0ea5e9", { characterId: "morro", episode: "s05-e01" }),
        power("time", "Time", "Acronix and Krux", "Speeds, slows, stops or reverses time. The twins lose it to the Time Blades.", "#a16207", { episode: "s07-e01", also: "time twins" }),
        power("tech", "Technology", "Sora", "Rebuilds broken machines into new inventions.", "#ec4899", { characterId: "sora", episode: "dr_s01-e01", also: "tech" }),
        power("heat", "Heat", "Wyldfyre", "Blasts intense heat.", "#e11d48", { characterId: "wyldfyre" }),
        power("fusion", "Fusion", "Geo", "A new element that appeared after the Merge.", "#0891b2"),
        power("quake", "Quake", "Frak", "Makes the ground shake.", "#92400e"),
      ],
    },
  ],
};
