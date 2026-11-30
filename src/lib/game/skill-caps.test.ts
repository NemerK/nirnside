import assert from "node:assert/strict";
import { describe, it } from "node:test";
import catalog from "../../../data/catalog/skills.json";
import { editSkillLineRanks, reportedLastRank, skillLineCap } from "./skill-caps";

describe("skillLineCap", () => {
  it("matches the catalog cap on every seeded line", () => {
    for (const line of catalog.skillLines) {
      const cap = skillLineCap(line.name);
      if (line.name === "Class Mastery") {
        assert.equal(cap, null);
        continue;
      }
      assert.equal(cap, line.maxRank, line.name);
    }
  });

  it("knows antiquities lines that are not in the reference seed", () => {
    assert.equal(skillLineCap("Scrying"), 10);
    assert.equal(skillLineCap("Excavation"), 10);
  });

  it("does not invent a cap", () => {
    assert.equal(skillLineCap("Volendrung"), null);
    assert.equal(skillLineCap("Vengeance"), null);
    assert.equal(skillLineCap("Vengeance Ardent Flame"), null);
    assert.equal(skillLineCap("Vengeance Bow"), null);
    assert.equal(skillLineCap(""), null);
  });
});

describe("reportedLastRank", () => {
  it("takes the last rank as current addons save it", () => {
    assert.equal(reportedLastRank(50), 50);
    assert.equal(reportedLastRank(50, 49), 50);
  });

  it("adds the rank older addons left off (they saved the highest rank that has a next one)", () => {
    // As the owner's saves had them: every line one short of what maxed characters showed.
    for (const [short, real] of [[49, 50], [19, 20], [11, 12], [9, 10], [5, 6]]) {
      assert.equal(reportedLastRank(undefined, short), real);
      assert.equal(reportedLastRank(null, short), real);
    }
  });

  it("stays unknown when the game reported nothing", () => {
    assert.equal(reportedLastRank(undefined, undefined), null);
    assert.equal(reportedLastRank(null, null), null);
    assert.equal(reportedLastRank(0, 0), null);
  });

  it("feeds the cap: the game's corrected number wins over the reference", () => {
    const learned = new Map([["legerdemain", reportedLastRank(undefined, 19)!]]);
    assert.equal(skillLineCap("Legerdemain", learned), 20);
  });
});

describe("editSkillLineRanks", () => {
  it("sets mandatory, then lets extra move only above it", () => {
    assert.deepEqual(editSkillLineRanks("mandatory", 10, 0, 0, 7), { mandatory: 7, extra: 0 });
    // Below the mandatory floor: the extra bar does not move.
    assert.deepEqual(editSkillLineRanks("extra", 10, 7, 0, 4), { mandatory: 7, extra: 0 });
    assert.deepEqual(editSkillLineRanks("extra", 10, 7, 0, 9), { mandatory: 7, extra: 9 });
    assert.deepEqual(editSkillLineRanks("extra", 10, 7, 9, 7), { mandatory: 7, extra: 0 });
    assert.deepEqual(editSkillLineRanks("extra", 10, 7, 9, 12), { mandatory: 7, extra: 10 });
    assert.deepEqual(editSkillLineRanks("mandatory", 10, 7, 9, 8), { mandatory: 8, extra: 9 });
    assert.deepEqual(editSkillLineRanks("mandatory", 10, 7, 9, 9), { mandatory: 9, extra: 0 });
  });
});
