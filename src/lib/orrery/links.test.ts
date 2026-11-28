import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { toOrreryHref } from "./links";

describe("toOrreryHref", () => {
  it("keeps Orrery addresses and moves Party and Atlas ones under /orrery", () => {
    assert.equal(toOrreryHref("/orrery/c/abc"), "/orrery/c/abc");
    assert.equal(toOrreryHref("/party"), "/orrery");
    assert.equal(toOrreryHref("/party/library/sets/12"), "/orrery/library/sets/12");
    assert.equal(toOrreryHref("/characters/abc"), "/orrery/c/abc");
    assert.equal(toOrreryHref("/styles?q=x"), "/orrery/collections?tab=styles&q=x");
    assert.equal(toOrreryHref("/api/icon/x.png"), "/api/icon/x.png");
  });
});
