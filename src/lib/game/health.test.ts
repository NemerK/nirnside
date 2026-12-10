import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CATALOG_BEHIND_FIX, catalogBehind, checkHealth, type CatalogRowInput, type HealthInput } from "./health";
import { Character } from "../snapshot/schema";

const row = (domain: CatalogRowInput["domain"], id: string, entry: Record<string, unknown>, source = "ingame"): CatalogRowInput => ({
  domain,
  id,
  source,
  entry: { name: String(entry.name), ...entry },
});

const clean: CatalogRowInput[] = [
  row("skillline", "line-dawns-wrath", { name: "Dawn's Wrath", category: "Class", className: "Templar" }),
  row("skill", "sk-sun-fire", { name: "Sun Fire", lineId: "line-dawns-wrath" }),
  row("cp", "cp-deadly-aim", { name: "Deadly Aim", category: "Warfare", type: "slottable" }),
  row("set", "set-mothers-sorrow", { name: "Mother's Sorrow" }),
];

const char = (over: Record<string, unknown> = {}) =>
  Character.parse({
    id: "c1",
    name: "Sings",
    class: "Templar",
    race: "Nord",
    alliance: "Ebonheart Pact",
    champion: [{ name: "Warfare", stars: [{ name: "Deadly Aim" }] }],
    riding: { speed: 60 },
    stats: { main: [{ key: "health_max", stat: 1, value: 20000 }], advanced: [] },
    skillLines: [{ name: "Assault", category: "Alliance War", rank: 10, maxRank: 10 }],
    ...over,
  });

const input = (over: Partial<HealthInput> = {}): HealthInput => ({
  now: 1_000_000,
  catalog: clean,
  catalogPatch: "API101051",
  characters: [char()],
  account: { apiVersion: 101051, lastSnapshot: 1_000_000 - 3600 },
  items: [{ name: "Bread", placed: true }],
  addonApiVersion: 101051,
  ...over,
});

const status = (checks: ReturnType<typeof checkHealth>) => Object.fromEntries(checks.map((c) => [c.id, c.status]));

describe("health check", () => {
  it("passes a consistent catalog and current saves", () => {
    const checks = checkHealth(input());
    assert.deepEqual(
      checks.filter((c) => c.status !== "ok").map((c) => c.id),
      [],
    );
  });

  it("names each mistake November's catalog had", () => {
    const s = status(
      checkHealth(
        input({
          catalog: [
            ...clean,
            row("skillline", "line-dawn-s-wrath", { name: "Dawn's Wrath", category: "Class", className: null }),
            row("skill", "sk-assassins-blade", { name: "Assassin's Blade", lineId: "line-assassination" }),
            row("cp", "cp-bastion", { name: "Deadly Aim", category: "Fitness", type: "passive" }),
          ],
        }),
      ),
    );
    assert.equal(s["catalog-ids"], "problem");
    assert.equal(s["catalog-duplicates"], "problem");
    assert.equal(s["class-lines"], "problem");
    assert.equal(s["ability-lines"], "problem");
    assert.equal(s["champion-stars"], "problem");
  });

  it("does not call two things one because the game gave them one name", () => {
    // From a real catalog (December 2026): each pair is two things, each under the game's own id.
    const checks = checkHealth(
      input({
        catalog: [
          ...clean,
          row("recipe", "recipe-57151", { name: "Sweetroll", kind: "provisioning" }),
          row("recipe", "recipe-118355", { name: "Sweetroll", kind: "furnishing" }),
          row("collectible", "collectible-38", { name: "Blacksmith", kind: "Costume" }),
          row("collectible", "collectible-14019", { name: "Blacksmith", kind: "Personality" }),
          row("collectible", "collectible-1457", { name: "Frostbane Wolf", kind: "Mount" }),
          row("collectible", "collectible-4747", { name: "Frostbane Wolf", kind: "Non-Combat Pet" }),
        ],
      }),
    );
    assert.equal(status(checks)["catalog-duplicates"], "ok");
    assert.equal(status(checks)["catalog-ids"], "ok");
  });

  it("says when the save file on disk could not be read, and why", () => {
    assert.equal(checkHealth(input()).some((c) => c.id === "save-read"), false);
    assert.equal(status(checkHealth(input({ latestRead: { ok: true } })))["save-read"], "ok");
    const cut = checkHealth(input({ latestRead: { ok: false, cutShort: true, error: "Unterminated table" } }))[0];
    assert.equal(cut.id, "save-read");
    assert.equal(cut.status, "problem");
    assert.match(cut.detail, /stops partway/);
    assert.match(cut.fix ?? "", /earlier copy/);
    const other = checkHealth(input({ latestRead: { ok: false, error: "Unexpected character" } }))[0];
    assert.equal(other.status, "problem");
    assert.match(other.detail, /Unexpected character/);
  });

  it("offers the kept save where Nirnside has one to put back", () => {
    const cut = { ok: false, cutShort: true, error: "Unterminated table" };
    const without = checkHealth(input({ latestRead: cut, kept: { latest: false } }))[0];
    assert.equal(without.action, undefined);
    const withCopy = checkHealth(input({ latestRead: cut, kept: { latest: true } }))[0];
    assert.equal(withCopy.action, "restore-latest");
    assert.match(withCopy.fix ?? "", /Close the game/);
    // A save that can be read is never replaced by the last one.
    assert.equal(checkHealth(input({ latestRead: { ok: true }, kept: { latest: true } })).some((c) => c.action), false);
  });

  it("says when the save has lost characters, and who", () => {
    const checks = checkHealth(input({ latestRead: { ok: true }, kept: { latest: true, fuller: { lost: ["Roland Norwich", "Xyvien"] } } }));
    const lost = checks.find((c) => c.id === "save-characters")!;
    assert.equal(lost.status, "problem");
    assert.match(lost.detail, /nothing for 2 characters/);
    assert.deepEqual(lost.examples, ["Roland Norwich", "Xyvien"]);
    assert.equal(lost.action, "restore-fuller");
    assert.equal(checkHealth(input({ kept: { latest: true, fuller: null } })).some((c) => c.id === "save-characters"), false);
  });

  it("asks for a login only when a login can bring the game's rules", () => {
    const rules = (sources: Record<string, string>) =>
      checkHealth(input({ account: { apiVersion: 101051, lastSnapshot: 1_000_000 - 3600, rulesFromGame: sources } })).find((c) => c.id === "game-rules")!;
    assert.equal(rules({ maxLevel: "game", dailyResetAt: "game" }).status, "ok");
    const some = rules({ maxLevel: "game", companionMaxLevel: "reference" });
    assert.equal(some.status, "note");
    assert.deepEqual(some.examples, ["companion level cap"]);
    assert.match(some.fix ?? "", /Nothing to do/);
    const none = rules({ maxLevel: "reference", companionMaxLevel: "reference" });
    assert.match(none.fix ?? "", /Snapshot 0\.9\.47/);
  });

  it("notes what is merely out of date", () => {
    const s = status(
      checkHealth(
        input({
          catalogPatch: "API101046",
          addonApiVersion: 101046,
          characters: [char(), char({ id: "c2", name: "Old", riding: undefined, stats: undefined })],
          items: [{ name: "Bread", placed: false }],
          account: { apiVersion: 101051, lastSnapshot: 1_000_000 - 9 * 86_400 },
        }),
      ),
    );
    assert.equal(s["catalog-patch"], "note");
    assert.equal(s["addon-api"], "note");
    assert.equal(s["character-saves"], "note");
    assert.equal(s["item-places"], "note");
    assert.equal(s["save-age"], "note");
    assert.equal(status(checkHealth(input({ catalogPatch: null })))["catalog-patch"], "note");
  });
});

describe("a catalog one patch behind the game", () => {
  it("is behind only when the latest save is from a newer API version than the scan", () => {
    assert.deepEqual(catalogBehind("API101051", 101052), { catalogApi: 101051, gameApi: 101052 });
    assert.equal(catalogBehind("API101051", 101051), null);
    assert.equal(catalogBehind("API101052", 101051), null);
    // No save yet, or a catalog that names no API version: nothing to compare.
    assert.equal(catalogBehind("API101051", null), null);
    assert.equal(catalogBehind("U51", 101052), null);
    assert.equal(catalogBehind(null, 101052), null);
  });

  it("tells the player an update brings the new catalog, and how to have it now", () => {
    const note = checkHealth(input({ catalogPatch: "API101051", account: { apiVersion: 101052, lastSnapshot: 1_000_000 } })).find((c) => c.id === "catalog-patch");
    assert.equal(note?.status, "note");
    assert.match(note?.detail ?? "", /API 101051; the game is on 101052/);
    assert.equal(note?.fix, CATALOG_BEHIND_FIX);
    assert.match(CATALOG_BEHIND_FIX, /next Nirnside update/);
    assert.match(CATALOG_BEHIND_FIX, /\/nirncatalog/);
  });
});
