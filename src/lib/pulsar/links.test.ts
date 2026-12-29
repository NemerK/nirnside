import { test } from "node:test";
import assert from "node:assert/strict";
import { toPulsarHref } from "./links";

test("another look's address opens Pulsar's page for the same thing", () => {
  assert.equal(toPulsarHref("/party/dailies"), "/pulsar/dailies");
  assert.equal(toPulsarHref("/characters/123"), "/pulsar/c/123");
  assert.equal(toPulsarHref("/pulsar/planner?view=grid"), "/pulsar/planner?view=grid");
  assert.equal(toPulsarHref("/setup?s=skills#planTicks"), "/pulsar/setup?s=skills#planTicks");
  assert.equal(toPulsarHref("https://example.com/x"), "https://example.com/x");
});
