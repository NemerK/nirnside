import { test } from "node:test";
import assert from "node:assert/strict";
import { WINDOW_FROM, WINDOW_MS, widgetArrival, windowOpening } from "./motion";

test("a window opens out of the middle of its app's icon", () => {
  const win = { left: 20, top: 60, width: 1400, height: 900 };
  const icon = { left: 700, top: 1000, width: 44, height: 44 };
  const { keyframes, options } = windowOpening(win, icon);
  assert.equal(keyframes[0].transformOrigin, "702px 962px");
  assert.equal(keyframes[1].transformOrigin, keyframes[0].transformOrigin, "it does not swing while it opens");
  assert.equal(keyframes[0].opacity, 0);
  assert.equal(keyframes[0].scale, String(WINDOW_FROM));
  assert.equal(keyframes[1].scale, "1");
  assert.equal(options.duration, WINDOW_MS);
  assert.equal(options.fill, undefined, "nothing is held afterwards");
});

test("with no icon to open from, it rises from its own foot", () => {
  const { keyframes } = windowOpening({ left: 0, top: 0, width: 1000, height: 600 }, null);
  assert.equal(keyframes[0].transformOrigin, "500px 600px");
});

test("a window is quick and never starts from nothing", () => {
  assert.ok(WINDOW_MS <= 400);
  assert.ok(WINDOW_FROM >= 0.8 && WINDOW_FROM < 1);
});

test("widgets arrive a beat apart, and the last has begun within a third of a second", () => {
  assert.equal(widgetArrival(0).options.delay, 0);
  assert.equal(widgetArrival(2).options.delay, 70);
  assert.ok((widgetArrival(40).options.delay as number) <= 350);
  assert.equal(widgetArrival(3).options.fill, "backwards", "held only until it begins");
  assert.equal(widgetArrival(0).keyframes[1].scale, "1");
});
