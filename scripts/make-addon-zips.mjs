// Build the two addon zips for ESOUI (and so for Minion):
//
//   node scripts/make-addon-zips.mjs            -> dist/addons/NirnsideSnapshot.zip, NirnsideCatalog.zip
//
// Each zip holds one folder named as the addon. The file names stay the
// same from release to release, so the links on the release page do too;
// the version is the manifest's `## Version`, printed here and in
// dist/addons/versions.json for whoever uploads (docs/esoui.md).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { zipAddon, zipNames } from "./addon-zip.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "dist", "addons");
mkdirSync(out, { recursive: true });

const versions = {};
for (const addon of ["NirnsideSnapshot", "NirnsideCatalog"]) {
  const dir = join(root, "addon", addon);
  const manifest = readFileSync(join(dir, `${addon}.txt`), "utf8");
  const version = manifest.match(/^##\s*Version:\s*(.+)$/im)?.[1].trim();
  const api = manifest.match(/^##\s*APIVersion:\s*(.+)$/im)?.[1].trim();
  if (!version || !api) throw new Error(`${addon}.txt has no ## Version or ## APIVersion`);
  const zip = zipAddon(dir, addon);
  const names = zipNames(zip);
  if (!names.includes(`${addon}/${addon}.txt`) || names.some((n) => !n.startsWith(`${addon}/`))) {
    throw new Error(`${addon}.zip is not one folder with its manifest inside`);
  }
  writeFileSync(join(out, `${addon}.zip`), zip);
  versions[addon] = { version, apiVersion: api, files: names.length, bytes: zip.length };
  console.log(`${addon}.zip: version ${version}, API ${api}, ${names.length} files, ${zip.length} bytes`);
}
writeFileSync(join(out, "versions.json"), JSON.stringify(versions, null, 2) + "\n");
