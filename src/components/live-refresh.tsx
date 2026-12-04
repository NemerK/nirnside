"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const POLL_MS = 2_000;
/** Never redraw more often than this, whatever happens. */
const MIN_GAP_MS = 5_000;
/** A redraw that did not take (the server was busy) is asked for again after this. */
const RETRY_MS = 30_000;

/**
 * Keeps an open window current with no reload.
 *
 * `rev` and `next` come from the server with the frame (lib/party/live.ts):
 * the revision of the data the window was drawn from, and the next moment
 * its picture changes on its own. The window redraws itself (the same
 * page, in place; scroll, open windows and what is typed stay) when
 *  - the server's revision has moved on: a new save was imported, or a
 *    catalog scan;
 *  - that next moment has passed: a research finished, the reset came,
 *    the day turned.
 * A window out of view does nothing, and catches up when it is looked at.
 * Text that counts time is live by itself (live-time.tsx).
 */
export function LiveRefresh({ rev, next }: { rev: number; next: number | null }) {
  const router = useRouter();
  const drawn = useRef({ rev, next });
  const last = useRef(0);
  // What a redraw was already asked for, so a redraw that changes nothing is not asked for again at once.
  const asked = useRef<{ due: number | null; rev: number | null; at: number }>({ due: null, rev: null, at: 0 });
  useEffect(() => {
    drawn.current = { rev, next };
  }, [rev, next]);

  useEffect(() => {
    let stopped = false;
    /** False when it is too soon after the last one; the next look asks again. */
    const redraw = (): boolean => {
      if (Date.now() - last.current < MIN_GAP_MS) return false;
      last.current = Date.now();
      router.refresh();
      return true;
    };
    const check = async () => {
      if (stopped || document.visibilityState !== "visible") return;
      const due = drawn.current.next;
      const again = Date.now() - asked.current.at > RETRY_MS;
      // A second's grace, so the server is past the moment too.
      if (due != null && Date.now() / 1000 >= due + 1 && (asked.current.due !== due || again)) {
        if (redraw()) asked.current = { ...asked.current, due, at: Date.now() };
        return;
      }
      try {
        const res = await fetch("/api/live", { cache: "no-store" });
        if (!res.ok) return;
        const body = (await res.json()) as { rev?: number };
        if (stopped || typeof body.rev !== "number" || body.rev === drawn.current.rev) return;
        if (asked.current.rev === body.rev && !again) return;
        if (redraw()) asked.current = { ...asked.current, rev: body.rev, at: Date.now() };
      } catch {
        /* the server is restarting; the next look finds it */
      }
    };
    const timer = window.setInterval(() => void check(), POLL_MS);
    const onVisible = () => void check();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [router]);

  return null;
}
