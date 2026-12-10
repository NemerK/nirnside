import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { endsWhole } from "./whole-file";

describe("endsWhole", () => {
  it("knows a save the game finished writing", () => {
    assert.equal(endsWhole('        ["version"] = 1,\r\n    },\r\n}\r\n'), true);
    assert.equal(endsWhole("NirnsideSnapshot={}"), true);
  });

  it("knows a save that stops partway (the real one stopped like this)", () => {
    assert.equal(endsWhole('["known"] = true,\r\n},\r\n[6] = \r\n                         '), false);
    assert.equal(endsWhole('["name"] = "Defen'), false);
    assert.equal(endsWhole(""), false);
  });
});
