/**
 * Makes a one-file preview of the launcher's window, to look at in any
 * browser with nothing installed: the page (installer/launcher.html) with
 * its typefaces inside it and a stand-in for the launcher's program
 * (demo.js) before its own script. A strip across the top picks what to
 * look at: a normal start, an update, a first install, an error.
 *
 *   npm run launcher:preview            writes .next/launcher-preview.html
 *   node scripts/launcher-preview/build.mjs <file>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const installer = join(here, "..", "..", "installer");
const out = resolve(process.argv[2] ?? join(here, "..", "..", ".next", "launcher-preview.html"));

function once(text, find, put) {
  if (text.split(find).length !== 2) throw new Error(`expected exactly one "${find.slice(0, 40)}" in the page`);
  return text.replace(find, () => put);
}

let page = readFileSync(join(installer, "launcher.html"), "utf8");
for (const name of ["outfit", "figtree"]) {
  const data = readFileSync(join(installer, "fonts", `${name}.woff2`)).toString("base64");
  page = once(page, `url("/font/${name}.woff2")`, `url("data:font/woff2;base64,${data}")`);
}
page = page.replaceAll("{{LAUNCHER_VERSION}}", "preview").replaceAll("{{LAUNCHER_COMMIT}}", "0000000");
const script = "  <script>\n    const $ = (id) => document.getElementById(id);";
page = once(page, script, `  <script>\n${readFileSync(join(here, "demo.js"), "utf8")}  </script>\n${script}`);
page = once(
  page,
  "<title>Nirnside Launcher</title>",
  '<title>Nirnside launcher preview</title>\n  <meta name="claude:search" content="A working preview of the Nirnside launcher window: a night sky with a turning orrery whose outer ring fills as an install or update runs, a headline, a what is new panel and one large button. A strip at the top switches between a normal start, an update, a first install and an error. Dark, animated, a game-launcher style start screen." />',
);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, page);
console.log(`${out} (${Math.round(page.length / 1024)} KB)`);
