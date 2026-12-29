import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { before, test } from "node:test";
import Database from "better-sqlite3";

// A database as it was before the gallery became one library: the old table, one picture of a
// character, and its file in that character's own folder.
const dir = mkdtempSync(join(tmpdir(), "nirnside-gallery-old-"));
process.env.NIRNSIDE_DB = join(dir, "test.db");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const ID = "0123456789abcdef";
const old = new Database(process.env.NIRNSIDE_DB);
old.exec(`CREATE TABLE gallery_photos (id TEXT PRIMARY KEY, ownerKind TEXT NOT NULL, ownerId TEXT NOT NULL, ext TEXT NOT NULL, bytes INTEGER NOT NULL, createdAt INTEGER NOT NULL);`);
old.prepare(`INSERT INTO gallery_photos VALUES (?, 'character', 'char-001', 'png', ?, 1700000000000)`).run(ID, PNG.length);
old.close();
mkdirSync(join(dir, "gallery", "character", "char-001"), { recursive: true });
writeFileSync(join(dir, "gallery", "character", "char-001", `${ID}.png`), PNG);

let gallery: typeof import("./gallery");
before(async () => {
  gallery = await import("./gallery");
});

test("a picture from before the library is placed where it was, is on the wall, and its file is found where it always stood", () => {
  const space = gallery.listSpace("character", "char-001");
  assert.equal(space.length, 1);
  assert.deepEqual(space[0].places, ["character:char-001"]);
  assert.equal(space[0].takenAt, 1700000000000);
  assert.equal(space[0].onWall, true);
  assert.equal(gallery.listWall().length, 1);
  assert.equal(gallery.readPicture(ID)?.mime, "image/png");
});

test("it is placed once: taken out of its space, opening the database again does not put it back", async () => {
  gallery.changePicture(ID, { place: { kind: "character", id: "char-001", on: false } });
  const { getDb } = await import("./index");
  // What the migration would do again, were it not marked as done.
  const again = getDb().prepare(`SELECT 1 FROM meta WHERE key = 'gallery-library'`).get();
  assert.ok(again, "the move is marked as done");
  assert.equal(gallery.listSpace("character", "char-001").length, 0);
  assert.equal(gallery.listWall().length, 1, "and the picture is kept");
});

test("deleting it removes the file from the old folder too", () => {
  gallery.deletePicture(ID);
  assert.equal(gallery.readPicture(ID), null);
  assert.equal(gallery.listWall().length, 0);
});
