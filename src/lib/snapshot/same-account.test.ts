import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { sameAccount } from "./same-account";

describe("sameAccount", () => {
  it("knows an account by its @name on one megaserver", () => {
    assert.equal(sameAccount({ displayName: "@Jaegeron", region: "EU" }, { displayName: "@jaegeron", region: "EU" }), true);
    assert.equal(sameAccount({ displayName: "@Jaegeron", region: "EU" }, { displayName: "@Xphalt", region: "EU" }), false);
    assert.equal(sameAccount({ displayName: "@Jaegeron", region: "EU" }, { displayName: "@Jaegeron", region: "NA" }), false, "the same name on NA is another account");
  });

  it("does not forget on a save that says nothing", () => {
    assert.equal(sameAccount(null, { displayName: "@Xphalt", region: "EU" }), true, "an empty database has nothing to forget");
    assert.equal(sameAccount({ displayName: "@Jaegeron", region: "EU" }, { displayName: "@unknown", region: "EU" }), true);
    assert.equal(sameAccount({ displayName: "@unknown" }, { displayName: "@Xphalt", region: "EU" }), true);
    assert.equal(sameAccount({ displayName: "@Jaegeron" }, { displayName: "@Jaegeron", region: "EU" }), true, "an older database with no megaserver noted");
  });
});
