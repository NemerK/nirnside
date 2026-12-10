/**
 * The copies of the save Nirnside keeps in its own data folder, and putting
 * one back (kept-plan.ts says which and when).
 *
 * A copy is the file exactly as the game wrote it, packed. Putting one back
 * writes that same file over the save in SavedVariables, and only when the
 * player asks: it is the one time Nirnside writes there. The file it
 * replaces is kept too (`replaced-*`), so nothing is ever thrown away, and
 * it is never done while the file may still be being written.
 */
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { Transform } from "node:stream";
import { createGunzip, createGzip } from "node:zlib";
import { dataDir } from "../data-dir";
import { getMeta, setMeta } from "../db";
import type { AccountSnapshot } from "./schema";
import { describedIds, mayRestore, planKeep, REFUSAL_WORDS, type IncomingSave, type KeptSave, type KeptSaves } from "./kept-plan";
import { isIncomingPath } from "./locate";

const KEY = "keptSaves";
const LATEST = "latest.lua.gz";
const FULLER = "fuller.lua.gz";
/**
 * The last save from before Snapshot 0.9.67 gave up each character's own
 * recipe and motif lists for the account's books (shared-books.ts). It is
 * set aside once, when the first save with the books is read, and left
 * there: the way back if that change ever proves to have lost something.
 */
const BEFORE_BOOKS = "before-books.lua.gz";
const BOOKS_MARK = Buffer.from('["recipeBook"] =');
/** How many replaced files are kept. */
const REPLACED_KEPT = 3;

function dir(): string {
  return join(/* turbopackIgnore: true */ dataDir(), "saves");
}
const at = (file: string) => join(/* turbopackIgnore: true */ dir(), file);

export function keptSaves(): KeptSaves {
  try {
    const kept = getMeta<KeptSaves>(KEY) ?? {};
    // A copy whose file is gone is no copy.
    return {
      latest: kept.latest && existsSync(at(kept.latest.file)) ? kept.latest : undefined,
      fuller: kept.fuller && existsSync(at(kept.fuller.file)) ? kept.fuller : undefined,
    };
  } catch {
    return {};
  }
}

export function incomingOf(snap: AccountSnapshot): IncomingSave {
  return {
    displayName: snap.displayName,
    region: snap.region,
    characters: snap.characters.map((c) => ({ id: String(c.id), saved: c.lastSeen != null })),
  };
}

function quiet(fn: () => void) {
  try {
    fn();
  } catch {
    /* a file already gone */
  }
}

/** Passes bytes through and adds them to a hash. */
function hashing(hash: ReturnType<typeof createHash>): Transform {
  return new Transform({
    transform(chunk, _enc, done) {
      hash.update(chunk);
      done(null, chunk);
    },
  });
}

/** Packs `from` into `to`; resolves to the sha256 of what was read, and whether it carries the account's books. */
async function pack(from: string, to: string): Promise<{ hash: string; books: boolean }> {
  const hash = createHash("sha256");
  let books = false;
  let tail = Buffer.alloc(0);
  const look = new Transform({
    transform(chunk: Buffer, _enc, done) {
      if (!books) {
        // The mark may lie across two chunks.
        const seen = Buffer.concat([tail, chunk]);
        books = seen.includes(BOOKS_MARK);
        tail = seen.subarray(Math.max(0, seen.length - BOOKS_MARK.length));
      }
      done(null, chunk);
    },
  });
  await pipeline(createReadStream(from), hashing(hash), look, createGzip({ level: 4 }), createWriteStream(to));
  return { hash: hash.digest("hex"), books };
}

/** Unpacks `from` into `to`; resolves to the sha256 of what was written. */
async function unpack(from: string, to: string): Promise<string> {
  const hash = createHash("sha256");
  await pipeline(createReadStream(from), createGunzip(), hashing(hash), createWriteStream(to));
  return hash.digest("hex");
}

// One at a time: a second save may come in while the first is still being packed.
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
}

/**
 * Keep a copy of the save just read whole from `path` (`hash` is its
 * sha256). Never throws: a copy that cannot be made is only logged.
 * Resolves to whether a fuller copy was set aside or let go, which is
 * what Data health shows.
 */
export function keepSave(path: string, snap: AccountSnapshot, hash: string): Promise<boolean> {
  if (isIncomingPath(path)) return Promise.resolve(false);
  return inTurn(async () => {
    let changed = false;
    try {
      mkdirSync(dir(), { recursive: true });
      const incoming = incomingOf(snap);
      const kept = keptSaves();
      const plan = planKeep(kept, incoming);
      if (plan.dropFuller && kept.fuller) {
        quiet(() => unlinkSync(at(kept.fuller!.file)));
        kept.fuller = undefined;
        changed = true;
      }
      if (plan.setAside && kept.latest) {
        renameSync(at(kept.latest.file), at(FULLER));
        kept.fuller = { ...kept.latest, file: FULLER };
        kept.latest = undefined;
        changed = true;
      }
      setMeta(KEY, kept);
      if (kept.latest?.hash === hash) return changed;

      const tmp = at(`${LATEST}.tmp`);
      const packed = await pack(path, tmp);
      if (packed.hash !== hash) {
        // The game wrote the file again meanwhile; that save is kept when it is read.
        quiet(() => unlinkSync(tmp));
        return changed;
      }
      const outgoing = keptSaves().latest;
      if (packed.books && outgoing && !outgoing.books && !existsSync(at(BEFORE_BOOKS))) {
        renameSync(at(outgoing.file), at(BEFORE_BOOKS));
      }
      renameSync(tmp, at(LATEST));
      const latest: KeptSave = {
        file: LATEST,
        hash,
        books: packed.books,
        bytes: statSync(path).size,
        lastSnapshot: snap.lastSnapshot ?? null,
        keptAt: Date.now(),
        displayName: snap.displayName,
        region: snap.region,
        described: describedIds(incoming),
      };
      setMeta(KEY, { ...keptSaves(), latest });
    } catch (err) {
      console.error(`[nirnside] could not keep a copy of the save: ${err instanceof Error ? err.message : err}`);
    }
    return changed;
  });
}

function pruneReplaced() {
  const old = readdirSync(dir())
    .filter((f) => f.startsWith("replaced-") && f.endsWith(".lua.gz"))
    .sort()
    .reverse()
    .slice(REPLACED_KEPT);
  for (const f of old) quiet(() => unlinkSync(at(f)));
}

/** The save file Nirnside reads on this computer, and how the last read of it went. */
function saveFileNow(): { path: string; mtimeMs: number; unread: boolean } | null {
  const read = getMeta<{ kind?: string; path?: string; ok?: boolean }>("dataSource");
  const last = getMeta<{ path?: string }>("lastLiveSnapshot");
  const path = read?.path && read.kind !== "sample" && !isIncomingPath(read.path) ? read.path : last?.path;
  if (!path || isIncomingPath(path) || !existsSync(path)) return null;
  return { path, mtimeMs: statSync(path).mtimeMs, unread: read?.path === path && read.ok === false };
}

/**
 * Put a kept copy back over the save file. The file there now is kept
 * first. The copy is unpacked beside the save and checked against the hash
 * it was kept under before it takes the save's place in one step, so the
 * save is never half one file and half another.
 */
export function restoreKept(which: "latest" | "fuller"): Promise<{ ok: true } | { ok: false; error: string }> {
  return inTurn(async () => {
    const kept = keptSaves();
    const file = saveFileNow();
    const held = getMeta<{ displayName?: string; region?: string }>("account");
    const refusal = mayRestore({ which, kept, file, held, now: Date.now() });
    if (refusal) return { ok: false as const, error: REFUSAL_WORDS[refusal] };
    const copy = kept[which]!;
    const target = file!.path;
    const tmp = `${target}.nirnside-tmp`;
    try {
      mkdirSync(dir(), { recursive: true });
      await pack(target, at(`replaced-${new Date().toISOString().replace(/[:.]/g, "-")}.lua.gz`));
      pruneReplaced();
      const written = await unpack(at(copy.file), tmp);
      if (written !== copy.hash) throw new Error("the kept copy does not match what was kept");
      // The file must not have changed while the copy was being unpacked.
      if (statSync(target).mtimeMs !== file!.mtimeMs) throw new Error("the save file changed meanwhile; nothing was replaced");
      renameSync(tmp, target);
      return { ok: true as const };
    } catch (err) {
      quiet(() => unlinkSync(tmp));
      const message = err instanceof Error ? err.message : String(err);
      const busy = /EBUSY|EPERM|EACCES/.test(message);
      return {
        ok: false as const,
        error: busy ? "The save file is in use. Close the game and try again." : `Could not put the save back: ${message}.`,
      };
    }
  });
}
