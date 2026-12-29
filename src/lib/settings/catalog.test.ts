import { test } from "node:test";
import assert from "node:assert/strict";

import { PREFERENCES, preferenceRow } from "../prefs/list";
import { SETTINGS, SETTING_CATEGORIES, categoryDirection, findSettings, neighbourCategory, settingCategory, settingsHref } from "./catalog";

test("every yes-or-no choice has its place in Settings", () => {
  for (const p of PREFERENCES) {
    // A choice drawn with others in one row (the looks in the Look menu) is found under that row.
    const entry = SETTINGS.find((s) => s.id === (preferenceRow(p) ?? p.id));
    assert.ok(entry, `${p.id} is not listed`);
    assert.equal(entry.category, p.category);
    assert.ok(SETTING_CATEGORIES.some((c) => c.id === p.category), `${p.id} names a category that does not exist`);
  }
});

test("every thing is named once, and every category holds something", () => {
  const ids = SETTINGS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length, "an id is the row's anchor: it cannot be shared");
  for (const c of SETTING_CATEGORIES) {
    assert.ok(SETTINGS.some((s) => s.category === c.id), `${c.label} is empty`);
    assert.ok(c.blurb.endsWith("."), `${c.label}: a blurb is a sentence`);
  }
  // In the order the rail lists the categories.
  const order = SETTINGS.map((s) => SETTING_CATEGORIES.findIndex((c) => c.id === s.category));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test("an address opens the category it names, and anything else opens the first", () => {
  assert.equal(settingCategory("skills"), "skills");
  assert.equal(settingCategory(["dailies", "skills"]), "dailies");
  for (const odd of [undefined, "", "nope", 3, null]) assert.equal(settingCategory(odd), SETTING_CATEGORIES[0].id);
  assert.equal(settingsHref("/orrery/setup", "skills", "planTicks"), "/orrery/setup?s=skills#planTicks");
  assert.equal(settingsHref("/setup", "about"), "/setup?s=about");
});

test("the rail is a list: it stops at its ends, and knows which way it moved", () => {
  const first = SETTING_CATEGORIES[0].id;
  const last = SETTING_CATEGORIES[SETTING_CATEGORIES.length - 1].id;
  assert.equal(neighbourCategory(first, -1), first);
  assert.equal(neighbourCategory(last, 1), last);
  assert.equal(neighbourCategory(first, 1), SETTING_CATEGORIES[1].id);
  assert.equal(categoryDirection(first, last), 1);
  assert.equal(categoryDirection(last, first), -1);
  assert.equal(categoryDirection(first, first), 0);
});

test("search finds a thing by its name, its category or the words somebody would use", () => {
  const ids = (q: string) => findSettings(q).map((s) => s.id);
  assert.equal(ids("")[0], undefined);
  assert.equal(ids("   ")[0], undefined);
  assert.equal(ids("look")[0], "look", "named so comes first");
  assert.ok(ids("dark").includes("mode"));
  assert.ok(ids("theme").includes("look") && ids("theme").includes("mode"));
  assert.equal(ids("sound")[0], "sounds");
  assert.equal(ids("tick")[0], "planTicks");
  assert.ok(ids("plan").includes("planTicks") && ids("plan").includes("plan"));
  assert.ok(ids("writs").includes("tracking"));
  assert.ok(ids("avatar").includes("pictures"));
  assert.ok(ids("quit").includes("stop"));
  assert.ok(ids("SavedVariables").includes("folder"), "case does not matter");
  // Every word typed must be found.
  assert.deepEqual(ids("skills window"), ["plan"]);
  assert.deepEqual(ids("zzzz"), []);
  // Typing a category's name lists what is in it.
  assert.deepEqual(new Set(ids("notifications")), new Set(["notify"]));
});

test("a page can add what only it knows to the search", () => {
  const more = [{ id: "module-stickerbook", category: "sections" as const, label: "Stickerbook", words: "collected set pieces" }];
  assert.equal(findSettings("sticker", more)[0].id, "module-stickerbook");
  assert.equal(findSettings("sticker")[0], undefined);
});
