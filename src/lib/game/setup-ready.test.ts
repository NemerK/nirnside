import assert from "node:assert/strict";
import { test } from "node:test";
import type { WardrobeSetup } from "../snapshot/schema";
import { placeSetupGear, readReadiness, readinessLine, type HeldGear } from "./setup-ready";

type Piece = WardrobeSetup["gear"][number];
const piece = (slot: string, name: string, more: Partial<Piece> = {}): Piece => ({ slot, name, setName: null, trait: "Divines", mythic: false, ...more });

test("a piece the save places is where the game said, whatever else is held", () => {
  const gear = [
    piece("Head", "Helm", { uid: "1", where: "worn" }),
    piece("Chest", "Jack", { uid: "2", where: "bag" }),
    piece("Waist", "Belt", { uid: "3", where: "bank" }),
    piece("Feet", "Boots", { uid: "4", where: "elsewhere" }),
  ];
  // A second pair of boots by the same name does not make the saved pair present.
  const placed = placeSetupGear(gear, [{ name: "Boots", trait: "Divines", place: "bag" }]);
  assert.deepEqual(placed.map((p) => [p.place, p.by]), [["worn", "id"], ["bag", "id"], ["bank", "id"], ["elsewhere", "id"]]);
  const r = readReadiness([placed]);
  assert.equal(r.state, "not-ready");
  assert.deepEqual([r.here, r.bank, r.elsewhere, r.unknown], [2, 1, 1, 0]);
  assert.equal(r.by, "id");
  assert.deepEqual(r.pieces.map((p) => p.name), ["Boots", "Belt", "Jack", "Helm"], "what is missing comes first");
  assert.equal(readinessLine(r), "1 not on this character, 1 in the bank (of 4)");
});

test("worn or in the bag is ready", () => {
  const r = readReadiness([placeSetupGear([piece("Head", "Helm", { uid: "1", where: "worn" }), piece("Chest", "Jack", { uid: "2", where: "bag" })], null)]);
  assert.equal(r.state, "ready");
  assert.equal(readinessLine(r), "All 2 pieces on the character");
});

test("an older save is matched by name and trait, one held item to one piece", () => {
  const gear = [piece("Ring 1", "Ring of the Pale Order"), piece("Ring 2", "Ring of the Pale Order"), piece("Neck", "Amulet", { trait: "Bloodthirsty" }), piece("Head", "Helm", { quality: "epic" })];
  const held: HeldGear[] = [
    { name: "Ring of the Pale Order", trait: "Divines", place: "worn" },
    { name: "Ring of the Pale Order", trait: "Divines", place: "bank" },
    { name: "Amulet", trait: "Infused", place: "bag" },
    { name: "helm", trait: "divines", place: "bag" },
  ];
  const placed = placeSetupGear(gear, held);
  assert.deepEqual(placed.map((p) => p.place), ["bag", "bank", "elsewhere", "bag"], "the second ring is the banked one; another trait is another item");
  assert.ok(placed.every((p) => p.by === "name"));
  const r = readReadiness([placed]);
  assert.equal(r.state, "not-ready");
  assert.equal(r.by, "name");
});

test("with no place and nothing to match against, nothing is claimed", () => {
  const r = readReadiness([placeSetupGear([piece("Head", "Helm"), piece("Chest", "Jack")], null)]);
  assert.equal(r.state, "unknown");
  assert.equal(r.unknown, 2);
  assert.equal(r.by, null);
});

test("an item two setups share is counted once", () => {
  const a = placeSetupGear([piece("Head", "Helm", { uid: "1", where: "worn" }), piece("Main Hand", "Staff", { uid: "7", where: "bag" })], null);
  const b = placeSetupGear([piece("Head", "Helm", { uid: "1", where: "worn" }), piece("Main Hand", "Bow", { uid: "8", where: "bank" })], null);
  const r = readReadiness([a, b]);
  assert.equal(r.pieces.length, 3);
  assert.deepEqual([r.here, r.bank], [2, 1]);
  assert.equal(readReadiness([]).state, "empty");
});
