import "server-only";
import type { Character } from "@/lib/snapshot/schema";
import type { TargetPerson } from "@/components/targets/target-sheet";
import { listGoals } from "@/lib/db/goals";
import { listAssignments, listRoles } from "@/lib/db/roles";
import { getSkillLines } from "@/lib/db/catalog-queries";
import { classIcon } from "@/lib/classes";
import { governs } from "@/lib/goals/effective";
import { buildMatrix } from "@/lib/goals/matrix";
import { toGoalSubject } from "@/lib/goals/progress";
import { reviewTargets } from "@/lib/goals/review";
import { characterStanding, readStanding, stepOf, type Step } from "@/lib/goals/standing";
import { buildGoalIndexes, characterGoalRows, goalCardsForClient, loadPlannerData, type PlannerData } from "@/lib/planner/data";
import { applyRosterOrder, getRosterOrder } from "@/lib/roster/order";
import { compareLines, lightSubjects, roster, targetChoices } from "./data";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/**
 * The plan and where everyone stands against it, read once: the targets,
 * who each is for, and the Planner's standing (goals/standing.ts). The
 * Planner, the roster's plan cards and the front page all read this, so
 * they cannot disagree.
 *
 * Skill-line targets are judged from line ranks alone; full snapshots are
 * read only when an ability or script target needs them, and never when
 * `light` is asked for (the front page's counts).
 */
export function loadPlan(options: { light?: boolean } = {}) {
  const goals = safe(() => listGoals(), []);
  const roles = safe(() => listRoles(), []).map((r) => ({ id: r.id, name: r.name }));
  const characters = roster();
  const { lines, lineIndex } = compareLines(characters);
  const needsFull = !options.light && goals.some((g) => g.domain !== "skillline");

  let data: Pick<PlannerData, "subjects" | "lineIndex" | "abilityIndex"> = { subjects: lightSubjects(), lineIndex, abilityIndex: [] };
  if (needsFull) {
    const full = safe(() => loadPlannerData(), null);
    if (full) {
      data = { subjects: applyRosterOrder(full.subjects, safe(() => getRosterOrder(), [])), lineIndex: full.lineIndex, abilityIndex: full.abilityIndex };
    }
  }

  const cards = goalCardsForClient(goals, data as PlannerData);
  const groups = reviewTargets({ goals, cards, subjects: data.subjects, roles });
  const people: TargetPerson[] = data.subjects.map((s) => ({
    id: s.id,
    name: s.name,
    className: s.className,
    roleIds: s.roleIds,
    crest: classIcon(s.className) ?? null,
  }));
  const choices = targetChoices(lines);
  const lineChoices = choices.filter((c) => c.domain === "skillline");
  const caps = new Map(lineChoices.map((c) => [c.name.toLowerCase(), c.cap]));
  /** A skill line's icon by lowercase name, where the game gave one. */
  const icons: Record<string, string | null> = Object.fromEntries(lineChoices.map((c) => [c.name.toLowerCase(), c.icon ?? null]));
  const account = readStanding(buildMatrix(groups), people, caps);
  return { goals, roles, groups, people, choices, icons, account };
}
export type Plan = ReturnType<typeof loadPlan>;

/**
 * Every step the plan gives one character, by the target that governs
 * them (their own beats a class or role one, which beats an everyone one).
 */
function characterSteps(c: Character, caps: (line: string) => number | null): Step[] {
  const goals = listGoals();
  if (goals.length === 0) return [];
  const subject = toGoalSubject(c, listAssignments()[c.id] ?? [], true);
  const out: Step[] = [];
  for (const row of characterGoalRows(goals, subject, buildGoalIndexes())) {
    if (!governs(row.goal, goals, subject)) continue;
    const skillLine = row.goal.domain === "skillline";
    const key = `${row.goal.domain}|${row.goal.target.trim().toLowerCase()}`;
    const step = stepOf({ key, characterId: c.id, goal: row.goal, tier: row.goal.tier, mark: row.mark, cap: skillLine ? caps(row.goal.target) : null });
    if (step) out.push(step);
  }
  return out;
}

/**
 * Where one character stands on each skill line a target covers, by
 * lowercase line name: the Planner's standing, for that character's own
 * pages. A line no target covers has no step.
 */
export function characterLineSteps(c: Character, caps: (line: string) => number | null): Map<string, Step> {
  const out = new Map<string, Step>();
  try {
    for (const step of characterSteps(c, caps)) if (step.domain === "skillline") out.set(step.name.trim().toLowerCase(), step);
  } catch {
    // No plan to show is not an error on a character's page.
  }
  return out;
}

/**
 * One character against the whole plan, for their own Overview: their
 * standing, the icons their lines' rows draw, and the unfinished lines no
 * target covers (least far along first).
 */
export function characterPlan(
  c: Character,
  lines: { name: string; rank: number; cap: number | null; subclassed?: boolean }[],
  fallbackCap: (line: string) => number | null,
) {
  const capOf = (name: string) => lines.find((l) => l.name.toLowerCase() === name.trim().toLowerCase())?.cap ?? fallbackCap(name);
  const steps = safe(() => characterSteps(c, capOf), []);
  const icons: Record<string, string | null> = {};
  if (steps.length > 0) {
    for (const { entry } of safe(() => getSkillLines(), [])) icons[entry.name.toLowerCase()] = entry.icon ?? null;
  }
  const targeted = new Set(steps.filter((s) => s.domain === "skillline").map((s) => s.name.trim().toLowerCase()));
  const untargeted = lines
    .filter((l) => !targeted.has(l.name.toLowerCase()) && l.cap != null && l.rank < l.cap)
    .map((l) => ({ name: l.name, rank: l.rank, cap: l.cap }))
    .sort((x, y) => x.rank / (x.cap ?? 1) - y.rank / (y.cap ?? 1));
  return { standing: characterStanding(c.id, steps), icons, untargeted };
}
export type CharacterPlanData = ReturnType<typeof characterPlan>;
