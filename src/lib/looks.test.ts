import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { LOOKS, LOOK_COOKIE, isLookId, lookFrontDoor, lookHref } from "./looks";

test("the front door sends a remembered look to its own home, and leaves Atlas and a first visit alone", () => {
  assert.equal(lookFrontDoor("orrery"), "/orrery");
  assert.equal(lookFrontDoor("party"), "/party");
  assert.equal(lookFrontDoor("lorebook"), "/lorebook");
  assert.equal(lookFrontDoor("inkwash"), "/inkwash");
  assert.equal(lookFrontDoor("atlas"), null);
  assert.equal(lookFrontDoor(null), null);
});

test("only Nirnside's own looks are remembered", () => {
  assert.deepEqual(LOOKS.map((l) => l.id).filter(isLookId).length, LOOKS.length);
  for (const value of ["ledger", "", "Orrery", null, undefined, 3, { id: "party" }]) assert.equal(isLookId(value), false);
});

test("a look opens its own page for an address from another look", () => {
  const toOrrery = lookHref("/orrery");
  assert.equal(toOrrery("/party/c/7/points?part=group"), "/orrery/c/7/points?part=group");
  assert.equal(toOrrery("/skill-points/7"), "/orrery/c/7/points");
  assert.equal(toOrrery("/orrery/dailies"), "/orrery/dailies");
});

test("the front door's redirect in next.config.ts names the same cookie and the same looks", () => {
  const config = readFileSync("next.config.ts", "utf8");
  const rule = config.match(/key: "([^"]+)", value: "\(\?<look>([a-z|]+)\)"/);
  assert.ok(rule, "no front door rule found");
  assert.equal(rule[1], LOOK_COOKIE);
  assert.deepEqual(rule[2].split("|").sort(), LOOKS.map((l) => l.id).filter((id) => id !== "atlas").sort());
  // Every look's home is its id, which is what the rule's destination relies on.
  for (const l of LOOKS) if (l.id !== "atlas") assert.equal(l.href, `/${l.id}`);
});
