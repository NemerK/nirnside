import { SKILL_CATEGORIES, skillCategory, type SkillCategory } from "../game/skills";
import { CLASSES } from "../game/classes";
import { lineNamesMatch, normalizeLineName, skillLineProgress } from "../goals/progress";
import { effectiveGoal } from "../goals/effective";
import type { Goal, GoalIndexes, GoalScope, GoalSubject, LineMeta } from "../goals/types";
import type { LineDone } from "../skills/done";
import { lineTick, type LineTick } from "../skills/complete";

/**
 * The Progress grid: every skill line down the side, every live character
 * across the top. A cell is one character's rank on one line, judged by the
 * same rules the Targets page uses (`skillLineProgress`), with the target
 * that applies to that character drawn on top.
 *
 * Built on the server; the browser receives only these compact rows.
 */

export interface GridColumn {
  id: string;
  name: string;
  className: string;
  /** False until this character has logged out with the addon. */
  scanned: boolean;
  roleIds: string[];
}

/**
 * done — at the line's cap, or at every rank the target asks for when one
 *   applies (the extra rank too, as the Planner reads it: goals/standing)
 * short — known rank below that; `atMandatory` when the mandatory rank is
 *   reached and only the extra one is ahead
 * undiscovered — the character has not found the line yet
 * na — another class's line, or vampire/werewolf on someone who isn't
 * unknown — this character has never been snapshotted
 */
export type CellState = "done" | "short" | "undiscovered" | "na" | "unknown";

export interface CellTarget {
  goalId: string;
  scope: GoalScope;
  /** Mandatory rank, 0 when only an extra rank is set. */
  rank: number;
  /** Extra rank above mandatory, 0 when unset. */
  extra: number;
}

export interface LineCell {
  state: CellState;
  rank: number | null;
  target: CellTarget | null;
  /** Short, but the mandatory rank is reached: only the extra rank is ahead. */
  atMandatory?: boolean;
  /** Why the cell is not applicable, for its tooltip. */
  reason?: string;
  /** Another class's line this character trains through subclassing. Shown, never targeted. */
  subclassed?: boolean;
  /**
   * The line's tick for this character, in the way the player chose
   * (skills/complete.ts): by default its skills done in every form, or with
   * the plan counted in. Absent where the line carries no mark.
   */
  tick?: LineTick;
}

export interface LineRow {
  name: string;
  category: string;
  className: string | null;
  /** Live rank cap. Null when the line has no fixed cap we trust. */
  cap: number | null;
  icon: string | null;
  cells: LineCell[];
  /** Some character has a target on this line. */
  targeted: boolean;
  /** Every character the line applies to is done. */
  complete: boolean;
}

export interface LineGroup {
  key: string;
  title: string;
  className: string | null;
  rows: LineRow[];
}

export interface LineGrid {
  columns: GridColumn[];
  groups: LineGroup[];
  /** The ticks count the plan in (Setup's `planTicks`): the legend says which rule it is. */
  planTicks: boolean;
}

export interface GridLineSource {
  name: string;
  category: string;
  className: string | null;
  maxRank: number | null;
  icon: string | null;
}


function titleCase(raw: string): string {
  const key = raw.trim().toLowerCase();
  if (key === "alliance war") return "Alliance War";
  if (!key) return "Other";
  return raw.trim().replace(/\b\w/g, (c) => c.toUpperCase());
}

function isClassCategory(category: string): boolean {
  const key = category.trim().toLowerCase();
  return key === "class" || key === "class mastery";
}

/** The last rank a target asks for: its extra rank when it sets one above mandatory. */
export function targetFinish(target: Pick<CellTarget, "rank" | "extra">): number | null {
  return Math.max(target.rank, target.extra) || null;
}

/** The skill-line target that governs one character (see goals/effective). */
export function effectiveLineTarget(goals: Goal[], subject: GoalSubject, lineName: string): CellTarget | null {
  const goal = effectiveGoal(goals, subject, "skillline", lineName);
  if (!goal) return null;
  return { goalId: goal.id, scope: goal.scope, rank: goal.targetRank, extra: goal.extraRank };
}

function cellFor(subject: GoalSubject, line: GridLineSource, goals: Goal[], indexes: GoalIndexes): LineCell {
  const target = effectiveLineTarget(goals, subject, line.name);
  // Done means every rank the target asks for when there is one (the extra
  // rank included), otherwise the line's own cap.
  const goalRank = target ? targetFinish(target) : null;
  const finish = goalRank ?? line.maxRank ?? Number.POSITIVE_INFINITY;
  const progress = skillLineProgress(subject, line.name, finish, indexes);
  switch (progress.state) {
    case "done":
      return { state: "done", rank: progress.rank, target };
    case "short": {
      const atMandatory = !!target && target.rank > 0 && target.extra > target.rank && progress.rank >= target.rank;
      return atMandatory ? { state: "short", rank: progress.rank, target, atMandatory } : { state: "short", rank: progress.rank, target };
    }
    case "undiscovered":
      return { state: "undiscovered", rank: null, target };
    case "unknown":
      return { state: "unknown", rank: null, target };
    case "notapplicable": {
      // Targets never reach across classes, but a subclassed line's real rank is still worth seeing.
      const owned = subject.skillLines.find((l) => lineNamesMatch(l.name, line.name));
      if (owned && subject.lastSeen != null) {
        const done = line.maxRank != null && owned.rank >= line.maxRank;
        return { state: done ? "done" : "short", rank: owned.rank, target: null, subclassed: true };
      }
      return { state: "na", rank: null, target: null, reason: progress.reason };
    }
  }
}

/** Class lines only show for classes someone on the roster plays or has subclassed. */
function classesInPlay(subjects: GoalSubject[], lines: GridLineSource[]): Set<string> {
  const out = new Set(subjects.map((s) => s.className.toLowerCase()));
  for (const s of subjects) {
    for (const owned of s.skillLines) {
      const line = lines.find((l) => isClassCategory(l.category) && l.className && lineNamesMatch(l.name, owned.name));
      if (line?.className) out.add(line.className.toLowerCase());
    }
  }
  return out;
}

export function buildLineGrid(input: {
  subjects: GoalSubject[];
  lines: GridLineSource[];
  lineIndex: [string, LineMeta][];
  goals: Goal[];
  /** A character's skills done on a line, where a save has them (party/skills-done.ts). */
  skillsDone?: (subjectId: string, lineName: string) => LineDone | undefined;
  /** Count the plan into the ticks (Setup's `planTicks`). Off unless asked. */
  planTicks?: boolean;
}): LineGrid {
  const planTicks = input.planTicks === true;
  const indexes: GoalIndexes = { lines: new Map(input.lineIndex) };
  const columns: GridColumn[] = input.subjects.map((s) => ({
    id: s.id,
    name: s.name,
    className: s.className,
    scanned: s.lastSeen != null,
    roleIds: s.roleIds,
  }));
  const inPlay = classesInPlay(input.subjects, input.lines);
  const groups = new Map<string, LineGroup>();
  const seen = new Set<string>();

  for (const line of input.lines) {
    const classLine = isClassCategory(line.category);
    // Class Mastery is points, not a rank line; it has its own place on the character page.
    if (normalizeLineName(line.name).toLowerCase() === "class mastery") continue;
    if (classLine && line.className && !inPlay.has(line.className.toLowerCase())) continue;
    const dedupe = `${classLine ? (line.className ?? "").toLowerCase() : ""}|${line.name.toLowerCase()}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);

    const cells = input.subjects.map((s) => {
      const cell = cellFor(s, line, input.goals, indexes);
      // Only where the character has the line and a save gives its skills: its rank is known, so its tick can be.
      if (!input.skillsDone || (cell.state !== "done" && cell.state !== "short")) return cell;
      const tick = lineTick({
        withPlan: planTicks,
        rank: cell.rank,
        cap: line.maxRank,
        mandatory: cell.target?.rank,
        extra: cell.target?.extra,
        skills: input.skillsDone(s.id, line.name),
      });
      return tick ? { ...cell, tick } : cell;
    });
    const applicable = cells.filter((c) => c.state !== "na" && !c.subclassed);
    const row: LineRow = {
      name: line.name,
      category: classLine ? "Class" : titleCase(line.category),
      className: classLine ? line.className : null,
      cap: line.maxRank,
      icon: line.icon,
      cells,
      targeted: cells.some((c) => c.target != null),
      complete: applicable.length > 0 && applicable.every((c) => c.state === "done"),
    };
    const key = row.className ? `class:${row.className.toLowerCase()}` : `cat:${row.category.toLowerCase()}`;
    let group = groups.get(key);
    if (!group) {
      group = { key, title: row.className ?? row.category, className: row.className, rows: [] };
      groups.set(key, group);
    }
    group.rows.push(row);
  }

  const rank = (g: LineGroup) => {
    if (g.className) {
      const i = CLASSES.findIndex((c) => c.toLowerCase() === g.className!.toLowerCase());
      return i < 0 ? 9 : i / 10;
    }
    // The game's Skills window order (game/skills.ts).
    const i = SKILL_CATEGORIES.indexOf(skillCategory(g.title) as SkillCategory);
    return i < 0 ? 90 : i;
  };
  const ordered = [...groups.values()].sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title));
  return { columns, groups: ordered, planTicks };
}

/** 0..1 share of the way to the cell's finish line, for the cell's fill. */
export function cellFill(cell: LineCell, cap: number | null): number {
  if (cell.state === "done") return 1;
  if (cell.state !== "short" || cell.rank == null) return 0;
  const goal = cell.target ? targetFinish(cell.target) : null;
  const finish = goal ?? cap;
  if (!finish) return 0;
  return Math.max(0, Math.min(1, cell.rank / finish));
}
