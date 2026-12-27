import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The mark is drawn in four places: its source (src/app/icon.svg), its
 * small form (scripts/icon-small.svg), the component (NirnsideMark, both
 * forms) and the launcher's window (the header, and the window's own icon
 * from the small form). They are the same shapes; this holds them to it,
 * so a change to one is a change to all.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const shapes = (svg) => [...svg.replace(/<!--[\s\S]*?-->/g, "").matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]);
const colors = (svg) => [...new Set([...svg.replace(/<!--[\s\S]*?-->/g, "").matchAll(/#[0-9A-Fa-f]{6}/g)].map((m) => m[0].toUpperCase()))].sort();

const full = read("src/app/icon.svg");
const small = read("scripts/icon-small.svg");
const component = read("src/components/nirnside-mark.tsx");
const launcher = read("installer/launcher.html");

test("the mark has shapes to compare", () => {
  assert.ok(shapes(full).length >= 6, "the mark's paths");
  assert.ok(shapes(small).length >= 3, "the small mark's paths");
});

test("the component draws the mark and its small form", () => {
  for (const d of [...shapes(full), ...shapes(small)]) assert.ok(component.includes(`d="${d}"`), `NirnsideMark is missing ${d.slice(0, 40)}`);
  const inComponent = colors(component);
  for (const c of [...colors(full), ...colors(small)]) assert.ok(inComponent.includes(c), `NirnsideMark is missing the color ${c}`);
});

test("the launcher's window carries the mark in its header and the small form as its icon", () => {
  for (const d of shapes(full)) assert.ok(launcher.includes(`d="${d}"`), `the launcher's header is missing ${d.slice(0, 40)}`);
  const icon = decodeURIComponent(launcher.match(/<link rel="icon" href="data:image\/svg\+xml,([^"]+)"/)?.[1] ?? "");
  assert.ok(icon.startsWith("<svg"), "the window's icon is an SVG inside the page");
  for (const d of shapes(small)) assert.ok(icon.includes(`d="${d}"`), `the window's icon is missing ${d.slice(0, 40)}`);
});

test("no gold in the mark", () => {
  // Gold is for gold amounts and legendary items; a warm yellow here would be a slip.
  for (const c of [...colors(full), ...colors(small)]) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    assert.ok(!(r > 200 && g > 150 && b < 110), `${c} reads as gold`);
  }
});
