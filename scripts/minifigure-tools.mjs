const HEROES = {
  kai: /^kai\b/i,
  jay: /^jay\b/i,
  zane: /^(zane|titanium zane|ice emperor)\b/i,
  cole: /^cole\b/i,
  lloyd: /^lloyd\b/i,
  nya: /^nya\b/i,
  wu: /^((master|sensei|baby|young|teen) )?wu\b/i,
  garmadon: /^((lord|sensei|young) )?garmadon\b/i,
  riyu: /^riyu\b/i,
  arin: /^arin\b/i,
  sora: /^sora\b/i,
  wyldfyre: /^wyldfyre\b/i,
  pixal: /^(pixal|p\.i\.x\.a\.l)/i,
  misako: /^misako\b/i,
  pythor: /^(general )?pythor\b/i,
  overlord: /^((the|golden) )?overlord\b|^crystal king\b/i,
  chen: /^(master )?chen\b/i,
  morro: /^morro\b/i,
  nadakhan: /^nadakhan\b/i,
  harumi: /^((princess|kabuki) )?harumi\b/i,
  aspheera: /^(general )?aspheera\b/i,
  kalmaar: /^(prince |king )?kalmaar\b/i,
  ras: /^(lord )?ras\b/i,
};

const DISGUISE = /^(samurai x( \/ | \()|golden dragon |flashback |dragon master \/ )/i;

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell || row.length > 0) rows.push([...row, cell]);
  const [header, ...body] = rows;
  return body.map((values) => Object.fromEntries(header.map((name, i) => [name, values[i]])));
}

export function heroOf(name) {
  const person = name.replace(DISGUISE, "");
  return Object.keys(HEROES).find((id) => HEROES[id].test(person));
}

function ninjagoThemes(themes) {
  const ids = new Set(themes.filter((t) => /ninjago/i.test(t.name)).map((t) => t.id));
  for (let size = 0; size !== ids.size; ) {
    size = ids.size;
    for (const theme of themes) if (ids.has(theme.parent_id)) ids.add(theme.id);
  }
  return ids;
}

export function buildCollection({ themes, sets, inventories, inventory_minifigs: contents, minifigs }, now) {
  const themeIds = ninjagoThemes(themes);
  const ninjagoSets = new Map(sets.filter((s) => themeIds.has(s.theme_id)).map((s) => [s.set_num, s]));
  const setOf = new Map(
    inventories.filter((i) => ninjagoSets.has(i.set_num)).map((i) => [i.id, i.set_num]),
  );
  const found = new Map();
  for (const { inventory_id: inventory, fig_num: figure } of contents) {
    if (setOf.has(inventory)) found.set(figure, (found.get(figure) ?? new Set()).add(setOf.get(inventory)));
  }
  const yearOf = (num) => Number(ninjagoSets.get(num).year);
  const names = new Map(minifigs.map((m) => [m.fig_num, m]));
  const figures = [...found].map(([id, nums]) => {
    const { name, img_url: image } = names.get(id);
    const inSets = [...nums].sort((a, b) => yearOf(a) - yearOf(b) || a.localeCompare(b));
    return { id, name, hero: heroOf(name), image: image || undefined, year: yearOf(inSets[0]), sets: inSets };
  });
  figures.sort((a, b) => a.year - b.year || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const used = [...new Set(figures.flatMap((f) => f.sets))].sort();
  return {
    source: "Rebrickable",
    updated_at: now.toISOString().slice(0, 10),
    sets: Object.fromEntries(used.map((num) => [num, ninjagoSets.get(num).name])),
    figures,
  };
}
