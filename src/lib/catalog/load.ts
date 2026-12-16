import { readdirSync, readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import { importCatalogBundle } from "./import";
import { healCatalog } from "./heal";
import { deleteExcludedCatalogAndGoals } from "../db/vengeance-cleanup";

import { getDb, getMeta, setMeta } from "../db";
import { apiOf, CatalogBundle } from "./schema";
import { parseLua, type LuaValue } from "../snapshot/lua-parser";

const CATALOG_DIR = join(process.cwd(), "data", "catalog");

/**
 * Remove Vengeance skill lines an earlier in-game catalog scan may have
 * stored, plus any planner targets aimed at them. Safe to run on every
 * startup: deleting what is deliberately not tracked is idempotent.
 */
function pruneExcludedCatalogRows(): void {
  const db = getDb();
  deleteExcludedCatalogAndGoals(db);
  // Earlier seeds invented script names such as "Ranged". Drop every script
  // and grimoire the game was not read for, so a replaced seed cannot leave
  // those rows behind. A scan (the player's own, or Nirnside's) is kept.
  db.prepare(`DELETE FROM catalog WHERE domain IN ('script', 'grimoire') AND source NOT IN ('ingame', 'published')`).run();
  // Every import also heals the catalog (catalog/heal.ts); report what this start repaired.
  const healed = healCatalog(db);
  if (healed.folded || healed.dropped || healed.relabelled || healed.cleaned || healed.recapped || healed.strays) {
    console.log(
      `[nirnside] catalog: folded ${healed.folded} duplicate row(s), dropped ${healed.dropped}, corrected ${healed.relabelled} Champion star(s), cleaned ${healed.cleaned} recipe(s), corrected ${healed.recapped} skill line cap(s), removed ${healed.strays} skill(s) filed under a morph's name.`,
    );
  }
}

/**
 * Load the bundled reference catalog (data/catalog/*.json). These are tagged
 * `reference` and will never overwrite in-game-verified data thanks to source
 * precedence in the importer. Safe to run on every startup.
 */
export function loadReferenceCatalog(): { files: number; counts: Record<string, number> } {
  if (!existsSync(CATALOG_DIR)) return { files: 0, counts: {} };
  pruneExcludedCatalogRows();
  const files = readdirSync(CATALOG_DIR).filter((f) => f.endsWith(".json"));
  const total: Record<string, number> = {};
  for (const file of files) {
    try {
      const raw = JSON.parse(readFileSync(join(CATALOG_DIR, file), "utf8"));
      const counts = importCatalogBundle(raw);
      for (const [k, v] of Object.entries(counts)) total[k] = (total[k] ?? 0) + v;
    } catch (err) {
      console.error(`[nirnside] catalog seed ${file} failed: ${err instanceof Error ? err.message : err}`);
    }
  }
  return { files: files.length, counts: total };
}

/** The scan Nirnside publishes with each release (`npm run catalog:publish`). */
export const PUBLISHED_CATALOG = join(CATALOG_DIR, "published.json.gz");
const PUBLISHED_META = "catalog-published";

/** The bundle's entry lists, by key. */
const ENTRY_LISTS = ["sets", "skillLines", "skills", "cp", "grimoires", "scripts", "achievements", "mundus", "food", "recipes", "houses", "companions", "collectibles"] as const;

/** A scan as a published bundle: every entry marked `published`, nothing else changed. */
export function asPublished(raw: unknown): CatalogBundle {
  const bundle = CatalogBundle.parse({ ...(raw as Record<string, unknown>), source: "published" });
  for (const key of ENTRY_LISTS) {
    for (const entry of bundle[key] as { source: string }[]) entry.source = "published";
  }
  return bundle;
}

/**
 * A new scan on top of the published one, for publishing. On the same patch
 * the two add up: what the earlier scan read and the new one did not is
 * kept, because part of a scan depends on who scanned (the food list is the
 * dishes the scanning character knows: 394 on one character, 100 on
 * another, of 575 provisioning recipes, December 2026). Where both have an
 * entry the new scan's stands whole. A scan of a newer patch starts afresh,
 * so nothing a patch removed lives on (rules file §1).
 */
export function addScan(earlier: CatalogBundle | null, scan: CatalogBundle): { bundle: CatalogBundle; kept: Record<string, number> } {
  const kept: Record<string, number> = {};
  if (!earlier || apiOf(earlier.patch) == null || apiOf(earlier.patch) !== apiOf(scan.patch)) return { bundle: scan, kept };
  const bundle = { ...scan };
  for (const key of ENTRY_LISTS) {
    const now = scan[key] as { id: string }[];
    const have = new Set(now.map((e) => e.id));
    const missing = (earlier[key] as { id: string }[]).filter((e) => !have.has(e.id));
    if (missing.length === 0) continue;
    kept[key] = missing.length;
    (bundle as Record<string, unknown>)[key] = [...now, ...missing];
  }
  return { bundle, kept };
}

/**
 * Load the catalog Nirnside publishes (owner, December 2026): one scan of
 * the live game, shipped with the app, so nobody has to scan to have the
 * Library. It is applied once per published file. A player's own scan of the
 * same patch still wins field by field, and no player's scan is ever
 * collected (`replaces` in schema.ts has the precedence).
 */
export function loadPublishedCatalog(file: string = PUBLISHED_CATALOG): { applied: boolean; patch: string | null; counts: Record<string, number> } {
  if (!existsSync(file)) return { applied: false, patch: null, counts: {} };
  const bytes = readFileSync(file);
  const id = createHash("sha256").update(bytes).digest("hex");
  const seen = getMeta<{ id?: string; patch?: string }>(PUBLISHED_META);
  if (seen?.id === id) return { applied: false, patch: seen.patch ?? null, counts: {} };
  const bundle = asPublished(JSON.parse(gunzipSync(bytes).toString("utf8")));
  const counts = importCatalogBundle(bundle);
  setMeta(PUBLISHED_META, { id, patch: bundle.patch, scannedAt: bundle.generatedAt ?? null, appliedAt: Date.now() });
  return { applied: true, patch: bundle.patch, counts };
}

/**
 * Load an in-game catalog dump produced by the NirnsideCatalog addon. This is
 * the authoritative, in-game-verified source and overrides reference data.
 * Expected shape mirrors the JSON bundle, under a NirnsideCatalog Lua variable.
 */
export function loadCatalogFromLua(path: string): Record<string, number> {
  const program = parseLua(readFileSync(path, "utf8"));
  const root = program["NirnsideCatalog"] ?? program["NirnsideCatalogData"];
  const payload = unwrapCatalog(root);
  if (!payload) throw new Error("NirnsideCatalog table not found in dump");
  // Force in-game source regardless of what the file claims.
  const bundle = { ...(payload as Record<string, unknown>), source: "ingame" };
  return importCatalogBundle(bundle);
}

/** The scan's own table, out of ZO_SavedVars' account nesting. */
export function unwrapCatalog(node: LuaValue | undefined): Record<string, LuaValue> | null {
  if (!node || typeof node !== "object" || Array.isArray(node)) return null;
  // Support either a flat bundle or ZO_SavedVars account-wide nesting.
  if ("Default" in node) {
    const def = node["Default"];
    if (def && typeof def === "object" && !Array.isArray(def)) {
      const acct = Object.keys(def).find((k) => k.startsWith("@"));
      if (acct) {
        const a = (def as Record<string, LuaValue>)[acct];
        if (a && typeof a === "object" && !Array.isArray(a)) {
          const aw = (a as Record<string, LuaValue>)["$AccountWide"];
          if (aw && typeof aw === "object" && !Array.isArray(aw)) return aw as Record<string, LuaValue>;
        }
      }
    }
  }
  return node as Record<string, LuaValue>;
}
