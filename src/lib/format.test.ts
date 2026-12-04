import assert from "node:assert/strict";
import { test } from "node:test";
import { agoWords } from "./format";

test("how long ago, as of a given moment", () => {
  const now = 1_800_000_000;
  assert.equal(agoWords(null, now), "never");
  assert.equal(agoWords(now - 30, now), "just now");
  assert.equal(agoWords(now - 60, now), "1m ago");
  assert.equal(agoWords(now - 59 * 60 - 59, now), "59m ago");
  assert.equal(agoWords(now - 3600, now), "1h ago");
  assert.equal(agoWords(now - 2 * 86400 - 5, now), "2d ago");
  assert.equal(agoWords(now - 40 * 86400, now), "1mo ago");
  assert.equal(agoWords(now - 800 * 86400, now), "2y ago");
  // The same moment reads differently as the clock moves on: that is what a live label does.
  assert.equal(agoWords(now, now + 5 * 60), "5m ago");
});
