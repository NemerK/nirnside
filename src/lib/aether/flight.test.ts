import assert from "node:assert/strict";
import { test } from "node:test";
import { dived, DIVE_MAX, DIVE_MIN, fan, fanScale, GROW_STEPS, growFrames, middleOf, spring, springAt } from "./flight";

const card = { left: 30, top: 80, width: 1200, height: 700 };

test("the spring starts at nothing, ends home, and goes a little past on the way", () => {
  const points = spring().slice(7, -1).split(", ").map(Number);
  assert.equal(points[0], 0);
  assert.equal(points.at(-1), 1);
  const peak = Math.max(...points);
  assert.ok(peak > 1 && peak < 1.06, `peak ${peak}`);
  assert.ok(Math.max(...spring(1).slice(7, -1).split(", ").map(Number)) <= 1.001);
  // Home when the flight ends: nothing waits on a tail nobody sees.
  assert.ok(Math.abs(springAt(0.8) - 1) < 0.02, String(springAt(0.8)));
  assert.equal(springAt(1), 1);
});

/** Where a point of the page (in the card's own pixels) is on the screen at one frame: through the inner box, then the outer. */
function through(frames: { outer: Keyframe[]; inner: Keyframe[] }, i: number, x: number, y: number) {
  const read = (k: Keyframe) => {
    const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+), ([-\d.]+)\)/.exec(String(k.transform))!;
    return m.slice(1).map(Number);
  };
  const [ix, iy, isx, isy] = read(frames.inner[i]);
  const [ox, oy, osx, osy] = read(frames.outer[i]);
  const lx = ix + x * isx;
  const ly = iy + y * isy;
  return { x: card.left + ox + lx * osx, y: card.top + oy + ly * osy, window: { left: card.left + ox, top: card.top + oy, width: card.width * osx, height: card.height * osy }, scale: [isx * osx, isy * osy] };
}

const near = (a: { left: number; top: number; width: number; height: number }, b: typeof a) =>
  assert.ok((["left", "top", "width", "height"] as const).every((k) => Math.abs(a[k] - b[k]) < 0.5), `${JSON.stringify(a)} is not ${JSON.stringify(b)}`);

test("a card grown out of a flat tile starts as the tile, keeps its proportions, and is cropped at the foot", () => {
  const tile = { left: 400, top: 300, width: 300, height: 100 };
  const frames = growFrames(card, tile);
  assert.equal(frames.outer.length, GROW_STEPS + 1);
  const start = through(frames, 0, 0, 0);
  // The outer box is the tile; the page is a quarter of its size (300 of 1200) in both directions, its top left on the tile's.
  near(start.window, tile);
  assert.ok(Math.abs(start.scale[0] - 0.25) < 0.001 && Math.abs(start.scale[1] - 0.25) < 0.001, String(start.scale));
  assert.ok(Math.abs(start.x - 400) < 0.5 && Math.abs(start.y - 300) < 0.5);
  const end = through(frames, GROW_STEPS, 0, 0);
  near(end.window, card);
  assert.deepEqual(end.scale, [1, 1]);
});

test("out of a tall thing it is cropped at the sides and stays in the middle", () => {
  const tall = { left: 100, top: 100, width: 100, height: 350 };
  const start = through(growFrames(card, tall), 0, 600, 0);
  // 350 of 700: a half. The page's middle (600) stands on the thing's middle (150).
  assert.ok(Math.abs(start.scale[0] - 0.5) < 0.001);
  assert.ok(Math.abs(start.x - 150) < 0.5, String(start.x));
});

test("on the way the page is never squeezed: one scale for both sides at every frame", () => {
  const frames = growFrames(card, { left: 700, top: 500, width: 180, height: 90 });
  for (let i = 0; i <= GROW_STEPS; i++) {
    const at = through(frames, i, 0, 0);
    assert.ok(Math.abs(at.scale[0] - at.scale[1]) < 0.002, `frame ${i}: ${at.scale}`);
  }
});

test("shrinking back is the same way the other way round", () => {
  const tile = { left: 400, top: 300, width: 300, height: 100 };
  const back = growFrames(card, tile, true);
  near(through(back, 0, 0, 0).window, card);
  near(through(back, GROW_STEPS, 0, 0).window, tile);
});

test("a flight is transforms and nothing else, so the compositor can run it", () => {
  const frames = growFrames(card, { left: 10, top: 10, width: 50, height: 50 });
  for (const k of [...frames.outer, ...frames.inner]) assert.deepEqual(Object.keys(k).sort(), ["offset", "transform"]);
  const d = dived(card, { left: 100, top: 144, width: 400, height: 300 }, card);
  assert.deepEqual(Object.keys(d).sort(), ["origin", "scale", "transform"]);
});

test("the camera dives into the thing clicked, and never past the limit", () => {
  const layer = { left: 0, top: 44, width: 1260, height: 760 };
  const tile = { left: 100, top: 144, width: 400, height: 300 };
  const d = dived(layer, tile, card);
  assert.equal(d.scale, 3);
  assert.equal(d.origin, "300px 250px");
  // The tile's middle (300, 294) goes towards the card's (630, 430).
  assert.equal(d.transform, "translate(198px, 81.6px) scale(3)");
  assert.equal(dived(layer, { left: 10, top: 50, width: 20, height: 20 }, card).scale, DIVE_MAX);
  assert.equal(dived(layer, card, card).scale, DIVE_MIN);
});

test("with nothing clicked a flight starts from the middle", () => {
  assert.deepEqual(middleOf({ left: 0, top: 0, width: 1000, height: 500 }, 0.5), { left: 250, top: 125, width: 500, height: 250 });
});

test("the fan lays the cards over one another only as far as it must", () => {
  assert.deepEqual(fan(0, 1000, 400), []);
  assert.deepEqual(fan(1, 1000, 400), [300]);
  assert.deepEqual(fan(2, 1000, 400, 20), [90, 510]);
  const eight = fan(8, 1000, 400);
  assert.equal(eight[0], 0);
  assert.ok(Math.abs(eight[7] + 400 - 1000) < 0.5);
});

test("the more cards in the fan, the smaller each, within what can be read", () => {
  assert.equal(fanScale(1, 1400, 1400), 0.46);
  assert.equal(fanScale(5, 1400, 1400), 0.42);
  assert.equal(fanScale(8, 1400, 1400), 0.3);
  assert.equal(fanScale(2, 1400, 1400, 0.3), 0.3);
});
