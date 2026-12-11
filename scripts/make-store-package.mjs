// Lay out the Microsoft Store package: what goes inside the .msix.
// Run after `NIRNSIDE_BUNDLE=1 next build` and `node scripts/make-bundle.mjs`;
// writes dist/store/layout. The Store package workflow then indexes the
// pictures and packs it with the Windows SDK.
//
//   node scripts/make-store-package.mjs --exe <Nirnside.exe> --node <node.exe> --version 1.0.12.0
//        [--name <identity name>] [--publisher <CN=...>] [--publisher-display <name>]
//
// Inside the package (installer/store.go reads it this way):
//   Nirnside.exe        the launcher, the same file as the direct download
//   store.json          what tells the launcher it is the Store build
//   app/                the ready-built app (dist/bundle)
//   runtime/node.exe    Node.js, as nodejs.org publishes it
//   Assets/             the pictures (store/Assets)
//   AppxManifest.xml
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = new Map();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i], process.argv[i + 1]);
const need = (flag) => {
  const value = args.get(flag);
  if (!value) {
    console.error(`missing ${flag}`);
    process.exit(1);
  }
  return value;
};

const root = process.cwd();
const exe = need("--exe");
const node = need("--node");
const version = need("--version");
// The Store wants four numbers, the last of them 0 (it keeps that one for itself).
if (!/^\d{1,5}\.\d{1,5}\.\d{1,5}\.0$/.test(version) || version.split(".").some((n) => Number(n) > 65535)) {
  console.error(`version must be like 1.0.12.0, each part at most 65535: got ${version}`);
  process.exit(1);
}
// A test identity, unless the Store's own is given (from Partner Center).
const name = args.get("--name") || "Nirnside.Test";
const publisher = args.get("--publisher") || "CN=Nirnside Test";
const publisherDisplay = args.get("--publisher-display") || "Nirnside (test build)";

const bundle = join(root, "dist", "bundle");
if (!existsSync(join(bundle, "server.js"))) {
  console.error("No dist/bundle/server.js. Run scripts/make-bundle.mjs first.");
  process.exit(1);
}
for (const [what, path] of [["launcher", exe], ["Node.js", node]]) {
  if (!existsSync(path)) {
    console.error(`${what} not found at ${path}`);
    process.exit(1);
  }
}

const out = join(root, "dist", "store", "layout");
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "runtime"), { recursive: true });

cpSync(exe, join(out, "Nirnside.exe"));
cpSync(node, join(out, "runtime", "node.exe"));
// The built app links its native module under a hashed name
// (.next/node_modules/better-sqlite3-<hash>). A package holds no links, and
// the packer leaves them out without a word, so the link becomes the folder.
cpSync(bundle, join(out, "app"), { recursive: true, dereference: true });
// On Windows the link is a junction, which the copy above carries over as a
// link all the same. Whatever is still a link is replaced by what it points to.
function fillLinks(dir, from) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const here = join(dir, ent.name);
    const there = join(from, ent.name);
    if (lstatSync(here).isSymbolicLink()) {
      const target = realpathSync(there);
      rmSync(here, { recursive: true, force: true });
      cpSync(target, here, { recursive: true, dereference: true });
      console.log(`link filled in: ${here}`);
    } else if (ent.isDirectory()) {
      fillLinks(here, there);
    }
  }
}
fillLinks(join(out, "app"), bundle);
cpSync(join(root, "store", "Assets"), join(out, "Assets"), { recursive: true });

const build = JSON.parse(readFileSync(join(bundle, "nirnside-build.json"), "utf8"));
writeFileSync(join(out, "store.json"), JSON.stringify({ store: "microsoft", version, sha: build.sha }, null, 2) + "\n");

const escapeXml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const manifest = readFileSync(join(root, "store", "AppxManifest.xml"), "utf8")
  .replace("{{IDENTITY_NAME}}", escapeXml(name))
  .replace("{{PUBLISHER}}", escapeXml(publisher))
  .replace("{{PUBLISHER_DISPLAY}}", escapeXml(publisherDisplay))
  .replace("{{VERSION}}", version);
if (manifest.includes("{{")) {
  console.error("AppxManifest.xml still has an unfilled value");
  process.exit(1);
}
writeFileSync(join(out, "AppxManifest.xml"), manifest);

// Guard, as for the bundle: nothing that looks like player data may ship.
let files = 0;
let bytes = 0;
function walk(dir) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, ent.name);
    if (ent.isDirectory()) walk(full);
    else {
      files += 1;
      bytes += statSync(full).size;
      // (The addons' own source files carry those names too; they sit under addon/.)
      const saved = /^NirnsideSnapshot\.lua$|^NirnsideCatalog\.lua$/i.test(ent.name) && !full.includes(join("addon", ""));
      if (/\.db(-wal|-shm)?$/i.test(ent.name) || saved) {
        console.error(`player data must not ship: ${full}`);
        process.exit(1);
      }
    }
  }
}
walk(out);
if (readdirSync(join(out, "app", ".next", "node_modules")).some((name) => lstatSync(join(out, "app", ".next", "node_modules", name)).isSymbolicLink())) {
  console.error("a link was left in app/.next/node_modules: the package would miss the module behind it");
  process.exit(1);
}
console.log(`store layout: ${files} files, ${(bytes / 1e6).toFixed(1)} MB, version ${version}, identity ${name} (${publisher})`);
