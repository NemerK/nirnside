/**
 * Make the catalog Nirnside publishes with a release.
 *
 *   npm run catalog:publish -- "<path to NirnsideCatalog.lua>"
 *
 * Reads one catalog scan (the file the Nirnside Catalog addon writes after
 * /nirncatalog and a /reloadui) and writes data/catalog/published.json.gz:
 * the scan's entries, each marked `published`, and nothing else. The
 * SavedVariables file nests the scan under the scanner's account name; that
 * name is left out, and the script stops if it finds it anywhere inside.
 *
 * A scan of the patch already published is added to it (`addScan`): part
 * of a scan depends on who scanned (the food list is the dishes that
 * character knows), so scans of one patch add up. Scan on the character
 * who knows the most recipes. A scan of a newer patch replaces the file.
 *
 * Run it after each live patch, on a scan made that day, and commit the file
 * (rules file §1: the catalog is re-read on a new live patch).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { parseLua, type LuaValue } from "../src/lib/snapshot/lua-parser";
import { addScan, asPublished, PUBLISHED_CATALOG, unwrapCatalog } from "../src/lib/catalog/load";
import { apiOf } from "../src/lib/catalog/schema";

const input = process.argv[2];
if (!input) {
  console.error('Usage: npm run catalog:publish -- "<path to NirnsideCatalog.lua>"');
  process.exit(1);
}

const program = parseLua(readFileSync(input, "utf8"));
const root = program["NirnsideCatalog"] ?? program["NirnsideCatalogData"];
const payload = unwrapCatalog(root);
if (!payload) {
  console.error("No NirnsideCatalog table in that file.");
  process.exit(1);
}

const scan = asPublished(payload);
if (apiOf(scan.patch) == null) {
  console.error(`The scan's patch is "${scan.patch}", not an API version. Scan with the current Nirnside Catalog addon.`);
  process.exit(1);
}
const earlier = existsSync(PUBLISHED_CATALOG) ? asPublished(JSON.parse(gunzipSync(readFileSync(PUBLISHED_CATALOG)).toString("utf8"))) : null;
if (earlier && (apiOf(earlier.patch) ?? 0) > (apiOf(scan.patch) ?? 0)) {
  console.error(`The published catalog is from ${earlier.patch}; this scan is from ${scan.patch}, an older patch. Nothing was written.`);
  process.exit(1);
}
const { bundle, kept } = addScan(earlier, scan);

const text = JSON.stringify(bundle);

// Nothing of the scanner's account may ship: the names the file is nested under must not appear inside.
const names: string[] = [];
const walk = (node: LuaValue | undefined, depth: number) => {
  if (!node || typeof node !== "object" || Array.isArray(node) || depth > 2) return;
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith("@")) names.push(key);
    walk(value as LuaValue, depth + 1);
  }
};
walk(root, 0);
for (const name of names) {
  const bare = new RegExp(`\\b${name.slice(1).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
  if (text.includes(name) || bare.test(text)) {
    console.error("The scanner's account name appears inside the scan (with or without its @). Nothing was written.");
    process.exit(1);
  }
}

writeFileSync(PUBLISHED_CATALOG, gzipSync(Buffer.from(text, "utf8"), { level: 9 }));
const counts = Object.entries(bundle)
  .filter(([, v]) => Array.isArray(v) && v.length > 0)
  .map(([k, v]) => `${(v as unknown[]).length} ${k}`)
  .join(", ");
console.log(`Wrote ${PUBLISHED_CATALOG}`);
const keptLine = Object.entries(kept)
  .map(([k, n]) => `${n} ${k}`)
  .join(", ");
if (keptLine) console.log(`Kept from the earlier scan of ${earlier?.patch}, which this scan did not read: ${keptLine}.`);
console.log(`${bundle.patch}, scanned ${bundle.generatedAt ? new Date(bundle.generatedAt * 1000).toISOString().slice(0, 10) : "at an unknown time"}: ${counts}.`);
