"use client";

import { useEffect, useState } from "react";
import { inWords } from "@/components/gauges";

/** Seconds until `to`, kept current, in words ("5h 31m", "now"). */
export function Countdown({ to, className = "" }: { to: number; className?: string }) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 30_000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className={className} aria-live="polite">
      {inWords(to - now)}
    </span>
  );
}
