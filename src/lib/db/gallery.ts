import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { dataDir } from "../data-dir";
import {
  GalleryError,
  PICTURE_MAX_BYTES,
  THUMB_MAX_BYTES,
  checkGalleryBytes,
  cleanCaption,
  isGalleryPhotoId,
  parseGalleryOwner,
  placeKey,
  sniffImage,
  type GalleryImage,
  type GalleryKind,
  type Picture,
} from "../gallery/rules";
import { getDb, settingsWrite } from "./index";

/**
 * The gallery's library (lib/gallery/rules.ts says what it is): the
 * pictures, where each is placed, and each space's cover. The files stand
 * beside the database, under `gallery/`: a picture as it was given, byte
 * for byte, and its small copy for the wall. Nothing here is game data,
 * and an import never touches it.
 */

export type { Picture } from "../gallery/rules";

interface Row {
  id: string;
  ownerKind: string;
  ownerId: string;
  ext: string;
  createdAt: number;
  caption: string;
  takenAt: number | null;
  star: number;
  onWall: number;
  width: number | null;
  height: number | null;
  thumb: number;
  position?: number | null;
}

export interface Place {
  kind: GalleryKind;
  id: string;
}

function root(): string {
  return join(/* turbopackIgnore: true */ dataDir(), "gallery");
}
function extOk(ext: string): ext is GalleryImage["ext"] {
  return ext === "jpg" || ext === "png" || ext === "webp" || ext === "gif";
}
/** Where a picture's file is. One from before the library stands in its first owner's folder, and is left there. */
function filePath(row: Pick<Row, "id" | "ext" | "ownerKind" | "ownerId">): string {
  if (!isGalleryPhotoId(row.id) || !extOk(row.ext)) throw new GalleryError("That picture is not in the gallery.");
  const name = `${row.id}.${row.ext}`;
  const old = parseGalleryOwner(row.ownerKind, row.ownerId);
  if (old) {
    const before = join(/* turbopackIgnore: true */ root(), old.kind, old.id, name);
    if (existsSync(before)) return before;
  }
  return join(/* turbopackIgnore: true */ root(), "pictures", name);
}
function thumbPath(id: string): string {
  if (!isGalleryPhotoId(id)) throw new GalleryError("That picture is not in the gallery.");
  return join(/* turbopackIgnore: true */ root(), "thumbs", `${id}.webp`);
}
function placeOrThrow(kind: string, id: string): Place {
  const place = parseGalleryOwner(kind, id);
  if (!place) throw new GalleryError("That gallery does not exist.");
  return place;
}
function rowOrThrow(id: string): Row {
  const row = isGalleryPhotoId(id) ? (getDb().prepare(`SELECT * FROM gallery_photos WHERE id = ?`).get(id) as Row | undefined) : undefined;
  if (!row) throw new GalleryError("That picture is not in the gallery.");
  return row;
}

function placesOf(ids: readonly string[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  if (ids.length === 0) return out;
  const rows = getDb().prepare(`SELECT photoId, kind, ownerId FROM gallery_places ORDER BY addedAt`).all() as { photoId: string; kind: GalleryKind; ownerId: string }[];
  const wanted = new Set(ids);
  for (const r of rows) {
    if (!wanted.has(r.photoId)) continue;
    const list = out.get(r.photoId) ?? [];
    list.push(placeKey(r.kind, r.ownerId));
    out.set(r.photoId, list);
  }
  return out;
}
function pictures(rows: Row[]): Picture[] {
  const places = placesOf(rows.map((r) => r.id));
  return rows.map((r) => ({
    id: r.id,
    caption: r.caption ?? "",
    takenAt: r.takenAt ?? r.createdAt,
    addedAt: r.createdAt,
    star: r.star === 1,
    onWall: r.onWall === 1,
    width: r.width,
    height: r.height,
    thumb: r.thumb === 1,
    places: places.get(r.id) ?? [],
    position: r.position ?? null,
  }));
}

/** The wall: every picture that is shown on it. With `all`, those kept off it too (to put them back). */
export function listWall(all = false): Picture[] {
  const rows = getDb().prepare(`SELECT * FROM gallery_photos ${all ? "" : "WHERE onWall = 1"} ORDER BY COALESCE(takenAt, createdAt) DESC, id`).all() as Row[];
  return pictures(rows);
}

/** One space's pictures, each with its place in the space's own order. */
export function listSpace(kind: string, ownerId: string): Picture[] {
  const place = placeOrThrow(kind, ownerId);
  const rows = getDb()
    .prepare(
      `SELECT p.*, g.position AS position FROM gallery_places g JOIN gallery_photos p ON p.id = g.photoId
       WHERE g.kind = ? AND g.ownerId = ? ORDER BY COALESCE(p.takenAt, p.createdAt) DESC, p.id`,
    )
    .all(place.kind, place.id) as Row[];
  return pictures(rows);
}

/** How many pictures each space of a kind holds. */
export function galleryCounts(kind: GalleryKind): Map<string, number> {
  const rows = getDb().prepare(`SELECT ownerId, COUNT(*) AS n FROM gallery_places WHERE kind = ? GROUP BY ownerId`).all(kind) as { ownerId: string; n: number }[];
  return new Map(rows.map((row) => [row.ownerId, row.n]));
}

/** The library at a glance: for a tile, a heading. */
export function galleryTotals(): { pictures: number; starred: number; newest: number | null } {
  const row = getDb().prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(star), 0) AS s, MAX(COALESCE(takenAt, createdAt)) AS newest FROM gallery_photos`).get() as { n: number; s: number; newest: number | null };
  return { pictures: row.n, starred: row.s, newest: row.newest };
}

/** Each space's cover picture, by the space's key. */
export function galleryCovers(): Map<string, string> {
  const rows = getDb().prepare(`SELECT c.kind, c.ownerId, c.photoId FROM gallery_covers c JOIN gallery_photos p ON p.id = c.photoId`).all() as { kind: GalleryKind; ownerId: string; photoId: string }[];
  return new Map(rows.map((r) => [placeKey(r.kind, r.ownerId), r.photoId]));
}

export interface NewPicture {
  bytes: Uint8Array;
  /** The small copy the browser made, if it could. */
  thumb?: Uint8Array | null;
  place?: { kind: string; id: string } | null;
  takenAt?: number | null;
  width?: number | null;
  height?: number | null;
  source?: "upload" | "screenshot";
}

/**
 * Add a picture, placed where asked. The same file given twice is one
 * picture: the second time it is only placed (so adding a screenshot to a
 * second character costs nothing and copies nothing).
 */
export function addPicture(given: NewPicture): Picture {
  const image = checkGalleryBytes(given.bytes, PICTURE_MAX_BYTES);
  const place = given.place ? placeOrThrow(given.place.kind, given.place.id) : null;
  const hash = createHash("sha256").update(given.bytes).digest("hex");
  const db = getDb();
  const size = (n: number | null | undefined) => (typeof n === "number" && Number.isInteger(n) && n > 0 && n < 100000 ? n : null);
  const taken = typeof given.takenAt === "number" && Number.isFinite(given.takenAt) && given.takenAt > 0 ? Math.floor(given.takenAt) : null;

  const known = db.prepare(`SELECT id FROM gallery_photos WHERE hash = ?`).get(hash) as { id: string } | undefined;
  const id = known?.id ?? randomBytes(8).toString("hex");
  const now = Date.now();
  settingsWrite(() =>
    db.transaction(() => {
      if (!known) {
        db.prepare(
          `INSERT INTO gallery_photos (id, ownerKind, ownerId, ext, bytes, createdAt, caption, takenAt, star, onWall, width, height, thumb, hash, source)
           VALUES (?, 'account', '', ?, ?, ?, '', ?, 0, 1, ?, ?, 0, ?, ?)`,
        ).run(id, image.ext, given.bytes.length, now, taken, size(given.width), size(given.height), hash, given.source === "screenshot" ? "screenshot" : "upload");
      }
      if (place) db.prepare(`INSERT OR IGNORE INTO gallery_places (photoId, kind, ownerId, position, addedAt) VALUES (?, ?, ?, NULL, ?)`).run(id, place.kind, place.id, now);
    })(),
  );
  if (!known) {
    const path = join(/* turbopackIgnore: true */ root(), "pictures", `${id}.${image.ext}`);
    try {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, given.bytes);
    } catch (err) {
      settingsWrite(() => {
        db.prepare(`DELETE FROM gallery_places WHERE photoId = ?`).run(id);
        db.prepare(`DELETE FROM gallery_photos WHERE id = ?`).run(id);
      });
      throw err;
    }
    if (given.thumb && given.thumb.length > 0) {
      try {
        setThumb(id, given.thumb);
      } catch {
        /* the wall shows the picture itself until a small copy is made */
      }
    }
  }
  return pictures([rowOrThrow(id)])[0];
}

/** Keep a picture's small copy: a WebP or JPEG the browser made, and nothing larger than a small copy is. */
export function setThumb(id: string, bytes: Uint8Array): void {
  const row = rowOrThrow(id);
  const image = sniffImage(bytes);
  if (!image || (image.ext !== "webp" && image.ext !== "jpg") || bytes.length > THUMB_MAX_BYTES) throw new GalleryError("That is not a small copy of a picture.");
  const path = thumbPath(row.id);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
  settingsWrite(() => getDb().prepare(`UPDATE gallery_photos SET thumb = 1 WHERE id = ?`).run(row.id));
}

export interface PictureChange {
  caption?: unknown;
  star?: unknown;
  onWall?: unknown;
  /** Put it in a space, or take it out of one. */
  place?: { kind: string; id: string; on: boolean } | null;
  /** Make it a space's cover, or stop being it. */
  cover?: { kind: string; id: string; on: boolean } | null;
}

export function changePicture(id: string, change: PictureChange): Picture {
  const row = rowOrThrow(id);
  const db = getDb();
  settingsWrite(() =>
    db.transaction(() => {
      if (change.caption !== undefined) db.prepare(`UPDATE gallery_photos SET caption = ? WHERE id = ?`).run(cleanCaption(change.caption), row.id);
      if (typeof change.star === "boolean") db.prepare(`UPDATE gallery_photos SET star = ? WHERE id = ?`).run(change.star ? 1 : 0, row.id);
      if (typeof change.onWall === "boolean") db.prepare(`UPDATE gallery_photos SET onWall = ? WHERE id = ?`).run(change.onWall ? 1 : 0, row.id);
      if (change.place) {
        const place = placeOrThrow(change.place.kind, change.place.id);
        if (change.place.on) {
          db.prepare(`INSERT OR IGNORE INTO gallery_places (photoId, kind, ownerId, position, addedAt) VALUES (?, ?, ?, NULL, ?)`).run(row.id, place.kind, place.id, Date.now());
        } else {
          db.prepare(`DELETE FROM gallery_places WHERE photoId = ? AND kind = ? AND ownerId = ?`).run(row.id, place.kind, place.id);
          db.prepare(`DELETE FROM gallery_covers WHERE photoId = ? AND kind = ? AND ownerId = ?`).run(row.id, place.kind, place.id);
        }
      }
      if (change.cover) {
        const place = placeOrThrow(change.cover.kind, change.cover.id);
        if (change.cover.on) {
          // A cover is one of the space's own pictures.
          db.prepare(`INSERT OR IGNORE INTO gallery_places (photoId, kind, ownerId, position, addedAt) VALUES (?, ?, ?, NULL, ?)`).run(row.id, place.kind, place.id, Date.now());
          db.prepare(`INSERT OR REPLACE INTO gallery_covers (kind, ownerId, photoId) VALUES (?, ?, ?)`).run(place.kind, place.id, row.id);
        } else {
          db.prepare(`DELETE FROM gallery_covers WHERE photoId = ? AND kind = ? AND ownerId = ?`).run(row.id, place.kind, place.id);
        }
      }
    })(),
  );
  return pictures([rowOrThrow(id)])[0];
}

/** A space's own order: the ids as the player laid them out. Ids that are not the space's are passed over. */
export function orderSpace(kind: string, ownerId: string, ids: readonly unknown[]): void {
  const place = placeOrThrow(kind, ownerId);
  const db = getDb();
  const set = db.prepare(`UPDATE gallery_places SET position = ? WHERE photoId = ? AND kind = ? AND ownerId = ?`);
  settingsWrite(() =>
    db.transaction(() => {
      let at = 0;
      for (const id of ids.slice(0, 5000)) if (typeof id === "string" && isGalleryPhotoId(id)) set.run(at++, id, place.kind, place.id);
    })(),
  );
}

/** A picture's file, or its small copy. Null when there is none. */
export function readPicture(id: string, small = false): { bytes: Buffer; mime: string; small: boolean } | null {
  let row: Row;
  try {
    row = rowOrThrow(id);
  } catch {
    return null;
  }
  try {
    if (small && row.thumb === 1) {
      const bytes = readFileSync(/* turbopackIgnore: true */ thumbPath(row.id));
      const image = sniffImage(bytes);
      if (image) return { bytes, mime: image.mime, small: true };
    }
    const bytes = readFileSync(/* turbopackIgnore: true */ filePath(row));
    const image = sniffImage(bytes);
    // The file is what the library says it is, or it is not served.
    return image && image.ext === row.ext ? { bytes, mime: image.mime, small: false } : null;
  } catch {
    return null;
  }
}

/** Delete a picture for good: from every space, the wall and the disk. */
export function deletePicture(id: string): void {
  const row = rowOrThrow(id);
  const path = filePath(row);
  const db = getDb();
  settingsWrite(() =>
    db.transaction(() => {
      db.prepare(`DELETE FROM gallery_places WHERE photoId = ?`).run(row.id);
      db.prepare(`DELETE FROM gallery_covers WHERE photoId = ?`).run(row.id);
      db.prepare(`DELETE FROM gallery_photos WHERE id = ?`).run(row.id);
    })(),
  );
  rmSync(path, { force: true });
  rmSync(thumbPath(row.id), { force: true });
}
