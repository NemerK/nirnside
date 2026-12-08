import Link from "next/link";
import type { CharacterStanding } from "@/lib/goals/standing";
import { ThresholdKey } from "@/components/targets/threshold-bar";
import { PlanBody, PlanTallies } from "./plan-body";

/** A skill line no target covers that is still below its last rank. */
export interface UntargetedLine {
  name: string;
  rank: number;
  cap: number | null;
}

/**
 * One character's plan on their own Overview, in every look: the same
 * tallies and steps as their card on the roster's Plan view and their
 * window in the Planner, then the unfinished lines no target covers.
 */
export function CharacterPlan({
  name,
  standing,
  icons,
  untargeted,
  base,
  plannerHref,
  anyLines,
}: {
  name: string;
  standing: CharacterStanding;
  icons: Record<string, string | null>;
  untargeted: UntargetedLine[];
  /** The character's own address, for a line's link. */
  base: string;
  plannerHref: string;
  /** False when the save carries no skill lines at all. */
  anyLines: boolean;
}) {
  const lineHref = (line: string) => `${base}/skills?line=${encodeURIComponent(line)}`;
  const planned = standing.steps.length > 0;
  if (!anyLines && !planned) return <p className="text-[13px] text-fg-subtle">No skill lines captured yet.</p>;
  return (
    <div className="space-y-3">
      {planned ? (
        <>
          <PlanTallies standing={standing} />
          <ThresholdKey />
          <PlanBody standing={standing} icons={icons} lineHref={lineHref} />
        </>
      ) : null}
      {untargeted.length > 0 ? (
        <details className="group/free" open={!planned}>
          <summary className="cursor-pointer list-none text-[12px] text-fg-subtle hover:text-fg">
            <span className="mr-1 inline-block transition-transform group-open/free:rotate-90">›</span>
            No target · {untargeted.length} unfinished
          </summary>
          <ul className="mt-1.5 space-y-1.5">
            {untargeted.map((l) => (
              <li key={l.name}>
                <Link href={lineHref(l.name)} className="group/line -mx-1.5 block rounded-md px-1.5 py-1 hover:bg-surface-2/70">
                  <span className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
                    <span className="min-w-0 text-fg-muted group-hover/line:text-accent">{l.name}</span>
                    <span className="shrink-0 tabular-nums text-fg-subtle">
                      {l.rank}/{l.cap}
                    </span>
                  </span>
                  <span className="block h-1.5 overflow-hidden rounded-full bg-meter-track" aria-hidden>
                    <span className="block h-full rounded-full bg-meter" style={{ width: `${l.cap ? Math.min(100, (l.rank / l.cap) * 100) : 0}%` }} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {!planned && untargeted.length === 0 ? <p className="text-[13px] text-ok">Every skill line is maxed.</p> : null}
      {!planned ? (
        <p className="text-[12px] text-fg-subtle">
          No targets for {name} yet.{" "}
          <Link href={plannerHref} className="text-accent hover:underline">
            Set some in the Planner
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}
