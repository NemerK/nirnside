import { test } from "node:test";
import assert from "node:assert/strict";
import { formDone, lineDone, passiveDone, skillDone, skillDoneWords } from "./done";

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

test("a line counts the skills done in every form", () => {
  const line = [active([4, 4, 4]), active([4, 4, 1]), passive(2, 2), passive(1, 2), { purchased: true, passive: false, crafted: true, rank: 0, maxRank: null, morphs: [] }];
  assert.deepEqual(lineDone(line), { done: 2, total: 4 });
});
