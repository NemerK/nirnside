import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { loadSnapshotFromFile } from "./load";
import { WardrobeGearPiece } from "./schema";

describe("wizard's wardrobe snapshot", () => {
  const snap = loadSnapshotFromFile(resolve("data/sample/Nirnside.lua"));
  const sings = snap.characters.find((c) => c.id === "char-001");

  it("parses zones, named pages and setups for the character", () => {
    const w = sings?.wardrobe;
    assert.ok(w, "expected a wardrobe on char-001");
    const gen = w!.zones.find((z) => z.tag === "GEN");
    assert.ok(gen, "expected a GEN zone");
    assert.equal(gen!.name, "General");
    const pageNames = gen!.pages.map((p) => p.name);
    assert.deepEqual(pageNames, ["Tank", "DPS"]);
    assert.deepEqual(
      gen!.pages.map((p) => p.id),
      [1, 2],
    );
    const tank = gen!.pages.find((p) => p.name === "Tank")!;
    assert.deepEqual(
      tank.setups.map((s) => s.name),
      ["Trash", "Boss"],
    );
  });

  it("keeps gear with set names and marks mythics", () => {
    const tank = sings!.wardrobe!.zones.find((z) => z.tag === "GEN")!.pages.find((p) => p.name === "Tank")!;
    const trash = tank.setups.find((s) => s.name === "Trash")!;
    const mythic = trash.gear.find((g) => g.mythic);
    assert.equal(mythic?.setName, "Pale Order");
    assert.ok(trash.gear.some((g) => g.setName === "Nazaray"));
    assert.ok(trash.bars.some((b) => b.bar === "front" && b.skills.length > 0));
  });

  it("keeps where each piece is and its unique id (Snapshot 0.9.59+), and nothing where the save says nothing", () => {
    const gen = sings!.wardrobe!.zones.find((z) => z.tag === "GEN")!;
    const tank = gen.pages.find((p) => p.name === "Tank")!;
    assert.deepEqual(
      tank.setups.find((s) => s.name === "Trash")!.gear.map((g) => g.where),
      ["worn", "worn", "bag", "worn"],
    );
    const boss = tank.setups.find((s) => s.name === "Boss")!.gear;
    assert.deepEqual(boss.map((g) => g.where), ["bank", "elsewhere"]);
    assert.equal(boss[0].uid, "4611686018500000105", "an id64 stays a string");
    const dps = gen.pages.find((p) => p.name === "DPS")!;
    assert.ok(dps.setups.every((s) => s.gear.every((g) => g.where === undefined && g.uid === undefined)));
    assert.equal(WardrobeGearPiece.parse({ slot: "Head", name: "Helm", where: "the moon" }).where, undefined, "a place the app does not know is no place");
  });

  it("keeps a gear item's unique id (Snapshot 0.9.60+), so a setup piece can be found on another character", () => {
    const cuirass = snap.items.find((i) => i.uid === "4611686018500000106");
    assert.equal(cuirass?.ownerCharacter, "Draugr-Bane");
    assert.equal(cuirass?.location, "backpack");
    assert.ok(snap.items.some((i) => i.uid == null), "older items carry none");
  });

  it("is null for a character without Wizard's Wardrobe", () => {
    const other = snap.characters.find((c) => c.id === "char-002");
    assert.equal(other?.wardrobe, null);
  });
});
