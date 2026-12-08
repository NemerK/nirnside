"use client";

import { useMemo } from "react";
import { Check } from "lucide-react";
import { TIER_COLOR, type Goal } from "@/lib/goals/types";
import type { ReviewGroup, ReviewTarget } from "@/lib/goals/review";
import { thresholds, type AccountStanding } from "@/lib/goals/standing";
import { SKILL_CATEGORIES } from "@/lib/game/skills";
import { GameIcon } from "@/components/game-icon";
import type { TargetSubject } from "./target-sheet";

const MANDATORY = TIER_COLOR.essential;
const EXTRA = TIER_COLOR.optional;

/** How many of the characters a target governs have reached each of its ranks. */
interface Reach {
  total: number;
  mandatory: number;
  extra: number;
}

/**
 * The span of a line a target asks for: solid in the mandatory color up to
 * the mandatory rank, then in the extra color up to the extra rank, on a
 * track as long as the line. This is the plan, not anyone's progress.
 */
function AskedSpan({ mandatory, extra, cap }: { mandatory: number | null; extra: number | null; cap: number | null }) {
  const scale = Math.max(cap ?? 0, extra ?? 0, mandatory ?? 0, 1);
  const pct = (v: number) => Math.min(100, (v / scale) * 100);
  const from = mandatory ?? 0;
  return (
    <span className="relative block h-2 overflow-hidden rounded-full bg-meter-track" aria-hidden>
      {mandatory != null ? <span className="absolute inset-y-0 left-0 block" style={{ width: `${pct(mandatory)}%`, background: MANDATORY }} /> : null}
      {extra != null ? (
        <span className="absolute inset-y-0 block opacity-80" style={{ left: `${pct(from)}%`, width: `${pct(extra) - pct(from)}%`, background: EXTRA }} />
      ) : null}
    </span>
  );
}

function ReachCount({ n, total, color, what }: { n: number; total: number; color: string; what: string }) {
  const all = total > 0 && n >= total;
  return (
    <span className="inline-flex items-center gap-1 tabular-nums" title={`${n} of ${total} characters have reached the ${what} rank`}>
      {all ? <Check className="h-3 w-3 text-ok" aria-hidden /> : <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden />}
      <span className={all ? "text-ok" : "text-fg-muted"}>
        {n}/{total}
      </span>
    </span>
  );
}

function TargetTile({ target, subject, reach, onEdit }: { target: ReviewTarget; subject: TargetSubject | undefined; reach: Reach; onEdit: (goal: Goal) => void }) {
  const g = target.goal;
  const line = g.domain === "skillline";
  const { mandatory, extra } = thresholds(g);
  const cap = subject?.cap ?? null;
  const rankWord = (rank: number) => (cap != null && rank >= cap ? `${rank} (max)` : String(rank));
  const own = target.overridden.length;
  return (
    <li>
      <button
        type="button"
        onClick={() => onEdit(g)}
        title={`Change the target for ${g.target}${own > 0 ? `. ${own} use their own target instead.` : ""}`}
        className="group/tile flex w-full items-start gap-3 rounded-lg border border-border bg-surface px-3 py-2.5 text-left hover:border-border-strong"
      >
        <span className="mt-0.5 shrink-0">
          <GameIcon name={g.target} icon={subject?.icon ?? null} size={26} bare />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 text-[13px] leading-snug text-fg group-hover/tile:text-accent">{g.target}</span>
            <span className="flex shrink-0 items-center gap-2.5 text-[12px]">
              {mandatory != null ? <ReachCount n={reach.mandatory} total={reach.total} color={MANDATORY} what="mandatory" /> : null}
              {extra != null ? <ReachCount n={reach.extra} total={reach.total} color={EXTRA} what="extra" /> : null}
            </span>
          </span>
          {line ? (
            <>
              <span className="mt-1.5 block">
                <AskedSpan mandatory={mandatory} extra={extra} cap={cap} />
              </span>
              <span className="mt-1.5 flex flex-wrap gap-x-3 text-[12px] tabular-nums text-fg-subtle">
                {mandatory != null ? (
                  <span>
                    Mandatory <span style={{ color: MANDATORY }}>{rankWord(mandatory)}</span>
                  </span>
                ) : null}
                {extra != null ? (
                  <span>
                    Extra <span style={{ color: EXTRA }}>{rankWord(extra)}</span>
                  </span>
                ) : null}
                {cap != null && Math.max(mandatory ?? 0, extra ?? 0) < cap ? <span>of {cap}</span> : null}
              </span>
            </>
          ) : (
            <span className="mt-0.5 block text-[12px] text-fg-subtle">
              {target.title === g.target ? (g.domain === "script" ? "Script to learn" : "Ability to reach its last rank") : target.title}
              {subject?.context ? ` · ${subject.context}` : ""}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

/** A target that asks for nothing but the line's last rank: its name and who is there. */
function MaxChip({ target, subject, reach, onEdit }: { target: ReviewTarget; subject: TargetSubject | undefined; reach: Reach; onEdit: (goal: Goal) => void }) {
  const g = target.goal;
  const all = reach.total > 0 && reach.mandatory >= reach.total;
  return (
    <li>
      <button
        type="button"
        onClick={() => onEdit(g)}
        title={`${g.target}: mandatory ${subject?.cap ?? g.targetRank}, the last rank. ${reach.mandatory} of ${reach.total} characters are there. Click to change it.`}
        className="group/chip inline-flex items-center gap-1.5 rounded-md border border-border bg-surface py-1 pl-1.5 pr-2 text-[13px] hover:border-border-strong"
      >
        <GameIcon name={g.target} icon={subject?.icon ?? null} size={18} bare />
        <span className="text-fg group-hover/chip:text-accent">{g.target}</span>
        <span className={`inline-flex items-center gap-0.5 text-[12px] tabular-nums ${all ? "text-ok" : "text-fg-muted"}`}>
          {all ? <Check className="h-3 w-3" aria-hidden /> : null}
          {reach.mandatory}/{reach.total}
        </span>
      </button>
    </li>
  );
}

/**
 * The plan itself: every target, who it is for and the ranks it asks for,
 * grouped the way it was set (everyone, a class, a role, one character)
 * and then as the game's Skills window groups lines. A tile opens the
 * target to change it.
 */
export function PlanView({
  groups,
  choices,
  account,
  onEdit,
}: {
  groups: ReviewGroup[];
  choices: TargetSubject[];
  account: AccountStanding;
  onEdit: (goal: Goal) => void;
}) {
  const subjectOf = useMemo(() => new Map(choices.map((c) => [`${c.domain}|${c.name.toLowerCase()}`, c])), [choices]);
  // Each target's reach, from the steps it governs.
  const reachOf = useMemo(() => {
    const m = new Map<string, Reach>();
    for (const c of account.byCharacter.values()) {
      for (const s of c.steps) {
        const r = m.get(s.goal.id) ?? { total: 0, mandatory: 0, extra: 0 };
        r.total += 1;
        if (s.state === "complete" || s.state === "mandatory-met") r.mandatory += 1;
        if (s.state === "complete") r.extra += 1;
        m.set(s.goal.id, r);
      }
    }
    return m;
  }, [account]);

  const subject = (g: Goal) => subjectOf.get(`${g.domain}|${g.target.toLowerCase()}`);
  const reach = (t: ReviewTarget) => reachOf.get(t.goal.id) ?? { total: 0, mandatory: 0, extra: 0 };
  /** Nothing to draw but "all of it": a mandatory target at the line's last rank, with no extra rank. */
  const asksForAll = (t: ReviewTarget) => {
    const { mandatory, extra } = thresholds(t.goal);
    const cap = subject(t.goal)?.cap ?? null;
    return t.goal.domain === "skillline" && extra == null && mandatory != null && cap != null && mandatory >= cap;
  };
  const byName = (a: ReviewTarget, b: ReviewTarget) => a.goal.target.localeCompare(b.goal.target);

  return (
    <div className="space-y-4">
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-fg-subtle">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2 w-5 rounded-full" style={{ background: MANDATORY }} aria-hidden />
          Ranks a target makes mandatory
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2 w-5 rounded-full opacity-80" style={{ background: EXTRA }} aria-hidden />
          Extra ranks above them
        </span>
        <span>A count says how many of the characters a target covers are there. Click a target to change it.</span>
      </p>
      {groups.map((group) => {
        // Everyone's targets read as the Skills window does; narrower ones by who they are for.
        const keyOf = (t: ReviewTarget) => (group.scope === "account" ? (subject(t.goal)?.category ?? "Other") : t.audience);
        const keys = [...new Set(group.targets.map(keyOf))];
        // The game's Skills window order (game/skills.ts).
        const place = (k: string) => (SKILL_CATEGORIES as readonly string[]).indexOf(k) + 1 || 99;
        if (group.scope === "account") keys.sort((a, b) => place(a) - place(b));
        else keys.sort((a, b) => a.localeCompare(b));
        const covered = new Set(group.targets.flatMap((t) => t.people.map((p) => p.id))).size;
        return (
          <section key={group.scope} className="party-module p-4">
            <header className="mb-3 flex flex-wrap items-baseline gap-x-3">
              <h2 className="font-display text-[17px] text-fg">{group.title}</h2>
              <span className="text-[12px] tabular-nums text-fg-subtle">
                {group.targets.length} {group.targets.length === 1 ? "target" : "targets"}, {covered} {covered === 1 ? "character" : "characters"}
              </span>
            </header>
            <div className="divide-y divide-border/50">
              {keys.map((key) => {
                const targets = group.targets.filter((t) => keyOf(t) === key).sort(byName);
                const whole = targets.filter(asksForAll);
                const part = targets.filter((t) => !asksForAll(t));
                return (
                  <section key={key} className="grid gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0 md:grid-cols-[7.5rem_1fr]">
                    <h3 className="text-[13px] text-fg-muted">
                      {key} <span className="tabular-nums text-fg-subtle">{targets.length}</span>
                    </h3>
                    <div className="min-w-0 space-y-2.5">
                      {part.length > 0 ? (
                        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                          {part.map((t) => (
                            <TargetTile key={t.goal.id} target={t} subject={subject(t.goal)} reach={reach(t)} onEdit={onEdit} />
                          ))}
                        </ul>
                      ) : null}
                      {whole.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                          <span className="text-[12px] text-fg-subtle">To the last rank</span>
                          <ul className="contents">
                            {whole.map((t) => (
                              <MaxChip key={t.goal.id} target={t} subject={subject(t.goal)} reach={reach(t)} onEdit={onEdit} />
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  </section>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
