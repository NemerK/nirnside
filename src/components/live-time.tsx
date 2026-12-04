"use client";

import { useSyncExternalStore } from "react";
import { inWords } from "@/components/gauges";
import { agoWords } from "@/lib/format";
import { formatTimeLeft } from "@/lib/today/present";

/**
 * Time in words that keeps itself current: "2d ago", "in 3h 12m",
 * "5h 04m" left. One clock ticks for the whole window, and every piece of
 * text that counts time reads it, so nothing on a page waits for a reload
 * to move on. What a moment's passing changes around the text (a research
 * listed as done, the reset) is the frame's work (live-refresh.tsx).
 */

const STEP = 5;
const listeners = new Set<() => void>();
let timer: number | null = null;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (timer == null) timer = window.setInterval(() => listeners.forEach((l) => l()), 1000);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer != null) {
      window.clearInterval(timer);
      timer = null;
    }
  };
}

const steps = () => Math.floor(Date.now() / 1000 / STEP) * STEP;

/** The time now in Unix seconds, moving on every few seconds. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, steps, steps);
}

/**
 * The same clock for a picture the server drew as of `drawnAt`: it starts
 * from that very moment, so the first draw in the browser matches the
 * server's, and runs on from there.
 */
export function useNowFrom(drawnAt: number): number {
  return Math.max(drawnAt, useSyncExternalStore(subscribe, steps, () => 0));
}

// The server writes the text as of its own clock and the browser takes
// over a moment later; the two may differ by a minute, which is the point.
const LIVE = { suppressHydrationWarning: true } as const;

/** "2d ago", "5m ago", "just now": how long ago a moment was. */
export function Ago({ at, never = "never", className, title }: { at: number | null | undefined; never?: string; className?: string; title?: string }) {
  const now = useNow();
  return (
    <span className={className} title={title ?? (at ? new Date(at * 1000).toLocaleString() : undefined)} {...LIVE}>
      {at ? agoWords(at, now) : never}
    </span>
  );
}

/** Time left until a moment, in words ("1d 3h", "5h 4m", "12m"), and `done` once it has come. */
export function TimeLeft({ at, done = "ready", inWord = false, className }: { at: number | null | undefined; done?: string; /** Say "in 5h 4m". */ inWord?: boolean; className?: string }) {
  const now = useNow();
  if (at == null) return null;
  return (
    <span className={className} {...LIVE}>
      {at - now <= 0 ? done : `${inWord ? "in " : ""}${formatTimeLeft(at - now)}`}
    </span>
  );
}

/** A moment on the way, or passed and waiting: "in 2h 14m", "ready", "ready, 5m ago". */
export function Until({ at, className }: { at: number; className?: string }) {
  const now = useNow();
  return (
    <span className={className} {...LIVE}>
      {at <= now ? (at < now - 60 ? `ready, ${agoWords(at, now)}` : "ready") : at - now < 60 ? "in under a minute" : `in ${inWords(at - now)}`}
    </span>
  );
}

/** How far off a moment is, with no "in": "2h 14m". */
export function Away({ at, className }: { at: number; className?: string }) {
  const now = useNow();
  return (
    <span className={className} {...LIVE}>
      {inWords(at - now)}
    </span>
  );
}
