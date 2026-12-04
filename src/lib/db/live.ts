import { getMeta, setMeta } from "./index";

/**
 * The revision of what Nirnside shows: a number that changes whenever the
 * data under the pages changes on its own (a new save imported, a catalog
 * scan applied, the account cleared). Open windows compare it with the
 * revision they were drawn from and redraw themselves when it moved.
 *
 * Kept in the database, not in memory: the importer and the pages can run
 * in separate module instances of the same server.
 */
const KEY = "live";

export function liveRev(): number {
  try {
    return getMeta<{ rev?: number }>(KEY)?.rev ?? 0;
  } catch {
    return 0;
  }
}

export function bumpLive(reason: string): void {
  try {
    // Always moves forward, also when two changes land in the same millisecond.
    setMeta(KEY, { rev: Math.max(Date.now(), liveRev() + 1), reason });
  } catch {
    /* a window that misses one redraw catches the next */
  }
}
