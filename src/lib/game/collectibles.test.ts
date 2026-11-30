import { test } from "node:test";
import assert from "node:assert/strict";
import { bySourceHint, filterGroups, readCollection, sourceKind, sourceTallies } from "./collectibles";

const catalog = [
  { collectibleId: 3, name: "Sorrel Horse", category: "Mounts", subcategory: "Horses", order: 2, hint: "Available in the Crown Store." },
  { collectibleId: 1, name: "Nightmare Courser", category: "Mounts", subcategory: "Horses", order: 1, hint: "Acquired from Storm Atronach Crown Crates." },
  { collectibleId: 4, name: "Storm Atronach Wolf", category: "Mounts", subcategory: "Wolves", order: 3, hint: "Acquired from Storm Atronach Crown Crates." },
  { collectibleId: 7, name: "Finvir's Trinket", category: "Mementos", order: 4, hint: "Complete the quest Long Lost Lore." },
  { collectibleId: 9, name: "Secret Polymorph", category: "Mementos", order: 5, hiddenWhenLocked: true },
];

test("the tree keeps the game's order and counts what is owned", () => {
  const c = readCollection(catalog, [1, 7]);
  assert.deepEqual(c.categories.map((x) => [x.name, x.owned, x.total]), [["Mounts", 1, 3], ["Mementos", 1, 1]]);
  assert.deepEqual(c.categories[0].groups.map((g) => [g.name, g.items.map((i) => i.name)]), [
    ["Horses", ["Nightmare Courser", "Sorrel Horse"]],
    ["Wolves", ["Storm Atronach Wolf"]],
  ]);
  // A category with no sub-categories is one group named like itself.
  assert.equal(c.categories[1].groups[0].name, "Mementos");
  assert.deepEqual([c.owned, c.total, c.ownershipKnown], [2, 4, true]);
});

test("a collectible listed only once unlocked appears when owned, never as missing", () => {
  assert.equal(readCollection(catalog, []).total, 4);
  assert.equal(readCollection(catalog, [9]).total, 5);
});

test("before a save lists what is unlocked, nothing is called owned or missing", () => {
  const c = readCollection(catalog, null);
  assert.equal(c.ownershipKnown, false);
  assert.equal(c.categories[0].groups[0].items[0].owned, null);
  assert.equal(c.owned, 0);
});

test("a hint is sorted by its own words", () => {
  assert.equal(sourceKind("Acquired from Storm Atronach Crown Crates."), "crate");
  assert.equal(sourceKind("Available in the Crown Store."), "store");
  assert.equal(sourceKind('Acquired by completing the "Brother-in-Arms" achievement.'), "achievement");
  assert.equal(sourceKind("Complete the quest Long Lost Lore."), "quest");
  assert.equal(sourceKind("Earned during the Jester's Festival."), "event");
  assert.equal(sourceKind("Found while fishing."), "other");
  assert.equal(sourceKind(null), "none");
});

test("Crown Crate collectibles gather under the game's exact sentence", () => {
  const c = readCollection(catalog, [1]);
  assert.deepEqual(sourceTallies(c).map((t) => [t.id, t.owned, t.total]), [["crate", 1, 2], ["store", 0, 1], ["quest", 0, 1]]);
  const groups = bySourceHint(c, "crate");
  assert.equal(groups.length, 1);
  assert.deepEqual([groups[0].name, groups[0].owned, groups[0].total], ["Acquired from Storm Atronach Crown Crates.", 1, 2]);
});

test("groups narrow to missing and to a search, and empty groups drop out", () => {
  const c = readCollection(catalog, [1]);
  const mounts = c.categories[0].groups;
  assert.deepEqual(filterGroups(mounts, "missing", "").map((g) => [g.name, g.items.length]), [["Horses", 1], ["Wolves", 1]]);
  assert.deepEqual(filterGroups(mounts, "all", "atronach").map((g) => g.items.map((i) => i.name)), [["Nightmare Courser"], ["Storm Atronach Wolf"]]);
  assert.deepEqual(filterGroups(mounts, "owned", "wolf"), []);
});
