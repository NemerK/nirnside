"use client";

import { inWords } from "@/components/gauges";
import { useNow } from "@/components/live-time";

/** Seconds until `to`, kept current, in words ("5h 31m", "now"). */
export function Countdown({ to, className = "" }: { to: number; className?: string }) {
  const now = useNow();
  return (
    <span className={className} aria-live="polite" suppressHydrationWarning>
      {inWords(to - now)}
    </span>
  );
}
