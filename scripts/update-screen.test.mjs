import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The update screen in the app's window (src/components/update-screen.tsx)
 * is the launcher's picture drawn again (installer/launcher.html): the same
 * land, the same orrery, the same colours. They are two files in two
 * languages, so this holds them to one drawing: a change to one is a
 * change to both. It also holds the screen to asking nobody for anything,
 * and to no gold.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const launcher = read("installer/launcher.html");
const scene = launcher.slice(launcher.indexOf('<div class="scene"'), launcher.indexOf('<div class="ui">'));
const screen = read("src/components/update-screen.tsx");
const css = read("src/app/update.css");
const paths = (text) => [...text.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]);

test("the land is the launcher's land", () => {
  const land = paths(scene);
  assert.equal(land.length, 3, "three ridges in the launcher's scene");
  for (const d of land) assert.ok(screen.includes(`d="${d}"`), `the update screen is missing a ridge: ${d.slice(0, 40)}`);
});

test("the orrery is the launcher's orrery", () => {
  const radii = (text, cls) => [...text.matchAll(new RegExp(`<circle class(?:Name)?="${cls}"[^>]* r="(\\d+)"`, "g"))].map((m) => m[1]);
  assert.deepEqual(radii(screen, "upd-ring"), radii(scene, "ring d"), "the three inner rings");
  assert.deepEqual(radii(screen, "upd-arc"), radii(scene, "arc"), "the ring that fills");
  // The ring's length in the stylesheet is the launcher's, so the same share of it is lit.
  const length = (text, sel) => text.match(new RegExp(`${sel}[^}]*stroke-dasharray:\\s*([\\d.]+)`))?.[1];
  assert.equal(length(css, "\\.upd-arc \\{"), length(launcher, "\\.arc \\{"));
  // As many ticks, as far apart: one every 7.5 degrees.
  assert.equal([...scene.matchAll(/<line /g)].length, 48);
  assert.ok(screen.includes("length: 48") && screen.includes("i * 7.5"));
});

test("the colours are the launcher's, and none of them is gold", () => {
  const hexes = (text) => new Set([...text.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toLowerCase()));
  const theirs = hexes(launcher);
  const block = css.slice(css.indexOf("The update screen"));
  for (const hex of [...hexes(screen), ...hexes(block)]) assert.ok(theirs.has(hex), `${hex} is not one of the launcher's colours`);
  const palette = (text, prefix) => Object.fromEntries([...text.matchAll(new RegExp(`--${prefix}(night|star|sky|aurora|ember|fg|muted|subtle):\\s*(#[0-9a-f]{6})`, "g"))].map((m) => [m[1], m[2]]));
  assert.deepEqual(palette(block, "upd-"), palette(launcher, ""));
  assert.equal(Object.keys(palette(block, "upd-")).length, 8);
});

test("the screen asks nobody for anything", () => {
  for (const text of [screen, css]) {
    assert.ok(!/https?:\/\//.test(text.replace(/\/\*[\s\S]*?\*\//g, "")), "no address in it");
    assert.ok(!/@import\s+url|@font-face/.test(text), "no typeface of its own: the look's are used");
  }
});

test("reduced motion stills it, and a figure is shown only where the launcher gave one", () => {
  assert.ok(/@media \(prefers-reduced-motion: reduce\) \{\s*\.upd,/.test(css));
  assert.ok(screen.includes("{measured || ready ? ("), "the percent is drawn only when measured");
  assert.ok(css.includes('.upd[data-measured="no"] .upd-arc'), "and a light circles the ring where it is not");
});
