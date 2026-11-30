import assert from "node:assert/strict";
import { test } from "node:test";
import { haveFilters, haveGroups, haveState, haveTag, haveTally, ownedState } from "./have";

test("a state is all, some or none, and unknown when the save does not say", () => {
  assert.equal(haveState(22, 22), "all");
  assert.equal(haveState(16, 22), "some");
  assert.equal(haveState(0, 22), "none");
  assert.equal(haveState(null, 22), "unknown");
  assert.equal(haveState(0, 0), "unknown");
  assert.equal(ownedState(true), "all");
  assert.equal(ownedState(false), "none");
  assert.equal(ownedState(null), "unknown");
});

test("a tally counts what is had in full and leaves the unknown out", () => {
  assert.deepEqual(haveTally(["all", "all", "some", "none", "unknown"]), { have: 2, partly: 1, total: 4 });
  assert.deepEqual(haveTally([]), { have: 0, partly: 0, total: 0 });
});

test("filters use the list's own words, and partly only when asked", () => {
  assert.deepEqual(haveFilters({ have: "Owned", missing: "Not owned" }).map((f) => f.id), ["have", "missing"]);
  assert.deepEqual(haveFilters({ have: "Complete", partly: "In progress", missing: "Not started" }).map((f) => f.label), ["Complete", "In progress", "Not started"]);
  assert.deepEqual((["all", "some", "none", "unknown"] as const).map(haveTag), ["have", "partly", "missing", "unknown"]);
});

test("groups keep the game's order and count what is had in each", () => {
  const groups = haveGroups([
    { group: "Trials", groupOrder: 5, state: "all" as const },
    { group: "Dungeons", groupOrder: 4, state: "some" as const },
    { group: "Trials", groupOrder: 5, state: "none" as const },
    { group: "Crafted", state: "unknown" as const },
  ]);
  assert.deepEqual(groups.map((g) => [g.name, g.tally.have, g.tally.total]), [["Dungeons", 0, 1], ["Trials", 1, 2], ["Crafted", 0, 0]]);
});
