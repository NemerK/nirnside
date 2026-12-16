import { test } from "node:test";
import assert from "node:assert/strict";
import { findPicked, formFromAddress, keptForm, pickKey } from "./pick";

const skill = (name: string, forms: string[] = []) => ({ name, morphs: forms.map((n, slot) => ({ slot, name: n })) });

// One line on two characters who took different morphs: each save names the skill by the form shown.
const hers = [skill("Crippling Grasp", ["Cripple", "Crippling Grasp", "Debilitate"]), skill("Shadow Image", ["Summon Shade", "Dark Shade", "Shadow Image"]), skill("Refreshing Shadows")];
const his = [skill("Debilitate", ["Cripple", "Crippling Grasp", "Debilitate"]), skill("Summon Shade", ["Summon Shade", "Dark Shade", "Shadow Image"]), skill("Refreshing Shadows")];

test("keeps a skill under its base form's name, whatever morph the character took", () => {
  assert.equal(pickKey(hers[0]), "Cripple");
  assert.equal(pickKey(his[0]), "Cripple");
  // A passive, or an older save with no forms, goes by its own name.
  assert.equal(pickKey(hers[2]), "Refreshing Shadows");
});

test("finds the kept skill on another character who took another morph", () => {
  assert.equal(findPicked(his, pickKey(hers[1])), 1);
  assert.equal(findPicked(hers, pickKey(his[0])), 0);
  assert.equal(findPicked(his, "refreshing shadows "), 2);
});

test("finds a skill kept under a morph's name too, and nothing where the line has no such skill", () => {
  assert.equal(findPicked(his, "Dark Shade"), 1);
  assert.equal(findPicked(his, "Aspect of Terror"), -1);
  assert.equal(findPicked(his, ""), -1);
  assert.equal(findPicked(his, undefined), -1);
  assert.equal(findPicked([], "Cripple"), -1);
});

test("the base form wins over another skill's morph of the same name", () => {
  // "Veil" is a base skill here and also the name of another skill's morph.
  const line = [skill("Shroud", ["Shroud", "Veil", "Mantle"]), skill("Veil", ["Veil", "Thick Veil", "Thin Veil"])];
  assert.equal(findPicked(line, "Veil"), 1);
});

test("keeps the picked form only where the skill has it", () => {
  assert.equal(keptForm(his[0], 2), 2);
  assert.equal(keptForm(his[0], 0), 0);
  assert.equal(keptForm(his[2], 1), null);
  assert.equal(keptForm(his[0], 7), null);
  assert.equal(keptForm(his[0], null), null);
  assert.equal(keptForm(undefined, 1), null);
});

test("reads a form from the address, and nothing from anything else", () => {
  assert.equal(formFromAddress("0"), 0);
  assert.equal(formFromAddress("2"), 2);
  assert.equal(formFromAddress("12"), null);
  assert.equal(formFromAddress("x"), null);
  assert.equal(formFromAddress(["1"]), null);
  assert.equal(formFromAddress(undefined), null);
});
