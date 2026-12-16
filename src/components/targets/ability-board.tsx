"use client";

import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { GameIcon } from "@/components/game-icon";
import { abilityBoard, skillsOf, toggleAll } from "@/lib/goals/ability-board";
import { TIER_LABEL, type Goal } from "@/lib/goals/types";
import type { TargetSubject } from "./target-sheet";

const TIER_DOT: Record<string, string> = { essential: "var(--rank-mandatory)", extra: "var(--rank-extra)", completionist: "var(--rank-completionist)" };

/** The tick of a thing picked. A control: the game's own yes or no is `CheckBox`. */
function Tick({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
        on ? "border-accent bg-accent text-accent-fg" : "border-border-strong bg-transparent"
      }`}
    >
      {on ? <Check className="h-3 w-3" /> : null}
    </span>
  );
}

/**
 * One skill line's abilities to pick targets from, laid out as the game's
 * Skills window lays them out (`lib/goals/ability-board.ts`): the ultimate,
 * the active skills (each a row: base, then its morphs), the passives.
 * Any number can be ticked, a group or the whole line at once, and the
 * target is then set for all of them together.
 */
export function AbilityBoard({
  subjects,
  goalsFor,
  onSet,
}: {
  /** The abilities of the open line. */
  subjects: TargetSubject[];
  /** The targets that already name an ability. */
  goalsFor: (s: TargetSubject) => Goal[];
  /** Set a target for what is ticked. */
  onSet: (picked: TargetSubject[]) => void;
}) {
  const groups = useMemo(() => abilityBoard(subjects), [subjects]);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const everyone = groups.flatMap((g) => g.all);
  // "All" means every skill: its base form, which a morph of it also meets.
  // A morph is ticked by itself, since a character can have only one of the two.
  const wholeLine = groups.flatMap(skillsOf);
  const picked = everyone.filter((s) => ticked.has(s.name));
  const allOn = (list: TargetSubject[]) => list.length > 0 && list.every((s) => ticked.has(s.name));

  const toggle = (name: string) =>
    setTicked((before) => {
      const next = new Set(before);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  const all = (list: TargetSubject[]) => setTicked((before) => toggleAll(before, list.map((s) => s.name)));

  const allButton = (list: TargetSubject[], label: string) => (
    <button
      type="button"
      onClick={() => all(list)}
      aria-pressed={allOn(list)}
      className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[12px] text-fg-muted hover:bg-surface-2 hover:text-fg"
    >
      <Tick on={allOn(list)} />
      {label}
    </button>
  );

  const tile = (s: TargetSubject, form: string) => {
    const on = ticked.has(s.name);
    const targets = goalsFor(s);
    return (
      <button
        key={s.name}
        type="button"
        role="checkbox"
        aria-checked={on}
        onClick={() => toggle(s.name)}
        title={targets.length > 0 ? `${s.name}: ${targets.length} target${targets.length === 1 ? "" : "s"} set` : s.name}
        className={`flex min-h-[3.1rem] min-w-0 items-center gap-2 rounded-lg border px-2 py-1.5 text-left ${
          on ? "border-accent bg-accent-soft" : "border-border bg-surface hover:border-border-strong hover:bg-surface-2"
        }`}
      >
        <GameIcon name={s.name} icon={s.icon ?? null} size={30} />
        <span className="min-w-0 flex-1">
          <span className="block break-words text-[12.5px] leading-tight text-fg">{s.name}</span>
          <span className="flex items-center gap-1 text-[11px] text-fg-subtle">
            {form}
            {targets.map((g) => (
              <span key={g.id} className="h-1.5 w-1.5 rounded-full" style={{ background: TIER_DOT[g.tier] ?? "var(--fg-subtle)" }} title={`${TIER_LABEL[g.tier]} target`} />
            ))}
            {targets.length > 0 ? <span>targeted</span> : null}
          </span>
        </span>
        <Tick on={on} />
      </button>
    );
  };

  if (groups.length === 0) return <p className="py-6 text-center text-sm text-fg-muted">The catalog lists no abilities for this line.</p>;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[12px] text-fg-subtle">The first tile of a row is the skill in any form. Tick a morph to ask for that one.</p>
          {allButton(wholeLine, "Every skill in the line")}
        </div>
        {groups.map((g) => (
          <section key={g.kind}>
            <div className="mb-1 flex items-center justify-between">
              <h4 className="text-[11px] font-medium uppercase tracking-wider text-fg-subtle">
                {g.title} <span className="normal-case tracking-normal">· {g.all.length}</span>
              </h4>
              {allButton(skillsOf(g), g.kind === "passive" ? "All" : "All skills")}
            </div>
            {g.kind === "passive" ? (
              <div className="grid grid-cols-1 gap-1.5 lg:grid-cols-2 2xl:grid-cols-3">{g.rows.map((r) => tile(r.base, "Passive"))}</div>
            ) : (
              <div className="space-y-1.5">
                {g.rows.map((r) => (
                  <div key={r.base.name} className="grid grid-cols-1 gap-1.5 lg:grid-cols-3">
                    {tile(r.base, "Skill")}
                    {r.morphs.map((m) => tile(m, "Morph"))}
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3 border-t border-border pt-2">
        <p className="text-[13px] text-fg-muted" role="status">
          {picked.length === 0 ? "Tick the abilities to target." : `${picked.length} ticked`}
          {picked.length > 0 ? (
            <button type="button" onClick={() => setTicked(new Set())} className="ml-2 text-fg-subtle underline-offset-2 hover:text-fg hover:underline">
              Clear
            </button>
          ) : null}
        </p>
        <button
          type="button"
          disabled={picked.length === 0}
          onClick={() => onSet(picked)}
          className="shrink-0 whitespace-nowrap rounded-md bg-accent px-3.5 py-1.5 text-sm font-medium text-accent-fg disabled:opacity-50"
        >
          {picked.length <= 1 ? "Set target" : `Set target for ${picked.length} abilities`}
        </button>
      </div>
    </div>
  );
}
