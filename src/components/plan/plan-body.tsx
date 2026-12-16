import Link from "next/link";
import { Check } from "lucide-react";
import { TIER_COLOR } from "@/lib/goals/types";
import type { CharacterStanding, Step } from "@/lib/goals/standing";
import { GameIcon } from "@/components/game-icon";
import { ThresholdBar } from "@/components/targets/threshold-bar";
import { PipTrack } from "./marks";

const MANDATORY = TIER_COLOR.essential;
const EXTRA = TIER_COLOR.optional;

/**
 * One character's plan, the same everywhere it is shown (the roster's plan
 * cards, the character's own Overview): what is left to the mandatory rank,
 * what is left to the extra rank, what is not discovered, and how much is
 * done. Reads the Planner's standing; works nothing out itself.
 */

/** Mandatory and extra, each as a count and a track with a pip a target. */
export function PlanTallies({ standing, className = "" }: { standing: CharacterStanding; className?: string }) {
  const row = (label: string, tally: CharacterStanding["mandatory"], color: string, small: boolean) =>
    tally.total === 0 ? null : (
      <span className="grid grid-cols-[4.75rem_1fr_auto] items-center gap-x-2.5 text-[12px]">
        <span className="inline-flex items-center gap-1.5 text-fg-muted">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden />
          {label}
        </span>
        <PipTrack tally={tally} color={color} small={small} />
        <span className="tabular-nums text-fg-muted">
          <span className={tally.met >= tally.total ? "text-ok" : "text-fg"}>{tally.met}</span>/{tally.total}
        </span>
      </span>
    );
  return (
    <span className={`block space-y-1.5 ${className}`}>
      {row("Mandatory", standing.mandatory, MANDATORY, false)}
      {row("Extra", standing.extra, EXTRA, true)}
    </span>
  );
}

function StepRow({ step, icon, href }: { step: Step; icon: string | null | undefined; href?: string }) {
  const aim = step.next === "extra" ? step.extra : step.mandatory;
  const body = (
    <>
      <span className="flex items-center gap-2">
        <GameIcon name={step.name} icon={icon ?? null} size={18} bare />
        <span className="min-w-0 flex-1 text-[13px] leading-snug text-fg group-hover/step:text-accent">{step.name}</span>
        <span className="shrink-0 text-[12px] tabular-nums text-fg-muted">
          {step.left != null && aim != null ? (
            <>
              {step.rank} <span className="text-fg-subtle">→</span>{" "}
              <span style={{ color: step.next === "extra" ? EXTRA : MANDATORY }}>{aim}</span>
            </>
          ) : step.notPurchased ? (
            "Not purchased"
          ) : (
            "Not learned"
          )}
        </span>
      </span>
      {step.notPurchased ? null : <ThresholdBar step={step} className="mt-1.5" />}
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className="group/step -mx-1.5 block rounded-md px-1.5 py-1 hover:bg-surface-2/70">
          {body}
        </Link>
      ) : (
        <span className="block py-1">{body}</span>
      )}
    </li>
  );
}

function Heading({ color, label, count }: { color: string; label: string; count: number }) {
  return (
    <h4 className="flex items-center gap-1.5 text-[12px] text-fg-muted">
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden />
      {label}
      <span className="tabular-nums text-fg-subtle">{count}</span>
    </h4>
  );
}

/**
 * The steps themselves. `limit` keeps a card short: the nearest steps
 * show, the rest wait behind "and N more". `lineHref` makes a skill line's
 * row a link to that line on the character.
 */
export function PlanBody({
  standing,
  icons,
  lineHref,
  limit = 99,
}: {
  standing: CharacterStanding;
  icons: Record<string, string | null>;
  lineHref?: (line: string) => string;
  limit?: number;
}) {
  const ranked = (s: Step) => s.state === "short" || s.state === "mandatory-met";
  const toMandatory = standing.open.filter((s) => ranked(s) && s.next === "mandatory");
  const toExtra = standing.open.filter((s) => ranked(s) && s.next === "extra");
  const locked = standing.open.filter((s) => s.state === "undiscovered");
  const unknown = standing.open.filter((s) => s.state === "unknown");
  const done = standing.steps.filter((s) => s.state === "complete");
  const hrefOf = (s: Step) => (lineHref && s.domain === "skillline" ? lineHref(s.name) : undefined);
  const iconOf = (s: Step) => icons[s.name.toLowerCase()];

  // Mandatory first; what does not fit waits behind one disclosure.
  const shownMandatory = toMandatory.slice(0, limit);
  const shownExtra = toExtra.slice(0, Math.max(0, limit - shownMandatory.length));
  const moreMandatory = toMandatory.slice(shownMandatory.length);
  const moreExtra = toExtra.slice(shownExtra.length);
  const more = moreMandatory.length + moreExtra.length;

  const list = (steps: Step[]) => (
    <ul className="mt-1 space-y-1">
      {steps.map((s) => (
        <StepRow key={s.key} step={s} icon={iconOf(s)} href={hrefOf(s)} />
      ))}
    </ul>
  );

  if (standing.steps.length === 0) return null;
  return (
    <div className="space-y-3">
      {shownMandatory.length > 0 ? (
        <section>
          <Heading color={MANDATORY} label="To mandatory" count={toMandatory.length} />
          {list(shownMandatory)}
        </section>
      ) : null}
      {shownExtra.length > 0 ? (
        <section>
          <Heading color={EXTRA} label="To extra" count={toExtra.length} />
          {list(shownExtra)}
        </section>
      ) : null}
      {more > 0 ? (
        <details className="group/more">
          <summary className="cursor-pointer list-none text-[12px] text-fg-muted hover:text-fg">
            <span className="mr-1 inline-block transition-transform group-open/more:rotate-90">›</span>
            and {more} more
          </summary>
          <div className="mt-2 space-y-3">
            {moreMandatory.length > 0 ? <section>{list(moreMandatory)}</section> : null}
            {moreExtra.length > 0 ? (
              <section>
                {shownExtra.length === 0 ? <Heading color={EXTRA} label="To extra" count={toExtra.length} /> : null}
                {list(moreExtra)}
              </section>
            ) : null}
          </div>
        </details>
      ) : null}
      {locked.length > 0 ? (
        <section>
          <h4 className="text-[12px] text-fg-muted">
            Not discovered <span className="tabular-nums text-fg-subtle">{locked.length}</span>
          </h4>
          <p className="mt-1.5 flex flex-wrap gap-1.5">
            {locked.map((s) => (
              <span
                key={s.key}
                title={`${s.name}: ${[s.mandatory != null ? `mandatory ${s.mandatory}` : null, s.extra != null ? `extra ${s.extra}` : null].filter(Boolean).join(", ")}`}
                className="rounded-md border border-dashed border-border-strong/70 px-1.5 py-0.5 text-[12px] text-fg-muted"
              >
                {s.name}
              </span>
            ))}
          </p>
        </section>
      ) : null}
      {unknown.length > 0 ? (
        <p className="text-[12px] text-fg-subtle">No save yet for {unknown.length === 1 ? "1 target" : `${unknown.length} targets`}: log out once on this character.</p>
      ) : null}
      {done.length > 0 ? (
        <p className={`inline-flex items-center gap-1.5 text-[12px] ${standing.open.length === 0 ? "text-ok" : "text-fg-subtle"}`}>
          <Check className="h-3.5 w-3.5 text-ok" aria-hidden />
          {standing.open.length === 0 ? `All ${done.length} reached` : `${done.length} done`}
        </p>
      ) : null}
    </div>
  );
}
