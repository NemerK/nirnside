import { test } from "node:test";
import assert from "node:assert/strict";
import type { SkillMorph } from "../snapshot/schema";
import { formDone, lineDone, lineDoneState, lineDoneWords, lineFinished, passiveDone, saveLineDone, skillDone, skillDoneWords } from "./done";

const active = (ranks: (number | null)[], purchased = true) => ({
  purchased,
  passive: false,
  crafted: false,
  rank: ranks.find((r) => r != null) ?? 0,
  maxRank: null,
  morphs: ranks.map((rank) => ({ rank })),
});
const passive = (rank: number, maxRank: number | null, purchased = true) => ({ purchased, passive: true, crafted: false, rank, maxRank, morphs: [] });

test("a form is done at the game's last rank for a form, whichever form is taken", () => {
  assert.equal(formDone({ rank: 4 }, true), true);
  assert.equal(formDone({ rank: 3 }, true), false);
  assert.equal(formDone({ rank: 1 }, true), false);
  // The game remembers a rank through a respec: the save's rank is the answer.
  assert.equal(formDone({ rank: 4 }, false), true);
  // No rank told: not done where the skill is not purchased, not known where it is.
  assert.equal(formDone({ rank: null }, false), false);
  assert.equal(formDone({ rank: null }, true), null);
});

test("a skill counts its three forms", () => {
  // As the owner's Templar has Puncturing Strikes: all three at IV.
  const all = skillDone(active([4, 4, 4]))!;
  assert.deepEqual([all.state, all.done, all.total], ["all", 3, 3]);
  assert.equal(skillDoneWords(all, false), "All 3 forms at their last rank");
  // The first form and the morph taken, the other morph never levelled.
  const two = skillDone(active([4, 4, 1]))!;
  assert.deepEqual([two.state, two.done, two.forms], ["some", 2, [true, true, false]]);
  assert.equal(skillDoneWords(two, false), "2 of 3 forms at their last rank");
  const none = skillDone(active([2, 1, 1]))!;
  assert.deepEqual([none.state, none.done], ["none", 0]);
  // Never purchased, no rank in the save: not done, and said as that.
  assert.equal(skillDone(active([null, null, null], false))!.state, "none");
  // Purchased with no rank told (an older save): not known.
  assert.equal(skillDone(active([null, null, null], true))!.state, "unknown");
});

test("a passive is done at the last rank its save gives", () => {
  assert.equal(passiveDone(passive(2, 2)), true);
  assert.equal(passiveDone(passive(1, 2)), false);
  assert.equal(passiveDone(passive(0, 2, false)), false);
  assert.equal(passiveDone(passive(1, null)), null, "no last rank in the save: not known");
  const s = skillDone(passive(3, 3))!;
  assert.deepEqual([s.state, s.total], ["all", 1]);
  assert.equal(skillDoneWords(s, true), "At its last rank");
});

test("a scribed skill has no rank to reach", () => {
  assert.equal(skillDone({ purchased: true, passive: false, crafted: true, rank: 0, maxRank: null, morphs: [] }), null);
});

test("a line counts the active skills done in every form, and no passive", () => {
  const line = [active([4, 4, 4]), active([4, 4, 1]), passive(2, 2), passive(1, 2), { purchased: true, passive: false, crafted: true, rank: 0, maxRank: null, morphs: [] }];
  assert.deepEqual(lineDone(line), { done: 1, total: 2 });
});

// ---- A whole line (owner, December 2026: a checkmark on finished skill lines) ----

/** An ability as a save carries it: only what the count reads. */
const saved = (over: Partial<SkillMorph>): SkillMorph => ({ name: "x", rank: 0, morph: null, purchased: false, skillStyle: null, passive: false, crafted: false, scribed: false, scripts: [], ...over }) as SkillMorph;
const savedActive = (ranks: (number | null)[], purchased = true) =>
  saved({ purchased, rank: ranks.find((r) => r != null) ?? 0, morphs: ranks.map((rank, slot) => ({ slot, name: `form ${slot}`, rank, purchased: purchased && slot === 0 })) as SkillMorph["morphs"] });
const savedPassive = (rank: number, maxRank: number | null, purchased = true) => saved({ passive: true, purchased, rank, maxRank });

test("a line is finished when every active skill is done in every form", () => {
  const finished = saveLineDone([savedActive([4, 4, 4]), savedActive([4, 4, 4]), savedPassive(2, 2), savedPassive(1, 1)]);
  assert.deepEqual(finished, { done: 2, total: 2 });
  assert.equal(lineFinished(finished), true);
  assert.equal(lineDoneState(finished), "all");
  assert.equal(lineDoneWords(finished), "All 2 skills at their last rank in every form");
});

// Owner, December 2026: "only active skills and their morphs". A passive is
// bought once the line's rank allows it; it has no progress of its own.
test("passives do not count: not bought, part bought or bought, the line is the same", () => {
  const actives = [savedActive([4, 4, 4]), savedActive([4, 4, 4])];
  for (const p of [savedPassive(0, 2, false), savedPassive(1, 2), savedPassive(2, 2), savedPassive(1, null)]) {
    const line = saveLineDone([...actives, p]);
    assert.deepEqual(line, { done: 2, total: 2 });
    assert.equal(lineFinished(line), true);
  }
  // And a passive at its last rank finishes nothing an active has not.
  const short = saveLineDone([savedActive([4, 4, 3]), savedPassive(2, 2), savedPassive(2, 2)]);
  assert.deepEqual(short, { done: 0, total: 1 });
  assert.equal(lineFinished(short), false);
});

test("a line of passives alone has nothing to finish, and no mark", () => {
  const racial = saveLineDone([savedPassive(3, 3), savedPassive(3, 3), savedPassive(1, 1)]);
  assert.deepEqual(racial, { done: 0, total: 0 });
  assert.equal(lineFinished(racial), false);
  assert.equal(lineDoneState(racial), "unknown");
  assert.equal(lineDoneWords(racial), "No skills to level");
});

test("one morph short and the line is not finished", () => {
  const morphShort = saveLineDone([savedActive([4, 4, 3]), savedActive([4, 4, 4]), savedActive([4, 4, 4]), savedPassive(2, 2)]);
  assert.deepEqual(morphShort, { done: 2, total: 3 });
  assert.equal(lineFinished(morphShort), false);
  assert.equal(lineDoneState(morphShort), "some");
  assert.equal(lineDoneWords(morphShort), "2 of 3 skills at their last rank in every form");
});

test("a line with nothing that has a rank to reach is never finished, and has no mark", () => {
  assert.equal(lineFinished(saveLineDone([])), false);
  assert.equal(lineDoneState(saveLineDone([])), "unknown");
  // A scribed skill has no rank to reach: it is left out of the count, on either side.
  const scribing = saveLineDone([saved({ crafted: true, purchased: true })]);
  assert.deepEqual(scribing, { done: 0, total: 0 });
  assert.equal(lineFinished(scribing), false);
  assert.equal(lineFinished(null), false);
  assert.equal(lineFinished(undefined), false);
  const withOne = saveLineDone([saved({ crafted: true, purchased: true }), savedActive([4, 4, 4])]);
  assert.deepEqual(withOne, { done: 1, total: 1 });
  assert.equal(lineDoneWords(withOne), "Its one skill is at its last rank in every form");
});

test("a save's line counts as the skill book counts it", () => {
  // Not purchased, and the save tells no rank: not done (formDone's rule), so the line is not finished.
  assert.deepEqual(saveLineDone([savedActive([null, null, null], false)]), { done: 0, total: 1 });
  // An older save with no forms listed: the skill's own rank is all there is.
  assert.deepEqual(saveLineDone([saved({ purchased: true, rank: 4 })]), { done: 1, total: 1 });
  assert.deepEqual(saveLineDone([saved({ purchased: true, rank: 3 })]), { done: 0, total: 1 });
});
