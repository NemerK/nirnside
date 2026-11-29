import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { toLorebookHref } from "./links";

describe("toLorebookHref", () => {
  it("keeps Lorebook addresses and moves Party and Atlas ones under /lorebook", () => {
    assert.equal(toLorebookHref("/lorebook/c/abc"), "/lorebook/c/abc");
    assert.equal(toLorebookHref("/party"), "/lorebook");
    assert.equal(toLorebookHref("/party/c/abc/skills?line=Herbalism"), "/lorebook/c/abc/skills?line=Herbalism");
    assert.equal(toLorebookHref("/characters/abc"), "/lorebook/c/abc");
    assert.equal(toLorebookHref("/encyclopedia/sets/12"), "/lorebook/library/sets/12");
    assert.equal(toLorebookHref("/api/icon/x.png"), "/api/icon/x.png");
  });
});
