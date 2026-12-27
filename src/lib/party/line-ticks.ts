/**
 * One character's skill lines and the tick each carries, in the way the
 * player chose (Setup's `planTicks`; the rule is `skills/complete.ts`).
 * For a character's own pages in every look: the rail, the skill book's
 * list and a line's heading all read this, so they cannot disagree.
 */
import { lineCap } from "../db/game-knowledge";
import { reportedLastRank } from "../game/skill-caps";
import type { Step } from "../goals/standing";
import { getPreferences } from "../prefs/store";
import { lineTick, type LineTick } from "../skills/complete";
import { saveLineDone } from "../skills/done";
import type { Character, SkillLine } from "../snapshot/schema";
import { characterLineSteps } from "./plan";

const key = (name: string) => name.trim().toLowerCase();

/** A line's last rank: what the save reports, else the catalog's. */
export function lineLastRank(line: Pick<SkillLine, "name" | "lastRank" | "maxRank">): number | null {
  return reportedLastRank(line.lastRank, line.maxRank) ?? lineCap(line.name);
}

export interface LineTicks {
  /** The plan is counted in (the player's choice). */
  withPlan: boolean;
  /** The tick of a line by name; null where the line carries no mark. */
  of: (lineName: string) => LineTick | null;
}

/**
 * `lines` is the character's lines as the page shows them (a kept curse
 * line included); `steps` the plan's standing where the page has read it
 * already.
 */
export function characterLineTicks(c: Character, lines: readonly SkillLine[] = c.skillLines, steps?: Map<string, Step>): LineTicks {
  let withPlan = false;
  try {
    withPlan = getPreferences().planTicks;
  } catch {
    // No answer kept: the default.
  }
  const caps = new Map(lines.map((l) => [key(l.name), lineLastRank(l)]));
  const plan = withPlan ? (steps ?? characterLineSteps(c, (name) => caps.get(key(name)) ?? lineCap(name))) : null;
  const ticks = new Map<string, LineTick | null>();
  for (const l of lines) {
    const step = plan?.get(key(l.name));
    ticks.set(
      key(l.name),
      lineTick({ withPlan, rank: l.rank, cap: caps.get(key(l.name)) ?? null, mandatory: step?.mandatory, extra: step?.extra, skills: saveLineDone(l.abilities) }),
    );
  }
  return { withPlan, of: (name) => ticks.get(key(name)) ?? null };
}
