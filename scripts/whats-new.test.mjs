import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * data/whats-new.json is what changed in Nirnside, written by hand, newest
 * first. It ships in the app and has two readers:
 *  - the launcher's window shows the newest five under "What's new"
 *    (installer/news.go, which also cuts a title at 80 characters and a
 *    text at 200; the panel is small, so every entry is held to less than
 *    that here: what is written is what is shown);
 *  - the app shows a player everything above the entry they saw last when
 *    they open Nirnside after an update (src/lib/whats-new/), and the whole
 *    list in Settings. So the file is a log now, not only the newest five,
 *    and an entry is told from the others by its day and its title.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const file = JSON.parse(readFileSync(join(root, "data", "whats-new.json"), "utf8"));

test("what's new is a log, newest first, of a length somebody would read", () => {
  assert.ok(Array.isArray(file.items) && file.items.length >= 1, "at least one entry");
  assert.ok(file.items.length <= 40, "forty at most: the oldest are taken out as new ones are added");
  const dates = file.items.map((it) => it.date);
  assert.deepEqual(dates, [...dates].sort().reverse(), "newest first");
});

test("an entry is told from the others by its day and title", () => {
  const keys = file.items.map((it) => `${it.date}|${it.title}`);
  assert.equal(new Set(keys).size, keys.length, "the app remembers the newest entry a player saw by this");
});

test("the launcher still shows the newest five of the same file", () => {
  const news = readFileSync(join(root, "installer", "news.go"), "utf8");
  assert.match(news, /newsMaxItems\s*=\s*5\b/);
  assert.match(news, /len\(out\) >= newsMaxItems|len\(out\) == newsMaxItems/, "it stops reading at five");
});

test("every entry fits the panel and says a plain thing", () => {
  for (const it of file.items) {
    assert.deepEqual(Object.keys(it).sort(), ["date", "text", "title"], JSON.stringify(it));
    assert.match(it.date, /^\d{4}-\d{2}-\d{2}$/, it.title);
    assert.ok(!Number.isNaN(new Date(`${it.date}T12:00:00`).getTime()), `a real day: ${it.date}`);
    assert.ok(it.title.length >= 3 && it.title.length <= 44, `title of 3 to 44 characters: "${it.title}" (${it.title.length})`);
    assert.ok(it.text.length >= 10 && it.text.length <= 96, `text of 10 to 96 characters: "${it.text}" (${it.text.length})`);
    assert.ok(!/#\d+|https?:|[<>{}]/.test(it.title + it.text), `no pull request numbers, links or markup: "${it.title}"`);
  }
});

test("the app's bundle carries the file to where the launcher looks", () => {
  const bundle = readFileSync(join(root, "scripts", "make-bundle.mjs"), "utf8");
  assert.ok(bundle.includes('["data/whats-new.json", "data/whats-new.json"]'), "make-bundle.mjs copies data/whats-new.json");
  const news = readFileSync(join(root, "installer", "news.go"), "utf8");
  assert.ok(news.includes('newsFileName  = "whats-new.json"') && news.includes('filepath.Join(appDir(root), "data", newsFileName)'));
});
