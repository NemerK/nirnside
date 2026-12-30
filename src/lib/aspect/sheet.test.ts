import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ASPECT_LIGHT } from "./classes";

// The look's own sheet, and the stage's, which it shares with Prism (aspect-stage.css).
const css = ["aspect.css", "aspect-stage.css"].map((f) => readFileSync(join(process.cwd(), "src", "app", f), "utf8")).join("\n");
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
const at = code.indexOf("\nhtml.aspect {\n");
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

test("every colour that says something can be read where it stands", () => {
  for (const ground of GROUNDS) {
    for (const light of ["--accent", "--ok", "--danger", "--info", "--gold", "--rank-mandatory", "--rank-extra"]) {
      const c = contrast(hex(light), hex(ground));
      assert.ok(c >= 4.5, `${light} on ${ground}: ${c.toFixed(2)}`);
    }
  }
  assert.ok(contrast(hex("--accent-fg"), hex("--accent")) >= 7);
  // A class's light writes the line over a character's name: it must be readable on the night.
  for (const [cls, light] of Object.entries(ASPECT_LIGHT)) assert.ok(contrast(light.a, hex("--bg")) >= 4.5, `${cls}'s light on the night`);
});

test("gold is only gold: the look's own accent is no yellow, and a class's light never colours the interface", () => {
  const hue = (h: string) => {
    const n = parseInt(h.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    if (d === 0) return -1;
    const x = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (x * 60 + 360) % 360;
  };
  for (const light of ["--accent", "--ok", "--info"]) {
    const h = hue(hex(light));
    assert.ok(h < 30 || h > 70, `${light} (${hex(light)}) is a yellow: hue ${h.toFixed(0)}`);
  }
  // var(--a) is the class's light. It may light the stage, the hero and a crest; nothing else.
  for (const m of code.matchAll(/\n([^\n{}]+?) \{\n([^}]*)\}/g)) {
    if (!m[2].includes("var(--a)")) continue;
    const selector = m[1].split("\n").pop()!.trim();
    assert.ok(/^\.aspect-(glow|hero-ring|kind|rule|tabs|step|crest)\b/.test(selector), `${selector} takes the class's light`);
  }
  assert.ok(!/var\(--gold\)/.test(code.slice(code.indexOf(".aspect-root"))), "nothing in the frame is gold");
});

test("nothing around the page holds it: a window or Settings inside stands where it should", () => {
  for (const selector of [".aspect-root", ".aspect-main", ".aspect-page", ".aspect-stage", ".aspect-stage-body"]) {
    const body = rule(selector);
    for (const holds of ["transform:", "filter:", "backdrop-filter", "contain:", "will-change", "perspective:", "translate:", "z-index"]) assert.ok(!body.includes(holds), `${selector} carries ${holds}`);
  }
  // One thing is frosted, and it stands beside the page: the strip.
  assert.equal([...code.matchAll(/\n\s+backdrop-filter:/g)].length, 1);
  assert.ok(rule(".aspect-head").includes("backdrop-filter"));
});

test("the effects stand behind the page or just in front of it, never over a window, and never take a click", () => {
  assert.ok(rule(".aspect-stage > .afx .grp > *").includes("z-index: -1"));
  assert.ok(rule(".aspect-stage > .afx .grp > .over").includes("z-index: 2"));
  const strip = Number(/z-index: (\d+)/.exec(rule(".aspect-head"))?.[1]);
  assert.ok(strip > 2, "the strip is above them");
  // Windows are at 80 and Settings at 70 (modal.tsx, settings.css): far above 2.
  const fx = readFileSync(join(process.cwd(), "src", "app", "aspect-fx.css"), "utf8");
  assert.ok(/\.afx\{[^}]*pointer-events:none/.test(fx));
  assert.ok(rule(".aspect-glow").includes("pointer-events: none"));
  // They are the first screen of the stage and no more, so a long page is read on plain night.
  assert.ok(rule(".aspect-stage > .afx").includes("overflow: clip"));
});

test("it is still for whoever asks for stillness", () => {
  const reduced = code.slice(code.indexOf("@media (prefers-reduced-motion: reduce)"));
  for (const part of [".aspect-hero .aspect-name", ".aspect-crest:hover"]) assert.ok(reduced.includes(part), `${part} still moves`);
  const forever = [...code.matchAll(/animation:[^;]*infinite[^;]*;/g)];
  assert.equal(forever.length, 0, "the frame itself has nothing that runs forever: only a class's picture does");
});
