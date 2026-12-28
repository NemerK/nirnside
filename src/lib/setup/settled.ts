/**
 * "The start is over": the work a server does once, a moment after it begins
 * to listen (finding the save file and reading it, `instrumentation.ts`), has
 * been done.
 *
 * That work holds the whole server while it runs, and it begins a second and
 * a half after the health check first passes. A page asked for in that gap is
 * answered at once, and one asked for a moment later waits for megabytes of
 * save to be read: so "a page came" does not mean the next one will. Whoever
 * is about to open or reload the window (`/api/ready`) waits for this first.
 *
 * Kept on `globalThis`: the start-up code and the pages are built into
 * different bundles.
 */
const KEY = "__nirnsideStartSettled";

type Holder = Record<string, Promise<void> | undefined>;

/** Called once when the server starts; the function it returns says the start is over. */
export function startSettling(): () => void {
  let done: () => void = () => {};
  (globalThis as unknown as Holder)[KEY] = new Promise<void>((resolve) => {
    done = resolve;
  });
  return done;
}

/** Done when the start is over, or after `limitMs`; at once where no start was announced (a test, a script). */
export function startSettled(limitMs = 60_000): Promise<void> {
  const settled = (globalThis as unknown as Holder)[KEY];
  if (!settled) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, limitMs);
    timer.unref?.();
    void settled.then(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}
