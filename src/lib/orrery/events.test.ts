import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Character } from "../snapshot/schema";
import { dialTurn, nextMoment, readSky } from "./events";

// A Monday 10:00 UTC; the EU reset is at 03:00 UTC.
const NOW = 1_764_324_000;
const HOUR = 3600;

function character(extra: Record<string, unknown>): Character {
  return Character.parse({
    id: "c1",
    name: "Asadel",
    class: "Templar",
    race: "Redguard",
    alliance: "Aldmeri Dominion",
    lastSeen: NOW - 2 * HOUR,
    ...extra,
  });
}

const href = (id: string, rest: string) => `/orrery/c/${id}${rest}`;

describe("readSky", () => {
  it("counts research from the save: finished while logged out is ready now, the rest keeps its time", () => {
    const c = character({
      research: {
        crafts: [
          {
            craft: "blacksmithing",
            name: "Blacksmithing",
            maxSlots: 3,
            lines: [
              { name: "Axe", traits: [{ name: "Powered", researching: true, remainingSeconds: HOUR }] },
              { name: "Mace", traits: [{ name: "Charged", researching: true, remainingSeconds: 5 * HOUR }] },
            ],
          },
        ],
      },
    });
    const sky = readSky([c], NOW, "EU", href);
    assert.deepEqual(
      sky.ready.map((e) => [e.kind, e.label, e.at]),
      [["research", "Blacksmithing: Axe, Powered", NOW - HOUR]],
    );
    const mace = sky.upcoming.find((e) => e.label.includes("Mace"));
    assert.equal(mace?.at, NOW + 3 * HOUR);
    assert.equal(mace?.href, "/orrery/c/c1/crafting");
    assert.equal(mace?.craft, "blacksmithing");
  });

  it("always ends with the reset, and places it at the top of the dial", () => {
    const sky = readSky([character({})], NOW, "EU", href);
    const reset = sky.upcoming[sky.upcoming.length - 1];
    assert.equal(reset.kind, "reset");
    assert.equal(reset.at, sky.resetAt);
    assert.equal(sky.resetAt - sky.dayStart, 24 * HOUR);
    assert.equal(dialTurn(sky.resetAt, sky), 0);
    assert.equal(dialTurn(sky.dayStart, sky), 0);
    assert.ok(Math.abs(dialTurn(sky.dayStart + 6 * HOUR, sky) - 0.25) < 1e-9);
  });

  it("takes the riding lesson from the game's own time and leaves out a trained mount", () => {
    const due = character({ riding: { speed: 10, maxSpeed: 60, stamina: 60, maxStamina: 60, capacity: 60, maxCapacity: 60, trainableAt: NOW + 7 * HOUR } });
    const trained = character({ id: "c2", name: "Bjorn", riding: { speed: 60, maxSpeed: 60, stamina: 60, maxStamina: 60, capacity: 60, maxCapacity: 60, trainableAt: NOW + HOUR } });
    const sky = readSky([due, trained], NOW, "EU", href);
    const riding = sky.upcoming.filter((e) => e.kind === "riding");
    assert.deepEqual(riding.map((e) => [e.characterName, e.at]), [["Asadel", NOW + 7 * HOUR]]);
  });

  it("lists a buff running out, not a blessing or one already gone", () => {
    const c = character({
      buffs: [
        { name: "Bloody Mara", endsAt: NOW + 90 * 60 },
        { name: "Boon: The Thief", mundus: true },
        { name: "Old potion", endsAt: NOW - 60 },
      ],
    });
    const sky = readSky([c], NOW, "EU", href);
    assert.deepEqual(
      sky.upcoming.filter((e) => e.kind === "buff").map((e) => [e.label, e.at]),
      [["Bloody Mara runs out", NOW + 90 * 60]],
    );
    assert.equal(sky.ready.length, 0);
  });

  it("orders everything by time across characters", () => {
    const a = character({ buffs: [{ name: "Mara", endsAt: NOW + 2 * HOUR }] });
    const b = character({ id: "c2", name: "Bjorn", buffs: [{ name: "Mara", endsAt: NOW + HOUR }] });
    const sky = readSky([a, b], NOW, "EU", href);
    assert.deepEqual(
      sky.upcoming.map((e) => e.characterName ?? e.kind),
      ["Bjorn", "Asadel", "reset"],
    );
  });
});

describe("nextMoment", () => {
  const research = (remainingSeconds: number) => ({
    crafts: [{ craft: "blacksmithing", name: "Blacksmithing", maxSlots: 3, lines: [{ name: "Axe", traits: [{ name: "Powered", researching: true, remainingSeconds }] }] }],
  });

  it("is the soonest thing still to come: a research finishing before the reset", () => {
    const sky = readSky([character({ research: research(5 * HOUR) })], NOW, "EU", href);
    assert.equal(nextMoment(sky), NOW + 3 * HOUR);
  });

  it("is the reset when nothing comes before it, and never a moment already past", () => {
    const idle = readSky([character({})], NOW, "EU", href);
    assert.equal(nextMoment(idle), idle.resetAt);
    const done = readSky([character({ research: research(HOUR) })], NOW, "EU", href);
    assert.equal(done.ready.length, 1);
    assert.equal(nextMoment(done), done.resetAt);
    assert.ok(nextMoment(done) > NOW);
  });
});
