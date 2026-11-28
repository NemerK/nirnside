import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { toLedgerHref } from "./links";

describe("toLedgerHref", () => {
  it("keeps Ledger addresses", () => {
    assert.equal(toLedgerHref("/ledger"), "/ledger");
    assert.equal(toLedgerHref("/ledger/c/abc/gear"), "/ledger/c/abc/gear");
  });
  it("moves Party addresses under /ledger", () => {
    assert.equal(toLedgerHref("/party"), "/ledger");
    assert.equal(toLedgerHref("/party/c/abc/skills?line=Herbalism"), "/ledger/c/abc/skills?line=Herbalism");
    assert.equal(toLedgerHref("/party/library/sets/12"), "/ledger/library/sets/12");
  });
  it("maps Atlas addresses through Party's map", () => {
    assert.equal(toLedgerHref("/characters/abc"), "/ledger/c/abc");
    assert.equal(toLedgerHref("/encyclopedia/sets/12"), "/ledger/library/sets/12");
    assert.equal(toLedgerHref("/styles?q=x"), "/ledger/collections?tab=styles&q=x");
  });
  it("leaves addresses with no Ledger page alone", () => {
    assert.equal(toLedgerHref("/api/icon/x.png"), "/api/icon/x.png");
    assert.equal(toLedgerHref("/partyhat"), "/partyhat");
  });
});
