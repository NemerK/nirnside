import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * data/whats-new.json is what the launcher's window shows under "What's
 * new". It ships in the app and the launcher reads it from disk
 * (installer/news.go), which keeps five entries and cuts a title at 80
 * characters and a text at 200. The panel is small, so the file is held to
 * less than that here: what is written is what is shown.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const file = JSON.parse(readFileSync(join(root, "data", "whats-new.json"), "utf8"));

test("what's new is a short list, newest first", () => {
  assert.ok(Array.isArray(file.items) && file.items.length >= 1, "at least one entry");
  assert.ok(file.items.length <= 5, "the launcher keeps five: older ones are taken out, not left to be cut");
  const dates = file.items.map((it) => it.date);
  assert.deepEqual(dates, [...dates].sort().reverse(), "newest first");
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
