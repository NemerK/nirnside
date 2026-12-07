import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { rankFraction, rankGains } from "./gains";

describe("how far into a rank", () => {
  it("is the share of the rank's experience, kept between 0 and 1", () => {
    assert.equal(rankFraction({ into: 250, of: 1000 }), 0.25);
    assert.equal(rankFraction({ into: 0, of: 1000 }), 0);
    assert.equal(rankFraction({ into: 1200, of: 1000 }), 1);
  });

  it("is unknown when the save does not say", () => {
    assert.equal(rankFraction(null), null);
    assert.equal(rankFraction(undefined), null);
    assert.equal(rankFraction({ into: 5, of: 0 }), null);
  });
});

describe("level-ups between two saves", () => {
  const before = [
    { id: "ann", lines: [{ name: "Legerdemain", rank: 16 }, { name: "Bow", rank: 50 }, { name: "Vampire", rank: 4 }] },
    { id: "bo", lines: [] },
  ];

  it("records each rank that rose, with when", () => {
    const gains = rankGains(before, [{ id: "ann", at: 1000, lines: [{ name: "legerdemain", rank: 18 }, { name: "Bow", rank: 50 }, { name: "Vampire", rank: 4 }] }], 5);
    assert.deepEqual(gains, [{ characterId: "ann", line: "legerdemain", fromRank: 16, toRank: 18, at: 1000 }]);
  });

  it("calls a line that was not there before a discovery", () => {
    const gains = rankGains(before, [{ id: "ann", lines: [{ name: "Legerdemain", rank: 16 }, { name: "Psijic Order", rank: 1 }] }], 5);
    assert.deepEqual(gains, [{ characterId: "ann", line: "Psijic Order", fromRank: null, toRank: 1, at: 5 }]);
  });

  it("records nothing for a rank that fell, a new character, or a character whose lines were never kept", () => {
    assert.deepEqual(rankGains(before, [{ id: "ann", lines: [{ name: "Vampire", rank: 1 }] }], 5), []);
    assert.deepEqual(rankGains(before, [{ id: "new", lines: [{ name: "Bow", rank: 3 }] }], 5), []);
    assert.deepEqual(rankGains(before, [{ id: "bo", lines: [{ name: "Bow", rank: 3 }] }], 5), []);
  });
});
