import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { metroLines } from "./lines";

const css = readFileSync(join(process.cwd(), "src", "app", "metro.css"), "utf8");

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function tokens(selector: string): Map<string, string> {
  const at = css.indexOf(`\n${selector} {\n`);
  assert.ok(at >= 0, `no rule ${selector}`);
  const body = css.slice(at, css.indexOf("\n}", at));
  return new Map([...body.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()]));
}
const LINES = new Map([...css.matchAll(/\.metro-line-([\w-]+) \{ --line: (#[0-9a-f]{6}); \}/g)].map((m) => [m[1], m[2]]));

test("every line of the network has its colour, and white can be read on it", () => {
  const lines = metroLines(new Set(), [{ id: "1", name: "Somebody" }]);
  assert.ok(lines.length >= 4);
  for (const l of lines) {
    const colour = LINES.get(l.id);
    assert.ok(colour, `${l.name} has no colour`);
    assert.ok(contrast("#ffffff", colour) >= 4.5, `white on ${l.name} is ${contrast("#ffffff", colour).toFixed(2)}`);
  }
});

test("gold is only gold: no line is yellow", () => {
  for (const [id, hex] of LINES) {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    assert.ok(!(r > 170 && g > 130 && b < 90 && r - g < 70), `${id} is gold`);
  }
});

test("a line can be told from the page it is drawn on, by day and by night", () => {
  for (const selector of ["html.metro", 'html.metro[data-mode="dark"]']) {
    const ground = tokens(selector).get("--bg-elev")!;
    for (const [id, hex] of LINES) assert.ok(contrast(hex, ground) >= 3, `${selector}: the ${id} line on the page is ${contrast(hex, ground).toFixed(2)}`);
  }
});

test("text can be read on every ground, by day and by night, and on the board", () => {
  for (const selector of ["html.metro", 'html.metro[data-mode="dark"]']) {
    const t = tokens(selector);
    for (const ground of ["--bg", "--bg-elev", "--surface", "--surface-2"]) {
      for (const ink of ["--fg", "--fg-muted", "--fg-subtle", "--accent", "--ok", "--danger"]) {
        const ratio = contrast(t.get(ink)!, t.get(ground)!);
        assert.ok(ratio >= 4.5, `${selector}: ${ink} on ${ground} is ${ratio.toFixed(2)}`);
      }
    }
  }
  const board = css.slice(css.indexOf("--board: "), css.indexOf("--board-rule"));
  const [ground, ink, dim, ready] = [...board.matchAll(/#[0-9a-f]{6}/g)].map((m) => m[0]);
  for (const c of [ink, dim, ready]) assert.ok(contrast(c, ground) >= 4.5, `${c} on the board`);
});

test("the look has no mark that is somebody else's: no ring and bar", () => {
  assert.ok(!/roundel/i.test(css), "a roundel is a transit authority's own sign");
});
