/**
 * Is a skill line complete, for one character? (owner, 27 December 2026:
 * "a skill line is ticked complete once it reaches its maximum level, or
 * mandatory if only a mandatory plan is available, or if it reaches extra
 * if extra exists. So if it's in plan then extra > mandatory > max skill
 * line level plus its abilities.")
 *
 * One rule, in that order:
 *
 *  1. the plan sets an extra rank for this character: complete at it;
 *  2. the plan sets a mandatory rank alone: complete at it;
 *  3. no plan covers the line: complete at the line's last rank, with every
 *     active and ultimate skill of it done in every form (`skills/done.ts`).
 *     A line of passives alone has only its rank to reach.
 *
 * A plan is the player's word on what the line is for on that character,
 * so where there is one the line's skills are not asked for as well: a
 * line planned to rank 20 cannot have its later skills at all.
 *
 * The plan's ranks are the governing target's (`goals/standing.ts`,
 * `thresholds`), held against the rank the save gives: a plan beside the
 * state, never shown as the state. Nothing of the game is encoded here; the
 * last rank is what the save or the catalog gives, and where neither does
 * and no plan covers the line, nothing is said.
 */
import { haveState, type HaveState } from "../ui/have";
import { lineDoneState, lineDoneWords, lineFinished, type LineDone } from "./done";

/** Which of the three decided it. */
export type CompleteBy = "extra" | "mandatory" | "last-rank";

export interface LineComplete {
  /** Yes or no; null where it cannot be said (no rank, or no plan and no last rank known). */
  complete: boolean | null;
  by: CompleteBy;
  /** The line's rank as of the save. */
  rank: number | null;
  /** The rank it is held against: the plan's last, else the line's last. */
  asked: number | null;
  /** The plan's mandatory rank where an extra one stands above it, for the words. */
  mandatory: number | null;
  /** The line's skills done in every form: counted only where no plan covers the line. */
  skills: LineDone | null;
}

export function lineComplete(input: {
  rank: number | null;
  /** The line's last rank, where known. */
  cap: number | null;
  /** The plan's ranks for this character on this line; both null or left out where no target covers it. */
  mandatory?: number | null;
  extra?: number | null;
  skills?: LineDone | null;
}): LineComplete {
  const rank = input.rank;
  const mandatory = input.mandatory && input.mandatory > 0 ? input.mandatory : null;
  const extra = input.extra && input.extra > (mandatory ?? 0) ? input.extra : null;
  if (extra != null) {
    return { complete: rank == null ? null : rank >= extra, by: "extra", rank, asked: extra, mandatory, skills: null };
  }
  if (mandatory != null) {
    return { complete: rank == null ? null : rank >= mandatory, by: "mandatory", rank, asked: mandatory, mandatory: null, skills: null };
  }
  const skills = input.skills && input.skills.total > 0 ? input.skills : null;
  const cap = input.cap != null && input.cap > 0 ? input.cap : null;
  if (rank == null || cap == null) return { complete: null, by: "last-rank", rank, asked: cap, mandatory: null, skills };
  return { complete: rank >= cap && (!skills || skills.done >= skills.total), by: "last-rank", rank, asked: cap, mandatory: null, skills };
}

/**
 * How far along, as parts of a whole, for the ring: the rank against the
 * rank asked where a plan covers the line; otherwise the line's skills and
 * its last rank as one more part (a line of passives alone: its rank).
 */
export function lineCompleteParts(c: LineComplete): { have: number; total: number } | null {
  if (c.complete == null || c.rank == null || c.asked == null) return null;
  if (c.by !== "last-rank" || !c.skills) return { have: Math.min(c.rank, c.asked), total: c.asked };
  return { have: c.skills.done + (c.rank >= c.asked ? 1 : 0), total: c.skills.total + 1 };
}

/** The mark: all when complete, some or none on the way, unknown where it cannot be said. */
export function lineCompleteState(c: LineComplete): HaveState {
  if (c.complete == null) return "unknown";
  if (c.complete) return "all";
  const parts = lineCompleteParts(c);
  const state = parts ? haveState(parts.have, parts.total) : "none";
  // Not complete is never drawn as complete, whatever the parts add up to.
  return state === "all" ? "some" : state;
}

const skillWords = (s: LineDone) => (s.total === 1 ? (s.done >= 1 ? "its skill done in every form" : "its skill not done in every form") : s.done >= s.total ? `all ${s.total} skills done in every form` : `${s.done} of ${s.total} skills done in every form`);

/** The words for the mark: why it is complete, or what is left. */
export function lineCompleteWords(c: LineComplete): string {
  if (c.complete == null) return c.rank == null ? "No save gives its rank" : "No last rank known for this line";
  if (c.by === "extra") {
    if (c.complete) return `Complete: extra rank ${c.asked} reached`;
    return c.mandatory != null && c.rank != null && c.rank >= c.mandatory
      ? `Mandatory rank ${c.mandatory} reached, extra rank ${c.asked} ahead (rank ${c.rank})`
      : `Rank ${c.rank} of ${c.asked} planned (extra)`;
  }
  if (c.by === "mandatory") return c.complete ? `Complete: mandatory rank ${c.asked} reached` : `Rank ${c.rank} of ${c.asked} planned (mandatory)`;
  if (c.complete) return c.skills ? `Complete: last rank ${c.asked}, ${skillWords(c.skills)}` : `Complete: last rank ${c.asked} reached`;
  const atLast = c.rank != null && c.asked != null && c.rank >= c.asked;
  const rank = atLast ? `Last rank ${c.asked} reached` : `Rank ${c.rank} of ${c.asked}`;
  return c.skills ? `${rank}, ${skillWords(c.skills)}` : rank;
}

/**
 * The tick a line carries, in the way the player chose (owner, 27 December
 * 2026: a setting; the default is the skills alone, the second choice
 * counts the plan in). Setup's `planTicks` preference picks between:
 *
 *  - off (the default): the line's active and ultimate skills, done in
 *    every form (`skills/done.ts`), whatever the line's rank and whatever
 *    the plan says. A line of passives alone carries no tick;
 *  - on: the rule at the top of this file.
 *
 * Null where the line carries no mark at all.
 */
export interface LineTick {
  complete: boolean;
  state: HaveState;
  /** Parts for the ring. */
  have: number;
  total: number;
  /** The mark's words (its title). */
  words: string;
  /** A few words beside the mark in a line's heading. */
  label: string;
}

export function lineTick(input: Parameters<typeof lineComplete>[0] & { withPlan: boolean }): LineTick | null {
  if (!input.withPlan) {
    const skills = input.skills;
    if (!skills || skills.total <= 0) return null;
    const complete = lineFinished(skills);
    return {
      complete,
      state: lineDoneState(skills),
      have: skills.done,
      total: skills.total,
      words: lineDoneWords(skills),
      label: complete ? `Finished: all ${skills.total} done` : `${skills.done} of ${skills.total} done`,
    };
  }
  const c = lineComplete(input);
  if (c.complete == null) return null;
  const parts = lineCompleteParts(c) ?? { have: 0, total: 1 };
  const words = lineCompleteWords(c);
  return { complete: c.complete, state: lineCompleteState(c), have: parts.have, total: parts.total, words, label: words };
}
