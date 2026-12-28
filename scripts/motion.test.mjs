import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * How the app moves (src/app/motion.css, src/components/motion.tsx): the
 * owner asked for Settings' motion everywhere and for nothing to look
 * different ("I don't mean change how Orrery looks, just the animation
 * style and how smooth it feels"). These hold the stylesheet and the
 * mover to that.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (...p) => readFileSync(join(root, ...p), "utf8");
const css = read("src", "app", "motion.css");
const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
const mover = read("src", "components", "motion.tsx");

test("motion.css gives nothing a colour, a size or a typeface of its own", () => {
  assert.ok(!/#[0-9a-f]{3,8}\b|rgb\(|hsl\(|oklch\(|var\(--(accent|gold|bg|fg|surface)/i.test(bare), "no colour");
  assert.ok(!/font(-family|-size|-weight)?\s*:/.test(bare), "no type");
  for (const m of bare.matchAll(/([a-z-]+)\s*:\s*transparent/g)) assert.ok(/!important/.test(bare.slice(m.index, m.index + 80)), "transparent only to put a mark away for a flight");
});

test("what it holds, it holds only for a movement", () => {
  // Every rule is under a mark the mover sets for a flight, a class of something that opens, or a keyframe.
  const selectors = [...bare.matchAll(/(^|\})\s*([^{}@]+)\{/g)].map((m) => m[2].trim()).filter((s) => !/^(from|to|\d+%)$/.test(s));
  for (const s of selectors) assert.match(s, /data-glide-host|data-gliding|nirn-veil|nirn-window|nirn-drop|role=/, `a rule for "${s}"`);
});

test("reduced motion stills it, and Inkwash only fades", () => {
  const reduced = bare.slice(bare.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.ok(reduced.includes("animation: none !important"));
  for (const name of [".nirn-veil", ".nirn-window", ".nirn-drop"]) assert.ok(reduced.includes(name), `${name} is stilled`);
  assert.match(bare, /html\.inkwash \.nirn-window\s*\{[^}]*animation-name:\s*nirn-veil-in/);
  assert.ok(mover.includes('matchMedia("(prefers-reduced-motion: reduce)").matches') && mover.includes('classList.contains("inkwash")'));
});

test("every look carries it, and every frame says what arrives", () => {
  for (const sheet of ["globals.css", "party.css", "orrery.css", "lorebook.css", "inkwash.css"]) assert.ok(read("src", "app", sheet).includes('@import "./motion.css";'), sheet);
  for (const shell of [["party", "party-shell.tsx"], ["orrery", "shell.tsx"], ["lorebook", "shell.tsx"], ["inkwash", "shell.tsx"], ["atlas", "shell.tsx"]]) assert.ok(read("src", "components", ...shell).includes("data-arrive"), shell.join("/"));
  assert.ok(read("src", "components", "live.tsx").includes("<Motion />"), "Live carries the mover into every frame");
});

test("a page is never drawn anew just to animate it, and nothing stays held when a movement is over", () => {
  // The templates that re-mounted every page for a fade are gone: the mover animates what is there.
  assert.ok(!existsSync(join(root, "src", "app", "(party)", "party", "template.tsx")));
  assert.ok(!existsSync(join(root, "src", "app", "(inkwash)", "inkwash", "template.tsx")));
  assert.ok(mover.includes('fill: "backwards"'), "an arriving block is held only until it begins");
  assert.ok(!/fill: "(both|forwards)"[^\n]*\n[^\n]*block\.animate/.test(mover));
  assert.ok(mover.includes("ghost.remove()") && mover.includes('removeAttribute("data-glide-host")') && mover.includes('removeAttribute("data-gliding")'));
  assert.ok(mover.includes("translate") && !/transform:/.test(mover), "blocks move by translate, so whatever a block does with its own transform is kept");
});

test("the flying highlight is the look's own drawing: a copy of the link, with nothing in it", () => {
  assert.ok(mover.includes("current.cloneNode(false)"));
  assert.ok(mover.includes('"aria-hidden", "true"') && mover.includes('"pointer-events": "none"') && mover.includes('removeAttribute(name)'));
});
