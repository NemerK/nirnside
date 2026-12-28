import assert from "node:assert/strict";
import { test } from "node:test";
import { ancestors, CARDS_KEPT, glideSide, MAP, moveBetween, neighbours, placeOf, placeWord, withCard } from "./places";

test("an address is a place with a depth", () => {
  assert.deepEqual(placeOf("/aether"), { key: MAP, depth: 0, parent: null, root: null });
  assert.deepEqual(placeOf("/aether/"), placeOf("/aether"));
  assert.deepEqual(placeOf("/aether/dailies?view=zones#top"), { key: "/aether/dailies", depth: 1, parent: MAP, root: "/aether/dailies" });
  assert.deepEqual(placeOf("/aether/library/sets/42"), { key: "/aether/library/sets/42", depth: 3, parent: "/aether/library/sets", root: "/aether/library" });
});

test("a character is one place whatever tab is open, and stands on the roster", () => {
  const a = placeOf("/aether/c/879");
  const b = placeOf("/aether/c/879/skills?line=Bow");
  assert.equal(a.key, b.key);
  assert.equal(a.depth, 2);
  assert.equal(a.parent, "/aether/characters");
  assert.deepEqual(ancestors(b), [MAP, "/aether/characters"]);
});

test("the two places alone decide the move", () => {
  const p = placeOf;
  assert.equal(moveBetween(p("/aether/c/1"), p("/aether/c/1/skills")), "stay");
  assert.equal(moveBetween(p("/aether"), p("/aether/dailies")), "open");
  assert.equal(moveBetween(p("/aether"), p("/aether/c/1")), "open");
  assert.equal(moveBetween(p("/aether/c/1/gear"), p("/aether")), "close");
  assert.equal(moveBetween(p("/aether/characters"), p("/aether/c/1")), "push");
  assert.equal(moveBetween(p("/aether/library"), p("/aether/library/sets/3")), "push");
  assert.equal(moveBetween(p("/aether/c/1"), p("/aether/characters")), "pop");
  assert.equal(moveBetween(p("/aether/library/sets/3"), p("/aether/library")), "pop");
  assert.equal(moveBetween(p("/aether/dailies"), p("/aether/planner")), "glide");
  assert.equal(moveBetween(p("/aether/c/1"), p("/aether/c/2/skills")), "glide");
  assert.equal(moveBetween(p("/aether/c/1"), p("/aether/library/sets")), "leap");
  assert.equal(moveBetween(p("/aether/dailies"), p("/aether/c/1")), "leap");
});

test("a neighbour comes from the side it stands on", () => {
  const order = ["/aether/inventory", "/aether/dailies", "/aether/planner"];
  const p = placeOf;
  assert.equal(glideSide(p("/aether/dailies"), p("/aether/planner"), order), 1);
  assert.equal(glideSide(p("/aether/dailies"), p("/aether/inventory"), order), -1);
  assert.equal(glideSide(p("/aether/dailies"), p("/aether/unknown"), order), 1);
  assert.deepEqual(neighbours("/aether/dailies", order), { left: "/aether/inventory", right: "/aether/planner" });
  assert.deepEqual(neighbours("/aether/inventory", order), { left: null, right: "/aether/dailies" });
  assert.deepEqual(neighbours("/aether/nowhere", order), { left: null, right: null });
});

test("the cards are the places opened lately, each once, newest last", () => {
  let cards: string[] = [];
  for (const k of ["/aether/dailies", "/aether/c/1", "/aether", "/aether/setup", "/aether/dailies"]) cards = withCard(cards, k);
  assert.deepEqual(cards, ["/aether/c/1", "/aether/dailies"]);
  for (let i = 0; i < 20; i++) cards = withCard(cards, `/aether/library/sets/${i}`);
  assert.equal(cards.length, CARDS_KEPT);
  assert.equal(cards.at(-1), "/aether/library/sets/19");
});

test("a place nobody named is called by its last word", () => {
  assert.equal(placeWord("/aether/library/champion-points"), "Champion points");
  assert.equal(placeWord("/aether"), "Aether");
});
