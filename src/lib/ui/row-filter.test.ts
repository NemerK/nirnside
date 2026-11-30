import { test } from "node:test";
import assert from "node:assert/strict";
import { filterCounts, filterRows, rowText } from "./row-filter";

const rows = [
  { key: "a", sort: ["Bastian Hallix", 20, "Bastian's Insight"], tags: ["complete"] },
  { key: "b", sort: ["Mirri Elendis", 7, null], tags: ["incomplete", "keepsake"] },
  { key: "c", sort: ["Ember", null, null], tags: ["incomplete"], text: "Ember Khajiit Sorcerer" },
];

test("a filter keeps the rows tagged with it; none keeps all", () => {
  assert.deepEqual(filterRows(rows, "incomplete", "").map((r) => r.key), ["b", "c"]);
  assert.deepEqual(filterRows(rows, null, "").map((r) => r.key), ["a", "b", "c"]);
});

test("a search needs every word, in the row's text or its own search text, whatever the case", () => {
  assert.deepEqual(filterRows(rows, null, "bastian INSIGHT").map((r) => r.key), ["a"]);
  assert.deepEqual(filterRows(rows, null, "sorcerer").map((r) => r.key), ["c"]);
  assert.deepEqual(filterRows(rows, "incomplete", "mirri").map((r) => r.key), ["b"]);
  assert.deepEqual(filterRows(rows, "complete", "mirri"), []);
  assert.equal(rowText(rows[0]), "bastian hallix bastian's insight");
});

test("a filter no row belongs under is not offered", () => {
  const counts = filterCounts(rows, [
    { id: "incomplete", label: "Not complete" },
    { id: "complete", label: "Complete" },
    { id: "unrecruited", label: "Not recruited" },
  ]);
  assert.deepEqual(counts.map((c) => [c.id, c.count]), [["incomplete", 2], ["complete", 1]]);
});
