import { Check } from "lucide-react";
import { TIER_COLOR } from "@/lib/goals/types";
import type { Step } from "@/lib/goals/standing";

const MANDATORY = TIER_COLOR.essential;
const EXTRA = TIER_COLOR.optional;

/** The legend for every threshold bar on the page. */
export function ThresholdKey({ className = "" }: { className?: string }) {
  return (
    <p className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-fg-subtle ${className}`}>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-3 w-[2px] rounded-full" style={{ background: MANDATORY }} aria-hidden />
        Mandatory rank
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-3 border-l-2 border-dashed" style={{ borderColor: EXTRA }} aria-hidden />
        Extra rank
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Check className="h-3 w-3 text-ok" aria-hidden />
        Every rank reached
      </span>
    </p>
  );
}

/**
 * One character's progress on one target, with both thresholds on it: the
 * bar fills in the mandatory color up to the mandatory mark, then in the
 * extra color up to the extra mark, and turns green when nothing is left.
 * The marks differ in shape as well as color (solid, dashed).
 */
export function ThresholdBar({ step, labels = false, className = "" }: { step: Step; labels?: boolean; className?: string }) {
  const ranked = step.left != null || (step.rank != null && (step.mandatory ?? step.extra ?? 0) > 1) || step.cap != null;
  const scale = Math.max(step.cap ?? 0, step.extra ?? 0, step.mandatory ?? 0, step.rank ?? 0, 1);
  const pct = (v: number) => Math.max(0, Math.min(100, (v / scale) * 100));
  const complete = step.state === "complete";
  const now = step.rank == null ? 0 : Math.min(scale, step.rank + (complete ? 0 : (step.into ?? 0)));
  const locked = step.state === "undiscovered" || step.state === "unknown";

  const says = [
    step.rank != null ? `Rank ${step.rank}` : step.state === "unknown" ? "No save says" : step.notPurchased ? "Not purchased" : "Not discovered",
    step.mandatory != null ? `mandatory ${step.mandatory}` : null,
    step.extra != null ? `extra ${step.extra}` : null,
  ]
    .filter(Boolean)
    .join(", ");

  // Learned or not, purchased or not: nothing to measure.
  if ((!ranked && !locked) || step.notPurchased) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-[12px] ${complete ? "text-ok" : "text-fg-muted"} ${className}`}>
        {complete ? <Check className="h-3.5 w-3.5" aria-hidden /> : <span className="inline-block h-2.5 w-2.5 rounded-full border border-border-strong" aria-hidden />}
        {complete ? "Learned" : step.notPurchased ? "Not purchased" : "Not learned"}
      </span>
    );
  }

  const start = step.mandatory ?? 0;
  const mandatoryEnd = step.mandatory != null ? Math.min(now, step.mandatory) : 0;
  const extraEnd = step.extra != null ? Math.min(now, step.extra) : now;
  const tick = (at: number, kind: "mandatory" | "extra") => {
    const end = pct(at) >= 99.5;
    return (
      <span
        key={kind}
        aria-hidden
        className={`absolute -bottom-[3px] -top-[3px] ${kind === "mandatory" ? "w-[2px] rounded-full" : "border-l-2 border-dashed"}`}
        style={{
          left: `${pct(at)}%`,
          transform: end ? "translateX(-100%)" : undefined,
          ...(kind === "mandatory" ? { background: MANDATORY } : { borderColor: EXTRA }),
        }}
      />
    );
  };
  const near = step.mandatory != null && step.extra != null && pct(step.extra) - pct(step.mandatory) < 9;

  return (
    <span className={`block ${className}`} role="img" aria-label={says} title={says}>
      <span className={`relative block h-2 rounded-full ${locked ? "border border-dashed border-border-strong/70" : "bg-meter-track"}`}>
        {locked ? null : (
          <span className="standing-fill absolute inset-0 block overflow-hidden rounded-full">
            {complete ? (
              <span className="absolute inset-y-0 left-0 block bg-ok" style={{ width: `${pct(now)}%` }} />
            ) : (
              <>
                {step.mandatory != null ? <span className="absolute inset-y-0 left-0 block" style={{ width: `${pct(mandatoryEnd)}%`, background: MANDATORY }} /> : null}
                {extraEnd > start ? (
                  <span className="absolute inset-y-0 block" style={{ left: `${pct(start)}%`, width: `${pct(extraEnd) - pct(start)}%`, background: EXTRA }} />
                ) : null}
              </>
            )}
          </span>
        )}
        {step.mandatory != null ? tick(step.mandatory, "mandatory") : null}
        {step.extra != null ? tick(step.extra, "extra") : null}
      </span>
      {labels ? (
        <span className="relative mt-1 block h-3.5 text-[11px] tabular-nums leading-none text-fg-subtle" aria-hidden>
          {step.mandatory != null && !near ? (
            <span className="absolute -translate-x-1/2" style={{ left: `${Math.min(97, Math.max(3, pct(step.mandatory)))}%` }}>
              {step.mandatory}
            </span>
          ) : null}
          {step.extra != null ? (
            <span className="absolute -translate-x-1/2" style={{ left: `${Math.min(97, Math.max(3, pct(step.extra)))}%` }}>
              {near ? `${step.mandatory} · ${step.extra}` : step.extra}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
