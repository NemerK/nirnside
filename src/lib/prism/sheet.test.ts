import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ASPECT_LIGHT } from "../aspect/classes";
import { isMap, isSettings, mapOf, moveBetween, placeOf, withCard } from "../aether/places";
import { toPrismHref } from "./links";

const read = (...p: string[]) => readFileSync(join(process.cwd(), "src", ...p), "utf8");
const css = read("app", "prism.css");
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

test("Prism is Aether whole and Aspect's stage, and brings nothing else", () => {
  for (const sheet of ["aether.css", "aspect-fx.css", "aspect-stage.css"]) assert.ok(code.includes(`@import "./${sheet}";`), sheet);
  // Aether's sheet carries what every look must (Settings, motion): Prism has them through it.
  const aether = read("app", "aether.css");
  for (const sheet of ["settings.css", "motion.css", "boards.css"]) assert.ok(aether.includes(`@import "./${sheet}";`), sheet);
  // Every rule here is Prism's alone: nothing of this file can reach Aether or Aspect.
  for (const m of code.matchAll(/\n([^\n{}@]+?)(?:,\n[^\n{}]+?)* \{\n/g)) assert.ok(m[1].trim().startsWith("html.prism"), `a rule not under html.prism: ${m[1].trim()}`);
  const layout = read("app", "(prism)", "prism", "layout.tsx");
  assert.ok(layout.includes("className={`aether prism ") && layout.includes('data-mode="dark"'), "the document is Aether's and Prism's, at night");
  assert.ok(layout.includes('look="prism"') && layout.includes("mode={null}"));
});

test("the stage on a card holds nothing, and the picture waits for the card to land", () => {
  const stage = /html\.prism \.aspect-stage \{\n([^}]*)\}/.exec(code)?.[1] ?? "";
  assert.ok(stage.includes("isolation: isolate"));
  for (const holds of ["transform", "filter", "contain", "will-change", "perspective", "translate", "z-index"]) assert.ok(!stage.includes(holds), `the stage carries ${holds}`);
  assert.match(code, /html\.prism \.aether-root\[data-flight\] \.aether-sheet \.afx \* \{\s*animation-play-state: paused;/);
  // A card in flight or in the fan is a still, and Aether stills every animation in one.
  assert.match(read("app", "aether.css"), /\.aether-still \*,\s*\.aether-still \*::before,\s*\.aether-still \*::after \{\s*animation: none !important;/);
  assert.ok(!/backdrop-filter/.test(code), "nothing is frosted: Aether's rule");
});

test("every class's light can be read on a character's card", () => {
  const ground = /--stage-ground: (#[0-9a-f]{6});/.exec(code)?.[1];
  assert.ok(ground);
  for (const [cls, light] of Object.entries(ASPECT_LIGHT)) assert.ok(contrast(light.a, ground) >= 4.5, `${cls}: ${contrast(light.a, ground).toFixed(2)}`);
  // Aether's night inks on it too.
  for (const ink of ["#eceef4", "#bcc2d0", "#979eaf"]) assert.ok(contrast(ink, ground) >= 4.5, ink);
});

test("Prism's places are its own, and move as Aether's do", () => {
  assert.equal(toPrismHref("/party/dailies"), "/prism/dailies");
  assert.equal(toPrismHref("/characters/123"), "/prism/c/123");
  assert.deepEqual(placeOf("/prism"), { key: "/prism", depth: 0, parent: null, root: null });
  assert.deepEqual(placeOf("/prism/c/42/skills?line=Bow"), { key: "/prism/c/42", depth: 2, parent: "/prism/characters", root: "/prism/characters" });
  assert.deepEqual(placeOf("/prism/library/sets/7"), { key: "/prism/library/sets/7", depth: 3, parent: "/prism/library/sets", root: "/prism/library" });
  const at = (p: string) => placeOf(p);
  assert.equal(moveBetween(at("/prism"), at("/prism/dailies")), "open");
  assert.equal(moveBetween(at("/prism/characters"), at("/prism/c/1")), "push");
  assert.equal(moveBetween(at("/prism/c/1"), at("/prism/c/2")), "glide");
  assert.equal(moveBetween(at("/prism/c/1/skills"), at("/prism/c/1")), "stay");
  assert.equal(moveBetween(at("/prism/c/1"), at("/prism")), "close");
  assert.equal(mapOf("/prism/c/1"), "/prism");
  assert.ok(isMap("/prism") && !isMap("/prism/dailies") && isSettings("/prism/setup") && !isSettings("/aether/dailies"));
  // The map and Settings are not cards, in either look.
  assert.deepEqual(withCard(["/prism/dailies"], "/prism"), ["/prism/dailies"]);
  assert.deepEqual(withCard(["/prism/dailies"], "/prism/setup"), ["/prism/dailies"]);
  assert.deepEqual(withCard(["/prism/dailies"], "/prism/c/1"), ["/prism/dailies", "/prism/c/1"]);
});

test("Aether is as it was: its places, its map, its Settings", () => {
  assert.deepEqual(placeOf("/aether/c/42/gear"), { key: "/aether/c/42", depth: 2, parent: "/aether/characters", root: "/aether/characters" });
  assert.deepEqual(placeOf("/somewhere/else"), { key: "/aether", depth: 0, parent: null, root: null });
  assert.ok(isMap("/aether") && isSettings("/aether/setup") && mapOf("/aether/library/sets") === "/aether");
  assert.deepEqual(withCard(["/aether/dailies"], "/aether"), ["/aether/dailies"]);
  assert.deepEqual(withCard(["/aether/dailies"], "/aether/setup"), ["/aether/dailies"]);
  // The shell and the map are Aether's unless told otherwise.
  assert.ok(read("components", "aether", "shell.tsx").includes('look = "aether"'));
  assert.ok(read("components", "aether", "map.tsx").includes('root = "/aether"'));
  const layout = read("app", "(aether)", "aether", "layout.tsx");
  assert.ok(!layout.includes("look=") && !layout.includes("lights="), "Aether's own layout asks for nothing new");
});
