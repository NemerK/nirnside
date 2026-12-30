import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PREFERENCES, PREFERENCES, cleanPreferences } from "./list";

test("the picked skill is kept until the player turns that off", () => {
  assert.equal(DEFAULT_PREFERENCES.keepSkill, true);
  assert.deepEqual(cleanPreferences(undefined), DEFAULT_PREFERENCES);
  assert.equal(cleanPreferences({ keepSkill: false }).keepSkill, false);
});

test("a line's tick leaves the plan out until the player asks for it", () => {
  assert.equal(DEFAULT_PREFERENCES.planTicks, false);
  assert.equal(cleanPreferences({ planTicks: true }).planTicks, true);
  assert.equal(cleanPreferences({ planTicks: true }).keepSkill, true, "one choice does not move another");
});

test("an answer that is not yes or no changes nothing, and unknown choices are dropped", () => {
  assert.deepEqual(cleanPreferences({ keepSkill: "no", other: true }), DEFAULT_PREFERENCES);
  assert.deepEqual(cleanPreferences("nonsense"), DEFAULT_PREFERENCES);
  assert.deepEqual(Object.keys(cleanPreferences({ other: true })), PREFERENCES.map((p) => p.id));
});

test("a change is laid over what was chosen before", () => {
  const before = cleanPreferences({ keepSkill: false });
  assert.equal(cleanPreferences({}, before).keepSkill, false);
  assert.equal(cleanPreferences({ keepSkill: true }, before).keepSkill, true);
});

test("a character who plays borrowed lines has their class's picture until the player asks for more", () => {
  assert.equal(DEFAULT_PREFERENCES.linesSigns, false);
  assert.equal(DEFAULT_PREFERENCES.linesDesign, false);
});

test("every choice has words for Setup", () => {
  for (const p of PREFERENCES) {
    assert.ok(p.label.length > 8 && p.description.length > 20, p.id);
  }
});
