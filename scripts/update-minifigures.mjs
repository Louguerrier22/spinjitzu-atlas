import { writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { buildCollection, parseCsv } from "./minifigure-tools.mjs";

const DOWNLOADS = "https://cdn.rebrickable.com/media/downloads";
const OUTPUT = new URL("../catalog/minifigures.json", import.meta.url);
const TABLES = ["themes", "sets", "inventories", "inventory_minifigs", "minifigs"];

async function download(table) {
  const response = await fetch(`${DOWNLOADS}/${table}.csv.gz`);
  if (!response.ok) throw new Error(`Rebrickable answered ${response.status} for ${table}.`);
  return parseCsv(gunzipSync(Buffer.from(await response.arrayBuffer())).toString("utf8"));
}

const tables = Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, await download(t)])));
const collection = buildCollection(tables, new Date());
writeFileSync(OUTPUT, `${JSON.stringify(collection).replaceAll('{"id"', '\n{"id"')}\n`);
console.log(`Saved ${collection.figures.length} minifigures from ${Object.keys(collection.sets).length} sets.`);
