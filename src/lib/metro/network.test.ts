import assert from "node:assert/strict";
import { test } from "node:test";
import { layNetwork, NETWORK_WIDTH, whereOn, type MetroLine } from "./network";

const lines: MetroLine[] = [
  { id: "account", name: "Account line", stations: ["inventory", "collections", "dailies"].map((s) => ({ href: `/metro/${s}`, label: s })) },
  {
    id: "characters",
    name: "Characters line",
    stations: [
      { href: "/metro/characters", label: "Roster" },
      { href: "/metro/knowledge", label: "Craft" },
      ...Array.from({ length: 20 }, (_, i) => ({ href: `/metro/c/${i}`, label: `C${i}`, minor: true })),
    ],
  },
  { id: "planning", name: "Planning line", stations: [{ href: "/metro/planner", label: "Planner" }] },
  { id: "empty", name: "Nowhere line", stations: [] },
];

test("every line leaves Central on a diagonal and runs level; a line with no station is not drawn", () => {
  const map = layNetwork(lines);
  assert.equal(map.lines.length, 3);
  assert.equal(map.hub.y, map.lines[1].y, "the middle line passes straight through Central");
  for (const l of map.lines) {
    const [, hx, hy, tx, ty] = /^M ([\d.]+) ([\d.]+) L ([\d.]+) ([\d.]+) L/.exec(l.d)!.map(Number);
    assert.equal(hx, map.hub.x);
    assert.equal(hy, map.hub.y);
    assert.equal(ty, l.y);
    assert.ok(Math.abs(Math.abs(tx - hx) - Math.abs(ty - hy)) < 0.2, "45 degrees");
    assert.ok(l.stations[0].x > tx, "level before its first station");
  }
});

test("the stations of all lines stand in the same columns, and the longest line fits the map", () => {
  const map = layNetwork(lines);
  assert.equal(map.lines[0].stations[0].x, map.lines[1].stations[0].x);
  assert.equal(map.lines[0].stations[2].x, map.lines[1].stations[2].x);
  const last = map.lines[1].stations.at(-1)!;
  assert.ok(last.x <= NETWORK_WIDTH - 40, String(last.x));
  const step = map.lines[1].stations[1].x - map.lines[1].stations[0].x;
  assert.ok(step >= 30, `stations ${step} apart`);
});

test("a page stands at its station, a character's tab at that character's stop, with the neighbours on its line", () => {
  const at = whereOn(lines, "/metro/collections?tab=styles");
  assert.equal(at?.station.label, "collections");
  assert.equal(at?.before?.label, "inventory");
  assert.equal(at?.after?.label, "dailies");
  const who = whereOn(lines, "/metro/c/0/skills");
  assert.equal(who?.station.label, "C0");
  assert.equal(who?.before?.label, "Craft");
  assert.equal(who?.line.id, "characters");
  assert.equal(whereOn(lines, "/metro/planner")?.after, null);
  assert.equal(whereOn(lines, "/metro"), null);
});
