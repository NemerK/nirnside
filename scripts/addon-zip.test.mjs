import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";
import { zipAddon, zipNames } from "./addon-zip.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** The first file's bytes, unpacked from its local header. */
function firstFile(zip) {
  const nameLength = zip.readUInt16LE(26);
  const size = zip.readUInt32LE(18);
  const start = 30 + nameLength + zip.readUInt16LE(28);
  return { name: zip.toString("utf8", 30, 30 + nameLength), data: inflateRawSync(zip.subarray(start, start + size)) };
}

describe("the addon zips for ESOUI and Minion", () => {
  for (const addon of ["NirnsideSnapshot", "NirnsideCatalog"]) {
    it(`${addon}: one folder named as the addon, with its manifest, its Lua, its readme and nothing else`, () => {
      const names = zipNames(zipAddon(join(root, "addon", addon), addon));
      assert.ok(names.every((n) => n.startsWith(`${addon}/`)), names.join(", "));
      assert.ok(names.includes(`${addon}/${addon}.txt`));
      assert.ok(names.includes(`${addon}/${addon}.lua`));
      assert.ok(names.includes(`${addon}/README.txt`));
      // The game loads only .lua and .xml; a .txt is a manifest or a readme.
      assert.ok(names.every((n) => /\.(lua|xml|txt)$/.test(n)), names.join(", "));
    });

    it(`${addon}: the readme carries ZOS's disclosure word for word`, () => {
      const readme = readFileSync(join(root, "addon", addon, "README.txt"), "utf8").replace(/\s+/g, " ");
      assert.ok(readme.includes("This Add-on is not created by, affiliated with or sponsored by ZeniMax Media Inc. or its affiliates."));
      assert.ok(readme.includes("All rights reserved."));
    });
  }

  it("gives the same bytes for the same addon, and the files come back whole", () => {
    const dir = join(root, "addon", "NirnsideSnapshot");
    const zip = zipAddon(dir, "NirnsideSnapshot");
    assert.ok(zip.equals(zipAddon(dir, "NirnsideSnapshot")));
    const first = firstFile(zip);
    assert.ok(first.data.equals(readFileSync(join(root, "addon", first.name))));
  });
});
