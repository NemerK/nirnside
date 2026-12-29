import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PARTY_NAV } from "@/components/party/areas";
import { CARD_RADIUS, spring } from "./flight";

const css = readFileSync(join(process.cwd(), "src", "app", "aether.css"), "utf8");
const map = readFileSync(join(process.cwd(), "src", "components", "aether", "map.tsx"), "utf8");

/** The custom properties of one rule, by its exact selector line. */
function tokens(selector: string): Map<string, string> {
  const at = css.indexOf(`\n${selector} {\n`);
  assert.ok(at >= 0, `no rule ${selector}`);
  const body = css.slice(at, css.indexOf("\n}", at));
  return new Map([...body.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()]));
}
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test("the stylesheet's spring is the engine's", () => {
  assert.ok(css.includes(`--spring: ${spring()};`), "aether.css --spring is not lib/aether/flight.ts spring()");
  assert.ok(css.includes(`--card-radius: ${CARD_RADIUS}px;`));
});

test("every part has its colour and its place on the map", () => {
  const areas = new Set([...css.slice(css.indexOf("grid-template-areas:"), css.indexOf("gap:", css.indexOf("grid-template-areas:"))).matchAll(/[a-z]{3}/g)].map((m) => m[0]));
  const placed = new Map([...map.slice(map.indexOf("const AREA"), map.indexOf("};", map.indexOf("const AREA"))).matchAll(/"?([\w-]+)"?: "([a-z]{3})"/g)].map((m) => [m[1], m[2]]));
  for (const item of PARTY_NAV.flatMap((g) => g.items)) {
    assert.ok(css.includes(`.aether-app-${item.id} {`), `${item.id} has no colour`);
    if (item.id === "home") continue;
    const area = placed.get(item.id);
    assert.ok(area, `${item.id} has no tile on the map`);
    assert.ok(areas.has(area), `${item.id}'s area ${area} is not on the grid`);
  }
  assert.ok(areas.has("now"));
});

test("text can be read on every ground, by day and by night", () => {
  for (const selector of ["html.aether", 'html.aether[data-mode="dark"]']) {
    const t = tokens(selector);
    for (const ground of ["--bg", "--bg-elev", "--surface", "--surface-2"]) {
      for (const ink of ["--fg", "--fg-muted", "--fg-subtle", "--accent", "--ok", "--danger", "--info", "--gold"]) {
        const ratio = contrast(t.get(ink)!, t.get(ground)!);
        assert.ok(ratio >= 4.5, `${selector}: ${ink} on ${ground} is ${ratio.toFixed(2)}`);
      }
    }
    assert.ok(contrast(t.get("--accent-fg")!, t.get("--accent")!) >= 4.5);
  }
});

test("gold is only gold: no part's colour is one", () => {
  for (const m of css.matchAll(/\.aether-app-[\w-]+ \{ --tint-a: (#[0-9a-f]{6}); --tint-b: (#[0-9a-f]{6}); \}/g)) {
    for (const hex of [m[1], m[2]]) {
      const n = parseInt(hex.slice(1), 16);
      const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      const yellow = r > 170 && g > 130 && b < 90 && r - g < 70;
      assert.ok(!yellow, `${m[0]} is gold`);
    }
  }
});

test("at rest nothing is held: the page's card has no transform, filter or containment of its own", () => {
  const rule = css.slice(css.indexOf("\n.aether-sheet {"), css.indexOf("}", css.indexOf("\n.aether-sheet {")));
  for (const held of ["transform", "filter", "contain", "will-change", "perspective"]) assert.ok(!new RegExp(`\\b${held}\\s*:`).test(rule), `.aether-sheet holds ${held}`);
});

test("a flight moves by transform and opacity alone, and where a thing turns is set on the thing", () => {
  const engine = readFileSync(join(process.cwd(), "src", "components", "aether", "engine.ts"), "utf8");
  // A clip path, or an origin inside a frame, takes the whole flight off the compositor.
  assert.ok(!/clipPath|clip-path/.test(engine.replace(/\/\*[\s\S]*?\*\//g, "")), "the engine animates a clip path");
  for (const m of engine.matchAll(/\{[^{}]*transformOrigin[^{}]*\}/g)) assert.ok(m[0].includes("visibility"), `an origin in a frame: ${m[0]}`);
  for (const m of engine.matchAll(/\.animate\(\s*\[([^\]]*)\]/g)) {
    for (const key of m[1].matchAll(/(\w+):/g)) assert.ok(["transform", "opacity", "offset"].includes(key[1]), `a frame animates ${key[1]}`);
  }
  // Nothing in the stylesheet keeps the window being drawn at rest: no animation that never ends, but the line on a face that is waiting.
  const forever = [...css.matchAll(/animation:[^;]*infinite[^;]*;/g)].map((m) => m[0]);
  assert.deepEqual(forever, ["animation: aether-breathe 1.1s ease-in-out infinite alternate;"]);
  assert.ok(!css.includes("@property"), "a registered colour is animated by painting");
});

test("no tile is empty: every part's tile says a figure first, and the big ones go on", () => {
  // A tile for a part is a <Tile id=…>; each has a glance.
  const tiles = [...map.matchAll(/<Tile\b[^>]*?id="([\w-]+)"[\s\S]*?(?=<Tile\b|<\/div>\n  \);)/g)];
  assert.ok(tiles.length >= 11, `only ${tiles.length} tiles`);
  for (const t of tiles) {
    assert.ok(t[0].includes("glance="), `${t[1]} has no figure`);
    if (!t[0].includes('className="slim"')) assert.ok(t[0].includes("aether-lines"), `${t[1]} has nothing under its figure`);
  }
  assert.ok(map.includes("<TileArt href={href} />"), "a tile has no scene");
});
