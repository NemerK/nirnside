import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { describedIds, lostCharacters, mayRestore, planKeep, SETTLED_MS, type IncomingSave, type KeptSave } from "./kept-plan";

const kept = (described: string[], over: Partial<KeptSave> = {}): KeptSave => ({
  file: "latest.lua.gz",
  hash: "h",
  bytes: 1,
  lastSnapshot: 100,
  keptAt: 1,
  displayName: "@Player",
  region: "EU",
  described,
  ...over,
});
const save = (characters: [string, boolean][], over: Partial<IncomingSave> = {}): IncomingSave => ({
  displayName: "@Player",
  region: "EU",
  characters: characters.map(([id, saved]) => ({ id, saved })),
  ...over,
});

describe("which copies of the save are kept", () => {
  it("replaces the copy when the save still describes everyone", () => {
    const next = save([["a", true], ["b", true], ["c", false]]);
    assert.deepEqual(describedIds(next), ["a", "b"]);
    assert.deepEqual(planKeep({ latest: kept(["a", "b"]) }, next), { setAside: false, dropFuller: false });
    assert.deepEqual(planKeep({}, next), { setAside: false, dropFuller: false });
  });

  it("sets the copy aside when the save has lost characters it describes", () => {
    // The game could not read a cut file: the addon started from nothing, and only "a" has logged in since.
    const after = save([["a", true], ["b", false], ["c", false]]);
    assert.deepEqual(lostCharacters(kept(["a", "b", "c"]), after), ["b", "c"]);
    assert.deepEqual(planKeep({ latest: kept(["a", "b", "c"]) }, after), { setAside: true, dropFuller: false });
  });

  it("does not take a deleted character for a lost one", () => {
    const after = save([["a", true], ["b", true]]);
    assert.deepEqual(lostCharacters(kept(["a", "b", "c"]), after), []);
    assert.equal(planKeep({ latest: kept(["a", "b", "c"]) }, after).setAside, false);
  });

  it("keeps the fuller copy until the save has caught up, then lets it go", () => {
    const fuller = kept(["a", "b", "c"], { file: "fuller.lua.gz" });
    const some = save([["a", true], ["b", true], ["c", false]]);
    assert.deepEqual(planKeep({ latest: kept(["a"]), fuller }, some), { setAside: false, dropFuller: false });
    const all = save([["a", true], ["b", true], ["c", true]]);
    assert.deepEqual(planKeep({ latest: kept(["a", "b"]), fuller }, all), { setAside: false, dropFuller: true });
  });

  it("never carries a copy over to another account", () => {
    const other = save([["x", true], ["a", false]], { displayName: "@Other" });
    assert.equal(planKeep({ latest: kept(["a"]) }, other).setAside, false);
    assert.equal(planKeep({ latest: kept(["x"]), fuller: kept(["a", "b"]) }, other).dropFuller, true);
  });
});

describe("when a kept copy may be put back", () => {
  const now = 10_000_000;
  const still = { mtimeMs: now - SETTLED_MS - 1, unread: true };
  const held = { displayName: "@Player", region: "EU" };

  it("puts the last readable save back over one that cannot be read", () => {
    assert.equal(mayRestore({ which: "latest", kept: { latest: kept(["a"]) }, file: still, held, now }), null);
  });

  it("leaves a readable file alone, and a file that may still be being written", () => {
    assert.equal(mayRestore({ which: "latest", kept: { latest: kept(["a"]) }, file: { ...still, unread: false }, held, now }), "not-needed");
    assert.equal(mayRestore({ which: "latest", kept: { latest: kept(["a"]) }, file: { mtimeMs: now - 5_000, unread: true }, held, now }), "still-written");
  });

  it("puts the fuller copy back over a save that lost characters", () => {
    assert.equal(mayRestore({ which: "fuller", kept: { fuller: kept(["a", "b"]) }, file: { ...still, unread: false }, held, now }), null);
    assert.equal(mayRestore({ which: "fuller", kept: {}, file: still, held, now }), "no-copy");
    assert.equal(mayRestore({ which: "fuller", kept: { fuller: kept(["a"]) }, file: null, held, now }), "no-file");
    assert.equal(mayRestore({ which: "fuller", kept: { fuller: kept(["a"], { displayName: "@Other" }) }, file: still, held, now }), "other-account");
  });
});
