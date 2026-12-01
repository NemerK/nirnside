import { test } from "node:test";
import assert from "node:assert/strict";
import { OTHERS, bySourceHint, filterGroups, foldSingles, readCollection, readHint, sourceKind, sourceTallies } from "./collectibles";

// Hints are sentences from a live catalog scan (API 101051), not invented ones.
const TOME = "Acquired in the Season Two Tamriel Tome.";
const catalog = [
  { collectibleId: 3, name: "Sorrel Horse", category: "Mounts", subcategory: "Horses", order: 2, hint: "Purchased from the Stablemasters located in cities throughout Tamriel." },
  { collectibleId: 1, name: "Nightmare Courser", category: "Mounts", subcategory: "Horses", order: 1, hint: TOME },
  { collectibleId: 4, name: "Storm Atronach Wolf", category: "Mounts", subcategory: "Wolves", order: 3, hint: TOME },
  { collectibleId: 7, name: "Finvir's Trinket", category: "Mementos", order: 4, hint: 'Acquired by completing the quest "The Towers\' Fall" in Summerset.' },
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

test("a source line is sorted by its own words", () => {
  assert.equal(sourceKind('Acquired by completing the "Brother-in-Arms" achievement.'), "achievement");
  assert.equal(sourceKind('Obtained by completing quest "The Wing of the Indrik."'), "quest");
  assert.equal(sourceKind('Complete the quest "A Sea of Trouble" on Galen.'), "quest");
  assert.equal(sourceKind("Acquired for completing the Balmora quest line in Vvardenfell."), "quest");
  assert.equal(sourceKind("Acquired from the Witches Grab Bag during the Witches Festival."), "event");
  assert.equal(sourceKind("Obtained by completing the 2019 Anniversary event."), "event");
  assert.equal(sourceKind(TOME), "tome");
  assert.equal(sourceKind("Acquired as an Antiquity, found in Western Skyrim."), "antiquity");
  assert.equal(sourceKind("Purchased from Maj al-Ragath for Undaunted Keys."), "merchant");
  assert.equal(sourceKind("Can be purchased from the Impresario."), "merchant");
  // The store's own line mentions an event; it is still the store's.
  assert.equal(sourceKind("Acquired through crown purchase, promotion, or event. May also be purchased from certain Stablemasters in major cities."), "crown");
  assert.equal(sourceKind("Found occasionally by exploring the multi-dimensional dungeon that is Infinite Archive."), "other");
  assert.equal(sourceKind(null), "none");
});

test("a hint's notes are set apart from its source, and markup is dropped", () => {
  assert.deepEqual(readHint("|cff0000This pet cannot path when placed as a furnishing.|r"), { source: null, notes: ["This pet cannot path when placed as a furnishing."] });
  assert.deepEqual(readHint("Acquired in the Season Zero Tamriel Tome.\n\n|cFFFFFF|t32:32:EsoUI/Art/Tutorial/radialIcon_joinMount_over.dds|t Multi-Rider Mount (1 Driver, 1 Passenger)|r|"), {
    source: "Acquired in the Season Zero Tamriel Tome.",
    notes: ["Multi-Rider Mount (1 Driver, 1 Passenger)"],
  });
  assert.deepEqual(readHint('|cffffffEquipping this costume will hide your shield when stowed.|r\n\nAcquired by completing quest "The Durance Vile."'), {
    source: 'Acquired by completing quest "The Durance Vile."',
    notes: ["Equipping this costume will hide your shield when stowed."],
  });
  // Two plain paragraphs are both the source.
  assert.equal(
    readHint("A rare reward from defeating the elite Daedric forces and their master in the Darkest Depths.\n\nCan also be acquired from the Impresario during Guilds and Glory.").source,
    "A rare reward from defeating the elite Daedric forces and their master in the Darkest Depths. Can also be acquired from the Impresario during Guilds and Glory.",
  );
  assert.deepEqual(readHint(null), { source: null, notes: [] });
  // A collectible whose hint is only a note has no source, so it is not filed under one.
  const c = readCollection([{ collectibleId: 1, name: "Pack Guar", category: "Pets", hint: "|cffffffPurchasing this pet increases your inventory capacity by 5 slots on all characters account wide.|r" }], []);
  assert.deepEqual([c.categories[0].groups[0].items[0].source, c.categories[0].groups[0].items[0].hint], ["none", null]);
});

test("collectibles gather under the game's exact sentence", () => {
  const c = readCollection(catalog, [1]);
  assert.deepEqual(sourceTallies(c).map((t) => [t.id, t.owned, t.total]), [["quest", 0, 1], ["tome", 1, 2], ["merchant", 0, 1]]);
  const groups = bySourceHint(c, "tome");
  assert.equal(groups.length, 1);
  assert.deepEqual([groups[0].name, groups[0].owned, groups[0].total], [TOME, 1, 2]);
});

test("groups narrow to missing and to a search, and empty groups drop out", () => {
  const c = readCollection(catalog, [1]);
  const mounts = c.categories[0].groups;
  assert.deepEqual(filterGroups(mounts, "missing", "").map((g) => [g.name, g.items.length]), [["Horses", 1], ["Wolves", 1]]);
  // The search reads the name and the source line.
  assert.deepEqual(filterGroups(mounts, "all", "atronach").map((g) => g.items.map((i) => i.name)), [["Storm Atronach Wolf"]]);
  assert.deepEqual(filterGroups(mounts, "all", "tamriel tome").map((g) => g.items.map((i) => i.name)), [["Nightmare Courser"], ["Storm Atronach Wolf"]]);
  assert.deepEqual(filterGroups(mounts, "owned", "wolf"), []);
});

test("inside a group: unlocked first, then the game's sort order, then name", () => {
  const c = readCollection(
    [
      { collectibleId: 1, name: "Zebra Horse", category: "Mounts", order: 1, sortOrder: 5 },
      { collectibleId: 2, name: "Bay Horse", category: "Mounts", order: 2, sortOrder: 5 },
      { collectibleId: 3, name: "Old Horse", category: "Mounts", order: 3, sortOrder: 1 },
      { collectibleId: 4, name: "Owned Horse", category: "Mounts", order: 4, sortOrder: 9 },
    ],
    [4],
  );
  assert.deepEqual(c.categories[0].groups[0].items.map((i) => i.name), ["Owned Horse", "Old Horse", "Bay Horse", "Zebra Horse"]);
  // A scan with no sort order keeps the order it was read in.
  const old = readCollection([{ collectibleId: 1, name: "Zebra", category: "Pets", order: 1 }, { collectibleId: 2, name: "Ant", category: "Pets", order: 2 }], []);
  assert.deepEqual(old.categories[0].groups[0].items.map((i) => i.name), ["Zebra", "Ant"]);
});

test("the Library keeps what the game's window hides until owned", () => {
  assert.equal(readCollection(catalog, [], { everything: true }).total, 5);
  assert.equal(readCollection(catalog, []).total, 4);
});

test("one-item groups are gathered at the end, and a lone one is left alone", () => {
  const mounts = readCollection(
    [
      { collectibleId: 1, name: "A", category: "Mounts", subcategory: "Horses", order: 1 },
      { collectibleId: 2, name: "B", category: "Mounts", subcategory: "Horses", order: 2 },
      { collectibleId: 3, name: "C", category: "Mounts", subcategory: "Deer", order: 3 },
      { collectibleId: 4, name: "D", category: "Mounts", subcategory: "Elephants", order: 4 },
    ],
    [4],
  ).categories[0].groups;
  const folded = foldSingles(mounts);
  assert.deepEqual(folded.map((g) => [g.name, g.owned, g.total]), [["Horses", 0, 2], [OTHERS, 1, 2]]);
  assert.deepEqual(folded[1].items.map((i) => i.subcategory), ["Deer", "Elephants"]);
  assert.deepEqual(foldSingles(mounts.slice(0, 2)).map((g) => g.name), ["Horses", "Deer"]);
});
