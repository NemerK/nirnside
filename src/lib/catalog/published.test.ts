import { tmpdir } from "node:os";
import { join } from "node:path";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";

process.env.NIRNSIDE_DB = join(tmpdir(), `nirnside-published-test-${process.pid}.db`);

let imp: typeof import("./import");
let load: typeof import("./load");
let schema: typeof import("./schema");
let dbm: typeof import("../db");

before(async () => {
  imp = await import("./import");
  load = await import("./load");
  schema = await import("./schema");
  dbm = await import("../db");
});

const set = (id: string) => {
  const row = dbm.getDb().prepare("SELECT source, patch, json FROM catalog WHERE domain = 'set' AND id = ?").get(id) as
    | { source: string; patch: string; json: string }
    | undefined;
  return row ? { source: row.source, patch: row.patch, ...(JSON.parse(row.json) as { dropSource?: string | null; category?: string }) } : null;
};

/** One set as a scan of that patch reports it. */
const scan = (source: "ingame" | "published", patch: string, fields: Record<string, unknown>) => ({
  source,
  patch,
  sets: [{ id: "set-test-of-one-catalog", name: "Test of One Catalog", category: "Trial", source, ...fields }],
});

describe("who replaces whom in the catalog", () => {
  it("ranks the player's own scan over Nirnside's, and both over anything not read from the game", () => {
    const { replaces } = schema;
    assert.equal(replaces({ source: "published", patch: "API101051" }, { source: "reference", patch: "U51" }), true);
    assert.equal(replaces({ source: "reference", patch: "U51" }, { source: "published", patch: "API101051" }), false);
    assert.equal(replaces({ source: "community", patch: "U51" }, { source: "published", patch: "API101051" }), false);
    assert.equal(replaces({ source: "ingame", patch: "API101051" }, { source: "published", patch: "API101051" }), true);
    assert.equal(replaces({ source: "published", patch: "API101051" }, { source: "ingame", patch: "API101051" }), false);
    assert.equal(replaces({ source: "published", patch: "API101051" }, { source: "published", patch: "API101051" }), true);
  });

  it("lets the newer patch win between two reads of the game, whoever scanned", () => {
    const { replaces } = schema;
    assert.equal(replaces({ source: "published", patch: "API101052" }, { source: "ingame", patch: "API101051" }), true);
    assert.equal(replaces({ source: "ingame", patch: "API101051" }, { source: "published", patch: "API101052" }), false);
    // A label that names no API version says nothing about age: the source decides.
    assert.equal(replaces({ source: "published", patch: "API101052" }, { source: "ingame", patch: "live" }), false);
    assert.equal(replaces({ source: "ingame", patch: "live" }, { source: "published", patch: "API101052" }), true);
  });

  it("reads the API version out of a scan's patch label only", () => {
    assert.equal(schema.apiOf("API101051"), 101051);
    assert.equal(schema.apiOf("U51"), null);
    assert.equal(schema.apiOf(""), null);
    assert.equal(schema.fromGame("published"), true);
    assert.equal(schema.fromGame("ingame"), true);
    assert.equal(schema.fromGame("reference"), false);
  });
});

describe("Nirnside's published scan and a player's own", () => {
  it("fills the catalog from the published scan, then gives way to the player's own scan field by field", () => {
    imp.importCatalogBundle(scan("published", "API101051", { dropSource: "Nirnside's scan says here", setId: 77 }));
    assert.deepEqual([set("set-test-of-one-catalog")?.source, imp.getCatalogMeta()?.source], ["published", "published"]);

    // The player's own scan left the drop source empty: theirs wins where it speaks, the published value stays elsewhere.
    imp.importCatalogBundle(scan("ingame", "API101051", { category: "Arena" }));
    const own = set("set-test-of-one-catalog");
    assert.deepEqual([own?.source, own?.category, own?.dropSource], ["ingame", "Arena", "Nirnside's scan says here"]);
    assert.equal(imp.getCatalogMeta()?.source, "ingame");

    // The published scan of the same patch, applied again, changes nothing.
    imp.importCatalogBundle(scan("published", "API101051", { category: "Trial" }));
    assert.deepEqual([set("set-test-of-one-catalog")?.source, set("set-test-of-one-catalog")?.category], ["ingame", "Arena"]);
    assert.equal(imp.getCatalogMeta()?.source, "ingame");
  });

  it("takes Nirnside's scan of a new patch over the player's scan of the old one, and an old scan file cannot undo it", () => {
    imp.importCatalogBundle(scan("published", "API101052", { category: "Dungeon" }));
    const next = set("set-test-of-one-catalog");
    assert.deepEqual([next?.source, next?.patch, next?.category], ["published", "API101052", "Dungeon"]);
    assert.deepEqual([imp.getCatalogMeta()?.source, imp.getCatalogMeta()?.patch], ["published", "API101052"]);

    // The old NirnsideCatalog.lua is still in SavedVariables and is read again at every start.
    imp.importCatalogBundle(scan("ingame", "API101051", { category: "Arena" }));
    assert.deepEqual([set("set-test-of-one-catalog")?.source, set("set-test-of-one-catalog")?.category], ["published", "Dungeon"]);
    assert.deepEqual([imp.getCatalogMeta()?.source, imp.getCatalogMeta()?.patch], ["published", "API101052"]);

    // The player scans the new patch: their own wins again.
    imp.importCatalogBundle(scan("ingame", "API101052", { category: "Arena" }));
    assert.deepEqual([set("set-test-of-one-catalog")?.source, set("set-test-of-one-catalog")?.category], ["ingame", "Arena"]);
  });

  it("applies a published file once, and again only when the file changes", () => {
    const file = join(tmpdir(), `nirnside-published-${process.pid}.json.gz`);
    const write = (dropSource: string) =>
      writeFileSync(
        file,
        gzipSync(
          JSON.stringify({
            patch: "API101060",
            generatedAt: 1796071107,
            // The file's own labels are not trusted: every entry is filed as published.
            source: "ingame",
            sets: [{ id: "set-once", name: "Applied Once", category: "Trial", source: "ingame", dropSource }],
          }),
        ),
      );
    write("first");
    assert.equal(load.loadPublishedCatalog(file).applied, true);
    assert.deepEqual([set("set-applied-once")?.source, set("set-applied-once")?.dropSource], ["published", "first"]);
    assert.equal(imp.getCatalogMeta()?.scannedAt, 1796071107);
    assert.equal(load.loadPublishedCatalog(file).applied, false);
    write("second");
    assert.equal(load.loadPublishedCatalog(file).applied, true);
    assert.equal(set("set-applied-once")?.dropSource, "second");
    assert.equal(load.loadPublishedCatalog(join(tmpdir(), "no-such-published-file.json.gz")).applied, false);
  });

  it("keeps a published scan's scribing scripts when the seeds load", () => {
    imp.importCatalogBundle({
      source: "published",
      patch: "API101060",
      scripts: [{ id: "script-test-published", name: "Published Test Script", slot: "focus", source: "published" }],
    });
    load.loadReferenceCatalog();
    const kept = dbm.getDb().prepare("SELECT source FROM catalog WHERE domain = 'script' AND name = 'Published Test Script'").get() as { source: string } | undefined;
    assert.equal(kept?.source, "published");
  });
});

describe("publishing a second scan", () => {
  const scanOf = (patch: string, foods: string[], generatedAt: number) =>
    load.asPublished({
      patch,
      generatedAt,
      food: foods.map((name, i) => ({ id: `food-${name}`, name, itemId: 100 + i, kind: "Food", buff: `${name} at ${generatedAt}` })),
      sets: [{ id: "set-a", name: "A", category: "Trial", dropSource: `scan ${generatedAt}` }],
    });

  it("adds up scans of one patch: what the earlier one read and the new one did not is kept", () => {
    const { bundle, kept } = load.addScan(scanOf("API101051", ["bread", "soup", "stew"], 1), scanOf("API101051", ["bread"], 2));
    assert.deepEqual(bundle.food.map((f) => f.name), ["bread", "soup", "stew"]);
    // Where both scans have the entry, the new scan's stands.
    assert.equal(bundle.food[0].buff, "bread at 2");
    assert.equal(bundle.sets[0].dropSource, "scan 2");
    assert.equal(bundle.generatedAt, 2);
    assert.deepEqual(kept, { food: 2 });
  });

  it("starts afresh on a new patch, so nothing a patch removed lives on", () => {
    const { bundle, kept } = load.addScan(scanOf("API101051", ["bread", "soup"], 1), scanOf("API101052", ["bread"], 2));
    assert.deepEqual(bundle.food.map((f) => f.name), ["bread"]);
    assert.deepEqual(kept, {});
    assert.deepEqual(load.addScan(null, scanOf("API101052", ["bread"], 2)).bundle.food.map((f) => f.name), ["bread"]);
  });
});

describe("the file Nirnside ships", () => {
  it("is one scan of the game, every entry published, with nothing of the scanner's account", () => {
    assert.ok(existsSync(load.PUBLISHED_CATALOG), "data/catalog/published.json.gz is missing: run npm run catalog:publish");
    const text = gunzipSync(readFileSync(load.PUBLISHED_CATALOG)).toString("utf8");
    const bundle = JSON.parse(text) as Record<string, unknown>;
    assert.equal(bundle.source, "published");
    assert.notEqual(schema.apiOf(String(bundle.patch)), null, "the patch names an API version");
    assert.equal(typeof bundle.generatedAt, "number");
    let entries = 0;
    for (const value of Object.values(bundle)) {
      if (!Array.isArray(value)) continue;
      for (const entry of value as { source?: string }[]) {
        entries += 1;
        assert.equal(entry.source, "published");
      }
    }
    assert.ok(entries > 5000, `a whole scan, not a sample (${entries} entries)`);
    // SavedVariables nests a scan under "@Account" and "$AccountWide": neither may ship.
    assert.equal(/@[A-Za-z]/.test(text), false, "no account name");
    assert.equal(text.includes("$AccountWide"), false);
    // It parses as the bundle the app reads.
    assert.equal(schema.CatalogBundle.safeParse(bundle).success, true);
  });
});
