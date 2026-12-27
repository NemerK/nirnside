import { test } from "node:test";
import assert from "node:assert/strict";

import { lineComplete, lineCompleteParts, lineCompleteState, lineCompleteWords, lineTick } from "./complete";
import { thresholds } from "../goals/standing";

// Owner, 27 December 2026: "if it's in plan then extra > mandatory > max
// skill line level plus its abilities."

const all = { done: 6, total: 6 };
const five = { done: 5, total: 6 };

test("an extra rank in the plan decides: complete at it, and not at the mandatory rank below", () => {
  const short = lineComplete({ rank: 20, cap: 50, mandatory: 20, extra: 30, skills: all });
  assert.equal(short.complete, false);
  assert.equal(short.by, "extra");
  assert.equal(short.asked, 30);
  assert.equal(lineCompleteState(short), "some");
  assert.equal(lineCompleteWords(short), "Mandatory rank 20 reached, extra rank 30 ahead (rank 20)");
  const done = lineComplete({ rank: 30, cap: 50, mandatory: 20, extra: 30, skills: five });
  assert.equal(done.complete, true, "the plan's rank is reached: the line's skills are not asked for as well");
  assert.equal(lineCompleteState(done), "all");
  assert.equal(lineCompleteWords(done), "Complete: extra rank 30 reached");
  // An extra target alone (no mandatory rank under it).
  const alone = lineComplete({ rank: 12, cap: 50, mandatory: null, extra: 30 });
  assert.equal(alone.complete, false);
  assert.equal(lineCompleteWords(alone), "Rank 12 of 30 planned (extra)");
  assert.deepEqual(lineCompleteParts(alone), { have: 12, total: 30 });
});

test("a mandatory rank alone decides where no extra is set", () => {
  const done = lineComplete({ rank: 20, cap: 50, mandatory: 20, skills: { done: 0, total: 6 } });
  assert.equal(done.complete, true);
  assert.equal(done.by, "mandatory");
  assert.equal(lineCompleteWords(done), "Complete: mandatory rank 20 reached");
  const short = lineComplete({ rank: 19, cap: 50, mandatory: 20 });
  assert.equal(short.complete, false);
  assert.equal(lineCompleteWords(short), "Rank 19 of 20 planned (mandatory)");
  // An extra rank that is not above the mandatory one is no extra rank.
  assert.equal(lineComplete({ rank: 20, cap: 50, mandatory: 20, extra: 20 }).by, "mandatory");
  assert.equal(lineComplete({ rank: 20, cap: 50, mandatory: 20, extra: 0 }).complete, true);
});

test("no plan: the line's last rank and every one of its skills", () => {
  const done = lineComplete({ rank: 50, cap: 50, skills: all });
  assert.equal(done.complete, true);
  assert.equal(done.by, "last-rank");
  assert.equal(lineCompleteWords(done), "Complete: last rank 50, all 6 skills done in every form");
  const skillsShort = lineComplete({ rank: 50, cap: 50, skills: five });
  assert.equal(skillsShort.complete, false, "at its last rank with a morph to level is not complete");
  assert.equal(lineCompleteWords(skillsShort), "Last rank 50 reached, 5 of 6 skills done in every form");
  assert.deepEqual(lineCompleteParts(skillsShort), { have: 6, total: 7 });
  const rankShort = lineComplete({ rank: 49, cap: 50, skills: all });
  assert.equal(rankShort.complete, false, "every skill done below the last rank is not complete");
  assert.equal(lineCompleteState(rankShort), "some", "and is never drawn as complete");
  assert.equal(lineCompleteWords(rankShort), "Rank 49 of 50, all 6 skills done in every form");
  const fresh = lineComplete({ rank: 3, cap: 50, skills: { done: 0, total: 6 } });
  assert.equal(lineCompleteState(fresh), "none");
});

test("no plan, and a line of passives alone: its last rank is all there is", () => {
  const craft = lineComplete({ rank: 50, cap: 50, skills: { done: 0, total: 0 } });
  assert.equal(craft.complete, true);
  assert.equal(lineCompleteWords(craft), "Complete: last rank 50 reached");
  const short = lineComplete({ rank: 19, cap: 20, skills: null });
  assert.equal(short.complete, false);
  assert.equal(lineCompleteWords(short), "Rank 19 of 20");
  assert.deepEqual(lineCompleteParts(short), { have: 19, total: 20 });
});

test("what cannot be said is not said", () => {
  const noCap = lineComplete({ rank: 7, cap: null, skills: all });
  assert.equal(noCap.complete, null, "no plan and no last rank known");
  assert.equal(lineCompleteState(noCap), "unknown");
  assert.equal(lineCompleteParts(noCap), null);
  assert.equal(lineComplete({ rank: null, cap: 50, mandatory: 20 }).complete, null, "no rank in a save");
  // With a plan the line's own last rank is not needed.
  assert.equal(lineComplete({ rank: 20, cap: null, mandatory: 20 }).complete, true);
});

test("the ranks are the Planner's own: a target's thresholds decide the same way", () => {
  const goal = (tier: "essential" | "optional", targetRank: number, extraRank = 0) => thresholds({ domain: "skillline", tier, targetRank, extraRank } as Parameters<typeof thresholds>[0]);
  // Mandatory 20 with extra 30: complete at 30.
  assert.equal(lineComplete({ rank: 29, cap: 50, ...goal("essential", 20, 30) }).complete, false);
  assert.equal(lineComplete({ rank: 30, cap: 50, ...goal("essential", 20, 30) }).complete, true);
  // Mandatory 20 alone: complete at 20.
  assert.equal(lineComplete({ rank: 20, cap: 50, ...goal("essential", 20) }).complete, true);
  // A target of the extra tier is all extra: complete at its rank.
  const extraOnly = lineComplete({ rank: 20, cap: 50, ...goal("optional", 20) });
  assert.equal(extraOnly.by, "extra");
  assert.equal(extraOnly.complete, true);
});

// ---- The tick, in the way the player chose (Setup's planTicks) ----

test("by default the tick is the line's skills alone: no rank and no plan", () => {
  const t = lineTick({ withPlan: false, rank: 12, cap: 50, mandatory: 20, extra: 30, skills: all })!;
  assert.equal(t.complete, true, "every skill done: ticked, whatever the rank and the plan");
  assert.equal(t.label, "Finished: all 6 done");
  const short = lineTick({ withPlan: false, rank: 50, cap: 50, mandatory: 20, skills: five })!;
  assert.equal(short.complete, false, "a plan reached does not tick it");
  assert.equal(short.state, "some");
  assert.equal(short.label, "5 of 6 done");
  assert.deepEqual([short.have, short.total], [5, 6]);
  // A line of passives alone has no mark.
  assert.equal(lineTick({ withPlan: false, rank: 50, cap: 50, skills: { done: 0, total: 0 } }), null);
  assert.equal(lineTick({ withPlan: false, rank: 50, cap: 50 }), null);
});

test("with the plan counted in: extra, else mandatory, else the last rank and the skills", () => {
  assert.equal(lineTick({ withPlan: true, rank: 20, cap: 50, mandatory: 20, extra: 30, skills: all })!.complete, false);
  assert.equal(lineTick({ withPlan: true, rank: 30, cap: 50, mandatory: 20, extra: 30, skills: five })!.complete, true);
  assert.equal(lineTick({ withPlan: true, rank: 20, cap: 50, mandatory: 20, skills: five })!.complete, true);
  assert.equal(lineTick({ withPlan: true, rank: 50, cap: 50, skills: five })!.complete, false);
  assert.equal(lineTick({ withPlan: true, rank: 50, cap: 50, skills: all })!.complete, true);
  // A line of passives alone is ticked at its last rank.
  const craft = lineTick({ withPlan: true, rank: 50, cap: 50, skills: { done: 0, total: 0 } })!;
  assert.equal(craft.complete, true);
  assert.equal(craft.label, "Complete: last rank 50 reached");
  // Nothing to hold it against: no mark.
  assert.equal(lineTick({ withPlan: true, rank: 7, cap: null, skills: all }), null);
});

test("a tick that is not complete is never drawn as one", () => {
  for (const withPlan of [false, true]) {
    for (const t of [
      lineTick({ withPlan, rank: 49, cap: 50, skills: five }),
      lineTick({ withPlan, rank: 50, cap: 50, skills: five }),
      lineTick({ withPlan, rank: 19, cap: 50, mandatory: 20, skills: five }),
    ]) {
      if (t && !t.complete) assert.notEqual(t.state, "all");
    }
  }
});
