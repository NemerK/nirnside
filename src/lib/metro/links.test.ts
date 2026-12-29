import { test } from "node:test";
import assert from "node:assert/strict";
import { toMetroHref } from "./links";

test("another look's address opens Metro's page for the same thing", () => {
  assert.equal(toMetroHref("/party/dailies"), "/metro/dailies");
  assert.equal(toMetroHref("/characters/123"), "/metro/c/123");
  assert.equal(toMetroHref("/metro/planner?view=grid"), "/metro/planner?view=grid");
  assert.equal(toMetroHref("/setup?s=skills#planTicks"), "/metro/setup?s=skills#planTicks");
  assert.equal(toMetroHref("https://example.com/x"), "https://example.com/x");
});
