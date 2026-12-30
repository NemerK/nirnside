import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { DEFAULT_LOOK, LOOKS, LOOKS_IN_MENU, LOOK_COOKIE, LOOK_ROOTS, isLookId, lookFrontDoor, lookHref, looksInMenu, menuPref } from "./looks";
import { DEFAULT_PREFERENCES } from "./prefs/list";

test("the front door sends a remembered look to its own home, and leaves Atlas and a first visit alone", () => {
  assert.equal(lookFrontDoor("orrery"), "/orrery");
  assert.equal(lookFrontDoor("party"), "/party");
  assert.equal(lookFrontDoor("lorebook"), "/lorebook");
  assert.equal(lookFrontDoor("inkwash"), "/inkwash");
  assert.equal(lookFrontDoor("aether"), "/aether");
  assert.equal(lookFrontDoor("atlas"), null);
  assert.equal(lookFrontDoor(null), null);
});

test("every look but Atlas lives under an address of its own, and has its pages there", async () => {
  const { existsSync } = await import("node:fs");
  assert.deepEqual([...LOOK_ROOTS].sort(), ["aether", "aspect", "inkwash", "lorebook", "metro", "orrery", "party", "prism", "pulsar"]);
  for (const root of LOOK_ROOTS) {
    for (const page of ["page.tsx", "layout.tsx", "dailies/page.tsx", "setup/page.tsx", "c/[id]/page.tsx", "library/page.tsx"]) {
      assert.ok(existsSync(`src/app/(${root})/${root}/${page}`), `${root} has no ${page}`);
    }
  }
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

test("somebody who never chose a look opens in Orrery", () => {
  assert.equal(DEFAULT_LOOK, "orrery");
  assert.equal(lookFrontDoor(DEFAULT_LOOK), "/orrery");
});

test("the Look menu offers the looks chosen, and always the one in use", () => {
  const ids = (current: Parameters<typeof looksInMenu>[0], prefs: Record<string, boolean> | null) => looksInMenu(current, prefs).map((l) => l.id);
  // Until the choices are known, and for somebody who never chose: Prism, Aspect, Aether and Orrery.
  assert.deepEqual(ids("orrery", null), ["prism", "aspect", "aether", "orrery"]);
  assert.deepEqual(ids("orrery", DEFAULT_PREFERENCES), ["prism", "aspect", "aether", "orrery"]);
  // A look left out of the menu is still in its own menu while it is worn.
  assert.deepEqual(ids("lorebook", null), ["prism", "aspect", "aether", "lorebook", "orrery"]);
  assert.deepEqual(ids("metro", null), ["prism", "aspect", "metro", "aether", "orrery"], "a look left out of the menu is still in its own");
  assert.deepEqual(ids("aether", { menuPrism: false, menuAspect: false, menuOrrery: false, menuParty: true }), ["aether", "party"]);
  // Every look has its choice among the player's, with the same default as here.
  for (const l of LOOKS) assert.equal((DEFAULT_PREFERENCES as Record<string, boolean>)[menuPref(l.id)], LOOKS_IN_MENU[l.id], l.id);
});
