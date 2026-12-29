import { test } from "node:test";
import assert from "node:assert/strict";
import { toAspectHref } from "./links";

test("another look's address opens Aspect's page for the same thing", () => {
  assert.equal(toAspectHref("/party/dailies"), "/aspect/dailies");
  assert.equal(toAspectHref("/characters/123"), "/aspect/c/123");
  assert.equal(toAspectHref("/aspect/planner?view=grid"), "/aspect/planner?view=grid");
  assert.equal(toAspectHref("/setup?s=skills#planTicks"), "/aspect/setup?s=skills#planTicks");
  assert.equal(toAspectHref("https://example.com/x"), "https://example.com/x");
});
