import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NEWS_FIRST_TIME, cleanNews, newsByDay, newsDayLabel, newsKey, newsSince, type NewsItem } from "./since";

const item = (date: string, title: string): NewsItem => ({ date, title, text: `${title}, said plainly.` });
const LIST = [item("2026-12-28", "E"), item("2026-12-28", "D"), item("2026-12-27", "C"), item("2026-12-20", "B"), item("2026-12-16", "A")];

test("what came since: everything above the entry seen last", () => {
  assert.deepEqual(newsSince(LIST, newsKey(LIST[2]), true).map((i) => i.title), ["E", "D"]);
  assert.deepEqual(newsSince(LIST, newsKey(LIST[4]), true).map((i) => i.title), ["E", "D", "C", "B"]);
});

test("nothing came since: nothing is shown", () => {
  assert.deepEqual(newsSince(LIST, newsKey(LIST[0]), true), []);
  assert.deepEqual(newsSince([], "2026-12-01|X", true), []);
});

test("an entry seen last that is no longer listed: what is from a later day, never the whole list again", () => {
  // Reworded: same day, another title.
  assert.deepEqual(newsSince(LIST, "2026-12-27|C as it used to read", true).map((i) => i.title), ["E", "D"]);
  // Long away: it left the list.
  assert.deepEqual(newsSince(LIST, "2026-11-01|Long ago", true).map((i) => i.title), ["E", "D", "C", "B", "A"]);
  // Not a key at all.
  assert.deepEqual(newsSince(LIST, "nonsense", true), []);
});

test("never seen anything: an install with an account gets the newest few, a new install nothing", () => {
  const long = [...LIST, item("2026-12-10", "Z"), item("2026-12-09", "Y")];
  assert.equal(newsSince(long, null, true).length, NEWS_FIRST_TIME);
  assert.equal(newsSince(long, null, true)[0].title, "E");
  assert.deepEqual(newsSince(long, null, false), []);
});

test("days: entries stay in order under their day", () => {
  const days = newsByDay(LIST);
  assert.deepEqual(days.map((d) => [d.date, d.items.map((i) => i.title).join("")]), [["2026-12-28", "ED"], ["2026-12-27", "C"], ["2026-12-20", "B"], ["2026-12-16", "A"]]);
  assert.equal(newsDayLabel("2026-12-28"), "28 December 2026");
  assert.equal(newsDayLabel("2027-01-05"), "5 January 2027");
  assert.equal(newsDayLabel("soon"), "soon");
});

test("the file as read: only whole entries", () => {
  assert.deepEqual(cleanNews(null), []);
  assert.deepEqual(cleanNews({ items: "no" }), []);
  assert.deepEqual(cleanNews({ items: [{ date: "2026-12-28", title: " A ", text: " b " }, { date: "today", title: "X" }, { date: "2026-12-28" }, 3] }), [{ date: "2026-12-28", title: "A", text: "b" }]);
});

test("the shipped file: every entry has a key of its own, so the one seen last can be found", () => {
  const items = cleanNews(JSON.parse(readFileSync(join(process.cwd(), "data", "whats-new.json"), "utf8")));
  assert.ok(items.length >= 1);
  const keys = items.map(newsKey);
  assert.equal(new Set(keys).size, keys.length);
  // Somebody who saw the second entry last is shown the first alone.
  if (items.length > 1) assert.deepEqual(newsSince(items, keys[1], true), [items[0]]);
});
