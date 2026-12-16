import { test } from "node:test";
import assert from "node:assert/strict";
import { abilityBoard, rankFor, reachedOf, skillsOf, toggleAll } from "./ability-board";

const a = (name: string, kind: "ultimate" | "active" | "passive", order: number, base: string | null = null) => ({ name, kind, order, base });

// A line as the catalog lists it: each skill, then its morphs.
const LINE = [
  a("Puncturing Strikes", "active", 3),
  a("Biting Jabs", "active", 4, "Puncturing Strikes"),
  a("Puncturing Sweep", "active", 5, "Puncturing Strikes"),
  a("Radial Sweep", "ultimate", 0),
  a("Empowering Sweep", "ultimate", 1, "Radial Sweep"),
  a("Crescent Sweep", "ultimate", 2, "Radial Sweep"),
  a("Piercing Spear", "passive", 9),
  a("Spear Wall", "passive", 10),
  a("Piercing Javelin", "active", 6),
  a("Aurora Javelin", "active", 7, "Piercing Javelin"),
  a("Binding Javelin", "active", 8, "Piercing Javelin"),
];

test("lays a line out as the game does: ultimate, active, passive", () => {
  const board = abilityBoard(LINE);
  assert.deepEqual(board.map((g) => g.title), ["Ultimate", "Active", "Passive"]);
  assert.deepEqual(board[0].rows.map((r) => [r.base.name, ...r.morphs.map((m) => m.name)]), [["Radial Sweep", "Empowering Sweep", "Crescent Sweep"]]);
  assert.deepEqual(board[1].rows.map((r) => [r.base.name, ...r.morphs.map((m) => m.name)]), [
    ["Puncturing Strikes", "Biting Jabs", "Puncturing Sweep"],
    ["Piercing Javelin", "Aurora Javelin", "Binding Javelin"],
  ]);
  assert.deepEqual(board[2].rows.map((r) => [r.base.name, r.morphs.length]), [["Piercing Spear", 0], ["Spear Wall", 0]]);
  assert.equal(board[1].all.length, 6);
});

test("all of a group is every skill once, never both morphs of one", () => {
  const board = abilityBoard(LINE);
  assert.deepEqual(skillsOf(board[0]).map((s) => s.name), ["Radial Sweep"]);
  assert.deepEqual(skillsOf(board[1]).map((s) => s.name), ["Puncturing Strikes", "Piercing Javelin"]);
  assert.deepEqual(skillsOf(board[2]).map((s) => s.name), ["Piercing Spear", "Spear Wall"]);
});

test("a line with no ultimate has no such group, and an empty line has none", () => {
  assert.deepEqual(abilityBoard(LINE.filter((x) => x.kind !== "ultimate")).map((g) => g.kind), ["active", "passive"]);
  assert.deepEqual(abilityBoard([]), []);
});

test("a morph whose base is not listed still shows, on its own", () => {
  const board = abilityBoard([a("Biting Jabs", "active", 4, "Puncturing Strikes")]);
  assert.deepEqual(board[0].rows.map((r) => r.base.name), ["Biting Jabs"]);
});

test("ticking all adds what is missing, and takes all out when all are ticked", () => {
  const some = toggleAll(new Set(["A"]), ["A", "B", "C"]);
  assert.deepEqual([...some].sort(), ["A", "B", "C"]);
  assert.deepEqual([...toggleAll(some, ["A", "B", "C"])], []);
  // What is ticked elsewhere is left alone.
  assert.deepEqual([...toggleAll(new Set(["X", "A", "B"]), ["A", "B"])], ["X"]);
  assert.deepEqual([...toggleAll(new Set(["X"]), [])], ["X"]);
});

test("reads when a target is reached from its rank, and back", () => {
  assert.equal(reachedOf(1, 4), "bought");
  assert.equal(reachedOf(0, 4), "last");
  assert.equal(reachedOf(4, 4), "last");
  assert.equal(reachedOf(2, 4), "rank");
  assert.equal(reachedOf(0, null), "last");
  assert.equal(rankFor("bought"), 1);
  assert.equal(rankFor("last"), 0);
});
