import { test } from "node:test";
import assert from "node:assert/strict";
import { toAetherHref } from "./links";

test("another look's address opens Aether's page for the same thing", () => {
  assert.equal(toAetherHref("/party/dailies"), "/aether/dailies");
  assert.equal(toAetherHref("/characters/123"), "/aether/c/123");
  assert.equal(toAetherHref("/aether/planner?view=grid"), "/aether/planner?view=grid");
  assert.equal(toAetherHref("/setup?s=skills#planTicks"), "/aether/setup?s=skills#planTicks");
  assert.equal(toAetherHref("https://example.com/x"), "https://example.com/x");
});
