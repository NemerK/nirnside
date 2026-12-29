/**
 * The gallery's rules (owner, 29 December 2026: "a whole professional
 * gallery system for proper personalization").
 *
 * **One library, many places.** A picture belongs to the account, once.
 * It can be *placed* in any number of spaces: a character's, a house's
 * (later an album the player names). The general gallery is the wall of
 * every picture whose "show on the wall" is on. So what is added to one
 * character is also on the wall, with no copy, and taking it out of a
 * space does not delete it.
 *
 * A picture carries the player's caption, the day it was taken, a star,
 * and a small copy of itself for the wall (made by the browser when the
 * picture is added: the app ships nothing that can resize an image). A
 * space has a cover picture and its own order.
 *
 * Pure: the kinds, the limits and what a file is. The database side is
 * `lib/db/gallery.ts`.
 */

/** A picture may be a 4K screenshot straight from the game. Larger files are refused so one picture cannot fill the disk. */
export const PICTURE_MAX_BYTES = 40 * 1024 * 1024;
/** The player's own profile picture and banner stay small. */
export const GALLERY_MAX_BYTES = 12 * 1024 * 1024;
/** The small copy for the wall. */
export const THUMB_MAX_BYTES = 600 * 1024;
export const CAPTION_MAX = 280;

export type GalleryKind = "character" | "house";

export type GalleryImage = {
  ext: "jpg" | "png" | "webp" | "gif";
  mime: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
};

const CHARACTER_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const HOUSE_ID = /^[0-9]{1,12}$/;
const PHOTO_ID = /^[a-f0-9]{16}$/;

export class GalleryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GalleryError";
  }
}

/** Kind and id that are safe to use as a folder name. Anything else is refused. */
export function parseGalleryOwner(kind: string, id: string): { kind: GalleryKind; id: string } | null {
  const ownerId = id.trim();
  if (kind === "character" && CHARACTER_ID.test(ownerId)) return { kind, id: ownerId };
  if (kind === "house" && HOUSE_ID.test(ownerId)) return { kind, id: ownerId };
  return null;
}

export function isGalleryPhotoId(id: string): boolean {
  return PHOTO_ID.test(id);
}

/**
 * Identify a JPEG, PNG, WebP, or GIF from the file itself.
 * The browser's declared type is not trusted.
 */
export function sniffImage(bytes: Uint8Array): GalleryImage | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    const version = bytes[4];
    if ((version === 0x37 || version === 0x39) && bytes[5] === 0x61) return { ext: "gif", mime: "image/gif" };
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export function checkGalleryBytes(bytes: Uint8Array, max = GALLERY_MAX_BYTES): GalleryImage {
  if (bytes.length === 0) throw new GalleryError("That file is empty.");
  if (bytes.length > max) throw new GalleryError(`Each photo must be ${Math.round(max / 1024 / 1024)} MB or smaller.`);
  const image = sniffImage(bytes);
  if (!image) throw new GalleryError("Use a JPEG, PNG, WebP, or GIF.");
  return image;
}

/** A caption as it is kept: one line, trimmed, not longer than a short paragraph. */
export function cleanCaption(text: unknown): string {
  return typeof text === "string" ? text.replace(/\s+/g, " ").trim().slice(0, CAPTION_MAX) : "";
}

/**
 * When a picture was taken, as far as its file says. The game names a
 * screenshot by its moment (`Screenshot_20261229_211405.png`, local time);
 * for any other file the browser's "last changed" is the best there is.
 * Milliseconds since 1970, or null.
 */
export function takenFromName(name: string, lastModified?: number | null): number | null {
  const m = /(\d{4})(\d{2})(\d{2})[_-](\d{2})(\d{2})(\d{2})/.exec(name);
  if (m) {
    const [y, mo, d, h, mi, sec] = m.slice(1).map(Number);
    const at = new Date(y, mo - 1, d, h, mi, sec).getTime();
    if (y >= 2014 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && h < 24 && mi < 60 && sec < 60 && Number.isFinite(at)) return at;
  }
  return typeof lastModified === "number" && Number.isFinite(lastModified) && lastModified > 0 ? Math.floor(lastModified) : null;
}

export type GallerySort = "newest" | "oldest" | "starred" | "mine";

export interface Picture {
  id: string;
  caption: string;
  /** When it was taken (ms), where the file said; else when it was added. */
  takenAt: number;
  addedAt: number;
  star: boolean;
  onWall: boolean;
  width: number | null;
  height: number | null;
  thumb: boolean;
  /** The spaces it is placed in, as `kind:id`. */
  places: string[];
  /** Its place in the order of the space it was listed for; null on the wall. */
  position: number | null;
}

/** A space's key: how a place is named in one string. */
export function placeKey(kind: GalleryKind, id: string): string {
  return `${kind}:${id}`;
}

/** The pictures in the order asked for. "mine" is the player's own order in a space, newest first where they have set none. */
export function sortPictures<T extends Pick<Picture, "takenAt" | "star" | "position" | "id">>(list: readonly T[], sort: GallerySort): T[] {
  const newest = (a: T, b: T) => b.takenAt - a.takenAt || (a.id < b.id ? -1 : 1);
  const out = [...list];
  if (sort === "oldest") return out.sort((a, b) => -newest(a, b));
  if (sort === "starred") return out.sort((a, b) => Number(b.star) - Number(a.star) || newest(a, b));
  if (sort === "mine") return out.sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity) || newest(a, b));
  return out.sort(newest);
}
