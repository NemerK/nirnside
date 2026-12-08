"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { classColor } from "@/lib/classes";
import type { CharacterStanding } from "@/lib/goals/standing";
import { FilterBar } from "@/components/filter-bar";
import { ThresholdKey } from "@/components/targets/threshold-bar";
import type { TargetPerson } from "@/components/targets/target-sheet";
import { PersonCrest, StatusWord } from "./marks";
import { PlanBody, PlanTallies } from "./plan-body";

/**
 * The roster against the plan, a card a character (owner, December 2026:
 * the way to look at skill lines and their plan should be pleasant and say
 * who is missing what). Each card is that character's tallies and the
 * steps they have left, nearest first; a line opens on that character.
 * The cards read the Planner's standing, so they say what it says.
 */

const FILTERS = [
  { id: "mandatory", label: "Mandatory left", is: (c: CharacterStanding) => c.mandatory.met < c.mandatory.total },
  { id: "extra", label: "Only extra left", is: (c: CharacterStanding) => c.status === "mandatory-done" },
  { id: "done", label: "All done", is: (c: CharacterStanding) => c.status === "complete" },
  { id: "none", label: "No targets", is: (c: CharacterStanding) => c.status === "none" },
] as const;

export function PlanCards({
  standings,
  people,
  icons,
  plannerHref = "/party/planner",
}: {
  /** In the roster's order, only the characters the roster's filters left. */
  standings: CharacterStanding[];
  people: TargetPerson[];
  icons: Record<string, string | null>;
  plannerHref?: string;
}) {
  const [tag, setTag] = useState<string | null>(null);
  const who = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const chips = FILTERS.map((f) => ({ id: f.id, label: f.label, count: standings.filter(f.is).length })).filter((c) => c.count > 0);
  const active = FILTERS.find((f) => f.id === tag);
  const shown = active ? standings.filter(active.is) : standings;
  const mandatory = standings.reduce((n, c) => ({ met: n.met + c.mandatory.met, total: n.total + c.mandatory.total }), { met: 0, total: 0 });
  const extra = standings.reduce((n, c) => ({ met: n.met + c.extra.met, total: n.total + c.extra.total }), { met: 0, total: 0 });

  if (mandatory.total + extra.total === 0) {
    return (
      <div className="party-module px-6 py-12 text-center">
        <h2 className="font-display text-2xl text-fg">No targets yet</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-fg-muted">
          A target is a rank to reach on a skill line, for everyone, a class, a role or one character.{" "}
          <Link href={plannerHref} className="text-accent hover:underline">
            Set some in the Planner
          </Link>
          , and each character&apos;s card here shows what they have left.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <FilterBar chips={chips} tag={tag} onTag={setTag} searchable={false} query="" onQuery={() => {}} shown={shown.length} total={standings.length} label="characters by what they have left" />
        <p className="ml-auto text-[12px] tabular-nums text-fg-subtle">
          {mandatory.met} of {mandatory.total} mandatory
          {extra.total > 0 ? `, ${extra.met} of ${extra.total} extra` : ""} reached.{" "}
          <Link href={plannerHref} className="text-accent hover:underline">
            Change targets in the Planner
          </Link>
        </p>
      </div>
      <ThresholdKey className="mb-3" />
      <ul className="grid items-start gap-3 lg:grid-cols-2 xl:grid-cols-3">
        {shown.map((c) => {
          const p = who.get(c.id);
          if (!p) return null;
          const base = `/party/c/${encodeURIComponent(c.id)}`;
          return (
            <li key={c.id} className="party-module p-4">
              <div className="mb-3 flex items-start gap-3">
                <PersonCrest person={p} size={36} />
                <div className="min-w-0 flex-1">
                  <Link href={base} className="block text-[15px] leading-tight hover:underline" style={{ color: classColor(p.className) }}>
                    {p.name}
                  </Link>
                  <span className="text-[12px] text-fg-subtle">{p.className}</span>
                </div>
                <StatusWord status={c.status} />
              </div>
              {c.steps.length === 0 ? (
                <p className="text-[13px] text-fg-subtle">No target covers this character.</p>
              ) : (
                <>
                  <PlanTallies standing={c} className="mb-3" />
                  <PlanBody standing={c} icons={icons} limit={6} lineHref={(line) => `${base}/skills?line=${encodeURIComponent(line)}`} />
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
