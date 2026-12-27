"use client";

import { useEffect, useState } from "react";

/** A page that has come by now is never announced: nothing flickers on a click that is answered at once. */
const SHOW_AFTER_MS = 150;
/** A page that has not come by now is asked for again, as a whole document. */
const RELOAD_AFTER_MS = 4000;
const GIVE_UP_MS = 10_000;
const RETRY_KEY = "nirnside:loading-retry";

/**
 * In every look's frame (through `Live`): what a click shows while its page
 * is on the way.
 *
 * A click keeps the page that is there until the new one can be drawn
 * whole, which is tens of milliseconds once the server remembers its reads
 * (see "Speed" in docs/NIRNSIDE.md). There is no placeholder page in
 * between: one that is shown has to stay a while before it may be replaced,
 * and that wait was longer than the page took to come. Only a page that is
 * slow (the first after an import, a cold start) gets a line across the top
 * of the window, and one that never comes (the request died with a restart
 * or an update) is loaded as a real document, once per address, so a page
 * that is only slow cannot loop.
 */
export function NavWait() {
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    let show = 0;
    let watch = 0;
    const here = () => window.location.pathname + window.location.search;
    function stop() {
      window.clearTimeout(show);
      window.clearInterval(watch);
    }
    function onClick(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || typeof a.href !== "string") return;
      if (a.dataset?.look || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const to = new URL(a.href, window.location.href);
      const asked = to.pathname + to.search;
      const from = here();
      if (to.origin !== window.location.origin || asked === from) return;
      stop();
      const started = Date.now();
      show = window.setTimeout(() => setWaiting(true), SHOW_AFTER_MS);
      watch = window.setInterval(() => {
        const waited = Date.now() - started;
        if (here() !== from) {
          // It came. The next slow page may be asked for again.
          stop();
          setWaiting(false);
          forget();
        } else if (waited > GIVE_UP_MS) {
          stop();
          setWaiting(false);
        } else if (waited > RELOAD_AFTER_MS && !retried(asked)) {
          stop();
          window.location.assign(to.href);
        }
      }, 40);
    }
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      stop();
    };
  }, []);

  if (!waiting) return null;
  return (
    <div
      role="progressbar"
      aria-label="Opening the page"
      className="pointer-events-none fixed inset-x-0 top-0 z-[200] h-0.5 animate-pulse bg-accent motion-reduce:animate-none"
    />
  );
}

/** True when this address was already loaded again once; marks it otherwise. */
function retried(address: string): boolean {
  try {
    if (sessionStorage.getItem(RETRY_KEY) === address) return true;
    sessionStorage.setItem(RETRY_KEY, address);
    return false;
  } catch {
    // No storage (private mode): never reload, a loop would be worse than a wait.
    return true;
  }
}

function forget() {
  try {
    sessionStorage.removeItem(RETRY_KEY);
  } catch {
    /* no storage */
  }
}
