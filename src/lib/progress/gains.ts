/**
 * Skill-line progress between saves: how far into a rank a line is, and
 * which ranks rose from one save to the next (the Planner's level-ups).
 * Pure: the database side is db/gains.ts.
 */

/** How far into its current rank a line is, 0 to 1; null when the save does not say. */
export function rankFraction(xp: { into: number; of: number } | null | undefined): number | null {
  if (!xp || !(xp.of > 0) || !(xp.into >= 0)) return null;
  return Math.max(0, Math.min(1, xp.into / xp.of));
}

export interface LineRanks {
  id: string;
  /** When this character's save was written (unix seconds), where known. */
  at?: number | null;
  lines: { name: string; rank: number }[];
}

export interface RankGain {
  characterId: string;
  line: string;
  /** The rank in the save before; null when the line was not there yet (just discovered). */
  fromRank: number | null;
  toRank: number;
  at: number;
}

const key = (name: string) => name.trim().toLowerCase();

/**
 * The ranks that rose between two saves of the same characters. A character
 * new to the roster has no "before", so nothing is a gain for them; a line
 * that was not there before is a discovery (fromRank null) once it has a
 * rank. A rank that fell, or a character not saved again, is no gain.
 */
export function rankGains(before: LineRanks[], after: LineRanks[], now: number = Math.floor(Date.now() / 1000)): RankGain[] {
  const prev = new Map(before.map((c) => [c.id, c]));
  const out: RankGain[] = [];
  for (const c of after) {
    const old = prev.get(c.id);
    if (!old) continue;
    const ranks = new Map(old.lines.map((l) => [key(l.name), l.rank]));
    for (const line of c.lines) {
      const was = ranks.get(key(line.name));
      if (was === undefined) {
        // An empty "before" is a character whose lines were never summarized, not twenty discoveries.
        if (old.lines.length > 0 && line.rank > 0) out.push({ characterId: c.id, line: line.name, fromRank: null, toRank: line.rank, at: c.at ?? now });
      } else if (line.rank > was) {
        out.push({ characterId: c.id, line: line.name, fromRank: was, toRank: line.rank, at: c.at ?? now });
      }
    }
  }
  return out;
}
