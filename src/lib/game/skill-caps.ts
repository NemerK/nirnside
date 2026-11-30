import catalog from "../../../data/catalog/skills.json";
import { isExcludedLineName } from "./vengeance";

/**
 * Live rank cap for a skill line.
 *
 * The game's own number comes first. The addons read each line's last rank
 * from GetSkillLineRankXPExtents, which answers for every rank that has a
 * next one and returns nil at the last (playerprogressbar.lua, GetLevelSize:
 * the XP bar has nothing to fill there). So the last rank is one past the
 * highest rank it answers for.
 *   - Snapshot 0.9.50+ and Catalog 0.2.13+ save that as `lastRank`.
 *   - Snapshot 0.9.47 to 0.9.49 (`maxRank`) and Catalog 0.2.10 to 0.2.12
 *     (`gameMaxRank`) saved the highest answered rank itself, one short
 *     (49 for a 50-rank line). Checked against the owner's account in
 *     November 2026: all 55 lines a character had maxed were exactly one
 *     short, at every cap (6, 10, 20, 50). `reportedLastRank` reads both.
 * Callers pass the game's numbers as `learned` (by lower-case line name);
 * the reference below answers only lines the game hasn't reported yet.
 *
 * The reference catalog (`data/catalog/skills.json`) is the source for lines
 * it lists — those numbers are the line's own maximum (Assault 10, Soul Magic
 * 6, Legerdemain 20, Thieves Guild 12, …), not a blanket 50. Antiquities lines
 * are not in that seed; their caps are the live progression maximums.
 * Class Mastery is points, not a rank. Unknown lines stay unknown — never
 * guess 50.
 */

/**
 * A line's last rank as a save or catalog scan reported it: `lastRank` from
 * current addons, else the older field, which was one short (see above).
 */
export function reportedLastRank(lastRank: unknown, oneShort?: unknown): number | null {
  if (typeof lastRank === "number" && lastRank > 0) return lastRank;
  if (typeof oneShort === "number" && oneShort > 0) return oneShort + 1;
  return null;
}

const CAPS = new Map<string, number | null>();

for (const line of catalog.skillLines as { name: string; maxRank?: number }[]) {
  const key = line.name.trim().toLowerCase();
  if (!key || CAPS.has(key)) continue;
  CAPS.set(key, typeof line.maxRank === "number" ? line.maxRank : null);
}

const UNLISTED: Record<string, number> = {
  scrying: 10,
  excavation: 10,
};
for (const [name, cap] of Object.entries(UNLISTED)) {
  if (!CAPS.has(name)) CAPS.set(name, cap);
}

export function skillLineCap(name: string, learned?: ReadonlyMap<string, number> | null): number | null {
  const key = name.trim().toLowerCase();
  if (!key || key === "class mastery" || isExcludedLineName(name)) return null;
  const fromGame = learned?.get(key);
  if (typeof fromGame === "number" && fromGame > 0) return fromGame;
  if (!CAPS.has(key)) return null;
  return CAPS.get(key) ?? null;
}

/**
 * Move one edge of a skill-line expectation.
 * Extra cannot drop below the mandatory rank; a value under that floor is ignored.
 * Raising mandatory up to or past extra clears the extra segment.
 */
export function editSkillLineRanks(
  mode: "mandatory" | "extra",
  cap: number,
  mandatory: number,
  extra: number,
  raw: number,
): { mandatory: number; extra: number } {
  const rounded = Math.round(raw);
  if (mode === "mandatory") {
    const next = Math.min(cap, Math.max(0, rounded));
    return { mandatory: next, extra: extra > next ? extra : 0 };
  }
  if (rounded < mandatory) return { mandatory, extra };
  const next = Math.min(cap, rounded);
  return { mandatory, extra: next > mandatory ? next : 0 };
}
