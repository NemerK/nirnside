import { Check } from "lucide-react";
import { Meter } from "@/components/gauges";
import type { HaveState } from "@/lib/ui/have";

/**
 * The Library's one mark for "do I have it?": a filled green check when
 * had, a ring filled as far as it is had, an empty ring when not, and a
 * dotted ring when no save says. The same four everywhere, so a page reads
 * at a glance without a legend.
 */
export function HaveMark({ state, have, total, title, size = 18 }: { state: HaveState; have?: number; total?: number; title?: string; size?: number }) {
  const r = 7;
  const around = 2 * Math.PI * r;
  const share = state === "some" && total ? Math.min(1, Math.max(0.08, (have ?? 0) / total)) : 0;
  const label = title ?? (state === "all" ? "Have it" : state === "some" ? "Partly" : state === "none" ? "Don't have it" : "Not known yet");
  if (state === "all") {
    return (
      <span role="img" aria-label={label} title={label} className="inline-flex shrink-0 items-center justify-center rounded-full bg-ok text-bg" style={{ width: size, height: size }}>
        <Check strokeWidth={3.5} style={{ width: size * 0.62, height: size * 0.62 }} aria-hidden />
      </span>
    );
  }
  return (
    <svg role="img" aria-label={label} viewBox="0 0 18 18" width={size} height={size} className="shrink-0">
      <title>{label}</title>
      <circle cx="9" cy="9" r={r} fill="none" stroke="currentColor" strokeWidth="1.5" className="text-fg-subtle" opacity={state === "unknown" ? 0.6 : 0.55} strokeDasharray={state === "unknown" ? "1.5 3" : undefined} />
      {share > 0 ? (
        <circle cx="9" cy="9" r={r} fill="none" stroke="var(--ok)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${share * around} ${around}`} transform="rotate(-90 9 9)" />
      ) : null}
    </svg>
  );
}

/** "309 of 621 complete" over a meter: how much of a group is had. */
export function HaveCount({ have, total, word, className = "" }: { have: number; total: number; word: string; className?: string }) {
  return (
    <span className={`block ${className}`}>
      <span className="flex items-baseline gap-1.5 text-[13px]">
        <span className="font-medium tabular-nums text-fg">{have.toLocaleString()}</span>
        <span className="tabular-nums text-fg-subtle">of {total.toLocaleString()}</span>
        <span className="text-fg-muted">{word}</span>
      </span>
      <Meter value={have} max={total} label={`${have} of ${total} ${word}`} className="mt-1.5 h-1" color={have >= total && total > 0 ? "var(--ok)" : undefined} />
    </span>
  );
}
