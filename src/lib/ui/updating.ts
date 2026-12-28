/**
 * Whether this window is installing an update right now.
 *
 * While it is, the server goes away and a new one takes its place. Anything
 * that would ask the server to draw the page again must stand still: asked
 * of a server that is gone, Next falls back to loading the address as a
 * document, and the window ends on the browser's own "can't reach this page"
 * with nothing left to bring it back; asked of the new server by the old
 * page, it starts a second load that cuts off the update screen's own.
 *
 * Kept on the document, not in a variable: the update screen and the live
 * redraw are built into different pieces of the page's code.
 */
const KEY = "nirnUpdating";

export function markUpdating(on: boolean): void {
  if (typeof document === "undefined") return;
  if (on) document.documentElement.dataset[KEY] = "1";
  else delete document.documentElement.dataset[KEY];
}

export function isUpdating(): boolean {
  return typeof document !== "undefined" && document.documentElement.dataset[KEY] === "1";
}

/** How long the update screen waits for the new version's first page before it opens it anyway. */
export const FIRST_PAGE_LIMIT_MS = 90_000;

/**
 * Ask for `address` until it has come whole, or the limit has passed.
 *
 * A server that has only just started answers its health check at once, but
 * it is still reading the last save and has not yet loaded any page's code:
 * the first page asked of it waits for all of that. Asking here, behind the
 * update screen, is what keeps that wait from being an empty window. The
 * screen asks `/api/ready` first (the server's own word that its start is
 * over) and then the page it is about to reload.
 * Any answer counts as the page having come (a page that says what is wrong
 * is a page); only no answer at all is asked for again.
 */
export async function pageDrawn(
  address: string,
  limitMs: number = FIRST_PAGE_LIMIT_MS,
  ask: (address: string, leftMs: number) => Promise<void> = askOnce,
  pause: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now: () => number = Date.now,
): Promise<boolean> {
  const started = now();
  for (;;) {
    const left = limitMs - (now() - started);
    if (left <= 0) return false;
    try {
      await ask(address, left);
      return true;
    } catch {
      /* Not answering yet. */
    }
    if (limitMs - (now() - started) <= 0) return false;
    await pause(700);
  }
}

async function askOnce(address: string, leftMs: number): Promise<void> {
  const res = await fetch(address, { cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(Math.max(1000, leftMs)) });
  await res.text();
}
