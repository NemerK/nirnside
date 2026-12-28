import { test } from "node:test";
import assert from "node:assert/strict";
import { startSettled, startSettling } from "./settled";

test("with no start announced, nothing is waited for", async () => {
  delete (globalThis as unknown as Record<string, unknown>).__nirnsideStartSettled;
  await startSettled(50);
});

test("an announced start is waited for until it is over", async () => {
  const over = startSettling();
  let came = false;
  const waiting = startSettled(5_000).then(() => {
    came = true;
  });
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(came, false);
  over();
  await waiting;
  assert.equal(came, true);
  // Asked again afterwards, it answers at once.
  await startSettled(5_000);
});

test("a start that never ends costs the limit and no more", async () => {
  startSettling();
  const began = Date.now();
  // The limit's own timer does not keep a process alive (a server must be free to stop); the test does.
  const hold = setTimeout(() => {}, 5_000);
  await startSettled(60);
  clearTimeout(hold);
  assert.ok(Date.now() - began < 2_000);
  delete (globalThis as unknown as Record<string, unknown>).__nirnsideStartSettled;
});
