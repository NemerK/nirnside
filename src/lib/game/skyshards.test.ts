import assert from "node:assert/strict";
import { test } from "node:test";
import { readSkyshards, skyshardZoneTags } from "./skyshards";

const index = [
  { zoneId: 3, zone: "Glenumbra", shards: [{ id: 1, hint: "Search near the cemetery." }, { id: 2, hint: "Atop a tower." }, { id: 3 }, { id: 4, hint: " " }] },
  { zoneId: 19, zone: "Stormhaven", shards: [{ id: 10 }, { id: 11 }] },
  { zoneId: 20, zone: "Rivenspire", shards: [{ id: 20 }, { id: 21 }, { id: 22 }] },
  { zoneId: 99, zone: "Empty", shards: [] },
];

test("zones count what a character has absorbed, and the points that makes", () => {
  const r = readSkyshards(index, { skyshardsAcquired: [1, 3, 10, 11], skyshardsSeen: [4], skyshards: 1 }, 3);
  assert.equal(r.known, true);
  assert.deepEqual([r.absorbed, r.total, r.zonesComplete], [4, 9, 1]);
  assert.deepEqual([r.points, r.pointsTotal, r.toNextPoint], [1, 3, 2]);
  // Closest to done first, complete zones last.
  assert.deepEqual(r.zones.map((z) => [z.name, z.absorbed, z.total]), [["Glenumbra", 2, 4], ["Rivenspire", 0, 3], ["Stormhaven", 2, 2]]);
  // What is left leads, seen before never seen; a blank hint is no hint.
  assert.deepEqual(r.zones[0].shards.map((s) => [s.id, s.state, s.hint]), [
    [4, "seen", null],
    [2, "missing", "Atop a tower."],
    [1, "absorbed", "Search near the cemetery."],
    [3, "absorbed", null],
  ]);
  assert.deepEqual(r.zones.map(skyshardZoneTags), [["left", "seen"], ["left"], ["done"]]);
});

test("the game's own count of pieces held decides the next point", () => {
  // Five absorbed would leave two pieces, but the game says none are held (a point was made another way round).
  assert.equal(readSkyshards(index, { skyshardsAcquired: [1, 2, 3, 4, 10], skyshards: 0 }, 3).toNextPoint, 3);
  assert.equal(readSkyshards(index, { skyshardsAcquired: [1, 2, 3, 4, 10] }, 3).toNextPoint, 1);
  // Nothing left to find: nothing to the next point.
  assert.equal(readSkyshards(index, { skyshardsAcquired: [1, 2, 3, 4, 10, 11, 20, 21, 22], skyshards: 0 }, 3).toNextPoint, 0);
});

test("a save with no list is not read, never none", () => {
  const r = readSkyshards(index, { skyshards: 2 }, 3);
  assert.equal(r.known, false);
  assert.equal(readSkyshards(index, { skyshardsAcquired: [] }, 3).known, true);
  assert.equal(readSkyshards(null, { skyshardsAcquired: [1] }, 3).total, 0);
});
