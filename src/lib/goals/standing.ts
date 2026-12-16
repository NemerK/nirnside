import type { Goal, GoalDomain, GoalTier } from "./types";
import type { MatrixRow } from "./matrix";
import type { GoalMarkView } from "./views";

/**
 * Where everyone stands against the plan (owner, December 2026: reaching
 * the goal and reaching the preferred goal must read as two different
 * things, and the account's standing must be seen at a glance).
 *
 * A target can ask for two ranks: the mandatory one, and an extra one
 * above it. The Planner's grid called a line "met" at the mandatory rank
 * and said no more; here each (character, target) is a step with both
 * thresholds, and one of five states. Player-authored plans against the
 * save's ranks: no game rule is encoded here.
 */

export type StepState =
  /** Every rank this target asks for is reached. */
  | "complete"
  /** The mandatory rank is reached; the extra one is not yet. */
  | "mandatory-met"
  /** Below the first rank it asks for. */
  | "short"
  /** The line is not discovered, or the ability or script not learned. */
  | "undiscovered"
  /** No save for this character says. */
  | "unknown";

export interface Step {
  key: string;
  characterId: string;
  name: string;
  domain: GoalDomain;
  tier: GoalTier;
  goal: Goal;
  /** The rank now, when the save says. */
  rank: number | null;
  /** How far into the current rank, 0 to 1, when the save carries it. */
  into: number | null;
  /** The mandatory rank, or null when this target sets none. */
  mandatory: number | null;
  /** The extra rank above it, or null when this target sets none. */
  extra: number | null;
  /** The line's last rank, for drawing the whole bar. */
  cap: number | null;
  state: StepState;
  /** The threshold being worked towards; null once complete. */
  next: "mandatory" | "extra" | null;
  /** Ranks to that threshold. Null when it is not a matter of ranks. */
  left: number | null;
  /**
   * An ability not purchased. It is short and has no rank to show: what the
   * game remembers of an earlier purchase is not progress, and spending the
   * skill point is not "one rank to go".
   */
  notPurchased?: true;
}

const done = (state: StepState) => state === "complete";

/**
 * The two ranks a target asks for. A mandatory target may add an extra
 * rank above its own; an extra or completionist target is all extra.
 * Abilities and scripts ask for one thing, at their tier.
 */
export function thresholds(goal: Pick<Goal, "domain" | "tier" | "targetRank" | "extraRank">, need?: number): { mandatory: number | null; extra: number | null } {
  if (goal.domain !== "skillline") {
    const rank = need && need > 0 ? need : 1;
    return goal.tier === "essential" ? { mandatory: rank, extra: null } : { mandatory: null, extra: rank };
  }
  const first = goal.targetRank > 0 ? goal.targetRank : 0;
  const above = (goal.extraRank ?? 0) > first ? goal.extraRank : 0;
  if (goal.tier !== "essential") return { mandatory: null, extra: Math.max(first, above) || null };
  return { mandatory: first || null, extra: above || null };
}

/** One character's standing on one target, from the mark the save gave. */
export function stepOf(input: {
  key: string;
  characterId: string;
  goal: Goal;
  tier: GoalTier;
  mark: GoalMarkView;
  cap?: number | null;
}): Step | null {
  const { goal, mark } = input;
  if (mark.state === "notapplicable") return null;
  const ranked = goal.domain === "skillline" || mark.need != null;
  const { mandatory, extra } = thresholds(goal, goal.domain === "skillline" ? undefined : mark.need);
  const base = {
    key: input.key,
    characterId: input.characterId,
    name: goal.target,
    domain: goal.domain,
    tier: input.tier,
    goal,
    mandatory,
    extra,
    cap: input.cap ?? null,
    into: mark.into ?? null,
  };
  const first: "mandatory" | "extra" = mandatory != null ? "mandatory" : "extra";
  if (mark.state === "unknown" || mark.state === "undiscovered") {
    return { ...base, rank: null, into: null, state: mark.state, next: first, left: null };
  }
  if (mark.notPurchased) {
    return { ...base, rank: null, into: null, state: "short", next: first, left: null, notPurchased: true };
  }
  // A thing that is learned or not (a script, an ability with no rank asked).
  if (!ranked || mark.rank == null) {
    const met = mark.state === "done";
    return { ...base, rank: met ? 1 : 0, into: null, state: met ? "complete" : "short", next: met ? null : first, left: null };
  }
  const rank = mark.rank;
  if (mandatory != null && rank < mandatory) return { ...base, rank, state: "short", next: "mandatory", left: mandatory - rank };
  if (extra != null && rank < extra) {
    return { ...base, rank, state: mandatory != null ? "mandatory-met" : "short", next: "extra", left: extra - rank };
  }
  // An ability the save calls short at its rank (not purchased) is still short.
  if (mark.state === "short") return { ...base, rank, state: "short", next: first, left: null };
  return { ...base, rank, into: null, state: "complete", next: null, left: null };
}

/**
 * Where a step stands, in a few words, for the lists that name it: "7 → 10"
 * on the way to a rank, or why there is no rank to give.
 */
export function stepWhere(step: Step, arrow = " → "): string {
  if (step.state === "unknown") return "no save";
  if (step.state === "undiscovered") return step.domain === "skillline" ? "not discovered" : "not learned";
  if (step.notPurchased) return "not purchased";
  const aim = step.next === "extra" ? step.extra : step.mandatory;
  if (step.next == null) return step.rank != null && step.rank > 1 ? `rank ${step.rank}` : "done";
  if (step.left != null && step.rank != null && aim != null) return `${step.rank}${arrow}${aim}`;
  return step.domain === "skillline" ? "to do" : "not learned";
}

/**
 * A step is close when a short push finishes it: one rank on a line of up
 * to ten, two on a line of up to twenty, five on a longer one.
 */
export function isClose(step: Step): boolean {
  if (step.left == null || step.next == null) return false;
  const aim = step.next === "mandatory" ? step.mandatory : step.extra;
  if (!aim) return false;
  return step.left <= (aim <= 10 ? 1 : aim <= 20 ? 2 : 5);
}

/** Nearest first: fewest ranks left, then furthest into the rank; what is not a matter of ranks goes last. */
export function nearestFirst(a: Step, b: Step): number {
  const left = (s: Step) => (s.left == null ? Number.POSITIVE_INFINITY : s.left - (s.into ?? 0));
  return left(a) - left(b) || a.name.localeCompare(b.name);
}

export interface Tally {
  met: number;
  total: number;
}

export type CharacterStatus =
  /** Every mandatory and every extra rank reached. */
  | "complete"
  /** Every mandatory rank reached; extra ranks left. */
  | "mandatory-done"
  /** Mandatory work left, with at least nine in ten of its mandatory targets reached. */
  | "close"
  /** Mandatory work left. */
  | "working"
  /** No target covers this character. */
  | "none";

export interface CharacterStanding {
  id: string;
  status: CharacterStatus;
  mandatory: Tally;
  extra: Tally;
  /** Ranks still to gain, on lines, to each threshold. */
  ranksLeft: { mandatory: number; extra: number };
  /** Steps with work left: mandatory first, nearest first. */
  open: Step[];
  steps: Step[];
}

export interface LineStanding {
  key: string;
  name: string;
  domain: GoalDomain;
  tier: GoalTier;
  mandatory: number | null;
  extra: number | null;
  /** Characters by state, over those this target covers. */
  complete: number;
  mandatoryMet: number;
  short: number;
  undiscovered: number;
  unknown: number;
  /** Steps with work left, nearest first. */
  open: Step[];
  steps: Step[];
}

export interface AccountStanding {
  mandatory: Tally;
  extra: Tally;
  ranksLeft: { mandatory: number; extra: number };
  /** How many characters have each status. */
  characters: Record<CharacterStatus, number>;
  byCharacter: Map<string, CharacterStanding>;
  lines: LineStanding[];
  /** The steps a short push would finish, nearest first. */
  close: Step[];
}

const openOrder = (a: Step, b: Step) => {
  const tier = (s: Step) => (s.next === "mandatory" ? 0 : 1);
  return tier(a) - tier(b) || nearestFirst(a, b);
};

/** A character is almost there with this share of its mandatory targets reached. */
export const ALMOST_THERE = 0.9;

function characterStatus(mandatory: Tally, extra: Tally): CharacterStatus {
  if (mandatory.total + extra.total === 0) return "none";
  if (mandatory.met < mandatory.total) return mandatory.met / mandatory.total >= ALMOST_THERE ? "close" : "working";
  return extra.met < extra.total ? "mandatory-done" : "complete";
}

/**
 * One character against the plan, from their steps: the tallies, the ranks
 * left and what is still open, mandatory first. The Planner, the roster's
 * plan cards and a character's own page all read this.
 */
export function characterStanding(id: string, steps: Step[]): CharacterStanding {
  const c: CharacterStanding = {
    id,
    status: "none",
    mandatory: { met: 0, total: 0 },
    extra: { met: 0, total: 0 },
    ranksLeft: { mandatory: 0, extra: 0 },
    open: [],
    steps,
  };
  for (const step of steps) {
    if (step.mandatory != null) {
      c.mandatory.total += 1;
      if (step.state === "complete" || step.state === "mandatory-met") c.mandatory.met += 1;
      else if (step.rank != null && step.domain === "skillline") c.ranksLeft.mandatory += Math.max(0, step.mandatory - step.rank);
    }
    if (step.extra != null) {
      c.extra.total += 1;
      if (done(step.state)) c.extra.met += 1;
      else if (step.rank != null && step.domain === "skillline") c.ranksLeft.extra += Math.max(0, step.extra - Math.max(step.rank, step.mandatory ?? 0));
    }
    if (!done(step.state)) c.open.push(step);
  }
  c.open.sort(openOrder);
  c.status = characterStatus(c.mandatory, c.extra);
  return c;
}

/**
 * The whole account against the plan: every character, every target, and
 * what is nearest. `caps` gives a line's last rank by lowercase name.
 */
export function readStanding(rows: MatrixRow[], people: { id: string }[], caps: Map<string, number | null> = new Map()): AccountStanding {
  const stepsOf = new Map<string, Step[]>(people.map((p) => [p.id, []]));
  const lines: LineStanding[] = [];
  for (const row of rows) {
    const steps: Step[] = [];
    for (const p of people) {
      const cell = row.cells.get(p.id);
      if (!cell) continue;
      const step = stepOf({
        key: row.key,
        characterId: p.id,
        goal: cell.goal,
        tier: cell.tier,
        mark: cell.mark,
        cap: row.domain === "skillline" ? (caps.get(row.name.trim().toLowerCase()) ?? null) : null,
      });
      if (step) steps.push(step);
    }
    for (const step of steps) stepsOf.get(step.characterId)?.push(step);
    // The row's own thresholds are its broadest target's.
    const lead = thresholds(row.targets[0].goal);
    lines.push({
      key: row.key,
      name: row.name,
      domain: row.domain,
      tier: row.tier,
      mandatory: row.domain === "skillline" ? lead.mandatory : null,
      extra: row.domain === "skillline" ? lead.extra : null,
      complete: steps.filter((s) => s.state === "complete").length,
      mandatoryMet: steps.filter((s) => s.state === "mandatory-met").length,
      short: steps.filter((s) => s.state === "short").length,
      undiscovered: steps.filter((s) => s.state === "undiscovered").length,
      unknown: steps.filter((s) => s.state === "unknown").length,
      open: steps.filter((s) => !done(s.state)).sort(openOrder),
      steps,
    });
  }

  const byCharacter = new Map<string, CharacterStanding>(people.map((p) => [p.id, characterStanding(p.id, stepsOf.get(p.id) ?? [])]));
  const account: AccountStanding = {
    mandatory: { met: 0, total: 0 },
    extra: { met: 0, total: 0 },
    ranksLeft: { mandatory: 0, extra: 0 },
    characters: { complete: 0, "mandatory-done": 0, close: 0, working: 0, none: 0 },
    byCharacter,
    lines,
    close: [],
  };
  for (const c of byCharacter.values()) {
    account.characters[c.status] += 1;
    account.mandatory.met += c.mandatory.met;
    account.mandatory.total += c.mandatory.total;
    account.extra.met += c.extra.met;
    account.extra.total += c.extra.total;
    account.ranksLeft.mandatory += c.ranksLeft.mandatory;
    account.ranksLeft.extra += c.ranksLeft.extra;
    account.close.push(...c.open.filter(isClose));
  }
  account.close.sort(openOrder);
  return account;
}

/** A status in words, for a card's heading. */
export const STATUS_LABEL: Record<CharacterStatus, string> = {
  complete: "All done",
  "mandatory-done": "Mandatory done",
  close: "Almost there",
  working: "In progress",
  none: "No targets",
};

/** What is next on a step, in words: "3 ranks to mandatory 10", "Extra 19 is 2 ranks away". */
export function stepLine(step: Step): string {
  if (step.state === "complete") return "Done";
  if (step.state === "unknown") return "No save says";
  if (step.state === "undiscovered") return step.domain === "skillline" ? "Not discovered" : "Not learned";
  if (step.notPurchased) return "Not purchased";
  const word = step.next === "extra" ? "extra" : "mandatory";
  const aim = step.next === "extra" ? step.extra : step.mandatory;
  if (step.left == null || !aim) return step.domain === "skillline" ? `Short of ${word}` : `Not at its ${word} rank`;
  const ranks = `${step.left} ${step.left === 1 ? "rank" : "ranks"}`;
  return step.domain === "skillline" ? `${ranks} to ${word} ${aim}` : `${ranks} to ${word}`;
}
