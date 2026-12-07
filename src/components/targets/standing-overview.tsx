"use client";

import { useMemo, useState } from "react";
import { Check, ChevronRight, Pencil, Sparkles } from "lucide-react";
import { classColor } from "@/lib/classes";
import { TIER_COLOR, type Goal } from "@/lib/goals/types";
import {
  STATUS_LABEL,
  stepLine,
  type AccountStanding,
  type CharacterStanding,
  type CharacterStatus,
  type Step,
  type Tally,
} from "@/lib/goals/standing";
import type { RankGain } from "@/lib/progress/gains";
import { GameIcon } from "@/components/game-icon";
import { Ring } from "@/components/gauges";
import { Ago } from "@/components/live-time";
import { Modal } from "@/components/modal";
import { ThresholdBar, ThresholdKey } from "./threshold-bar";
import type { TargetPerson } from "./target-sheet";

const MANDATORY = TIER_COLOR.essential;
const EXTRA = TIER_COLOR.optional;

const pct = (t: Tally) => (t.total > 0 ? Math.round((t.met / t.total) * 100) : 0);
const ranks = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "rank" : "ranks"}`;

function PersonCrest({ person, size = 28 }: { person: TargetPerson; size?: number }) {
  const color = classColor(person.className) ?? "var(--border-strong)";
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-lg"
      style={{ width: size, height: size, background: `color-mix(in srgb, ${color} 16%, transparent)`, boxShadow: `inset 0 0 0 1px ${color}` }}
    >
      <GameIcon name={person.className} icon={person.crest ?? null} size={Math.round(size * 0.72)} bare />
    </span>
  );
}

const STATUS_TONE: Record<CharacterStatus, string> = {
  complete: "text-ok",
  "mandatory-done": "text-fg",
  close: "text-info",
  working: "text-fg-muted",
  none: "text-fg-subtle",
};

function StatusWord({ status }: { status: CharacterStatus }) {
  return (
    <span className={`inline-flex items-center gap-1 text-[12px] ${STATUS_TONE[status]}`}>
      {status === "complete" || status === "mandatory-done" ? <Check className="h-3 w-3" aria-hidden /> : null}
      {status === "close" ? <Sparkles className="h-3 w-3" aria-hidden /> : null}
      {STATUS_LABEL[status]}
    </span>
  );
}

/** A thin meter for a tally: its tier's color, green once nothing is left. */
function TallyBar({ tally, color, className = "h-1.5" }: { tally: Tally; color: string; className?: string }) {
  const full = tally.total > 0 && tally.met >= tally.total;
  return (
    <span className={`block w-full overflow-hidden rounded-full bg-meter-track ${className}`} aria-hidden>
      <span className="standing-fill block h-full rounded-full" style={{ width: `${pct(tally)}%`, background: full ? "var(--ok)" : color }} />
    </span>
  );
}

/**
 * A tally as a track of pips, one for each target: filled for reached,
 * hollow for left. Reads as a count without a number, and turns green
 * when the track is full. Long tallies fall back to a plain meter.
 */
function PipTrack({ tally, color, small = false }: { tally: Tally; color: string; small?: boolean }) {
  if (tally.total === 0) return <span className={`block ${small ? "h-1" : "h-2"}`} aria-hidden />;
  if (tally.total > 36) return <TallyBar tally={tally} color={color} className={small ? "h-1" : "h-2"} />;
  const full = tally.met >= tally.total;
  return (
    <span className={`standing-fill flex w-full ${small ? "h-1 gap-[3px]" : "h-2 gap-[2px]"}`} aria-hidden>
      {Array.from({ length: tally.total }, (_, i) => (
        <span
          key={i}
          className={`block h-full min-w-0 flex-1 rounded-[2px] ${i < tally.met ? "" : "bg-meter-track"}`}
          style={i < tally.met ? { background: full ? "var(--ok)" : color } : undefined}
        />
      ))}
    </span>
  );
}

/** The account against the plan: how much of mandatory and of extra is reached, and how far there is to go. */
function AccountBand({ account, people }: { account: AccountStanding; people: number }) {
  const counts: [CharacterStatus, string][] = [
    ["complete", "all done"],
    ["mandatory-done", "mandatory done"],
    ["close", "almost there"],
    ["working", "in progress"],
  ];
  return (
    <section className="party-module flex flex-wrap items-center gap-x-8 gap-y-5 px-6 py-5" aria-label="The account against the plan">
      <div className="relative grid shrink-0 place-items-center" style={{ width: 136, height: 136 }}>
        <div className="absolute inset-0">
          <Ring
            size={136}
            stroke={10}
            total={Math.max(account.mandatory.total, 1)}
            parts={[{ value: account.mandatory.met, color: account.mandatory.met >= account.mandatory.total && account.mandatory.total > 0 ? "var(--ok)" : MANDATORY, title: "Mandatory" }]}
            label={`Mandatory: ${account.mandatory.met} of ${account.mandatory.total} reached`}
          />
        </div>
        <div className="absolute inset-0 grid place-items-center">
          <Ring
            size={104}
            stroke={6}
            total={Math.max(account.extra.total, 1)}
            parts={[{ value: account.extra.met, color: EXTRA, title: "Extra" }]}
            label={`Extra: ${account.extra.met} of ${account.extra.total} reached`}
          />
        </div>
        <div className="relative text-center leading-none">
          <div className="font-display text-[30px] tabular-nums text-fg">{pct(account.mandatory)}%</div>
          <div className="mt-1 text-[11px] text-fg-subtle">mandatory</div>
        </div>
      </div>

      <div className="min-w-[280px] flex-1 space-y-4">
        <div>
          <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-4 text-[13px]">
            <span className="inline-flex items-center gap-2 text-fg">
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: MANDATORY }} aria-hidden />
              Mandatory
              <span className="tabular-nums text-fg-muted">
                {account.mandatory.met} of {account.mandatory.total} reached
              </span>
            </span>
            <span className="tabular-nums text-fg-muted">{account.ranksLeft.mandatory > 0 ? `${ranks(account.ranksLeft.mandatory)} to go` : "nothing left to rank"}</span>
          </div>
          <TallyBar tally={account.mandatory} color={MANDATORY} className="h-2.5" />
        </div>
        <div>
          <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-4 text-[13px]">
            <span className="inline-flex items-center gap-2 text-fg">
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: EXTRA }} aria-hidden />
              Extra
              <span className="tabular-nums text-fg-muted">
                {account.extra.met} of {account.extra.total} reached
              </span>
            </span>
            <span className="tabular-nums text-fg-muted">{account.ranksLeft.extra > 0 ? `${ranks(account.ranksLeft.extra)} beyond mandatory` : account.extra.total > 0 ? "nothing left to rank" : "no extra ranks set"}</span>
          </div>
          <TallyBar tally={account.extra} color={EXTRA} className="h-1.5" />
        </div>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-fg-muted">
          {counts.map(([status, word]) => (
            <span key={status} className={account.characters[status] > 0 ? "" : "text-fg-subtle"}>
              <span className={`tabular-nums ${account.characters[status] > 0 ? STATUS_TONE[status] : ""}`}>{account.characters[status]}</span> {word}
            </span>
          ))}
          <span className="text-fg-subtle">of {people} characters</span>
        </p>
      </div>
    </section>
  );
}

/** The steps a short push would finish. */
function AlmostThere({
  steps,
  person,
  onOpen,
  wide,
  foot,
}: {
  steps: Step[];
  person: (id: string) => TargetPerson | undefined;
  onOpen: (id: string) => void;
  /** No panel beside it: three across. */
  wide: boolean;
  foot?: string;
}) {
  const [all, setAll] = useState(false);
  const first = wide ? 9 : 6;
  const shown = all ? steps : steps.slice(0, first);
  return (
    <section className="party-module min-w-0 px-5 py-4" aria-labelledby="almost-there">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="almost-there" className="font-display text-[18px] text-fg">
          Almost there
        </h2>
        <p className="text-[12px] text-fg-subtle">{steps.length > 0 ? "A short push finishes each of these." : null}</p>
      </div>
      {steps.length === 0 ? (
        <p className="text-[13px] text-fg-muted">Nothing is within a rank or two right now.</p>
      ) : (
        <ul className={`grid gap-x-5 gap-y-3 sm:grid-cols-2 ${wide ? "xl:grid-cols-3" : ""}`}>
          {shown.map((step) => {
            const who = person(step.characterId);
            if (!who) return null;
            return (
              <li key={`${step.characterId}|${step.key}`}>
                <button type="button" onClick={() => onOpen(who.id)} className="group flex w-full items-center gap-3 rounded-lg p-1.5 text-left hover:bg-surface-2">
                  <PersonCrest person={who} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="text-[13px] leading-snug text-fg">{step.name}</span>
                      <span className="shrink-0 text-[12px] tabular-nums text-fg-muted">
                        {step.rank} → {step.next === "extra" ? step.extra : step.mandatory}
                      </span>
                    </span>
                    <ThresholdBar step={step} className="my-1.5" />
                    <span className="block text-[12px] leading-snug text-fg-subtle">
                      <span style={{ color: classColor(who.className) }}>{who.name}</span> · {stepLine(step)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-[12px]">
        {steps.length > first ? (
          <button type="button" onClick={() => setAll(!all)} className="text-fg-muted hover:text-fg">
            {all ? "Show fewer" : `Show all ${steps.length}`}
          </button>
        ) : (
          <span />
        )}
        {foot ? <span className="text-fg-subtle">{foot}</span> : null}
      </div>
    </section>
  );
}

/** Ranks that rose between saves, newest first, and whether one crossed a threshold. */
function LevelUps({
  gains,
  person,
  crossed,
  onOpen,
}: {
  gains: RankGain[];
  person: (id: string) => TargetPerson | undefined;
  crossed: (gain: RankGain) => "mandatory" | "extra" | null;
  onOpen: (id: string) => void;
}) {
  const known = gains.filter((g) => person(g.characterId)).slice(0, 7);
  return (
    <section className="party-module min-w-0 px-5 py-4" aria-labelledby="level-ups">
      <h2 id="level-ups" className="mb-3 font-display text-[18px] text-fg">
        Level-ups
      </h2>
      {
        <ul className="space-y-2">
          {known.map((g, i) => {
            const who = person(g.characterId) as TargetPerson;
            const hit = crossed(g);
            return (
              <li key={i}>
                <button type="button" onClick={() => onOpen(who.id)} className="flex w-full items-center gap-2.5 rounded-lg p-1 text-left hover:bg-surface-2">
                  <PersonCrest person={who} size={24} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] leading-snug text-fg">
                      {g.line}{" "}
                      <span className="tabular-nums text-fg-muted">{g.fromRank == null ? `discovered, rank ${g.toRank}` : `${g.fromRank} → ${g.toRank}`}</span>
                    </span>
                    <span className="block text-[12px] leading-snug text-fg-subtle">
                      <span style={{ color: classColor(who.className) }}>{who.name}</span> · <Ago at={g.at} />
                      {hit ? (
                        <span className="ml-1.5 text-ok">
                          <Check className="mb-0.5 mr-0.5 inline h-3 w-3" aria-hidden />
                          {hit} reached
                        </span>
                      ) : null}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      }
    </section>
  );
}

const order = (a: CharacterStanding, b: CharacterStanding) => {
  const share = (t: Tally) => (t.total > 0 ? t.met / t.total : -1);
  return share(b.mandatory) - share(a.mandatory) || a.ranksLeft.mandatory - b.ranksLeft.mandatory || share(b.extra) - share(a.extra);
};

/** Everyone, furthest along first: who is done, who is close, and what each is on next. */
function Standings({ account, people, onOpen }: { account: AccountStanding; people: TargetPerson[]; onOpen: (id: string) => void }) {
  const rows = useMemo(
    () =>
      people
        .map((p) => ({ p, s: account.byCharacter.get(p.id) }))
        .filter((r): r is { p: TargetPerson; s: CharacterStanding } => !!r.s)
        .sort((a, b) => order(a.s, b.s)),
    [account, people],
  );
  return (
    <section aria-labelledby="standings">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="standings" className="font-display text-[18px] text-fg">
          Standings
        </h2>
        <ThresholdKey />
      </div>
      <ol className="grid gap-2 lg:grid-cols-2">
        {rows.map(({ p, s }, i) => {
          const next = s.open.filter((o) => o.rank != null).slice(0, 2);
          const locked = s.open.filter((o) => o.state === "undiscovered").length;
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onOpen(p.id)}
                title={`${p.name}: ${s.mandatory.met} of ${s.mandatory.total} mandatory, ${s.extra.met} of ${s.extra.total} extra`}
                className="party-module group flex w-full items-center gap-3 px-4 py-2 text-left hover:border-border-strong"
              >
                <span className="w-5 shrink-0 text-right font-display text-[15px] tabular-nums text-fg-subtle">{i + 1}</span>
                <PersonCrest person={p} size={34} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-[14px]" style={{ color: classColor(p.className) }}>
                      {p.name}
                    </span>
                    {s.status === "working" ? null : <StatusWord status={s.status} />}
                  </span>
                  <span className="mt-1 grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-[3px]">
                    <PipTrack tally={s.mandatory} color={MANDATORY} />
                    <span className="text-right text-[12px] tabular-nums leading-none text-fg-muted">
                      {s.mandatory.met}/{s.mandatory.total}
                    </span>
                    <PipTrack tally={s.extra} color={EXTRA} small />
                    <span className="text-right text-[11px] tabular-nums leading-none text-fg-subtle">
                      {s.extra.met}/{s.extra.total}
                    </span>
                  </span>
                  <span className="mt-1 block text-[12px] leading-snug text-fg-subtle">
                    {s.status === "complete"
                      ? "Every rank reached"
                      : s.status === "none"
                        ? "No target covers this character"
                        : [
                            ...next.map((o) => `${o.name} ${o.rank}→${o.next === "extra" ? o.extra : o.mandatory}`),
                            locked > 0 ? `${locked} not discovered` : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-fg-subtle group-hover:text-fg" aria-hidden />
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function StepList({ title, steps, onEdit, icons }: { title: string; steps: Step[]; onEdit: (goal: Goal) => void; icons: Map<string, string | null> }) {
  if (steps.length === 0) return null;
  return (
    <section>
      <h3 className="mb-2 text-[12px] text-fg-subtle">
        {title} <span className="tabular-nums">{steps.length}</span>
      </h3>
      <ul className="space-y-3">
        {steps.map((step) => (
          <li key={step.key} className="grid grid-cols-[28px_1fr_auto] items-start gap-x-3">
            <span className="mt-0.5">
              <GameIcon name={step.name} icon={icons.get(step.name.toLowerCase()) ?? null} size={26} bare />
            </span>
            <span className="min-w-0">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[13px] text-fg">{step.name}</span>
                <span className="shrink-0 text-[12px] tabular-nums text-fg-muted">{stepLine(step)}</span>
              </span>
              <ThresholdBar step={step} labels className="mt-1.5" />
            </span>
            <button type="button" onClick={() => onEdit(step.goal)} title={`Change the target for ${step.name}`} className="rounded p-1 text-fg-subtle hover:bg-surface-2 hover:text-fg">
              <Pencil className="h-3.5 w-3.5" aria-label={`Change the target for ${step.name}`} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One character against the plan: what is left to mandatory, what is left to extra, and what is done. */
export function CharacterWindow({
  person,
  standing,
  icons,
  onEdit,
  onClose,
}: {
  person: TargetPerson;
  standing: CharacterStanding;
  icons: Map<string, string | null>;
  onEdit: (goal: Goal) => void;
  onClose: () => void;
}) {
  const [showDone, setShowDone] = useState(false);
  const toMandatory = standing.open.filter((s) => s.next === "mandatory" && s.state === "short");
  const toExtra = standing.open.filter((s) => s.next === "extra" && s.state !== "undiscovered" && s.state !== "unknown");
  const locked = standing.open.filter((s) => s.state === "undiscovered");
  const unknown = standing.open.filter((s) => s.state === "unknown");
  const done = standing.steps.filter((s) => s.state === "complete");
  return (
    <Modal title={person.name} onClose={onClose} maxWidthClass="max-w-2xl">
      <div className="space-y-5 px-5 py-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <PersonCrest person={person} size={40} />
          <div className="min-w-[220px] flex-1 space-y-2">
            <div className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-x-3 text-[12px]">
              <span className="text-fg-muted">Mandatory</span>
              <TallyBar tally={standing.mandatory} color={MANDATORY} className="h-2" />
              <span className="tabular-nums text-fg-muted">
                {standing.mandatory.met}/{standing.mandatory.total}
              </span>
            </div>
            <div className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-x-3 text-[12px]">
              <span className="text-fg-muted">Extra</span>
              <TallyBar tally={standing.extra} color={EXTRA} className="h-1.5" />
              <span className="tabular-nums text-fg-muted">
                {standing.extra.met}/{standing.extra.total}
              </span>
            </div>
          </div>
          <StatusWord status={standing.status} />
        </div>
        <ThresholdKey />
        <StepList title="To mandatory" steps={toMandatory} onEdit={onEdit} icons={icons} />
        <StepList title="To extra" steps={toExtra} onEdit={onEdit} icons={icons} />
        <StepList title="Not discovered" steps={locked} onEdit={onEdit} icons={icons} />
        <StepList title="No save says" steps={unknown} onEdit={onEdit} icons={icons} />
        {standing.steps.length === 0 ? <p className="text-[13px] text-fg-muted">No target covers this character.</p> : null}
        {done.length > 0 ? (
          <section>
            <button type="button" onClick={() => setShowDone(!showDone)} aria-expanded={showDone} className="inline-flex items-center gap-1.5 text-[12px] text-fg-muted hover:text-fg">
              <Check className="h-3.5 w-3.5 text-ok" aria-hidden />
              {done.length} done
              <ChevronRight className={`h-3.5 w-3.5 transition-transform ${showDone ? "rotate-90" : ""}`} aria-hidden />
            </button>
            {showDone ? <p className="mt-2 text-[13px] leading-relaxed text-fg-muted">{done.map((s) => `${s.name}${s.rank != null && s.rank > 1 ? ` ${s.rank}` : ""}`).join(" · ")}</p> : null}
          </section>
        ) : null}
      </div>
    </Modal>
  );
}

/** The Planner's first view: the account, what is nearly done, what just moved, and everyone ranked. */
export function StandingOverview({
  account,
  people,
  gains,
  onOpen,
}: {
  account: AccountStanding;
  people: TargetPerson[];
  gains: RankGain[];
  onOpen: (id: string) => void;
}) {
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const person = (id: string) => byId.get(id);
  // A level-up crossed a threshold when the rank before was below it and the rank after is not.
  const crossed = (g: RankGain): "mandatory" | "extra" | null => {
    const step = account.byCharacter.get(g.characterId)?.steps.find((s) => s.domain === "skillline" && s.name.toLowerCase() === g.line.toLowerCase());
    if (!step) return null;
    const from = g.fromRank ?? 0;
    if (step.extra != null && from < step.extra && g.toRank >= step.extra) return "extra";
    if (step.mandatory != null && from < step.mandatory && g.toRank >= step.mandatory) return "mandatory";
    return null;
  };
  return (
    <div className="space-y-4">
      <AccountBand account={account} people={people.length} />
      {gains.some((g) => byId.has(g.characterId)) ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <AlmostThere steps={account.close} person={person} onOpen={onOpen} wide={false} />
          <LevelUps gains={gains} person={person} crossed={crossed} onOpen={onOpen} />
        </div>
      ) : (
        <AlmostThere steps={account.close} person={person} onOpen={onOpen} wide foot="Ranks gained between saves will show beside this, from your next logout." />
      )}
      <Standings account={account} people={people} onOpen={onOpen} />
    </div>
  );
}
