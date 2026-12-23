const EDITS_KIND = "spinjitzu-atlas-link-edits";

function nextRevision(previous, now) {
  const stamp = Number(now.toISOString().slice(0, 10).replaceAll("-", "")) * 100 + 1;
  return Math.max(previous + 1, stamp);
}

function withoutEmpty(entry) {
  return Object.fromEntries(Object.entries(entry).filter(([, v]) => v !== null && v !== undefined));
}

export function mergeLinkEdits(catalog, edits, now) {
  if (edits.kind !== EDITS_KIND) {
    throw new Error("This file is not a Spinjitzu Atlas link export.");
  }
  const merged = structuredClone(catalog);
  const episodes = new Map(
    merged.collections.flatMap((col) =>
      col.episodes.map((ep, i) => [`${col.id}-e${String(i + 1).padStart(2, "0")}`, ep]),
    ),
  );
  const applied = Object.keys(edits.episodes);
  for (const id of applied) {
    const episode = episodes.get(id);
    if (!episode) throw new Error(`Unknown episode "${id}".`);
    const { youtube, streams } = edits.episodes[id];
    if (youtube) {
      const video = withoutEmpty(youtube);
      if (video.end === undefined) delete video.start;
      episode.youtube = [video];
    }
    if (streams) episode.streams = streams.map(withoutEmpty);
  }
  merged.revision = nextRevision(catalog.revision, now);
  merged.updated_at = now.toISOString();
  return { catalog: merged, applied };
}

export function formatCatalog(catalog) {
  const pretty = JSON.stringify(catalog, null, 2);
  const inlined = pretty.replace(/\{\s*("(?:id|on)":[^{}[\]]*?)\s*\}/g, (match, body) =>
    /"(summary|description)"/.test(match) ? match : `{ ${body.replace(/\s*\n\s*/g, " ")} }`,
  );
  return `${inlined}\n`;
}
