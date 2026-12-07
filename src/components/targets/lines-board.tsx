"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { classColor } from "@/lib/classes";
import { TIER_COLOR, type Goal } from "@/lib/goals/types";
import type { AccountStanding, LineStanding, Step } from "@/lib/goals/standing";
import { GameIcon } from "@/components/game-icon";
import type { TargetPerson } from "./target-sheet";

const MANDATORY = TIER_COLOR.essential;

/** How many of the characters a target covers are in each state, as one bar. */
function WhoBar({ line }: { line: LineStanding }) {
  const total = line.steps.length;
  if (total === 0) return null;
  const parts: { n: number; label: string; style: React.CSSProperties; className?: string }[] = [
    { n: line.complete, label: "done", style: { background: "var(--ok)" } },
    { n: line.mandatoryMet, label: "at mandatory, extra to go", style: { background: MANDATORY } },
    { n: line.short, label: "short", style: { background: "var(--meter)" } },
    { n: line.undiscovered, label: "not discovered", style: {}, className: "border border-dashed border-border-strong/70" },
    { n: line.unknown, label: "no save", style: {}, className: "border border-dotted border-border-strong/70" },
  ].filter((p) => p.n > 0);
  const says = parts.map((p) => `${p.n} ${p.label}`).join(", ");
  return (
    <div>
      <div className="flex h-2 w-full gap-[2px]" role="img" aria-label={says}>
        {parts.map((p) => (
          <span key={p.label} className={`standing-fill block h-full rounded-full ${p.className ?? ""}`} style={{ ...p.style, flexGrow: p.n, flexBasis: 0 }} title={`${p.n} ${p.label}`} />
        ))}
      </div>
      <p className="mt-1.5 flex flex-wrap gap-x-3 text-[12px] tabular-nums text-fg-subtle">
        {parts.map((p) => (
          <span key={p.label} className={p.label === "done" ? "text-ok" : p.label === "short" ? "text-fg-muted" : ""}>
            {p.n} {p.label}
          </span>
        ))}
      </p>
    </div>
  );
}

const aim = (s: Step) => (s.next === "extra" ? s.extra : s.mandatory);

/**
 * Each target as a line: how many characters stand where, and who still
 * has work on it, nearest first. Says who is missing what in names, where
 * the grid says it in cells.
 */
export function LinesBoard({
  account,
  people,
  icons,
  everything,
  onOpen,
  onEdit,
}: {
  account: AccountStanding;
  people: TargetPerson[];
  icons: Map<string, string | null>;
  everything: boolean;
  onOpen: (id: string) => void;
  onEdit: (goal: Goal) => void;
}) {
  const byId = new Map(people.map((p) => [p.id, p]));
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const lines = account.lines.filter((l) => everything || l.open.length > 0);
  if (lines.length === 0) {
    return (
      <p className="party-module px-4 py-8 text-center text-[13px] text-ok">
        <Check className="mr-1.5 inline h-4 w-4" />
        Every target is met by everyone.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {lines.map((line) => {
        const goal = line.steps[0]?.goal;
        const asks = [line.mandatory != null ? `Mandatory ${line.mandatory}` : null, line.extra != null ? `Extra ${line.extra}` : null].filter(Boolean).join(" · ");
        const shown = expanded.has(line.key) ? line.open : line.open.slice(0, 8);
        return (
          <li key={line.key} className="party-module grid items-start gap-x-6 gap-y-3 px-4 py-3 lg:grid-cols-[15rem_minmax(12rem,1fr)_minmax(0,2fr)]">
            <button type="button" onClick={() => goal && onEdit(goal)} className="flex min-w-0 items-center gap-3 text-left" title={`Change the target for ${line.name}`}>
              <GameIcon name={line.name} icon={icons.get(line.name.toLowerCase()) ?? null} size={30} bare />
              <span className="min-w-0">
                <span className={`block truncate text-[14px] hover:text-accent ${line.open.length === 0 ? "text-fg-muted" : "text-fg"}`}>{line.name}</span>
                <span className="block truncate text-[12px] tabular-nums text-fg-subtle">{asks || (line.domain === "script" ? "Script" : line.domain === "ability" ? "Ability" : "")}</span>
              </span>
            </button>
            <WhoBar line={line} />
            {line.open.length === 0 ? (
              <p className="text-[12px] text-ok">
                <Check className="mb-0.5 mr-1 inline h-3.5 w-3.5" aria-hidden />
                Everyone it covers is done
              </p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {shown.map((s) => {
                  const who = byId.get(s.characterId);
                  if (!who) return null;
                  const where = s.rank != null && aim(s) ? `${s.rank}/${aim(s)}` : s.state === "undiscovered" ? "not discovered" : s.state === "unknown" ? "no save" : "to do";
                  return (
                    <li key={s.characterId}>
                      <button
                        type="button"
                        onClick={() => onOpen(who.id)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-0.5 text-[12px] hover:border-border-strong hover:bg-surface-2"
                        title={`${who.name}: ${s.next === "extra" ? "mandatory reached, extra to go" : "short of mandatory"}`}
                      >
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: classColor(who.className) ?? "var(--border-strong)" }} aria-hidden />
                        <span className="text-fg">{who.name}</span>
                        <span className={`tabular-nums ${s.next === "extra" ? "text-fg-subtle" : "text-fg-muted"}`}>{where}</span>
                      </button>
                    </li>
                  );
                })}
                {line.open.length > shown.length ? (
                  <li>
                    <button
                      type="button"
                      onClick={() => setExpanded((prev) => new Set(prev).add(line.key))}
                      className="rounded-md px-2 py-0.5 text-[12px] text-fg-muted hover:bg-surface-2 hover:text-fg"
                    >
                      and {line.open.length - shown.length} more
                    </button>
                  </li>
                ) : null}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
