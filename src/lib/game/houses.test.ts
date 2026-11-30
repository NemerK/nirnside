import { test } from "node:test";
import assert from "node:assert/strict";
import { houseTotals, readHouses } from "./houses";

const catalog = [
  { collectibleId: 1090, name: "Snugpod", zone: "Grahtwood", houseType: "Staple", hint: "Available for purchase.", limits: { traditional: 200, special: 4 }, purchasable: true },
  { collectibleId: 1100, name: "Alinor Crest Townhouse", zone: "Summerset", houseType: "None", limits: { traditional: 0 } },
];

test("every catalog house is listed, owned ones marked and leading", () => {
  const rows = readHouses(catalog, [{ collectibleId: 1100, name: "Alinor Crest Townhouse", primary: true }]);
  assert.deepEqual(rows.map((r) => [r.name, r.owned, r.primary]), [
    ["Alinor Crest Townhouse", true, true],
    ["Snugpod", false, false],
  ]);
  assert.equal(rows[1].source, "Available for purchase.");
  assert.equal(rows[1].size, 200);
  assert.deepEqual(rows[1].limits.map((l) => l.label), ["Traditional furnishings", "Special furnishings"]);
});

test("the game's None class and empty limits show as nothing", () => {
  const [house] = readHouses([catalog[1]], []);
  assert.equal(house.type, null);
  assert.equal(house.size, null);
  assert.deepEqual(house.limits, []);
});

test("an owned house the catalog hasn't scanned keeps its saved name and place", () => {
  const rows = readHouses([], [{ collectibleId: 7, name: "Mara's Kiss Public House", location: "The Rift" }]);
  assert.equal(rows[0].catalogued, false);
  assert.equal(rows[0].zone, "The Rift");
  assert.deepEqual(houseTotals(rows), { total: 1, owned: 1, catalogued: 0 });
});
