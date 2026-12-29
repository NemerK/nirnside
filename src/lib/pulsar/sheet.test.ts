import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const css = readFileSync(join(process.cwd(), "src", "app", "pulsar.css"), "utf8");
/** The stylesheet without its comments: what the browser reads. */
const code = css.replace(/\/\*[\s\S]*?\*\//g, "");

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const at = code.indexOf("\nhtml.pulsar {\n");
const TOKENS = new Map([...code.slice(at, code.indexOf("\n}", at)).matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()]));
const hex = (name: string) => {
  const v = TOKENS.get(name);
  assert.ok(v && /^#[0-9a-f]{6}$/.test(v), `${name} is not a plain colour: ${v}`);
  return v;
};
const GROUNDS = ["--bg", "--bg-elev", "--surface", "--surface-2"];
/** A rule's body, by its exact selector. */
function rule(selector: string): string {
  const start = code.indexOf(`\n${selector} {\n`);
  assert.ok(start >= 0, `no rule ${selector}`);
  return code.slice(start, code.indexOf("\n}", start));
}

test("every text colour can be read on every ground", () => {
  for (const ground of GROUNDS) {
    for (const ink of ["--fg", "--fg-muted", "--fg-subtle"]) {
      const c = contrast(hex(ink), hex(ground));
      assert.ok(c >= 4.5, `${ink} on ${ground}: ${c.toFixed(2)}`);
    }
  }
});

test("every light that says something can be read where it stands", () => {
  for (const ground of GROUNDS) {
    for (const light of ["--accent", "--holo", "--holo-2", "--pulse", "--ok", "--danger", "--info", "--gold", "--rank-mandatory", "--rank-extra"]) {
      const c = contrast(hex(light), hex(ground));
      assert.ok(c >= 4.5, `${light} on ${ground}: ${c.toFixed(2)}`);
    }
  }
  // What is written on the console's own light (a button, a part that needs you).
  assert.ok(contrast(hex("--accent-fg"), hex("--accent")) >= 7);
  assert.equal(hex("--holo"), hex("--accent"), "the console's light is the accent");
});

test("gold is only gold: none of the console's lights is a yellow", () => {
  const hue = (h: string) => {
    const n = parseInt(h.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    if (d === 0) return -1;
    const x = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (x * 60 + 360) % 360;
  };
  for (const light of ["--holo", "--holo-2", "--pulse", "--accent", "--ok", "--info"]) {
    const h = hue(hex(light));
    assert.ok(h < 30 || h > 70, `${light} (${hex(light)}) is a yellow: hue ${h.toFixed(0)}`);
  }
});

test("nothing around the page holds it: a window or Settings inside stands where it should", () => {
  for (const selector of [".pulsar-root", ".pulsar-main", ".pulsar-page"]) {
    const body = rule(selector);
    for (const holds of ["transform:", "filter:", "backdrop-filter", "contain:", "will-change", "perspective:"]) assert.ok(!body.includes(holds), `${selector} carries ${holds}`);
  }
  assert.ok(!/backdrop-filter/.test(code), "nothing is frosted: that is Orrery");
});

test("every moving thing is a transform or an opacity, and only the beam moves at rest", () => {
  const frames = [...code.matchAll(/@keyframes ([\w-]+) \{([\s\S]*?)\n\}/g)];
  assert.ok(frames.length >= 5);
  for (const [, name, body] of frames) {
    const props = new Set([...body.matchAll(/^\s+([a-z-]+):/gm)].map((m) => m[1]));
    for (const p of props) assert.ok(["transform", "opacity", "rotate", "translate", "scale"].includes(p), `${name} animates ${p}`);
  }
  const forever = [...code.matchAll(/animation:[^;]*infinite[^;]*;/g)].map((m) => m[0]);
  assert.ok(forever.length >= 1);
  for (const a of forever) assert.ok(a.includes("pulsar-sweep"), `runs forever: ${a}`);
});

test("it is still for whoever asks for stillness", () => {
  const reduced = code.slice(code.indexOf("@media (prefers-reduced-motion: reduce)"));
  for (const part of [".pulsar-beam", ".pulsar-wipe", ".pulsar-rail", ".pulsar-top::after"]) assert.ok(reduced.includes(part), `${part} still moves`);
});
