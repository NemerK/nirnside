import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildLineGrid, cellFill, effectiveLineTarget } from "./grid";
import type { Goal, GoalSubject, LineMeta } from "../goals/types";

function subject(over: Partial<GoalSubject>): GoalSubject {
  return {
    id: "a",
    name: "A",
    className: "Nightblade",
    lastSeen: 100,
    skillLines: [],
    scribingScripts: [],
    isVampire: false,
    isWerewolf: false,
    roleIds: [],
    full: true,
    ...over,
  };
}

function goal(over: Partial<Goal>): Goal {
  return {
    id: "g",
    domain: "skillline",
    tier: "essential",
    scope: "account",
    characterId: null,
    scopeKey: null,
    target: "Assault",
    targetRank: 10,
    extraRank: 0,
    note: "",
    createdAt: 1,
    ...over,
  };
}

const lines = [
  { name: "Assassination", category: "Class", className: "Nightblade", maxRank: 50, icon: null },
  { name: "Ardent Flame", category: "Class", className: "Dragonknight", maxRank: 50, icon: null },
  { name: "Assault", category: "Alliance War", className: null, maxRank: 10, icon: null },
  { name: "Two Handed", category: "Weapon", className: null, maxRank: 50, icon: null },
];
const lineIndex: [string, LineMeta][] = [
  ["assassination", { category: "Class", className: "Nightblade" }],
  ["ardent flame", { category: "Class", className: "Dragonknight" }],
];

describe("effectiveLineTarget", () => {
  const nb = subject({ id: "nb", roleIds: ["tank"] });

  it("prefers the most specific scope", () => {
    const goals = [
      goal({ id: "acct", targetRank: 10 }),
      goal({ id: "mine", scope: "character", characterId: "nb", targetRank: 6 }),
    ];
    assert.equal(effectiveLineTarget(goals, nb, "Assault")?.goalId, "mine");
  });

  it("takes the higher rank between equally specific targets", () => {
    const goals = [
      goal({ id: "role", scope: "role", scopeKey: "tank", targetRank: 4 }),
      goal({ id: "class", scope: "class", scopeKey: "Nightblade", targetRank: 8 }),
    ];
    assert.equal(effectiveLineTarget(goals, nb, "Assault")?.goalId, "class");
  });

  it("ignores targets for someone else", () => {
    const goals = [goal({ scope: "character", characterId: "other" })];
    assert.equal(effectiveLineTarget(goals, nb, "Assault"), null);
  });
});

describe("buildLineGrid", () => {
  const nb = subject({
    id: "nb",
    skillLines: [
      { name: "Assassination", rank: 50, abilities: [] },
      { name: "Assault", rank: 6, abilities: [] },
    ],
  });
  const fresh = subject({ id: "new", name: "New", className: "Nightblade", lastSeen: null });

  it("leaves out class lines nobody on the roster plays", () => {
    const grid = buildLineGrid({ subjects: [nb], lines, lineIndex, goals: [] });
    const names = grid.groups.flatMap((g) => g.rows.map((r) => r.name));
    assert.ok(names.includes("Assassination"));
    assert.ok(!names.includes("Ardent Flame"));
  });

  it("carries a character's skills done on the lines they have, and nowhere else", () => {
    const asked: string[] = [];
    const grid = buildLineGrid({
      subjects: [nb, fresh],
      lines,
      lineIndex,
      goals: [],
      skillsDone: (id, line) => {
        asked.push(`${id}:${line}`);
        return line === "Assassination" ? { done: 9, total: 9 } : line === "Assault" ? { done: 0, total: 0 } : undefined;
      },
    });
    const row = (name: string) => grid.groups.flatMap((g) => g.rows).find((r) => r.name === name)!;
    assert.equal(grid.planTicks, false);
    assert.equal(row("Assassination").cells[0].tick?.complete, true);
    assert.equal(row("Assassination").cells[0].tick?.words, "All 9 skills at their last rank in every form");
    // A line with no skill to level carries no tick.
    assert.equal(row("Assault").cells[0].tick, undefined);
    // A character no save has scanned has no rank on the line, so nothing is asked or shown for them.
    assert.equal(row("Assassination").cells[1].tick, undefined);
    assert.ok(asked.every((a) => a.startsWith("nb:")), asked.join(", "));
    // Without the lookup the grid is as it was.
    const plain = buildLineGrid({ subjects: [nb], lines, lineIndex, goals: [] });
    assert.equal(plain.groups.flatMap((g) => g.rows).every((r) => r.cells.every((c) => c.tick === undefined)), true);
  });

  it("counts the plan into the ticks only when asked to (Setup's planTicks)", () => {
    // Assault at rank 6 with two of its five skills done; Assassination at its last rank with one skill short.
    const skillsDone = (_id: string, line: string) => (line === "Assault" ? { done: 2, total: 5 } : line === "Assassination" ? { done: 8, total: 9 } : undefined);
    const goals = [goal({ targetRank: 6 })];
    const tickOf = (planTicks: boolean, name: string) =>
      buildLineGrid({ subjects: [nb], lines, lineIndex, goals, skillsDone, planTicks })
        .groups.flatMap((g) => g.rows)
        .find((r) => r.name === name)!.cells[0].tick;
    // By default: the skills alone, whatever the plan says.
    assert.equal(tickOf(false, "Assault")?.complete, false);
    assert.equal(tickOf(false, "Assault")?.words, "2 of 5 skills at their last rank in every form");
    // With the plan: Assault's mandatory rank 6 is reached, so it is ticked.
    assert.equal(tickOf(true, "Assault")?.complete, true);
    assert.equal(tickOf(true, "Assault")?.words, "Complete: mandatory rank 6 reached");
    // No target on Assassination: its last rank and every skill, and one is short.
    assert.equal(tickOf(true, "Assassination")?.complete, false);
    assert.equal(buildLineGrid({ subjects: [nb], lines, lineIndex, goals, skillsDone, planTicks: true }).planTicks, true);
  });

  it("orders class groups before weapon and alliance war", () => {
    const grid = buildLineGrid({ subjects: [nb], lines, lineIndex, goals: [] });
    assert.deepEqual(
      grid.groups.map((g) => g.title),
      ["Nightblade", "Weapon", "Alliance War"],
    );
  });

  it("judges done against the target when one applies, the cap otherwise", () => {
    const noGoal = buildLineGrid({ subjects: [nb], lines, lineIndex, goals: [] });
    const assault = noGoal.groups.flatMap((g) => g.rows).find((r) => r.name === "Assault")!;
    assert.equal(assault.cells[0].state, "short");

    const withGoal = buildLineGrid({ subjects: [nb], lines, lineIndex, goals: [goal({ targetRank: 5 })] });
    const met = withGoal.groups.flatMap((g) => g.rows).find((r) => r.name === "Assault")!;
    assert.equal(met.cells[0].state, "done");
    assert.equal(met.targeted, true);
  });

  it("is not done at the mandatory rank while an extra rank is ahead", () => {
    // Assault is at rank 7 on this character (see the fixture).
    const cellWith = (g: Partial<Goal>) =>
      buildLineGrid({ subjects: [nb], lines, lineIndex, goals: [goal(g)] })
        .groups.flatMap((x) => x.rows)
        .find((r) => r.name === "Assault")!.cells[0];
    const rank = cellWith({ targetRank: 1 }).rank!;
    const between = cellWith({ targetRank: rank, extraRank: rank + 2 });
    assert.equal(between.state, "short");
    assert.equal(between.atMandatory, true);
    assert.equal(cellFill(between, 50), rank / (rank + 2));
    const below = cellWith({ targetRank: rank + 1, extraRank: rank + 2 });
    assert.equal(below.state, "short");
    assert.equal(below.atMandatory, undefined);
    assert.equal(cellWith({ targetRank: rank - 1, extraRank: rank }).state, "done");
  });

  it("marks undiscovered, unknown and complete honestly", () => {
    const grid = buildLineGrid({ subjects: [nb, fresh], lines, lineIndex, goals: [] });
    const rows = grid.groups.flatMap((g) => g.rows);
    const twoHanded = rows.find((r) => r.name === "Two Handed")!;
    assert.equal(twoHanded.cells[0].state, "undiscovered");
    assert.equal(twoHanded.cells[1].state, "unknown");
    const assassination = rows.find((r) => r.name === "Assassination")!;
    assert.equal(assassination.complete, false, "an unscanned character keeps the row open");
  });

  it("calls a line at its cap done when no target applies", () => {
    const grid = buildLineGrid({ subjects: [nb], lines, lineIndex, goals: [] });
    const assassination = grid.groups.flatMap((g) => g.rows).find((r) => r.name === "Assassination")!;
    assert.equal(assassination.cells[0].state, "done");
    assert.equal(assassination.complete, true);
  });
});

describe("subclassed lines", () => {
  it("shows the real rank on another class's line without counting it towards targets", () => {
    const nb = subject({ id: "nb", skillLines: [{ name: "Ardent Flame", rank: 38, abilities: [] }] });
    const dk = subject({ id: "dk", className: "Dragonknight", skillLines: [{ name: "Ardent Flame", rank: 50, abilities: [] }] });
    const grid = buildLineGrid({ subjects: [nb, dk], lines, lineIndex, goals: [] });
    const row = grid.groups.flatMap((g) => g.rows).find((r) => r.name === "Ardent Flame")!;
    assert.equal(row.cells[0].state, "short");
    assert.equal(row.cells[0].rank, 38);
    assert.equal(row.cells[0].subclassed, true);
    assert.equal(row.complete, true, "the subclass cell doesn't hold the row open");
  });
});

describe("cellFill", () => {
  it("fills towards the target, else the cap", () => {
    assert.equal(cellFill({ state: "short", rank: 25, target: null }, 50), 0.5);
    assert.equal(
      cellFill({ state: "short", rank: 5, target: { goalId: "g", scope: "account", rank: 10, extra: 0 } }, 50),
      0.5,
    );
    assert.equal(cellFill({ state: "done", rank: 50, target: null }, 50), 1);
    assert.equal(cellFill({ state: "undiscovered", rank: null, target: null }, 50), 0);
  });
});
