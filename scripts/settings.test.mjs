import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Settings wears the look it is opened in. Two things hold that:
 * its stylesheet has no colour of its own (only the looks' tokens), and
 * the small windows that show each look are in that look's real colours,
 * read here from the look's own stylesheet.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const css = read("src/app/settings.css");
const previews = read("src/components/settings/previews.tsx");
const hexes = (text) => [...text.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0].toLowerCase());

test("Settings has no colour of its own", () => {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.deepEqual(hexes(code), [], "a colour written into settings.css would look wrong in five looks out of six");
  // Shadows may darken; nothing else is given a colour by number.
  for (const m of code.matchAll(/rgb\(([^)]*)\)/g)) assert.match(m[1], /^0 0 0 \//, `rgb(${m[1]}) is not a plain shadow`);
  for (const token of ["--bg", "--surface", "--fg", "--accent", "--border"]) assert.ok(code.includes(`var(${token}`), `${token} is not used`);
  assert.ok(!/gold/i.test(code), "gold is for gold");
});

test("each look's small window is in that look's own colours", () => {
  const sheets = { party: "party.css", orrery: "orrery.css", lorebook: "lorebook.css", inkwash: "inkwash.css", aether: "aether.css", metro: "metro.css", pulsar: "pulsar.css", aspect: "aspect.css", prism: "aether.css", atlas: "globals.css" };
  const table = previews.slice(previews.indexOf("const LOOK_INK"), previews.indexOf("const at ="));
  for (const [look, file] of Object.entries(sheets)) {
    const line = table.split("\n").find((l) => l.trim().startsWith(`${look}:`));
    assert.ok(line, `${look} has no small window`);
    const theirs = new Set(hexes(read(`src/app/${file}`)));
    for (const hex of hexes(line)) assert.ok(theirs.has(hex), `${look}: ${hex} is not in ${file}`);
    assert.equal(hexes(line).length, 5);
  }
});

test("the light and dark examples are the two looks' real sides", () => {
  const table = previews.slice(previews.indexOf("const SIDES"), previews.indexOf("export function ModeExample"));
  for (const [look, file] of [["inkwash", "inkwash.css"], ["aether", "aether.css"], ["metro", "metro.css"], ["atlas", "globals.css"]]) {
    const line = table.split("\n").find((l) => l.trim().startsWith(`${look}:`));
    const theirs = new Set(hexes(read(`src/app/${file}`)));
    assert.equal(hexes(line).length, 8, `${look}: four colours a side`);
    for (const hex of hexes(line)) assert.ok(theirs.has(hex), `${look}: ${hex} is not in ${file}`);
  }
});

test("motion stops for reduced motion, and Inkwash keeps only the fades", () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.set,/);
  assert.match(css, /html\.inkwash \.set-page,[\s\S]*?animation-name: set-fade;/);
});

test("every look's stylesheet brings Settings with it", () => {
  for (const file of ["globals.css", "party.css", "orrery.css", "lorebook.css", "inkwash.css", "aether.css", "metro.css", "pulsar.css", "aspect.css"]) {
    assert.ok(read(`src/app/${file}`).includes('@import "./settings.css";'), `${file} does not import settings.css`);
  }
});
