import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { addonAction, readManifestVersions } from "./addon-versions";

const v = (addOnVersion: number | null, version: string | null = addOnVersion == null ? null : `0.9.${addOnVersion}`) => ({ version, addOnVersion });

describe("Nirnside and Minion both keeping the addons up to date", () => {
  it("installs what is missing and updates what is older", () => {
    assert.equal(addonAction(null, v(62)), "install");
    assert.equal(addonAction(v(61), v(62)), "update");
  });

  it("never puts an older addon over a newer one", () => {
    assert.equal(addonAction(v(63), v(62)), "keep");
    assert.equal(addonAction(v(100), v(62)), "keep");
  });

  it("copies the same version again, which restores a missing file and changes nothing else", () => {
    assert.equal(addonAction(v(62), v(62)), "repair");
  });

  it("goes by the version text only when a manifest has no AddOnVersion, and then updates unless it matches", () => {
    assert.equal(addonAction(v(null, "0.9.62"), v(null, "0.9.62")), "repair");
    assert.equal(addonAction(v(null, "0.9.70"), v(62)), "update");
    assert.equal(addonAction(v(null, null), v(62)), "update");
  });

  it("reads both version lines from a manifest, and the addons Nirnside ships have them", () => {
    assert.deepEqual(readManifestVersions("## Title: X\n## Version: 1.2.3\n## AddOnVersion: 45\n"), { version: "1.2.3", addOnVersion: 45 });
    assert.deepEqual(readManifestVersions("## Title: X\n"), { version: null, addOnVersion: null });
    for (const addon of ["NirnsideSnapshot", "NirnsideCatalog"]) {
      const m = readManifestVersions(readFileSync(join(process.cwd(), "addon", addon, `${addon}.txt`), "utf8"));
      assert.match(m.version ?? "", /^\d+\.\d+\.\d+$/, addon);
      assert.ok((m.addOnVersion ?? 0) > 0, addon);
    }
  });
});
