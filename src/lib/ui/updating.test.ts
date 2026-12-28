import { test } from "node:test";
import assert from "node:assert/strict";
import { FIRST_PAGE_LIMIT_MS, isUpdating, markUpdating, pageDrawn } from "./updating";

test("the first page: one answer is enough", async () => {
  let asked = 0;
  const came = await pageDrawn("/orrery", 10_000, async () => { asked += 1; }, async () => {}, () => 0);
  assert.equal(came, true);
  assert.equal(asked, 1);
});

test("the first page: no answer is asked for again, an answer ends it", async () => {
  let asked = 0;
  let clock = 0;
  const came = await pageDrawn(
    "/orrery",
    10_000,
    async () => {
      asked += 1;
      if (asked < 4) throw new Error("refused");
    },
    async (ms) => { clock += ms; },
    () => clock,
  );
  assert.equal(came, true);
  assert.equal(asked, 4);
});

test("the first page: it gives up at the limit, and says so", async () => {
  let clock = 0;
  let asked = 0;
  const came = await pageDrawn(
    "/orrery",
    5_000,
    async () => { asked += 1; clock += 1_000; throw new Error("refused"); },
    async (ms) => { clock += ms; },
    () => clock,
  );
  assert.equal(came, false);
  assert.ok(asked >= 2 && asked <= 5, `asked ${asked} times`);
});

test("the first page: each try is told how long is left", async () => {
  let clock = 0;
  const left: number[] = [];
  await pageDrawn(
    "/orrery",
    3_000,
    async (_address, ms) => { left.push(ms); clock += 1_000; throw new Error("refused"); },
    async (ms) => { clock += ms; },
    () => clock,
  );
  assert.equal(left[0], 3_000);
  assert.ok(left.every((ms, i) => i === 0 || ms < left[i - 1]));
});

test("the limit leaves a slow computer its time, and is not for ever", () => {
  assert.ok(FIRST_PAGE_LIMIT_MS >= 30_000 && FIRST_PAGE_LIMIT_MS <= 180_000);
});

test("with no document (the server), nothing is updating and marking does nothing", () => {
  markUpdating(true);
  assert.equal(isUpdating(), false);
});
