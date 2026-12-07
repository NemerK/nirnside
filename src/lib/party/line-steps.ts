import "server-only";
import type { Character } from "@/lib/snapshot/schema";
import { listGoals } from "@/lib/db/goals";
import { listAssignments } from "@/lib/db/roles";
import { governs } from "@/lib/goals/effective";
import { toGoalSubject } from "@/lib/goals/progress";
import { stepOf, type Step } from "@/lib/goals/standing";
import { buildGoalIndexes, characterGoalRows } from "@/lib/planner/data";

/**
 * Where one character stands on each skill line a target covers, by
 * lowercase line name: the Planner's standing, for that character's own
 * pages. A line no target covers has no step.
 */
export function characterLineSteps(c: Character, caps: (line: string) => number | null): Map<string, Step> {
  const out = new Map<string, Step>();
  try {
    const goals = listGoals();
    if (goals.length === 0) return out;
    const subject = toGoalSubject(c, listAssignments()[c.id] ?? [], true);
    for (const row of characterGoalRows(goals, subject, buildGoalIndexes())) {
      if (row.goal.domain !== "skillline" || !governs(row.goal, goals, subject)) continue;
      const key = row.goal.target.trim().toLowerCase();
      const step = stepOf({ key, characterId: c.id, goal: row.goal, tier: row.goal.tier, mark: row.mark, cap: caps(row.goal.target) });
      if (step) out.set(key, step);
    }
  } catch {
    // No plan to show is not an error on a character's page.
  }
  return out;
}
