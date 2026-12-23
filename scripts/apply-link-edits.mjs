import { readFileSync, writeFileSync } from "node:fs";
import { formatCatalog, mergeLinkEdits } from "./catalog-tools.mjs";

const CATALOG = new URL("../catalog/atlas-catalog.json", import.meta.url);
const editsPath = process.argv[2];

if (!editsPath) {
  console.error("Usage: npm run catalog:apply -- <exported-link-edits.json>");
  process.exit(1);
}

const catalog = JSON.parse(readFileSync(CATALOG, "utf8"));
const edits = JSON.parse(readFileSync(editsPath, "utf8"));
const { catalog: merged, applied } = mergeLinkEdits(catalog, edits, new Date());

writeFileSync(CATALOG, formatCatalog(merged));
console.log(`Applied ${applied.length} episode edits. Catalog revision is now ${merged.revision}.`);
