import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { toInkwashHref } from "./links";

describe("toInkwashHref", () => {
  it("keeps Inkwash addresses and moves Party and Atlas ones under /inkwash", () => {
    assert.equal(toInkwashHref("/inkwash/c/abc"), "/inkwash/c/abc");
    assert.equal(toInkwashHref("/party"), "/inkwash");
    assert.equal(toInkwashHref("/party/library/sets/12"), "/inkwash/library/sets/12");
    assert.equal(toInkwashHref("/characters/abc"), "/inkwash/c/abc");
    assert.equal(toInkwashHref("/raids?month=2027-01"), "/inkwash/raids?month=2027-01");
    assert.equal(toInkwashHref("/api/icon/x.png"), "/api/icon/x.png");
  });
});
