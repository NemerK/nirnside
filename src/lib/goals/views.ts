import type { Goal } from "./types";

/**
 * Compact, precomputed views of goal progress. Built on the server from the
 * last snapshot, so the browser never receives the account's full skill data —
 * only the small per-character marks it actually renders.
 */

export interface GoalMarkView {
  state: "done" | "short" | "undiscovered" | "unknown" | "notapplicable";
  label: string;
  reason?: string;
  /** Current rank, when known. Skill lines count 1–50; abilities 1–4. */
  rank?: number;
  /** The rank this target asks for next: mandatory first, then extra. */
  need?: number;
  /** How far into the current rank, 0 to 1, when the save carries it (Snapshot 0.9.63+). */
  into?: number;
  /**
   * An ability the character has not purchased. A rank beside it is one the
   * game remembers from before (a respec keeps it), not progress to count.
   */
  notPurchased?: boolean;
}

/** One character's row in a goal matrix. */
export interface GoalRowView {
  id: string;
  name: string;
  mark: GoalMarkView;
}

/** One goal card: the target plus its rollup and per-character rows. */
export interface GoalCardView {
  goal: Goal;
  done: number;
  total: number;
  unknown: number;
  notApplicable: number;
  rows: GoalRowView[];
  /** Encyclopedia link for skill-line targets, when the catalog has the line. */
  href?: string;
}

/** One goal as seen from a single character's page. */
export interface GoalRowItem {
  goal: Goal;
  mark: GoalMarkView;
  href?: string;
  deletable?: boolean;
}
