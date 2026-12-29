import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CAPTION_MAX, GALLERY_MAX_BYTES, GalleryError, checkGalleryBytes, cleanCaption, parseGalleryOwner, placeKey, sniffImage, sortPictures, takenFromName } from "./rules";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

describe("gallery rules", () => {
  it("accepts a roster id and a house collectible id", () => {
    assert.deepEqual(parseGalleryOwner("character", "char-001"), { kind: "character", id: "char-001" });
    assert.deepEqual(parseGalleryOwner("house", "1207"), { kind: "house", id: "1207" });
  });

  it("refuses a path and an unknown kind", () => {
    assert.equal(parseGalleryOwner("character", "../nirnside"), null);
    assert.equal(parseGalleryOwner("character", "char/001"), null);
    assert.equal(parseGalleryOwner("house", "12a"), null);
    assert.equal(parseGalleryOwner("account", "1"), null);
  });

  it("recognizes the four image kinds and refuses other files", () => {
    assert.equal(sniffImage(PNG)?.ext, "png");
    assert.equal(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xd9]))?.ext, "jpg");
    assert.equal(sniffImage(Buffer.from("GIF89a", "ascii"))?.ext, "gif");
    const webp = Buffer.alloc(12);
    webp.write("RIFF", 0);
    webp.write("WEBP", 8);
    assert.equal(sniffImage(webp)?.ext, "webp");
    assert.equal(sniffImage(Buffer.from("<svg></svg>")), null);
    assert.equal(sniffImage(Buffer.alloc(0)), null);
  });

  it("refuses an empty file and a file over 12 MB", () => {
    assert.throws(() => checkGalleryBytes(Buffer.alloc(0)), GalleryError);
    const big = Buffer.alloc(GALLERY_MAX_BYTES + 1);
    big[0] = 0xff;
    big[1] = 0xd8;
    big[2] = 0xff;
    assert.throws(() => checkGalleryBytes(big), /12 MB/);
    assert.equal(checkGalleryBytes(PNG).mime, "image/png");
  });
});

describe("what a picture says about itself", () => {
  it("a screenshot is named by the moment it was taken", () => {
    assert.equal(takenFromName("Screenshot_20261229_211405.png", 5), new Date(2026, 11, 29, 21, 14, 5).getTime());
    // Any other file: when it was last changed. Nothing at all: not known.
    assert.equal(takenFromName("holiday.jpg", 1_700_000_000_123.7), 1_700_000_000_123);
    assert.equal(takenFromName("holiday.jpg", null), null);
    // Digits that are not a day are not believed.
    assert.equal(takenFromName("IMG_20269999_999999.jpg", 42), 42);
  });

  it("a caption is one line, trimmed, and not a page", () => {
    assert.equal(cleanCaption("  At the  \n Gold Coast "), "At the Gold Coast");
    assert.equal(cleanCaption(42), "");
    assert.equal(cleanCaption("x".repeat(1000)).length, CAPTION_MAX);
  });

  it("pictures are ordered as asked; the player's own order first where they set one", () => {
    const list = [
      { id: "a", takenAt: 10, star: false, position: null },
      { id: "b", takenAt: 30, star: true, position: 1 },
      { id: "c", takenAt: 20, star: false, position: 0 },
    ];
    const ids = (sort: Parameters<typeof sortPictures>[1]) => sortPictures(list, sort).map((p) => p.id).join("");
    assert.equal(ids("newest"), "bca");
    assert.equal(ids("oldest"), "acb");
    assert.equal(ids("starred"), "bca");
    assert.equal(ids("mine"), "cba");
    assert.equal(placeKey("house", "1207"), "house:1207");
  });
});
