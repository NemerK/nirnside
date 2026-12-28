import assert from "node:assert/strict";
import { test } from "node:test";
import { atRest, dived, DIVE_MAX, DIVE_MIN, fan, fanScale, grown, middleOf, spring } from "./flight";

const card = { left: 30, top: 80, width: 1200, height: 700 };

test("the spring starts at nothing, ends home, and goes a little past on the way", () => {
  const points = spring().slice(7, -1).split(", ").map(Number);
  assert.equal(points[0], 0);
  assert.equal(points.at(-1), 1);
  const peak = Math.max(...points);
  assert.ok(peak > 1 && peak < 1.06, `peak ${peak}`);
  assert.ok(Math.max(...spring(1).slice(7, -1).split(", ").map(Number)) <= 1.001);
});

test("a card shown over a flat tile keeps its proportions and is cropped at the foot", () => {
  const tile = { left: 400, top: 300, width: 300, height: 100 };
  const p = grown(card, tile, 20);
  // 300 wide of 1200: a quarter. 100 high at a quarter is 400 of the card's 700: 300 cropped at the foot.
  assert.equal(p.transform, "translate(370px, 220px) scale(0.25)");
  assert.equal(p.clipPath, "inset(0px 0px 300px 0px round 80px)");
});

test("over a tall thing it is cropped at the sides and stays in the middle", () => {
  const tall = { left: 100, top: 100, width: 100, height: 350 };
  const p = grown(card, tall, 20);
  // 350 of 700: a half. 100 wide at a half is 200 of the card's 1200: 500 cropped each side.
  assert.equal(p.clipPath, "inset(0px 500px 0px 500px round 40px)");
  assert.equal(p.transform, "translate(-180px, 20px) scale(0.5)");
});

test("at rest a card is whole and where the stylesheet puts it", () => {
  assert.deepEqual(atRest(22), { transform: "translate(0px, 0px) scale(1)", clipPath: "inset(0px 0px 0px 0px round 22px)" });
});

test("the camera dives into the thing clicked, and never past the limit", () => {
  const layer = { left: 0, top: 44, width: 1260, height: 760 };
  const tile = { left: 100, top: 144, width: 400, height: 300 };
  const d = dived(layer, tile, card);
  assert.equal(d.scale, 3);
  assert.equal(d.transformOrigin, "300px 250px");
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
