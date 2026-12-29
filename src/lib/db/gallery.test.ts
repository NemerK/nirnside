import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { GalleryError } from "../gallery/rules";

// Pictures live beside the db, so each run gets its own folder (not the shared temp dir).
process.env.NIRNSIDE_DB = join(mkdtempSync(join(tmpdir(), "nirnside-gallery-")), "test.db");

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
/** Another picture: the same PNG with a byte after its end, so its fingerprint differs. */
const other = (n: number) => Buffer.concat([PNG, Buffer.from([n])]);
/** The start of a WebP: what a small copy is told by. */
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.from([4, 0, 0, 0]), Buffer.from("WEBP"), Buffer.alloc(8)]);

type Gallery = typeof import("./gallery");
let gallery: Gallery;

before(async () => {
  gallery = await import("./gallery");
});

describe("the gallery's library", () => {
  it("a picture is the account's once, and is placed where it was added", () => {
    const a = gallery.addPicture({ bytes: PNG, place: { kind: "character", id: "char-001" }, takenAt: 1_700_000_000_000 });
    assert.deepEqual(a.places, ["character:char-001"]);
    assert.equal(a.takenAt, 1_700_000_000_000);
    assert.equal(a.onWall, true);
    assert.equal(gallery.listSpace("character", "char-001").length, 1);
    assert.equal(gallery.listSpace("house", "1207").length, 0);
    // What is added to one character is on the wall too, with no copy.
    assert.deepEqual(gallery.listWall().map((p) => p.id), [a.id]);
  });

  it("the same file given again is the same picture, only placed again", () => {
    const first = gallery.listWall()[0];
    const again = gallery.addPicture({ bytes: PNG, place: { kind: "house", id: "1207" } });
    assert.equal(again.id, first.id);
    assert.deepEqual(again.places, ["character:char-001", "house:1207"]);
    assert.equal(gallery.listWall().length, 1);
    assert.equal(gallery.galleryCounts("character").get("char-001"), 1);
    assert.equal(gallery.galleryCounts("house").get("1207"), 1);
    assert.equal(readdirSync(join(dirname(process.env.NIRNSIDE_DB!), "gallery", "pictures")).length, 1);
  });

  it("there is no limit of twenty any more", () => {
    for (let i = 0; i < 25; i++) gallery.addPicture({ bytes: other(i), place: { kind: "character", id: "char-002" } });
    assert.equal(gallery.listSpace("character", "char-002").length, 25);
  });

  it("a caption, a star and the wall are the picture's, wherever it is met", () => {
    const id = gallery.listSpace("character", "char-001")[0].id;
    const changed = gallery.changePicture(id, { caption: "  Sunset \n over  Alinor ", star: true, onWall: false });
    assert.equal(changed.caption, "Sunset over Alinor");
    assert.equal(changed.star, true);
    assert.equal(gallery.listSpace("house", "1207")[0].caption, "Sunset over Alinor");
    assert.ok(!gallery.listWall().some((p) => p.id === id), "kept off the wall");
    assert.ok(gallery.listWall(true).some((p) => p.id === id), "and still there to put back");
    assert.equal(gallery.galleryTotals().starred, 1);
  });

  it("a cover is one of the space's own pictures, and leaves with it", () => {
    const id = gallery.listSpace("character", "char-001")[0].id;
    gallery.changePicture(id, { cover: { kind: "character", id: "char-001", on: true } });
    assert.equal(gallery.galleryCovers().get("character:char-001"), id);
    // Taken out of the space: the picture is kept, the cover is not.
    const out = gallery.changePicture(id, { place: { kind: "character", id: "char-001", on: false } });
    assert.deepEqual(out.places, ["house:1207"]);
    assert.equal(gallery.galleryCovers().get("character:char-001"), undefined);
    assert.equal(gallery.listSpace("character", "char-001").length, 0);
    // Made the cover of a space it was not in: it is placed there.
    const back = gallery.changePicture(id, { cover: { kind: "character", id: "char-001", on: true } });
    assert.ok(back.places.includes("character:char-001"));
  });

  it("a space keeps the order its pictures were laid in", () => {
    const ids = gallery.listSpace("character", "char-002").map((p) => p.id);
    const laid = [ids[3], ids[0], ids[7]];
    gallery.orderSpace("character", "char-002", [...laid, "not-an-id", 7]);
    const now = gallery.listSpace("character", "char-002");
    assert.deepEqual(laid.map((id) => now.find((p) => p.id === id)!.position), [0, 1, 2]);
    assert.equal(now.find((p) => p.id === ids[1])!.position, null);
  });

  it("a small copy is kept only if it is one, and is what the wall is served", () => {
    const id = gallery.listSpace("character", "char-002")[0].id;
    assert.equal(gallery.readPicture(id, true)?.small, false);
    assert.throws(() => gallery.setThumb(id, PNG), GalleryError);
    gallery.setThumb(id, WEBP);
    const small = gallery.readPicture(id, true);
    assert.equal(small?.small, true);
    assert.equal(small?.mime, "image/webp");
    assert.equal(gallery.readPicture(id)?.mime, "image/png");
  });

  it("deleting a picture takes it from every space, the wall and the disk", () => {
    const id = gallery.listSpace("house", "1207")[0].id;
    gallery.deletePicture(id);
    assert.equal(gallery.readPicture(id), null);
    assert.equal(gallery.listSpace("house", "1207").length, 0);
    assert.equal(gallery.galleryCovers().get("character:char-001"), undefined);
    assert.throws(() => gallery.deletePicture(id), GalleryError);
  });

  it("refuses what is not a picture, and a place that cannot be one", () => {
    assert.throws(() => gallery.addPicture({ bytes: Buffer.from("not an image") }), GalleryError);
    assert.throws(() => gallery.addPicture({ bytes: other(99), place: { kind: "character", id: "../../etc" } }), GalleryError);
    assert.throws(() => gallery.listSpace("guild", "1"), GalleryError);
    assert.equal(gallery.readPicture("../../etc/passwd"), null);
  });
});
