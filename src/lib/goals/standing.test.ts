import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildMatrix } from "./matrix";
import type { ReviewGroup, ReviewTarget } from "./review";
import { characterStanding, isClose, readStanding, stepLine, stepOf, stepWhere, thresholds } from "./standing";
import type { Goal } from "./types";
import type { GoalMarkView } from "./views";

function goal(over: Partial<Goal>): Goal {
  return {
    id: over.target ?? "g",
    domain: "skillline",
    tier: "essential",
    scope: "account",
    characterId: null,
    scopeKey: null,
    target: "Legerdemain",
    targetRank: 14,
    extraRank: 19,
    note: "",
    createdAt: 1,
    ...over,
  };
}

const at = (rank: number, into?: number): GoalMarkView => ({ state: "short", label: "", rank, into });
const reached = (rank: number): GoalMarkView => ({ state: "done", label: "", rank });
const step = (g: Goal, mark: GoalMarkView) => stepOf({ key: g.target, characterId: "a", goal: g, tier: g.tier, mark, cap: 20 })!;

function target(g: Goal, people: [string, GoalMarkView][]): ReviewTarget {
  return {
    goal: g,
    title: g.target,
    audience: "Everyone",
    people: people.map(([id, mark]) => ({ id, name: id, className: "Templar", mark })),
    overridden: [],
    done: 0,
    known: 0,
    unknown: 0,
    complete: false,
  };
}
const groups = (...targets: ReviewTarget[]): ReviewGroup[] => [{ scope: "account", title: "For everyone", targets }];

describe("the two ranks a target asks for", () => {
  it("reads mandatory and the extra rank above it from a mandatory target", () => {
    assert.deepEqual(thresholds(goal({})), { mandatory: 14, extra: 19 });
    assert.deepEqual(thresholds(goal({ extraRank: 0 })), { mandatory: 14, extra: null });
    // An extra rank at or below mandatory is no extra rank.
    assert.deepEqual(thresholds(goal({ extraRank: 14 })), { mandatory: 14, extra: null });
    assert.deepEqual(thresholds(goal({ targetRank: 0, extraRank: 7 })), { mandatory: null, extra: 7 });
  });

  it("treats an extra or completionist target as all extra", () => {
    assert.deepEqual(thresholds(goal({ tier: "optional", targetRank: 7, extraRank: 0 })), { mandatory: null, extra: 7 });
    assert.deepEqual(thresholds(goal({ tier: "completionist", targetRank: 0, extraRank: 10 })), { mandatory: null, extra: 10 });
  });

  it("gives an ability or script one threshold, at its tier", () => {
    assert.deepEqual(thresholds(goal({ domain: "ability", targetRank: 0 }), 4), { mandatory: 4, extra: null });
    assert.deepEqual(thresholds(goal({ domain: "script", tier: "optional", targetRank: 0 })), { mandatory: null, extra: 1 });
  });
});

describe("where one character stands on one target", () => {
  const g = goal({});

  it("tells short of mandatory, mandatory met and complete apart", () => {
    const below = step(g, at(11));
    assert.deepEqual([below.state, below.next, below.left], ["short", "mandatory", 3]);
    // The grid used to call this one met and say no more.
    const between = step(g, reached(17));
    assert.deepEqual([between.state, between.next, between.left], ["mandatory-met", "extra", 2]);
    const all = step(g, reached(19));
    assert.deepEqual([all.state, all.next, all.left], ["complete", null, null]);
    assert.equal(step(g, reached(20)).state, "complete");
  });

  it("keeps a target with only an extra rank short until it is reached, and never mandatory-met", () => {
    const extraOnly = goal({ tier: "optional", target: "Excavation", targetRank: 7, extraRank: 0 });
    assert.deepEqual([step(extraOnly, at(5)).state, step(extraOnly, at(5)).next, step(extraOnly, at(5)).left], ["short", "extra", 2]);
    assert.equal(step(extraOnly, reached(7)).state, "complete");
  });

  it("carries what the save cannot say, and leaves out what does not apply", () => {
    assert.equal(step(g, { state: "undiscovered", label: "" }).state, "undiscovered");
    assert.equal(step(g, { state: "unknown", label: "" }).state, "unknown");
    assert.equal(stepOf({ key: "k", characterId: "a", goal: g, tier: g.tier, mark: { state: "notapplicable", label: "" } }), null);
  });

  it("reads a script as learned or not, with no ranks", () => {
    const script = goal({ domain: "script", target: "Lingering Torment", targetRank: 0, extraRank: 0 });
    const missing = step(script, { state: "short", label: "" });
    assert.deepEqual([missing.state, missing.left], ["short", null]);
    assert.equal(step(script, { state: "done", label: "" }).state, "complete");
  });

  it("calls a step close by the size of the line", () => {
    assert.equal(isClose(step(goal({ targetRank: 10, extraRank: 0 }), at(9))), true);
    assert.equal(isClose(step(goal({ targetRank: 10, extraRank: 0 }), at(8))), false);
    assert.equal(isClose(step(goal({ targetRank: 14, extraRank: 0 }), at(12))), true);
    assert.equal(isClose(step(goal({ targetRank: 50, extraRank: 0 }), at(45))), true);
    assert.equal(isClose(step(goal({ targetRank: 50, extraRank: 0 }), at(44))), false);
    assert.equal(isClose(step(g, { state: "undiscovered", label: "" })), false);
    assert.equal(isClose(step(g, reached(19))), false);
  });

  it("says what is next in words", () => {
    assert.equal(stepLine(step(g, at(11))), "3 ranks to mandatory 14");
    assert.equal(stepLine(step(g, reached(18))), "1 rank to extra 19");
    assert.equal(stepLine(step(g, reached(19))), "Done");
    assert.equal(stepLine(step(g, { state: "undiscovered", label: "" })), "Not discovered");
  });
});

describe("the account against the plan", () => {
  const leger = goal({});
  const mages = goal({ target: "Mages Guild", targetRank: 10, extraRank: 0 });
  const soul = goal({ tier: "optional", target: "Soul Magic", targetRank: 6, extraRank: 0 });
  // Nine more mandatory lines that everyone but Di has finished, so one line left is "almost there".
  const filler = Array.from({ length: 9 }, (_, i) => goal({ target: `Line ${i}`, targetRank: 50, extraRank: 0 }));
  const rows = buildMatrix(
    groups(
      target(leger, [["ann", reached(19)], ["bo", reached(15)], ["cy", at(12, 0.5)], ["di", { state: "undiscovered", label: "" }]]),
      target(mages, [["ann", reached(10)], ["bo", reached(10)], ["cy", at(9)], ["di", at(2)]]),
      target(soul, [["ann", reached(6)], ["bo", at(1)], ["cy", at(1)], ["di", at(1)]]),
      ...filler.map((g) => target(g, [["ann", reached(50)], ["bo", reached(50)], ["cy", reached(50)], ["di", at(10)], ["fay", reached(50)]])),
    ),
  );
  const people = ["ann", "bo", "cy", "di", "eve", "fay"].map((id) => ({ id }));
  const account = readStanding(rows, people, new Map([["legerdemain", 20]]));
  const of = (id: string) => account.byCharacter.get(id)!;

  it("counts mandatory and extra apart for each character", () => {
    assert.deepEqual([of("ann").mandatory, of("ann").extra], [{ met: 11, total: 11 }, { met: 2, total: 2 }]);
    // Bo has reached every mandatory rank; Legerdemain's extra and Soul Magic are left.
    assert.deepEqual([of("bo").mandatory, of("bo").extra], [{ met: 11, total: 11 }, { met: 0, total: 2 }]);
    assert.deepEqual([of("cy").mandatory, of("cy").extra], [{ met: 9, total: 11 }, { met: 0, total: 2 }]);
  });

  it("gives each character a status", () => {
    assert.equal(of("ann").status, "complete");
    assert.equal(of("bo").status, "mandatory-done");
    // Cy has 9 of 11 mandatory targets: short of nine in ten.
    assert.equal(of("cy").status, "working");
    assert.equal(of("di").status, "working");
    assert.equal(of("eve").status, "none");
    // Fay is covered by nine targets and has them all.
    assert.equal(of("fay").status, "complete");
    assert.deepEqual(account.characters, { complete: 2, "mandatory-done": 1, close: 0, working: 2, none: 1 });
  });

  it("calls a character almost there with nine in ten mandatory targets reached", () => {
    const ten = Array.from({ length: 10 }, (_, i) => goal({ target: `Ten ${i}`, targetRank: 10, extraRank: 0 }));
    const near = readStanding(buildMatrix(groups(...ten.map((g, i) => target(g, [["gil", i === 0 ? at(2) : reached(10)]])))), [{ id: "gil" }]);
    assert.equal(near.byCharacter.get("gil")!.status, "close");
  });

  it("adds up the ranks left to each threshold, on lines the save has a rank for", () => {
    // Bo: Legerdemain 15 to 19 is 4, Soul Magic 1 to 6 is 5.
    assert.deepEqual(of("bo").ranksLeft, { mandatory: 0, extra: 9 });
    // Cy: 2 + 1 to mandatory; then 5 more on Legerdemain (14 to 19) and 5 on Soul Magic.
    assert.deepEqual(of("cy").ranksLeft, { mandatory: 3, extra: 10 });
    // Di's Legerdemain is not discovered, so it has no rank to count from: 8 on Mages Guild, 40 on each of nine lines.
    assert.equal(of("di").ranksLeft.mandatory, 8 + 9 * 40);
  });

  it("puts mandatory work first and the nearest first", () => {
    assert.deepEqual(of("cy").open.map((s) => s.name), ["Mages Guild", "Legerdemain", "Soul Magic"]);
    assert.deepEqual(account.close.map((s) => `${s.characterId} ${s.name}`), ["cy Mages Guild", "cy Legerdemain"]);
  });

  it("rolls each line up by who is where", () => {
    const line = account.lines.find((l) => l.name === "Legerdemain")!;
    assert.deepEqual([line.mandatory, line.extra], [14, 19]);
    assert.deepEqual([line.complete, line.mandatoryMet, line.short, line.undiscovered], [1, 1, 1, 1]);
    assert.deepEqual(line.open.map((s) => s.characterId), ["cy", "di", "bo"]);
    assert.equal(line.steps[0].cap, 20);
  });

  it("reads one character from their steps as it reads them in the account", () => {
    for (const id of ["bo", "cy", "di"]) {
      const inAccount = of(id);
      const alone = characterStanding(id, inAccount.steps);
      assert.deepEqual([alone.status, alone.mandatory, alone.extra, alone.ranksLeft], [inAccount.status, inAccount.mandatory, inAccount.extra, inAccount.ranksLeft]);
      assert.deepEqual(alone.open.map((s) => s.name), inAccount.open.map((s) => s.name));
    }
    assert.equal(characterStanding("nobody", []).status, "none");
  });

  it("sums the account", () => {
    assert.deepEqual(account.mandatory, { met: 40, total: 53 });
    assert.deepEqual(account.extra, { met: 2, total: 8 });
  });
});

describe("an ability not purchased", () => {
  const ability = goal({ domain: "ability", target: "Focused Charge", targetRank: 1, extraRank: undefined });
  // As the Planner's marks give it: a rank the game remembers, a need, and the save's own "not purchased".
  const remembered: GoalMarkView = { state: "short", label: "", rank: 4, need: 4, notPurchased: true };
  const never: GoalMarkView = { state: "short", label: "", rank: 0, need: 1, notPurchased: true };

  it("is short with no rank, and is never one rank from done", () => {
    for (const mark of [remembered, never]) {
      const s = step(ability, mark);
      assert.equal(s.state, "short");
      assert.equal(s.rank, null);
      assert.equal(s.left, null);
      assert.equal(s.notPurchased, true);
      assert.equal(isClose(s), false);
      assert.equal(stepLine(s), "Not purchased");
      assert.equal(stepWhere(s), "not purchased");
    }
  });

  it("purchased, it is a matter of ranks again", () => {
    const s = step(goal({ domain: "ability", target: "Spear Wall", targetRank: 0 }), { state: "short", label: "", rank: 1, need: 2 });
    assert.equal(s.left, 1);
    assert.equal(stepWhere(s), "1 → 2");
    assert.equal(stepWhere(s, "→"), "1→2");
  });

  it("says where a line stands the same way", () => {
    assert.equal(stepWhere(step(goal({}), at(9))), "9 → 14");
    assert.equal(stepWhere(step(goal({}), { state: "undiscovered", label: "" })), "not discovered");
    assert.equal(stepWhere(step(goal({}), { state: "unknown", label: "" })), "no save");
  });
});
