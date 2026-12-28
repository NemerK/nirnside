import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MOTION, arrivalFrom, arrivalOf, glides, type NavMark } from "./motion";

const main = (index: number): NavMark => ({ key: "Main#0", index, axis: "y" });
const tabs = (index: number): NavMark => ({ key: "Character sections#0", index, axis: "x" });

test("down the menu, the page comes from below; up it, from above", () => {
  assert.deepEqual(arrivalFrom([main(2)], [main(5)]), { axis: "y", dir: 1, by: "Main#0" });
  assert.deepEqual(arrivalFrom([main(5)], [main(2)]), { axis: "y", dir: -1, by: "Main#0" });
});

test("along a row of tabs, the page comes from the side moved towards", () => {
  assert.deepEqual(arrivalFrom([main(4), tabs(0)], [main(4), tabs(3)]), { axis: "x", dir: 1, by: "Character sections#0" });
  assert.deepEqual(arrivalFrom([main(4), tabs(3)], [main(4), tabs(1)]), { axis: "x", dir: -1, by: "Character sections#0" });
});

test("the main menu decides before a row of tabs that changed with it", () => {
  assert.deepEqual(arrivalFrom([main(1), tabs(2)], [main(6), tabs(0)]), { axis: "y", dir: 1, by: "Main#0" });
});

test("nothing a menu shows moved: the page rises, from no side", () => {
  // Another character, same tab.
  assert.deepEqual(arrivalFrom([main(4), tabs(2)], [main(4), tabs(2)]), { axis: "y", dir: 0, by: null });
  // A menu that was not there before, or shows no current link, says nothing.
  assert.deepEqual(arrivalFrom([main(4)], [main(4), tabs(0)]), { axis: "y", dir: 0, by: null });
  assert.deepEqual(arrivalFrom([main(-1)], [main(3)]), { axis: "y", dir: 0, by: null });
  assert.deepEqual(arrivalFrom([], []), { axis: "y", dir: 0, by: null });
});

test("a highlight glides only where it has somewhere to come from", () => {
  assert.deepEqual(glides([main(1), tabs(2)], [main(1), tabs(4)]), ["Character sections#0"]);
  assert.deepEqual(glides([main(1)], [main(3), tabs(0)]), ["Main#0"]);
  assert.deepEqual(glides([main(-1)], [main(3)]), []);
  assert.deepEqual(glides([main(3)], [main(-1)]), []);
});

test("blocks arrive a beat apart, and the beats stop", () => {
  const down = { axis: "y", dir: 1 } as const;
  assert.deepEqual(arrivalOf(down, 0), { translate: "0 22px", duration: 300, delay: 0 });
  assert.equal(arrivalOf(down, 3).delay, 135);
  assert.equal(arrivalOf(down, 40).delay, MOTION.beats * MOTION.beatMs);
  assert.equal(arrivalOf({ axis: "y", dir: -1 }, 0).translate, "0 -22px");
  assert.equal(arrivalOf({ axis: "x", dir: 1 }, 0).translate, "22px 0");
  assert.equal(arrivalOf({ axis: "x", dir: -1 }, 0).translate, "-22px 0");
  assert.deepEqual(arrivalOf({ axis: "y", dir: 0 }, 1), { translate: "0 10px", duration: 360, delay: 45 });
});

test("nobody waits long for a page: the last block has begun within a third of a second and all is still within 0.7", () => {
  const last = arrivalOf({ axis: "y", dir: 0 }, 99);
  assert.ok(last.delay <= 330, `last block begins after ${last.delay} ms`);
  assert.ok(last.delay + last.duration <= 700);
});

test("the app moves with Settings' own curves, times and distances", () => {
  const css = readFileSync(join(process.cwd(), "src", "app", "settings.css"), "utf8");
  assert.ok(css.includes(`--set-ease: ${MOTION.ease};`));
  assert.ok(css.includes(`--set-spring: ${MOTION.spring};`));
  assert.match(css, new RegExp(`transform ${MOTION.glideMs}ms var\\(--set-spring\\)`), "the highlight's flight");
  assert.match(css, new RegExp(`set-from-below ${MOTION.arriveMs}ms`), "a page from a side");
  assert.ok(css.includes(`transform: translateY(${MOTION.arrivePx}px);`) && css.includes(`transform: translateY(-${MOTION.arrivePx}px);`));
  assert.ok(css.includes(`transform: translateY(${MOTION.risePx}px);`));
  assert.ok(css.includes(`var(--i, 0) * ${MOTION.beatMs}ms`), "a beat");
});
